"use strict";
// Map coordinates supplement the prefectural visitor-count statistics; never infer a site pin.
const tourismSiteMap=(()=>{
 const el=id=>document.getElementById(id);
 const fmt=new Intl.NumberFormat("ja-JP");
 const state={data:null,phase:"loading",map:null,markers:null,byName:new Map(),bounds:null,points:[],current:null,bgFailed:false};
 const create=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const external=(url,text,cls)=>{if(typeof url!=="string"||!/^https?:\/\//i.test(url))return null;const a=create("a",text,cls);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a};
 const searchUrl=(city,site)=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(city+" "+site);
 function location(city,site){
   const r=state.data?.locations?.[city]?.[site];
   // Conservative range check; converter is responsible for validating municipality/source.
   if(!r||typeof r.lat!=="number"||typeof r.lon!=="number"||!Number.isFinite(r.lat)||!Number.isFinite(r.lon)||r.lat<36.3||r.lat>38.8||r.lon<137.3||r.lon>140.2)return null;
   return r;
 }
 function precisionLabel(r){
   const p=String(r.precision||"位置資料の登録点");
   if(p==="exact"||p==="point"||p==="facility")return "施設・地点の登録位置";
   if(p==="representative")return "代表位置（範囲・会場全体ではありません）";
   return p;
 }
 function count(value){return typeof value==="number"&&Number.isFinite(value)?fmt.format(value)+" 人":"公表値なし"}
 function markerPopup(group,city,year){
   const box=create("div",undefined,"tourism-popup");
   group.forEach(({site,r,rank},i)=>{
     if(i)box.append(create("hr"));
     box.append(create("strong",rank+"位 "+site.name),create("p",city+" / "+year+"年： "+count(site.value)),create("p","位置精度： "+precisionLabel(r),"pop-precision"));
     if(typeof r.matchedName==="string"&&r.matchedName.trim()&&r.matchedName!==site.name)box.append(create("p","位置資料の名称： "+r.matchedName,"pop-precision"));
     if(typeof r.note==="string"&&r.note.trim())box.append(create("p",r.note,"pop-note"));
     const source=external(r.sourceUrl,r.source||"位置出典");
     const p=create("p",undefined,"pop-source");p.append(document.createTextNode("位置出典： "));p.append(source||document.createTextNode(r.source||"出典情報なし"));box.append(p);
     const direct=external("https://maps.gsi.go.jp/#16/"+r.lat+"/"+r.lon+"/","地理院地図で確認 ↗");
     if(direct)box.append(direct);
   });
   return box;
 }
 function init(){
   if(state.map)return true;
   if(typeof L==="undefined"){el("site-map").classList.add("map-unavailable");el("site-map").textContent="地図ライブラリを読み込めませんでした。各地点の地図検索をご利用ください。";return false}
   const map=L.map(el("site-map"),{scrollWheelZoom:false,minZoom:6,maxZoom:18,zoomControl:true,attributionControl:true}).setView([37.55,138.9],7);
   map.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener noreferrer">Leaflet</a>');
   const tiles=L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png",{maxZoom:18,attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>'}).addTo(map);
   tiles.on("tileerror",()=>{state.bgFailed=true;el("site-map").dataset.tileError="true";});
   state.markers=L.layerGroup().addTo(map);state.map=map;
   el("map-reset").addEventListener("click",fit);
   if(typeof ResizeObserver!=="undefined"){
     let last="";
     new ResizeObserver(entries=>{
       const box=entries[0]?.contentRect;if(!box)return;
       const key=box.width+":"+box.height;if(last===key||box.width<=0||box.height<=0)return;
       last=key;map.invalidateSize({pan:false});
     }).observe(el("site-map"));
   }
   return true;
 }
 function fit(){
   if(!state.map)return;
   state.map.invalidateSize({pan:false});
   state.map.closePopup();
   if(state.points.length===1)state.map.setView(state.points[0],14,{animate:false});
   else if(state.bounds?.isValid())state.map.fitBounds(state.bounds,{padding:[34,34],maxZoom:14,animate:false});
   else state.map.setView([37.55,138.9],7,{animate:false});
 }
 function renderSources(){
   const div=el("map-sources");div.replaceChildren();
   const p=create("span","位置情報の出典： ");
   div.append(p);
   const data=state.data?.sources;
   if(Array.isArray(data)&&data.length){
     data.forEach((r,i)=>{
       if(i)div.append(document.createTextNode(" · "));
       const title=[r.name,r.license].filter(Boolean).join(" / ");
       const a=external(r.url,title||"公開データ");div.append(a||document.createTextNode(title||"公開データ"));
     });
   }else div.append(document.createTextNode(state.phase==="loading"?"読込中":state.phase==="error"?"位置情報を取得できません":"各ピンの出典をご確認ください"));
   if(state.data?.notes){const details=create("details");details.append(create("summary","位置情報の注意事項"),create("p",String(state.data.notes)));div.append(details)}
 }
 function render(city,year,items){
   state.current={city,year,items};
   const mapEl=el("site-map"),markers=[];
   const available=init();
   const grouped=new Map();
   state.points=[];state.bounds=null;state.byName.clear();
   if(available)state.markers.clearLayers();
   items.forEach((site,i)=>{
     const r=location(city,site.name);if(!r)return;
     const key=r.lat.toFixed(7)+","+r.lon.toFixed(7);
     if(!grouped.has(key))grouped.set(key,[]);
     grouped.get(key).push({site,r,rank:i+1});
     markers.push(site);
   });
   if(available){
     for(const group of grouped.values()){
       const point=[group[0].r.lat,group[0].r.lon],ranks=group.map(g=>g.rank).join("/");
       // Numeric-only labels, generated by the current official ranking.
       const wide=Math.max(28,Math.min(72,12+8*ranks.length));
       const icon=L.divIcon({className:"tourism-marker"+(group.some(g=>g.rank===1)?" top":""),html:ranks,iconSize:[wide,28],iconAnchor:[wide/2,14],popupAnchor:[0,-14]});
       const m=L.marker(point,{icon,title:group.map(g=>g.rank+"位 "+g.site.name).join("・"),alt:group.map(g=>g.site.name).join("・"),keyboard:true,riseOnHover:true}).bindPopup(markerPopup(group,city,year),{maxWidth:290,keepInView:true});
       m.addTo(state.markers);
       for(const {site} of group)state.byName.set(site.name,m);
       state.points.push(point);
     }
     if(state.points.length)state.bounds=L.latLngBounds(state.points);
     fit();
   }
   mapEl.dataset.city=city;mapEl.dataset.year=String(year);mapEl.dataset.siteCount=String(items.length);mapEl.dataset.markerCount=String(available?markers.length:0);
   mapEl.dataset.locationStatus=state.phase;mapEl.dataset.mapReady=String(available);
   const status=el("map-status");
   if(!items.length)status.textContent="この年の主要観光地点は未公表";
   else if(state.phase==="loading")status.textContent="位置データを読み込み中";
   else if(state.phase==="error")status.textContent="位置データを取得できません";
   else if(!available)status.textContent="地図表示を利用できません";
   else status.textContent="位置確認済み "+markers.length+" / "+items.length+" 地点"+(markers.length===0?"（ピンなし）":"");
   el("map-reset").disabled=!available||!markers.length;
   renderSources();
 }
 function focus(site){
   const marker=state.byName.get(site);
   if(!marker||!state.map)return false;
   el("site-map").scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth",block:"center"});
   state.map.setView(marker.getLatLng(),Math.max(state.map.getZoom(),14),{animate:false});
   marker.openPopup();return true;
 }
 function action(city,site){
   if(el("site-map").dataset.mapReady==="true"&&state.byName.has(site)){
     const button=create("button","地図で表示","site-map-action located");button.type="button";button.setAttribute("aria-label",site+"を地図で表示");button.addEventListener("click",()=>focus(site));return button;
   }
   const a=external(searchUrl(city,site),"地図検索 ↗","site-map-action unlocated");
   a.setAttribute("aria-label",site+"の地図検索（位置未確認・外部サイト）");a.title="位置未確認。集計名で外部地図を検索します。";
   return a;
 }
 async function load(){
   try{
     const response=await fetch("data/locations.json");
     if(!response.ok)throw new Error("HTTP "+response.status);
     const data=await response.json();
     if(!data||typeof data.locations!=="object"||Array.isArray(data.locations))throw new Error("Invalid location dataset");
     state.data=data;state.phase="loaded";
   }catch(err){state.phase="error";console.warn("観光地点位置データを読み込めません",err)}
 }
 return {render,action,load};
})();
