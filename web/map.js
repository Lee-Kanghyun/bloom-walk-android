import {sprite} from './icons.js';
import {kinds,formatDistance,distanceTo} from './geography.js';

const start=[37.552,126.990];
const localBounds=L.latLngBounds([[37.37015718405751,126.650390625],[37.718590325588146,127.265625]]);
const osmCredit='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const localCredit='<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · '+osmCredit;
export const map=L.map('map',{zoomControl:false,minZoom:3,maxZoom:19,zoomSnap:1,worldCopyJump:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1}).setView(start,13);
map.attributionControl.setPrefix(false);
const seoul=L.imageOverlay('./data/seoul-base.webp',localBounds,{attribution:localCredit,pane:'tilePane',zIndex:0,interactive:false});
const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:osmCredit,maxZoom:19,noWrap:true,keepBuffer:1});
let useLocal=false,failedLocal=false;
function basemap(){
  const local=!failedLocal&&map.getZoom()>=11&&map.getZoom()<=13&&localBounds.contains(map.getBounds());
  const fallback=!failedLocal&&localBounds.intersects(map.getBounds());
  if(fallback && !map.hasLayer(seoul))seoul.addTo(map);
  if(!fallback && map.hasLayer(seoul))seoul.remove();
  if(local)tiles.remove();
  else if(!map.hasLayer(tiles))tiles.addTo(map);
  useLocal=local;
}
seoul.on('error',()=>{failedLocal=true;basemap()});
let tileReport=0;
tiles.on('tileerror',()=>{if(Date.now()-tileReport>60000){tileReport=Date.now();window.dispatchEvent(new CustomEvent('mapnotice',{detail:'배경 지도를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'}))}});
basemap();map.on('moveend resize',basemap);
new ResizeObserver(()=>map.invalidateSize({animate:false,pan:true})).observe(document.getElementById('map'));
const objects=L.layerGroup().addTo(map);
const tracking=L.layerGroup().addTo(map);
const detail=L.layerGroup().addTo(map);
const colors={mountain:'#488054',theme:'#c96b50',stadium:'#8368ac'};
let selected=null, selectHandler=()=>{};
export function onPick(fn){selectHandler=fn}
export function viewport(){
  const b=map.getBounds();return [b.getSouth(),b.getWest(),b.getNorth(),b.getEast()];
}
export function locationName(){
  if(map.getCenter().distanceTo(L.latLng(start))<1000)return '서울 중심';
  if(useLocal)return '서울 일대';
  const p=map.getCenter();return p.lat.toFixed(3)+'°, '+p.lng.toFixed(3)+'°';
}
function markerIcon(p,count){
  const node=document.createElement('div');
  node.className='map-pin '+p.kind+(p.id===selected?' selected':'');
  node.innerHTML=sprite(p.kind)+(count>1?'<b>'+count+'</b>':'');
  return L.divIcon({className:'marker-holder',html:node,iconSize:[34,38],iconAnchor:[17,36],popupAnchor:[0,-32]});
}
export function drawMarkers(items){
  objects.clearLayers();
  const cells=new Map(),zoom=map.getZoom();
  for(const item of items){
    const p=item.p;
    const pt=map.project(p.anchor,zoom);
    const key=zoom>=17?p.id:Math.floor(pt.x/43)+','+Math.floor(pt.y/43);
    const group=cells.get(key);
    if(group){group.push(p)}else cells.set(key,[p]);
  }
  for(const group of cells.values()){
    const p=group.find(o=>o.id===selected)||group[0];
    const title=group.length>1?p.name+' 외 '+(group.length-1)+'곳':p.name;
    const m=L.marker(p.anchor,{icon:markerIcon(p,group.length),title,alt:title,keyboard:true});
    m.on('click',()=>{if(group.length>1){map.setView(p.anchor,Math.min(17,zoom+2))}else selectHandler(p,false)});
    objects.addLayer(m);
  }
}
export function drawOverview(groups,onZoom){
  objects.clearLayers();
  for(const group of groups){
    const badge=document.createElement('span');
    badge.className='area-count';
    badge.textContent=group.count.toLocaleString('ko-KR');
    const title='후보 '+badge.textContent+'곳 · 구역 확대';
    const marker=L.marker(group.anchor,{title,alt:title,icon:L.divIcon({
      className:'marker-holder',html:badge,iconSize:[60,34],iconAnchor:[30,17]
    })});
    marker.on('click',()=>onZoom(group));objects.addLayer(marker);
  }
}
function row(tag,value,parent){const n=document.createElement(tag);n.textContent=value;parent.append(n);return n}
export function showPlace(p,ref,fromList){
  map.closePopup();selected=p.id;detail.clearLayers();
  if(fromList){map.setView(p.anchor,Math.max(map.getZoom(),15),{animate:false})}
  if(p.paths.length){
    for(const path of p.paths){
      L.polyline(path.map(c=>[c.lat,c.lon]),{color:colors[p.kind]||'#427246',weight:3,interactive:false}).addTo(detail);
    }
  }
  const box=document.createElement('div');
  row('strong',p.name,box);
  row('small',p.kinds.map(k=>kinds[k].name).join(' · ')+(p.report?.facility?' · 시설명 제보':p.report?' · 아이콘 제보 지점':' · OSM 추정 후보'),box);
  row('small',ref.label+' '+formatDistance(distanceTo(ref.pos,p)),box);
  for(const kind of p.kinds){
    if(p.evidence?.[kind]?.length)row('small',kinds[kind].name+' 판정 근거 · '+p.evidence[kind].join(', '),box);
    row('p',kinds[kind].note,box);
  }
  if(p.report){
    const source=row('a',(p.report.date?p.report.date+' · ':'')+'커뮤니티 제보 원문',box);
    source.href=p.report.url;source.target='_blank';source.rel='noopener';
    if(p.report.note)row('small',p.report.note,box);
    row('small',p.report.facility?'시설 대표 위치 기준':p.lat+'°, '+p.lng+'° · OSM 경기장까지 '+formatDistance(p.offset),box);
  }
  const link=row('a','OpenStreetMap에서 보기',box);
  link.href='https://www.openstreetmap.org/'+(p.osmId||p.id);link.target='_blank';link.rel='noopener';
  L.popup({offset:[0,-24],autoPan:true,maxHeight:200}).setLatLng(p.anchor).setContent(box).openOn(map);
  selected=p.id;
}
map.on('popupclose',()=>{selected=null;detail.clearLayers()});
export function showPosition(pos,radius,alerts){
  tracking.clearLayers();if(!pos)return;
  if(alerts)L.circle(pos,{radius,interactive:false,color:'#497c9c',fillColor:'#72a9bc',fillOpacity:.10,opacity:.75,dashArray:'5 5',weight:2}).addTo(tracking);
  L.circleMarker(pos,{radius:7,color:'#fff',weight:3,fillColor:'#247fa1',fillOpacity:1}).bindTooltip('내 위치').addTo(tracking);
}
export function goTo(pos){map.setView(pos,Math.max(14,map.getZoom()),{animate:false})}

