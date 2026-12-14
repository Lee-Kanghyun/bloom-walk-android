import {kinds,matchKinds,matchedRules} from './matching.js';
import {stadiumMatchMetres,stadiumReports} from './stadium-reports.js';
export {kinds};
const rad = Math.PI/180;
const earth = 6371008.8;
export function metres(a,b){
  const v=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  return 2*earth*Math.asin(Math.min(1,Math.sqrt(v)));
}
export function formatDistance(d){return d<1000?Math.round(d)+' m':(d/1000).toLocaleString('ko-KR',{maximumFractionDigits:1})+' km'}
function same(a,b){return a.lat===b.lat && a.lon===b.lon}
function connect(paths){
  const rest=paths.filter(line=>line?.length>1).slice();
  const result=[];
  while(rest.length){
    let line=rest.pop().slice();
    while(!same(line[0],line.at(-1))){
      const tail=line.at(-1);
      const i=rest.findIndex(p=>same(p[0],tail)||same(p.at(-1),tail));
      if(i<0)break;
      const part=rest.splice(i,1)[0];
      line=line.concat((same(part[0],tail)?part:part.slice().reverse()).slice(1));
    }
    result.push(line);
  }
  return result;
}
export function makePlace(e){
  const t=e.tags||{};
  const matches=matchKinds(t);
  const pitchReport=t.leisure==='pitch' && stadiumReports.find(r=>r.leisure==='pitch' && r.osmId===e.type+'/'+e.id);
  if(pitchReport)matches.push('stadium');
  const kind=matches[0];
  if(!kind)return null;
  const ways=e.members?.filter(m=>m.type==='way' && m.geometry?.length) || [];
  const outer=e.geometry?.length?[e.geometry]:connect(ways.filter(m=>m.role!=='inner').map(m=>m.geometry));
  const inner=connect(ways.filter(m=>m.role==='inner').map(m=>m.geometry));
  const paths=[...outer,...inner];
  let south=Infinity,north=-Infinity,west=Infinity,east=-Infinity;
  for(const line of paths)for(const p of line){
    south=Math.min(south,p.lat);north=Math.max(north,p.lat);west=Math.min(west,p.lon);east=Math.max(east,p.lon);
  }
  const lat=e.lat??e.center?.lat??(south+north)/2, lng=e.lon??e.center?.lon??(west+east)/2;
  if(!Number.isFinite(lat)||!Number.isFinite(lng))return null;
  const name=t['name:ko']||t.name||t['name:en']||('이름 없는 '+kinds[kind].label);
  const linear=t.area==='no'||(t.area!=='yes'&&(t.highway||t.railway)&&t.bridge);
  const evidence=Object.fromEntries(matches.map(id=>[id,matchedRules(id,t)]));
  if(pitchReport)evidence.stadium=['leisure=pitch · 보조경기장 현장 제보'];
  return {evidence,id:e.type+'/'+e.id,kind,kinds:matches,name,lat,lng,outer:linear?[]:outer,inner,paths,bounds:paths.length?[south,west,north,east]:[lat,lng,lat,lng]};
}
// Both the offline extract and live refresh go through this join before
// the map, list or proximity tracker can see a stadium.
export function placesForElement(element){
  const venue=makePlace(element);
  if(!venue)return [];
  if(!venue.kinds.includes('stadium'))return [venue];
  const otherKinds=venue.kinds.filter(k=>k!=='stadium');
  const places=otherKinds.length?[{...venue,kind:otherKinds[0],kinds:otherKinds}]:[];
  if(element.type!=='node'&&!venue.paths.length)return places;
  for(const report of stadiumReports){
    if(report.osmId!==venue.id)continue;
    const offset=distanceTo(report,venue);
    if(offset>stadiumMatchMetres)continue;
    const {lat,lng}=report;
    places.push({id:'stadium/'+lat+','+lng,osmId:venue.id,name:report.name||venue.name,kind:'stadium',kinds:['stadium'],
      evidence:{stadium:venue.evidence.stadium},report,offset,lat,lng,bounds:[lat,lng,lat,lng],outer:[],inner:[],paths:[]});
  }
  return places;
}
function inside(q,ring){
  if(ring.length<4||!same(ring[0],ring.at(-1)))return false;
  let hit=false;
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i];
    if((a.lat>q.lat)!==(b.lat>q.lat) && q.lng < (b.lon-a.lon)*(q.lat-a.lat)/(b.lat-a.lat)+a.lon) hit=!hit;
  }
  return hit;
}
export function distanceTo(q,p){
  if(!p.paths.length)return metres(q,p);
  if(p.outer.some(r=>inside(q,r))&&!p.inner.some(r=>inside(q,r)))return 0;
  const x=earth*rad*Math.cos(q.lat*rad), y=earth*rad;
  let best=Infinity;
  for(const line of p.paths){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i], ax=(a.lon-q.lng)*x, ay=(a.lat-q.lat)*y, dx=(b.lon-a.lon)*x,dy=(b.lat-a.lat)*y;
      const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
      best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy));
    }
  }
  return Number.isFinite(best)?best:metres(q,p);
}
// Clip segments to the visible rectangle. Large rivers and forests can have a
// representative point far off-screen, or an envelope that overlaps empty land.
export function visibleAnchor(p,box){
  const [south,west,north,east]=box;
  if(!p.paths.length)return {lat:p.lat,lng:p.lng};
  const q={lat:Math.max(south,Math.min(north,p.lat)),lng:Math.max(west,Math.min(east,p.lng))};
  if(p.outer.some(r=>inside(q,r))&&!p.inner.some(r=>inside(q,r)))return q;
  const xScale=Math.cos(q.lat*rad),westX=(west-q.lng)*xScale,eastX=(east-q.lng)*xScale;
  let best=Infinity,point=null;
  for(const line of p.paths){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],ax=(a.lon-q.lng)*xScale,ay=a.lat-q.lat;
      const dx=(b.lon-a.lon)*xScale,dy=b.lat-a.lat;
      let t0=0,t1=1;
      if(dx){const u=(westX-ax)/dx,v=(eastX-ax)/dx;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v))}
      else if(ax<westX||ax>eastX)continue;
      if(dy){const u=(south-a.lat)/dy,v=(north-a.lat)/dy;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v))}
      else if(a.lat<south||a.lat>north)continue;
      if(t0>t1)continue;
      const t=Math.max(t0,Math.min(t1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
      const d=(ax+t*dx)**2+(ay+t*dy)**2;
      if(d<best){best=d;point={lat:a.lat+t*dy,lng:a.lon+t*(b.lon-a.lon)}}
    }
  }
  return point;
}
export function overlaps(a,b){return a[0]<=b[2] && a[2]>=b[0] && a[1]<=b[3] && a[3]>=b[1]}
export function contains(a,b){return a[0]<=b[0] && a[1]<=b[1] && a[2]>=b[2] && a[3]>=b[3]}
export function around(q,m){
  const dy=m/(earth*rad),dx=dy/Math.max(.02,Math.cos(q.lat*rad));
  return [q.lat-dy,q.lng-dx,q.lat+dy,q.lng+dx];
}
export function boxText(box){return box.map(n=>n.toFixed(5)).join(',')}
export function validRadius(n){return Number.isFinite(n)?Math.max(100,Math.min(3000,Math.round(n))):500}
export class EntryTracker {
  active=new Set();
  update(pos,places,selected,radius){
    const hits=[],remain=new Set(),bounds=around(pos,radius+70);
    for(const p of places){
      if(!selected.has(p.kind)||!overlaps(bounds,p.bounds))continue;
      const d=distanceTo(pos,p);
      if(d<=radius||(this.active.has(p.id)&&d<=radius+60)){
        remain.add(p.id);if(!this.active.has(p.id))hits.push({p,d});
      }
    }
    this.active=remain;
    return hits.sort((a,b)=>a.d-b.d);
  }
}

