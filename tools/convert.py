#!/usr/bin/env python3
"""Reproduce Niigata tourism data from official tables (2020–21 PDF, 2022–24 XLSX)."""
from __future__ import annotations
import argparse
import hashlib
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://www.pref.niigata.lg.jp"
INFO = "https://www.pref.niigata.lg.jp/sec/kankokikaku/1245960085415.html"
LICENSE = "https://www.pref.niigata.lg.jp/site/userguide/od-kiyaku.html"
FETCHED = "2026-12-29"

PURPOSES = ["自然", "歴史・文化", "温泉・健康", "スポーツ・レクリエーション",
            "都市型観光", "その他", "行祭事・イベント"]
CITIES = ["村上市","胎内市","関川村","粟島浦村","新潟市","新発田市","燕市","阿賀野市","聖籠町",
          "阿賀町","弥彦村","五泉市","長岡市","三条市","柏崎市","小千谷市","加茂市","見附市",
          "田上町","出雲崎町","刈羽村","十日町市","魚沼市","湯沢町","南魚沼市","津南町",
          "上越市","糸魚川市","妙高市","佐渡市"]
SOURCES = {
    2020: ("/sec/kankokikaku/irikomi2020.html", "293902.pdf", "2020-tables.pdf", "PDF"),
    2021: ("/sec/kankokikaku/r3irikomi.html", "343294.pdf", "2021-tables.pdf", "PDF"),
    2022: ("/site/opendata/r4irikomi240122.html", "407412.xlsx", "2022.xlsx", "Excel"),
    2023: ("/site/opendata/r5irikomi.html", "483583.xlsx", "2023.xlsx", "Excel"),
    2024: ("/site/opendata/r6irikomi.html", "514847.xlsx", "2024.xlsx", "Excel")
}
EXPECTED_SHA256 = {
    2020: "91784e58fd61e0f1a2864589399816cf337741d6deaa08c216079390ef49b88a",
    2021: "0cb9d9e336ac148e45dd2c76d2528aead2f18506a91e2b24755d4cf6f5bc5c94",
    2022: "a021948380c95c4a332e70582e6e3d0a11fc98594c4b746de8f7e92edfc0f6f0",
    2023: "08f8b354b8b7370cc28b8fe6f3ab52d3d28ea56eefb3ecfd54e8bc745f373c49",
    2024: "7a30cd5926d988243aef7af2eda5816e2ba4d86ac450621542c0736dd4e072cc"
}
SUMMARY = {"year":2025, "totalThousands":62825, "precision":"千人単位（端数処理あり）",
           "page":BASE+"/site/opendata/r7kankouirikomikyakutoukei.html",
           "url":BASE+"/uploaded/attachment/512481.pdf", "published":"2026-10-09",
           "notes":"要約PDFのみ確認。市町村別の第5～7表は未確認のため、市町村ランキング・年推移には含めません。"}

def normalize_name(value):
    if value is None:
        return ""
    result = re.sub(r"\s+", "", unicodedata.normalize("NFKC", str(value)))
    result = result.replace("(佐渡地域)", "").replace("(※)", "").replace("※", "")
    return "佐渡市" if result == "佐渡地域計" else result

def number(value):
    if value is None or (isinstance(value,str) and not value.strip()):
        return None
    if isinstance(value,bool):
        raise ValueError(value)
    if isinstance(value, (int,float)):
        if value < 0 or int(value) != value:
            raise ValueError(value)
        return int(value)
    s = unicodedata.normalize("NFKC", value).strip().replace(",", "")
    if re.fullmatch(r"[0-9]+", s):
        return int(s)
    raise ValueError(f"Unexpected numeric cell: {value!r}")

def previous_number(value):
    try: return number(value)
    except ValueError: return None  # literal e.g. R3中止 / 新規 not guessed as zero

def row(months, total, previous):
    return {"total":number(total),"previous":number(previous),
            "months":[number(v) for v in months],"purposes":[],"sites":[]}

def purpose_values(values):
    return [{"name":name,"value":number(value)} for name,value in zip(PURPOSES, values, strict=True)]

def add_site(municipalities, city, site_name, category, current, previous):
    # Table7 has merged city cells; caller forward fills only the city, not numbers.
    if city not in municipalities:
        raise ValueError(f"Unknown municipality on Table7: {city}")
    name = " ".join(str(site_name).split())  # preserve source spelling; remove line breaks
    value = number(current)
    assert value is not None and value >= 50000, (city, name, current)
    municipalities[city]["sites"].append({"name":name,"value":value,"previous":previous_number(previous),
                                         "category":"".join(str(category).split())})

def extract_xlsx(path, year):
    import openpyxl
    book = openpyxl.load_workbook(path, data_only=True, read_only=True)
    months = book["表5市町村合計"]
    purposes = book["表6市町村別分類別"]
    sites = book["表7"]
    municipalities = {}
    prefecture = None
    for values in months.values:
        name = normalize_name(values[0])
        if name in CITIES or name == "合計":
            # Published workbook, not printed report: 1 row/city, annual current/prior columns.
            r = row(values[1:13], values[13], values[14])
            if name=="合計":prefecture=r
            else:
                assert name not in municipalities
                municipalities[name]=r
    assert prefecture is not None
    for values in purposes.values:
        name = normalize_name(values[0])
        if name in CITIES or name == "合計":
            r = prefecture if name=="合計" else municipalities[name]
            assert r["total"] == number(values[8]), (year,name,"Table5 vs Table6")
            r["purposes"]=purpose_values(values[1:8])
    # 2023 onward has a blank column A; locate the header rather than assuming fixed shift.
    city_column = None
    city = None
    for values in sites.values:
        if city_column is None:
            if "市町村" in values:
                city_column=values.index("市町村")
            continue
        s=values[city_column:]
        if s[0] is not None:
            city=normalize_name(s[0])
        if s[1] is None:  # Excel legend on right/below
            continue
        add_site(municipalities,city,s[1],s[4],s[5],s[6])
    assert city_column is not None
    # Verify the annual time series, Table1, against Table5.
    annual={}
    for values in book["第１表"].values:
        if not isinstance(values[0],str) or not isinstance(values[1],(int,float)):continue
        label=unicodedata.normalize("NFKC",values[0])
        match=re.fullmatch(r"令和([0-9]+)年",label)
        if "令和元年" in label:annual[2019]=number(values[1])
        elif match:annual[2018+int(match[1])]=number(values[1])
    assert annual[year]==prefecture["total"], (year,annual,prefecture)
    return prefecture,municipalities,annual

def extract_pdf(path, year):
    import pdfplumber
    # Final report's printed pp. 38–42 = attached PDF's 12–16th pages.
    # pdfplumber reconstructs horizontal/vertical ruling and merged municipality cells;
    # not OCR, no numeric interpolation.
    with pdfplumber.open(path) as doc:
        p38,p39,p40,p41,p42=[doc.pages[i].extract_tables()[0] for i in range(11,16)]
    assert "１月" in p38[1] and "７月" in p39[1]
    assert p40[0][0]=="市町村名" and p41[0][1]=="観光地点名"
    municipalities={}
    prefecture=None
    assert len(p38)==len(p39)
    for left,right in zip(p38[2:],p39[2:],strict=True):
        name=normalize_name(left[0])
        assert name==normalize_name(right[9]), (year,left,right)
        if name not in CITIES and name!="合計":continue
        r=row(left[1:7]+right[:6],right[6],right[7])
        if name=="合計":prefecture=r
        else:
            assert name not in municipalities
            municipalities[name]=r
    assert prefecture is not None
    for values in p40[1:]:
        name=normalize_name(values[0])
        if name not in CITIES and name!="合計":continue
        r=prefecture if name=="合計" else municipalities[name]
        assert r["total"]==number(values[8]), (year,name,"Table5 vs Table6")
        r["purposes"]=purpose_values(values[1:8])
    for table in (p41,p42):
        city=None
        for municipality,site,category,current,previous,_ratio in table[1:]:
            if municipality is not None:city=normalize_name(municipality)
            if not site:continue
            add_site(municipalities,city,site,category,current,previous)
    return prefecture,municipalities,{year:prefecture["total"],year-1:prefecture["previous"]}

def source_entry(year,path):
    page,filename,_,kind=SOURCES[year]
    notes = ("第5～7表のPDF罫線付き表を抽出。公式Excelが確認できなかったため同じ確定統計のPDF版を使用。" if kind=="PDF"
             else "第5～7表の公式Excelを抽出。")
    if year==2020:notes+=" 南魚沼市「その他」は原表空欄のためnull。"
    if year==2021:notes+=" 粟島浦村は集計対象地点なしのため公表値0人（参考値15,842人は別条件であり集計外）。"
    return {"title":f"令和{year-2018}年新潟県観光入込客統計",
            "page":BASE+page,"url":BASE+"/uploaded/attachment/"+filename,"format":kind,
            "asOf":f"{year}-12-31","fetched":FETCHED,"notes":notes,
            "sha256":hashlib.sha256(path.read_bytes()).hexdigest()}

def validate_year(year,prefecture,cities):
    assert set(cities)==set(CITIES), (year,set(cities)^set(CITIES))
    assert sum(r["total"] for r in cities.values())==prefecture["total"], (year,"city total")
    # These validations check the published Table5 and Table6 without substituting missing cells.
    for name,r in [("県計",prefecture),*cities.items()]:
        assert len(r["months"])==12 and all(v is not None for v in r["months"])
        assert sum(r["months"])==r["total"], (year,name,"months")
        assert len(r["purposes"])==7
        vals=[x["value"] for x in r["purposes"]]
        if None in vals:
            assert year==2020 and name=="南魚沼市" and vals.count(None)==1 and vals[5] is None
        assert sum(v for v in vals if v is not None)==r["total"], (year,name,"purposes")
        r["sites"].sort(key=lambda x:(-x["value"],x["name"]))
        names=[s["name"] for s in r["sites"]]
        assert len(names)==len(set(names)), (year,name,"duplicate site")
        # Table7 is ≥50k public subset; its sum should not exceed municipal total.
        # See docs for source anomalies if the equality/inequality fails.
        site_sum=sum(site["value"] for site in r["sites"])
        r["siteSubtotal"]=site_sum
        if site_sum>r["total"]:
            print(f"WARNING: {year} {name}: Table7 subtotal {site_sum} > Table5 total {r['total']}")
            r["siteNote"]="原表第7表の掲載地点合計が市町村総数を超えます。公式値をそのまま表示し、構成比として使用しません。"
    for month in range(12):
        assert sum(r["months"][month] for r in cities.values())==prefecture["months"][month], (year,"prefecture month",month)
    for index in range(7):
        assert sum(r["purposes"][index]["value"] for r in cities.values() if r["purposes"][index]["value"] is not None)==prefecture["purposes"][index]["value"], (year,"prefecture purpose",index)
    if year==2021:
        r=cities["粟島浦村"]
        assert r["total"]==0
        r["note"]="集計対象基準を満たす観光地点なし。公表値0人は観光客がいなかったという意味ではありません。参考値15,842人（別条件）は集計対象外。"
    if year==2022:
        cities["粟島浦村"]["note"]="前年（2021年）は集計対象基準を満たす地点がなかったため公表値0人。前年比は算出しません。"
    if year==2020:
        cities["南魚沼市"]["note"]="「その他」は第6表原表で空欄。数値を補完せず未記載として扱います。"

def build(source_dir,fetch=False):
    source_dir.mkdir(parents=True,exist_ok=True)
    data={}
    sources={}
    trend={}
    for year,spec in SOURCES.items():
        path=source_dir/spec[2]
        if fetch and not path.exists():
            urllib.request.urlretrieve(BASE+"/uploaded/attachment/"+spec[1],path)
        if not path.is_file():
            raise FileNotFoundError(f"{path}: use --download to retrieve official archive")
        actual=hashlib.sha256(path.read_bytes()).hexdigest()
        if actual != EXPECTED_SHA256[year]:
            raise ValueError(f"{year}: archive SHA-256 changed ({actual}); inspect authoritative revision before changing the manifest")
        extractor=extract_pdf if spec[3]=="PDF" else extract_xlsx
        prefecture,cities,annual=extractor(path,year)
        validate_year(year,prefecture,cities)
        data[str(year)]={"prefecture":prefecture,"municipalities":cities}
        sources[str(year)]=source_entry(year,path)
        for yr,count in annual.items():
            if yr in trend:
                assert trend[yr]==count, (yr,trend[yr],count,"annual discrepancy")
            trend[yr]=count
        print(f"{year}: total={prefecture['total']:,}, municipalities={len(cities)}, sites={sum(len(r['sites']) for r in cities.values())}")
    for year in range(2021,2025):
        assert data[str(year)]["prefecture"]["previous"]==data[str(year-1)]["prefecture"]["total"]
        for name in CITIES:
            assert data[str(year)]["municipalities"][name]["previous"]==data[str(year-1)]["municipalities"][name]["total"], (year,name,"previous")
    return {"years":list(SOURCES),"municipalities":CITIES,"data":data,"sources":sources,
            "prefectureTrend":[{"year":y,"total":trend[y],"source":sources[str(max(y,2020))]["url"]} for y in range(2019,2025)],
            "latestSummary":SUMMARY,"dataLicense":{"name":"CC BY 4.0","terms":LICENSE,"url":"https://creativecommons.org/licenses/by/4.0/deed.ja"},
            "retrieved":FETCHED,"sourceIndex":INFO,
            "notes":["観光入込客数は観光地点・イベントごとの延べ入込人数。ユニークな観光客数ではありません。",
                     "年によって集計対象地点が増減するため、正確な同条件の経年比較ではありません。",
                     "第7表は年間5万人以上の公表可能な主要地点のみで、第5・6表の総数と一致するとは限りません。"]}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--source-dir",type=Path,default=ROOT/"data/source")
    p.add_argument("--output",type=Path,default=ROOT/"data/tourism.json")
    p.add_argument("--download",action="store_true")
    args=p.parse_args()
    data=build(args.source_dir,args.download)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"Wrote {args.output}")
if __name__=="__main__":main()
