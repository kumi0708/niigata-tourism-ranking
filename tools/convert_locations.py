#!/usr/bin/env python3
"""Build a static POI lookup from reviewed, cited public coordinate records."""
import json
import math
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
SOURCES = [
    {"name":"新発田市オープンデータ（Wi-Fi設置施設）","url":"https://www.city.shibata.lg.jp/machidukuri/opendata/1024525.html","license":"CC BY 4.0","date":"2024-08-01"},
    {"name":"新潟県オープンデータ（県内公共施設での公衆無線LANサービス提供状況）","url":"https://www.pref.niigata.lg.jp/sec/ict/1356846452997.html","license":"新潟県オープンデータ利用規約（CC BY 4.0）","date":"2022-03-31"},
    {"name":"国土地理院（指定緊急避難場所・指定避難所）","url":"https://hinanmap.gsi.go.jp/hinanjocp/hinanbasho/koukaidate.html","license":"国土地理院コンテンツ利用規約","date":"2026-12-22（県DB最終更新）"},
    {"name":"総務省公共クラウド（新潟県の観光情報）","url":"https://ckan.odp.jig.jp/dataset/jp-go-soumu-kcloud-kanko-15-odp","license":"CC BY 2.1","date":"2017-09-22（カタログ更新）"},
    {"name":"新発田市公式施設案内","url":"https://www.city.shibata.lg.jp/shisetsu/kanko/","license":"公開座標・施設名等の事実のみを引用的に記録（本文・画像は不使用）","date":"2026-12-29確認"},
    {"name":"新潟県観光協会公式「にいがた観光ナビ」","url":"https://niigata-kankou.or.jp/","license":"公開座標・地点名等の事実のみを引用的に記録（本文・画像は不使用）","date":"2026-12-29確認"},
]
def build():
    tourism=json.loads((ROOT/'data/tourism.json').read_text())
    records=json.loads((ROOT/'tools/location_evidence.json').read_text())
    keys={(c,s["name"]) for d in tourism['data'].values() for c,v in d['municipalities'].items() for s in v['sites']}
    locations={c:{} for c in tourism['municipalities']}
    seen=set()
    for r in records:
        c,n=r['municipality'],r['siteName']
        assert (c,n) in keys and (c,n) not in seen, (c,n)
        seen.add((c,n))
        lat,lon=r['lat'],r['lon']
        assert type(lat) in (int,float) and type(lon) in (int,float) and math.isfinite(lat) and math.isfinite(lon)
        assert 36.3<lat<38.8 and 137.3<lon<140.2, (c,n,lat,lon)
        assert r['precision'] in ('facility','representative') and r['source'] and r['note']
        assert r['sourceUrl'].startswith('https://') and r['matchedName'] and r['sourceRef']
        locations[c][n]={k:v for k,v in r.items() if k not in ('municipality','siteName')}
    coverage={}
    for y in tourism['years']:
        rows=[(c,s['name']) for c,v in tourism['data'][str(y)]['municipalities'].items() for s in v['sites']]
        mapped=[(c,n) for c,n in rows if n in locations[c]]
        coverage[str(y)]={"mapped":len(mapped),"total":len(rows),"municipalitiesWithPins":len({c for c,n in mapped})}
    default= tourism['data']['2024']['municipalities']['新発田市']['sites']
    assert all(s['name'] in locations['新発田市'] for s in default)
    return {"locations":locations,"sources":SOURCES,"notes":"統計表の地点名・市町村と公開情報の同一地点を照合した。公園・温泉地・複合施設・祭り・避難場所等は代表地点を含み、統計対象範囲や各年の開催・営業を示さない。照合できない地点にはピンを作成しない。座標出典と統計年は別。","checked":"2026-12-29","coverage":coverage,"uniqueMapped":len(seen),"uniqueTotal":len(keys)}
if __name__=='__main__':
    d=build()
    (ROOT/'data/locations.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
    print(f"Verified {d['uniqueMapped']}/{d['uniqueTotal']} municipality/site keys")
    print(json.dumps(d['coverage'],ensure_ascii=False))
