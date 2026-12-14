import {setupCatalog} from './catalog-ui.js';
import {initialKinds} from './matching.js';
import {icon,sprite} from './icons.js';
import {kinds,validRadius,distanceTo,formatDistance,contains,visibleAnchor,around} from './geography.js';
import {loadSnapshot,placesIn,dataDate,bundled,cachedRegion,updateRegion,loadLocal,localComplete,cancelLocal,intersectsExtract} from './places.js';
import {map,viewport,locationName,drawMarkers,drawOverview,showPlace,showPosition,goTo,onPick} from './map.js';
import {wideView,loadOverview,overviewGroups} from './overview.js';
import {walkingAlerts} from './alerts.js';

const $=id=>document.getElementById(id);
const all=Object.keys(kinds);
let prefs={};
try{prefs=JSON.parse(localStorage.getItem('bloom-preferences')||'{}')||{}}catch{}
let selected=new Set(Array.isArray(prefs.kinds)?prefs.kinds.filter(k=>all.includes(k)):initialKinds);
let radius=validRadius(prefs.radius),snapshotFailed=false,ready=false,visible=[],listLimit=35;
let requestEpoch=0,loadingLocal=false;
let overviewState='',overviewKey='';
let liveJob=null,liveMessage='',autoTimer=0,toastTimer=0,installEvent=null,chosenId='';
const geo=walkingAlerts({
  settings:()=>({selected,radius}),
  state:(active,msg)=>{$('alert-toggle').setAttribute('aria-checked',String(active));$('alert-state').textContent=msg},
  position:(p,active)=>{showPosition(p,radius,active);if(ready)render()},
  center:goTo,toast,updated:()=>{if(ready)render()},
  liveError:box=>{if(!bundled(box))toast('현재 위치의 최신 후보지를 불러오지 못했어요. 연결 후 다시 조회합니다.')}
});
document.querySelectorAll('i[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{$('toast').hidden=true},5200);
}
window.addEventListener('mapnotice',e=>toast(e.detail));
function save(){try{localStorage.setItem('bloom-preferences',JSON.stringify({kinds:[...selected],radius}))}catch{}}
const syncCatalog=setupCatalog({getSelection:()=>selected,apply:setKinds,dialog});
function setKinds(value){
  selected=new Set(value);liveJob?.controller.abort();liveJob=null;$('refresh').disabled=false;
  map.closePopup();chosenId='';syncCatalog();syncRadius();save();moved();geo.settingsChanged();
}
function syncRadius(){
  $('radius').value=radius;$('radius-value').value=radius;
  $('radius').style.setProperty('--progress',((radius-100)/2900*100)+'%');
}
function setRadius(n){radius=validRadius(n);syncRadius();save();geo.settingsChanged()}
$('radius').oninput=e=>setRadius(Number(e.target.value));
$('radius-value').onchange=e=>setRadius(e.target.value===''?500:Number(e.target.value));
$('radius-value').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('reset').onclick=()=>{
  if(geo.enabled)geo.toggle();
  radius=500;setKinds(initialKinds);
  toast('산·테마파크·경기장과 기본 반경 500 m로 돌아갔어요.');
};
$('alert-toggle').onclick=geo.toggle;$('locate').onclick=geo.locate;
$('zoom-in').onclick=()=>map.zoomIn();$('zoom-out').onclick=()=>map.zoomOut();

function reference(){return {pos:geo.pos||map.getCenter(),label:geo.pos?'내 위치에서':'지도 중심에서'}}
function choose(p,fromList){
  chosenId=p.id;showPlace(p,reference(),fromList);
  if(fromList && matchMedia('(max-width:655px)').matches)$('map-title').scrollIntoView({block:'start'});
  render();
}
onPick(choose);
function drawList(){
  const fragment=document.createDocumentFragment();
  for(const {p,d} of visible.slice(0,listLimit)){
    const b=document.createElement('button');b.type='button';b.className='point '+p.kind+(p.id===chosenId?' chosen':'');
    const image=document.createElement('span');image.className='point-icon';image.innerHTML=sprite(p.kind);b.append(image);
    const title=document.createElement('span');title.className='point-name';
    const name=document.createElement('strong');name.textContent=p.name;
    const kind=document.createElement('small');
    const source=p.report?.facility?'시설명 제보':p.report?'아이콘 제보':'OSM 추정';
    kind.textContent=[...p.kinds.map(id=>kinds[id].name),source].join(' · ');
    title.append(name,kind);b.append(title);
    const distance=document.createElement('span');distance.className='point-distance';distance.textContent=formatDistance(d);b.append(distance);
    b.onclick=()=>choose(p,true);fragment.append(b);
  }
  if(!visible.length){
    const msg=document.createElement('p');msg.className='empty';
    const box=viewport(),wide=wideView(map.getZoom(),box);
    if(!selected.size)msg.textContent='표시할 모종을 선택해 주세요.';
    else if(!ready||loadingLocal||liveJob)msg.textContent='후보지를 불러오고 있어요.';
    else if(wide)msg.textContent=cachedRegion(centerArea(),selected)?'조회한 지도 중심 주변에 선택한 모종의 후보지가 없어요.':'지도 중심을 옮기고 이 지역 다시 찾기를 누르면 중심 주변을 조회해요.';
    else msg.textContent=localComplete(box,selected)||cachedRegion(box,selected)?'이 범위에서 선택한 모종의 후보지를 찾지 못했어요.':'아직 이 지역의 후보지를 확인하지 못했어요. 이 지역 다시 찾기를 눌러 주세요.';
    fragment.append(msg);
  }else if(visible.length>listLimit){
    const more=document.createElement('button');more.className='more';more.textContent='후보지 더 보기 ('+(visible.length-listLimit)+')';
    more.onclick=()=>{listLimit+=35;drawList()};fragment.append(more);
  }
  $('points').replaceChildren(fragment);
}
function zoomToGroup(group){
  map.setView(group.anchor,map.getZoom()+2);
  if(matchMedia('(max-width:655px)').matches)$('map-title').scrollIntoView({block:'nearest'});
}
function renderOverview(box,zoom){
  const key=[...box,zoom,...selected,overviewState,listLimit].join('|');
  if(key===overviewKey)return;
  overviewKey=key;
  const groups=overviewGroups(box,zoom,selected);
  drawOverview(groups,zoomToGroup);
  $('sort').textContent='구역별 후보 수';
  $('count').textContent=groups.reduce((sum,g)=>sum+g.count,0).toLocaleString('ko-KR');
  $('data-state').textContent=!selected.size?'모종 미선택':overviewState==='error'?'국내 요약 조회 실패':overviewState==='ready'?'국내 후보지 · 구역별 집계':'국내 후보지 집계 불러오는 중…';
  const fragment=document.createDocumentFragment();
  for(const group of groups.slice(0,listLimit)){
    const button=document.createElement('button');button.type='button';button.className='point';
    const info=document.createElement('span');info.className='point-name';
    const title=document.createElement('strong');
    title.textContent='후보 '+group.count.toLocaleString('ko-KR')+'곳 · '+group.anchor.lat.toFixed(2)+'°, '+group.anchor.lng.toFixed(2)+'°';
    const types=document.createElement('small');types.textContent=[...group.kinds].map(id=>kinds[id].name).join(' · ');
    const action=document.createElement('span');action.className='point-distance';action.textContent='구역 확대';
    info.append(title,types);button.append(info,action);button.onclick=()=>zoomToGroup(group);fragment.append(button);
  }
  if(!groups.length){
    const msg=document.createElement('p');msg.className='empty';
    msg.textContent=!selected.size?'표시할 모종을 선택해 주세요.':overviewState==='error'?'국내 구역 집계를 불러오지 못했어요. 이 지역 다시 찾기를 눌러 주세요.':overviewState!=='ready'?'국내 후보지를 불러오고 있어요.':'이 화면에 선택한 종류의 국내 후보 구역이 없어요.';
    fragment.append(msg);
  }else if(groups.length>listLimit){
    const more=document.createElement('button');more.className='more';more.textContent='구역 더 보기 ('+(groups.length-listLimit)+')';
    more.onclick=()=>{listLimit+=35;render()};fragment.append(more);
  }
  $('points').replaceChildren(fragment);
}
function useOverview(zoom,box){return wideView(zoom,box)&&intersectsExtract(box)}
function centerArea(){
  const [s,w,n,e]=around(map.getCenter(),2000);
  return [Math.max(-85,s),Math.max(-180,w),Math.min(85,n),Math.min(180,e)];
}
function render(){
  const box=viewport(),zoom=map.getZoom();
  $('place').textContent=locationName();
  if(useOverview(zoom,box)){visible=[];renderOverview(box,zoom);return}
  overviewKey='';
  const ref=reference();
  visible=[];
  for(const p of placesIn(box,selected)){
    const anchor=visibleAnchor(p,box);
    if(anchor)visible.push({p:{...p,anchor},d:distanceTo(ref.pos,p)});
  }
  visible.sort((a,b)=>a.d-b.d);
  $('count').textContent=visible.length.toLocaleString('ko-KR');
  $('sort').textContent=geo.pos?'내 위치 거리순':'지도 중심 거리순';
  drawMarkers(visible);drawList();
  if(wideView(zoom,box)&&selected.size){
    $('data-state').textContent=liveMessage||'해외 광역 · 지도 중심 주변 4 km 폭 조회';
    return;
  }
  $('data-state').textContent=liveMessage||(loadingLocal?'지역 데이터 불러오는 중…':!selected.size?'모종 미선택':cachedRegion(box,selected)?'최신 OSM 조회됨':localComplete(box,selected)?'OSM 기준 '+dataDate().replaceAll('-','.') :!ready?'데이터 준비 중':snapshotFailed?'기본 데이터 연결 실패':'온라인 조회 지역');
}
async function refresh(force=false){
  clearTimeout(autoTimer);
  const epoch=++requestEpoch,view=viewport(),zoom=map.getZoom(),selection=new Set(selected);
  if(!selection.size){liveMessage='';loadingLocal=false;render();return}
  if(useOverview(zoom,view)){
    if(overviewState!=='ready'){
      overviewState='loading';render();
      try{await loadOverview();overviewState='ready'}catch{overviewState='error'}
    }
    if(epoch===requestEpoch){
      render();
      if(force&&overviewState==='ready')toast('국내 구역 집계를 표시했어요. 확대하면 개별 후보와 최신 조회를 이용할 수 있어요.');
    }
    return;
  }
  const wide=wideView(zoom,view),box=wide?centerArea():view;
  if(wide&&!force&&zoom<9)return;
  if(!localComplete(box,selection)){
    loadingLocal=true;render();
    try{await loadLocal(box,selection,'map')}catch{/* Retain available local data and fall back to Overpass. */}
    if(epoch!==requestEpoch)return;
    loadingLocal=false;render();
  }
  if(!force&&(localComplete(box,selection)||cachedRegion(box,selection)))return;
  if(liveJob && contains(liveJob.box,box))return;
  liveJob?.controller.abort();
  const b=map.getBounds().pad(.08);
  const area=wide?box:[Math.max(-85,b.getSouth()),Math.max(-180,b.getWest()),Math.min(85,b.getNorth()),Math.min(180,b.getEast())];
  const job={box:area,controller:new AbortController()};liveJob=job;liveMessage='최신 OSM 조회 중…';$('refresh').disabled=true;render();
  try{await updateRegion(area,job.controller.signal,selection);if(liveJob===job){liveMessage=wide?'지도 중심 주변 4 km 폭 조회됨':'최신 OSM 조회됨';geo.check()}}
  catch{if(liveJob===job){liveMessage=localComplete(box,selection)?'최신 조회 실패 · 기본 데이터 표시':'최신 조회 실패 · 다시 찾기 가능';if(force)toast('최신 데이터 서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.')}}
  finally{if(liveJob===job){liveJob=null;$('refresh').disabled=false;render()}}
}
function moved(){
  requestEpoch++;loadingLocal=false;listLimit=35;
  const box=viewport(),wide=wideView(map.getZoom(),box);
  if(wide||!selected.size)cancelLocal('map');
  if(liveJob && (wide||!contains(liveJob.box,box))){liveJob.controller.abort();liveJob=null;$('refresh').disabled=false}
  liveMessage=liveJob?'최신 OSM 조회 중…':'';render();
  clearTimeout(autoTimer);if(ready)autoTimer=setTimeout(()=>refresh(),240);
}
map.on('moveend resize',moved);
$('refresh').onclick=()=>refresh(true);

function dialog(title,html){
  $('dialog-body').classList.remove('catalog-body');$('dialog-title').textContent=title;$('dialog-body').innerHTML=html;
  if(!$('dialog').open)$('dialog').showModal();
}
$('dialog').setAttribute('aria-labelledby','dialog-title');
$('close-dialog').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{if(e.target===$('dialog')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('dialog').close()}};
$('nav-map').onclick=()=>{map.closePopup();$('map-title').scrollIntoView({block:'nearest'})};
$('sources').onclick=()=>dialog('데이터 출처 및 이용 안내',
  '<p>대한민국 후보지는 <a href="https://download.geofabrik.de/asia/south-korea.html" target="_blank" rel="noopener">Geofabrik</a>의 2026년 11월 27일 OpenStreetMap 추출본을 사용하며, 수족관 후보는 2026년 12월 12일 추출본을 사용해요. 추가한 장소의 데이터는 주변 구역 단위로 받아요. ‘이 지역 다시 찾기’는 선택한 모종의 최신 태그를 Overpass에 조회해요.</p>'+
  '<p>경기장은 탐지 좌표가 있으면 제보 위치, 시설명만 있으면 해당 시설의 대표 위치에 핀을 표시하고 그 지점까지의 거리를 계산해요. 다른 핀은 장소의 대표 위치에 표시해요. 면적이 있는 장소는 경계까지, 다리는 선까지 거리를 계산해요. 구역 안에서는 0 m예요. 국내 상세 지형은 약 4 m 단위로 단순화했어요. 알림 반경은 이 지도의 설정이며, 게임의 탐지 범위와 다를 수 있어요.</p>'+
  '<p>산책을 시작하면 홈 화면·다른 앱·화면 잠금 중에도 국내 후보지를 기기 안에서 확인해요. 알림 창에서 산책을 종료할 수 있어요.</p>'+
  '<p>모종 도감에 피크민 위키의 태그, 공식 획득 조건, 레딧과 국내 커뮤니티의 관찰 사례를 함께 표시했어요. 게임은 다른 장소 데이터도 사용해 같은 식당이나 공원에서도 결과가 달라질 수 있어요. 핀을 누르면 해당 장소에서 일치한 OSM 태그가 표시돼요. 현장에서는 모종 서치의 ‘주변 장소’ 아이콘을 먼저 확인하세요.</p>'+
  '<p>위치 기록은 저장하지 않아요. 온라인 조회 시 지도 영역이나 내 위치 주변 범위가 지도 서비스로 전송돼요. 기기에는 모종 종류와 반경 설정을 저장해요.</p>'+
  '<p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a> · <a href="./data/korea.json" download>기본 후보지 데이터</a> · <a href="./data/expanded/index.json" download>추가 후보지 데이터 색인</a>. 서울 배경 지도는 OpenFreeMap과 OpenMapTiles 데이터를 사용해요.</p>');
syncCatalog();syncRadius();render();
try{await loadSnapshot()}catch{snapshotFailed=true;toast('기본 데이터를 읽지 못해 온라인 조회를 시도합니다.')}
ready=true;moved();geo.check();

function openCoordinates(lat,lng){
  if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=85&&Math.abs(lng)<=180)
    map.setView([lat,lng],16);
}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='show-place')openCoordinates(e.data.lat,e.data.lng)});
const params=new URLSearchParams(location.search);
if(params.has('lat')&&params.has('lng'))openCoordinates(Number(params.get('lat')),Number(params.get('lng')));
