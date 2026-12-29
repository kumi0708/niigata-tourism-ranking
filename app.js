"use strict";
const $=id=>document.getElementById(id);
const nf=new Intl.NumberFormat("ja-JP");
const pf=new Intl.NumberFormat("ja-JP",{minimumFractionDigits:1,maximumFractionDigits:1});
const hasNumber=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const number=x=>hasNumber(x)?nf.format(x):"—";
const count=x=>hasNumber(x)?number(x)+" 人":"—";
const percent=x=>Number.isFinite(x)?pf.format(x)+"%":"—";
const formatMan=x=>hasNumber(x)?pf.format(x/10000):"—";
const byValue=(a,b)=>(hasNumber(b.value)?b.value:-1)-(hasNumber(a.value)?a.value:-1)||a.name.localeCompare(b.name,"ja");
const palettes=["#ffac32","#6fc8ca","#6095d9","#b6a2e3","#8ad6a1","#e68e79","#aab7bd","#d8d477","#92a8c8","#e5b8a8"];
const ui={raw:null,years:[],year:null,city:"新発田市",cities:[],rows:new Map()};
function make(tag,cls,txt){
 const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;
}
function put(id,txt){$(id).textContent=txt}
function empty(el,msg="この年のデータは公表されていません。"){el.replaceChildren(make("div","empty",msg))}
function validRatio(a,b){return hasNumber(a)&&hasNumber(b)&&b>0?a/b:null}
function yearEntry(y){return ui.raw.data[String(y)]||{}}
function citiesEntry(y){return yearEntry(y).municipalities||{}}
function cityEntry(y,city){return citiesEntry(y)[city]||{}}
function prefEntry(y){return yearEntry(y).prefecture||{}}
function previous(entry,y,city=null){
 if(hasNumber(entry.previous))return entry.previous;
 return city?cityEntry(y-1,city).total:prefEntry(y-1).total;
}
function deltaText(entry,y,city=null){
 const p=previous(entry,y,city),r=validRatio(entry.total,p);
 if(r===null)return{label:"前年比 —",cls:""};
 const d=(r-1)*100;
 return{label:"前年比 "+(d>0?"+":"")+(Math.abs(d)<.05?"0.0":pf.format(d))+"%",cls:d>.05?"up":d<-.05?"down":""};
}
function rankItems(y){
 const rows=ui.cities.map(name=>({name,value:cityEntry(y,name).total}));
 rows.sort(byValue);
 let last=null,rank=0;
 return rows.map((row,i)=>{
  if(!hasNumber(row.value))return {...row,rank:null};
  if(last===null||row.value!==last)rank=i+1;
  last=row.value;
  return {...row,rank};
 });
}
function rankRow(name){
 const btn=make("button","rank-row");btn.type="button";btn.dataset.city=name;
 const no=make("span","rank-no"),label=make("span","rank-name",name),track=make("div","rank-track"),bar=make("div","rank-fill"),value=make("span","rank-value");
 track.setAttribute("aria-hidden","true");track.append(bar);btn.append(no,label,track,value);
 btn.addEventListener("click",()=>{setCity(name);if(window.matchMedia("(max-width:800px)").matches)$("hero-city").scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth",block:"start"})});
 return {btn,no,label,bar,value};
}
function renderRanking(rows){
 const list=$("rankings"),max=Math.max(0,...rows.filter(r=>hasNumber(r.value)).map(r=>r.value));
 const focused=document.activeElement?.dataset?.city;
 const oldRects=new Map([...ui.rows].map(([name,row])=>[name,row.btn.isConnected?row.btn.getBoundingClientRect():null]));
 const frag=document.createDocumentFragment();
 rows.forEach(r=>{
  let row=ui.rows.get(r.name);
  if(!row){row=rankRow(r.name);ui.rows.set(r.name,row)}
  row.no.textContent=r.rank===null?"—":String(r.rank).padStart(2,"0");
  row.value.textContent=number(r.value);
  row.bar.style.width=max&&hasNumber(r.value)?(r.value/max*100)+"%":"0%";
  row.btn.classList.toggle("active",r.name===ui.city);
  row.btn.setAttribute("aria-pressed",String(r.name===ui.city));
  row.btn.setAttribute("aria-label",r.name+" "+(r.rank===null?"順位不明":r.rank+"位")+" "+count(r.value));
  frag.append(row.btn);
 });
 list.replaceChildren(frag);
 if(focused&&ui.rows.has(focused))ui.rows.get(focused).btn.focus({preventScroll:true});
 if(!matchMedia("(prefers-reduced-motion:reduce)").matches){
  for(const [name,row] of ui.rows){
   const old=oldRects.get(name);if(!old)continue;
   const offset=old.top-row.btn.getBoundingClientRect().top;
   if(Math.abs(offset)>2&&row.btn.animate)row.btn.animate([{transform:"translateY("+offset+"px)"},{transform:"translateY(0)"}],{duration:420,easing:"cubic-bezier(.16,.75,.22,1)"});
  }
 }
 put("rank-year",ui.year+"年 / "+rows.length+"市町村");
}
function renderTrend(){
 const container=$("recovery");
 const explicit=Array.isArray(ui.raw.prefectureTrend)?ui.raw.prefectureTrend.filter(r=>r&&Number.isInteger(r.year)&&hasNumber(r.total)):null;
 const series=explicit?.length?explicit.map(r=>({year:r.year,value:r.total,baseline:!ui.years.includes(r.year)})).sort((a,b)=>a.year-b.year):ui.years.map(year=>({year,value:prefEntry(year).total}));
 const earliest=series[0],p=previous(prefEntry(earliest.year),earliest.year);
 if(hasNumber(p)&&!series.some(r=>r.year===earliest.year-1)&&!explicit?.length)series.unshift({year:earliest.year-1,value:p,baseline:true});
 const max=Math.max(0,...series.filter(e=>hasNumber(e.value)).map(e=>e.value));
 if(!max){empty(container,"県全体の年次データがありません。");return}
 container.replaceChildren();
 series.forEach(({year,value,baseline})=>{
  const el=make(baseline?"div":"button","trend-item"+(year===ui.year?" active":""));
  if(!baseline){el.type="button";el.addEventListener("click",()=>setYear(year));el.setAttribute("aria-pressed",String(year===ui.year));el.setAttribute("aria-label",year+"年 県全体 "+count(value))}
  el.title=year+"年 "+count(value)+(baseline?"（前年比較値）":"");
  const v=make("span","trend-num",formatMan(value)),track=make("span","trend-track"),bar=make("span","trend-bar"),y=make("span","trend-year",String(year)+(baseline?"*":""));
  track.setAttribute("aria-hidden","true");bar.style.height=hasNumber(value)?(100*value/max)+"%":"0%";track.append(bar);el.append(v,track,y);container.append(el);
 });
 put("trend-note","棒の年を選ぶとランキングを更新します。表示は万人（小数第1位まで）で、各棒の説明に正確な人数を表示。"+(series.some(x=>x.baseline)?" *印の年は県全体の比較値のみ（詳細ランキングなし）。":""));
 const summary=ui.raw.latestSummary,summaryBox=$("latest-summary");
 summaryBox.hidden=!(summary&&hasNumber(summary.totalThousands));
 if(!summaryBox.hidden){
  const url=safeLink(summary.page,"公式要約");
  summaryBox.replaceChildren(make("span","summary-label","最新要約・ランキング対象外"),make("span",null,summary.year+"年"),make("strong",null,number(summary.totalThousands)+" 千人"));
  if(url)summaryBox.append(url);
  summaryBox.append(make("small",null,[summary.precision,summary.notes,summary.published&&("公表日："+summary.published)].filter(Boolean).join(" / ")));
 }
}
function renderMonth(entry){
 const container=$("monthly"),months=Array.from({length:12},(_,i)=>(entry.months||[])[i]);
 const available=months.filter(hasNumber);
 put("month-label",ui.city+" / "+ui.year);
 if(!available.length){empty(container,"月別のデータはありません。");put("month-note","");put("peak-month","—");put("peak-value","—");return}
 const max=Math.max(...available);
 const peakMonths=months.map((x,i)=>x===max?i+1:null).filter(Boolean);
 put("peak-month",max===0?"公表値0人":peakMonths.join("・")+"月");put("peak-value",max===0?"最多月なし":count(max));
 const grid=make("div","month-bars");
 months.forEach((m,i)=>{
  const isPeak=max>0&&hasNumber(m)&&m===max;
  const cell=make("div","month-cell"+(isPeak?" peak":""));cell.setAttribute("aria-label",(i+1)+"月 "+count(m));cell.title=(i+1)+"月 "+count(m);
  const value=make("span","month-value",formatMan(m)),track=make("div","month-track"),fill=make("div","month-fill");
  fill.style.height=max>0&&hasNumber(m)?(100*m/max)+"%":"0%";track.setAttribute("aria-hidden","true");track.append(fill);
  const name=make("span","month-name",(i+1)+"月");
  cell.append(value,track,name);grid.append(cell);
 });
 const details=make("details","month-detail"),summary=make("summary","","月ごとの正確な人数を表示（人）");
 const tbl=make("table","month-table");const cap=make("caption","","月別観光入込客数（人）");cap.hidden=true;tbl.append(cap);
 // Two six-month rows keep exact values readable at 320px
 for(let start=0;start<12;start+=6){
  const trH=make("tr"),trD=make("tr");
  for(let i=start;i<start+6;i++){const peak=max>0&&hasNumber(months[i])&&months[i]===max?"peak":"";const th=make("th",peak,(i+1)+"月");th.scope="col";trH.append(th);trD.append(make("td",peak,number(months[i])))}
  tbl.append(trH,trD);
 }
 details.append(summary,tbl);container.replaceChildren(grid,details);
 put("month-note","棒ラベルは万人。最多月は橙色。未公表は「—」。"+(available.length===12?"":" 公表済み "+available.length+" / 12ヶ月。"));
}
function saneList(x){return Array.isArray(x)?x.filter(e=>e&&typeof e.name==="string"&&e.name.trim()):[]}
function renderPurposes(entry){
 const list=$("purposes"),strip=$("purpose-strip"),items=saneList(entry.purposes),sum=items.reduce((s,x)=>s+(hasNumber(x.value)?x.value:0),0);
 const denom=hasNumber(entry.total)&&entry.total>0?entry.total:sum;
 list.replaceChildren();strip.replaceChildren();
 if(!items.length){empty(list,"目的別のデータはありません。");put("purpose-note","");return}
 // Keep the official source's category order and color assignments.
 items.forEach((item,i)=>{
  const color=palettes[i%palettes.length],ratio=validRatio(item.value,denom);
  if(hasNumber(item.value)&&item.value>0&&sum>0){
   const part=make("div","purpose-part");part.style.background=color;part.style.flexBasis=(100*item.value/sum)+"%";part.title=item.name+" "+count(item.value);strip.append(part);
  }
  const row=make("div","purpose-row"),name=make("span","purpose-name"),swatch=make("i");swatch.style.background=color;
  name.append(swatch,document.createTextNode(item.name));
  row.append(name,make("span","purpose-number",number(item.value)),make("span","purpose-percent",ratio===null?"—":percent(ratio*100)));
  list.append(row);
 });
 put("purpose-note",hasNumber(entry.total)&&entry.total!==sum?"公表された目的別値の合計 "+number(sum)+" 人。年間値との差があるため、構成比は年間値基準、帯グラフは公表内訳の比率。":"構成比は年間値を基準とします。集計・四捨五入の影響により100%と一致しない場合があります。");
}
function renderSites(entry){
 const list=$("sites"),items=saneList(entry.sites).sort(byValue);list.replaceChildren();
 if(typeof tourismSiteMap!=="undefined"){
  try{tourismSiteMap.render(ui.city,ui.year,items)}
  catch(err){console.warn("観光地点地図を表示できません",err);$("map-status").textContent="地図表示を利用できません";$("site-map").dataset.mapReady="false"}
 }
 if(!items.length){empty(list,"主要観光地点の公表データなし（掲載基準・欠測等）。");put("top-site","—");put("top-site-value","—");return}
 const known=items.filter(x=>hasNumber(x.value)),max=known.length?known[0].value:0;
 put("top-site",known.length?known[0].name:"—");put("top-site-value",known.length?count(max):"—");
 items.slice(0,10).forEach((item,i)=>{
  const row=make("div","site-row"),track=make("span","site-track"),bar=make("div","site-fill");
  bar.style.width=max>0&&hasNumber(item.value)?(100*item.value/max)+"%":"0%";track.setAttribute("aria-hidden","true");track.append(bar);
  row.append(make("span","site-rank",hasNumber(item.value)?String(i+1).padStart(2,"0"):"—"),make("span","site-name",item.name),make("span","site-count",number(item.value)),track);
  if(typeof tourismSiteMap!=="undefined")row.append(tourismSiteMap.action(ui.city,item.name));list.append(row);
 });
 if(items.length>10){
  const note=make("details","month-detail"),summary=make("summary","","全 "+items.length+" 地点を表示");
  note.append(summary);
  items.slice(10).forEach((x,i)=>{const e=make("div","site-row");e.append(make("span","site-rank",hasNumber(x.value)?String(i+11).padStart(2,"0"):"—"),make("span","site-name",x.name),make("span","site-count",number(x.value)));if(typeof tourismSiteMap!=="undefined")e.append(tourismSiteMap.action(ui.city,x.name));note.append(e)});
  list.append(note);
 }
}
function safeLink(url,text){
 if(typeof url!=="string"||!/^https?:\/\//i.test(url))return null;
 const a=make("a",null,text+" ↗");a.href=url;a.target="_blank";a.rel="noopener";return a;
}
function renderSource(){
 const s=ui.raw.sources?.[String(ui.year)]||{},box=$("source-links");box.replaceChildren();
 const link=safeLink(s.page,"公式調査結果（"+ui.year+"年）"),xlsx=safeLink(s.url,"表データ "+(s.format||""));
 if(link)box.append(link);if(xlsx)box.append(xlsx);
 if(!link&&!xlsx)box.append(document.createTextNode("新潟県観光入込客統計"));
 const notes=[s.asOf&&"基準："+s.asOf,s.fetched&&"取得日："+s.fetched,Array.isArray(s.notes)?s.notes.join("／"):typeof s.notes==="string"?s.notes:""].filter(Boolean);
 put("source-notes",notes.join("。 "));
 put("source-year",ui.year+"年");
}
function render(){
 const city=cityEntry(ui.year,ui.city),pref=prefEntry(ui.year),rows=rankItems(ui.year),rank=rows.find(r=>r.name===ui.city)?.rank;
 const valid=rows.filter(r=>r.rank!==null).length;
 put("hero-year",ui.year+"年 / "+ui.cities.length+"市町村");put("hero-city",ui.city);
 put("rank-number",rank??"—");put("rank-base","集計対象 "+valid+" 市町村");put("annual-value",number(city.total));
 const yoy=deltaText(city,ui.year,ui.city);put("annual-yoy",yoy.label);$("annual-yoy").className=yoy.cls;
 const ratio=validRatio(city.total,pref.total);put("share","県内構成比 "+(ratio===null?"—":percent(ratio*100)));
 put("pref-total",number(pref.total));put("pref-yoy",deltaText(pref,ui.year).label);
 const recordNote=$("record-note");recordNote.hidden=!city.note;recordNote.textContent=city.note||"";put("site-note",city.siteNote||"");
 renderRanking(rows);renderTrend();renderMonth(city);renderPurposes(city);renderSites(city);renderSource();
 const yearIndex=ui.years.indexOf(ui.year);$("year").value=String(yearIndex);$("year").setAttribute("aria-valuetext",ui.year+"年");put("year-value",ui.year+"年");
 $("prev").disabled=yearIndex<=0;$("next").disabled=yearIndex>=ui.years.length-1;$("municipality").value=ui.city;
 $("reset").disabled=ui.city==="新発田市"||!ui.cities.includes("新発田市");
 put("status",ui.year+"年・集計済み");
}
function saveSelectionToURL(){
 try{const url=new URL(location.href);url.searchParams.set("year",String(ui.year));url.searchParams.set("city",ui.city);history.replaceState(null,"",url)}catch{}
}
function setYear(y){if(ui.years.includes(y)&&ui.year!==y){ui.year=y;render();saveSelectionToURL()}}
function setCity(n){if(ui.cities.includes(n)&&ui.city!==n){ui.city=n;render();saveSelectionToURL()}}
async function load(){
 try{
  const res=await fetch("data/tourism.json");if(!res.ok)throw Error("HTTP "+res.status);
  ui.raw=await res.json();if(!ui.raw.data)throw Error("data missing");
  ui.years=[...new Set((ui.raw.years||Object.keys(ui.raw.data)).map(Number))].filter(y=>Number.isInteger(y)&&yearEntry(y).municipalities&&Object.keys(yearEntry(y).municipalities).length).sort((a,b)=>a-b);
  ui.cities=Array.isArray(ui.raw.municipalities)?ui.raw.municipalities.filter(x=>typeof x==="string"):[...new Set(ui.years.flatMap(y=>Object.keys(citiesEntry(y))))];
  if(!ui.years.length||!ui.cities.length)throw Error("empty dataset");
  const params=new URLSearchParams(location.search),requested=Number(params.get("year"));
  ui.year=ui.years.includes(requested)?requested:ui.years[ui.years.length-1];ui.city=ui.cities.includes(params.get("city"))?params.get("city"):ui.cities.includes("新発田市")?"新発田市":ui.cities[0];
  $("year").max=String(ui.years.length-1);$("year").disabled=ui.years.length<=1;
  const ticks=$("ticks");ticks.replaceChildren(...ui.years.map(y=>make("span",null,String(y))));
  $("municipality").replaceChildren(...ui.cities.map(n=>{const el=make("option",null,n);el.value=n;return el}));$("municipality").disabled=false;
  put("coverage",ui.cities.length+" 市町村");$("dashboard").hidden=false;
  render();
  if(typeof tourismSiteMap!=="undefined")tourismSiteMap.load().then(()=>renderSites(cityEntry(ui.year,ui.city)));
  $("year").addEventListener("input",e=>setYear(ui.years[Number(e.target.value)]));
  $("prev").addEventListener("click",()=>setYear(ui.years[ui.years.indexOf(ui.year)-1]));
  $("next").addEventListener("click",()=>setYear(ui.years[ui.years.indexOf(ui.year)+1]));
  $("municipality").addEventListener("change",e=>setCity(e.target.value));
  $("reset").addEventListener("click",()=>setCity("新発田市"));
 }catch(err){
  console.error(err);$("dashboard").hidden=true;$("error").hidden=false;put("error","観光統計データを読み込めませんでした。ページを再読み込みしてください。ローカルでは HTTP サーバー経由で開いてください。");put("status","読込エラー");
 }
}
load();
