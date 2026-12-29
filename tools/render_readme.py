"""Generate a data-backed README graphic; this is not a browser screenshot."""
import json
from pathlib import Path
from html import escape

ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/'data/tourism.json').read_text())
year=max(d['years'])
detail=d['data'][str(year)]
city=detail['municipalities']['新発田市']
def num(x): return f'{x:,}'
def t(x,y,s,size=17,color='#cddbe3',weight='normal',anchor='start'):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{escape(str(s))}</text>'
def rect(x,y,w,h,color,rx=4):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{color}"/>'
parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 730" width="1200" height="730" role="img" aria-label="新発田市と新潟県の観光入込客数の実データ図解">',
       '<rect width="1200" height="730" rx="16" fill="#0d1219"/>',
       '<g font-family="sans-serif">']
parts += [t(38,42,'NIIGATA TOURISM ATLAS / DATA SNAPSHOT',15,'#8be0dc','bold'),t(38,95,f'新発田市  /  {year}年',34,'#f1f4f4','bold')]
rank=1+sum(c['total']>city['total'] for c in detail['municipalities'].values())
parts += [t(42,160,'県内順位',18),t(42,219,f'{rank:02} 位',54,'#ffb958','bold'),
          t(340,160,'年間観光入込客数（延べ）',18),t(340,219,num(city['total'])+' 人',49,'#f1f4f4','bold'),
          t(840,160,'主要観光地点トップ',18),t(840,201,city['sites'][0]['name'],28,'#8be0dc','bold'),t(840,232,num(city['sites'][0]['value'])+' 人',20)]
parts += ['<path d="M36 268H1164M580 285V660" stroke="#354751" stroke-width="2"/>',
          t(42,306,'月別入込客数 / SEASONALITY',21,'#ffb958','bold'),
          t(610,306,'県全体 年次推移 / RECOVERY',21,'#ffb958','bold')]
months=city['months'];mmax=max(months)
for i,v in enumerate(months):
    x=43+i*43
    h=v/mmax*222
    parts += [rect(x,572-h,34,h,'#ffb958' if v==mmax else '#5aa9ad'),t(x+17,594,f'{i+1}月',13,anchor='middle')]
parts += [t(42,638,f'最多月：{months.index(mmax)+1}月  {num(mmax)} 人',20,'#f1f4f4','bold')]
trend=d['prefectureTrend'];maxv=max(x['total'] for x in trend)
for i,r in enumerate(trend):
    x=625+i*87; h=r['total']/maxv*222
    parts += [rect(x,572-h,61,h,'#ffb958' if r['year']==year else '#426f87'),t(x+30,563-h,f"{r['total']/1e6:.1f}",15,anchor='middle'),t(x+30,594,r['year'],14,anchor='middle')]
parts += [t(610,638,'縦軸：百万人 / 2019年を回復基準として表示',16)]
parts += [t(42,696,'出典：新潟県観光入込客統計（表5〜7）、2026-12-29取得。図は変換済みJSONから自動生成。',15,
             '#8ba3ae'),'</g></svg>']
out=ROOT/'docs/images/data-snapshot.svg'
out.write_text(''.join(parts))
