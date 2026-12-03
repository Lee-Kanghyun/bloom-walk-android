import {placesForElement,overlaps,contains} from './geography.js';
import {initialKinds,osmOnly,overpassQuery} from './matching.js';
import {loadExpanded} from './data/expanded/loader.js';

const base=new Map(),local=new Map(),pendingLocal=new Map(),live=[];
let snapshotDate='',bounds,coverage=[];
export async function loadSnapshot(){
  const response=await fetch('./data/korea.json');
  if(!response.ok)throw Error('snapshot');
  const data=await response.json();
  for(const element of data.elements){
    for(const p of placesForElement(element))base.set(p.id,p);
  }
  bounds=data.bounds;coverage=data.coverage||[];snapshotDate=data.date.slice(0,10);
}
function inExtract(lat,lng){
  let hit=false;
  for(let i=1;i<coverage.length;i++){
    const [x1,y1]=coverage[i-1],[x2,y2]=coverage[i];
    if((y1>lat)!==(y2>lat) && lng<(x2-x1)*(lat-y1)/(y2-y1)+x1)hit=!hit;
  }
  return hit;
}
export function bundled(box){
  if(!bounds||!contains(bounds,box))return false;
  const [s,w,n,e]=box;
  return inExtract(s,w)&&inExtract(s,e)&&inExtract(n,w)&&inExtract(n,e)
    && !coverage.some(([x,y])=>x>w&&x<e&&y>s&&y<n);
}
export function dataDate(){return snapshotDate}
export function intersectsExtract(box){return overlaps(bounds||[32.36076,124.3188,38.64966,132.3386],box)}
const expandedKinds=selection=>osmOnly(selection).filter(k=>!initialKinds.includes(k));
function covers(area,box,ids){return area&&contains(area.box,box)&&ids.every(k=>area.kinds.has(k))}
export function localComplete(box,selection){
  if(!osmOnly(selection).length)return true;
  if(!bundled(box))return false;
  const ids=expandedKinds(selection);
  return !ids.length||[...local.values()].some(area=>area.complete&&covers(area,box,ids));
}
export function cancelLocal(channel){
  pendingLocal.get(channel)?.controller.abort();
  pendingLocal.delete(channel);
}
export async function loadLocal(box,selection,channel){
  const ids=expandedKinds(selection);
  const previous=local.get(channel);
  if(!ids.length||!bounds||!overlaps(box,bounds)||(previous?.complete&&covers(previous,box,ids)))return;
  const running=pendingLocal.get(channel);
  if(covers(running,box,ids))return running.promise;
  const hw=(box[3]-box[1])*.12,hh=(box[2]-box[0])*.12;
  cancelLocal(channel);
  const area={box:[box[0]-hh,box[1]-hw,box[2]+hh,box[3]+hw],kinds:new Set(ids),controller:new AbortController()};
  pendingLocal.set(channel,area);
  area.promise=(async()=>{
    try{
      const elements=await loadExpanded(area.box,area.kinds,area.controller.signal);
      if(pendingLocal.get(channel)!==area)return;
      area.places=elements.flatMap(placesForElement);
      area.complete=true;local.set(channel,area);
    }catch(error){
      if(pendingLocal.get(channel)===area&&Array.isArray(error.partial)){
        area.places=error.partial.flatMap(placesForElement);
        area.complete=false;local.set(channel,area);
      }
      throw error;
    }finally{if(pendingLocal.get(channel)===area)pendingLocal.delete(channel)}
  })();
  return area.promise;
}
export function placesIn(box,selection){
  if(!selection.size)return [];
  const found=new Map();
  function add(p){
    if(!overlaps(box,p.bounds))return;
    const ids=p.kinds.filter(k=>selection.has(k));
    if(ids.length){
      const merged=[...new Set([...(found.get(p.id)?.kinds||[]),...ids])];
      found.set(p.id,{...p,evidence:{...found.get(p.id)?.evidence,...p.evidence},kind:merged[0],kinds:merged});
    }
  }
  for(const p of base.values())add(p);
  for(const area of local.values())if(overlaps(area.box,box))for(const p of area.places)add(p);
  for(const area of live){
    if(!overlaps(area.box,box))continue;
    for(const [key,p] of found){
      if(!contains(area.box,p.bounds))continue;
      const keep=p.kinds.filter(k=>!area.kinds.has(k));
      if(keep.length)found.set(key,{...p,kind:keep[0],kinds:keep});else found.delete(key);
    }
    for(const p of area.places){
      if(!overlaps(box,p.bounds))continue;
      const fresh=p.kinds.filter(k=>selection.has(k)&&area.kinds.has(k));
      if(!fresh.length)continue;
      const remaining=found.get(p.id)?.kinds||[];
      const ids=[...new Set([...fresh,...remaining])];
      found.set(p.id,{...p,evidence:{...found.get(p.id)?.evidence,...p.evidence},kind:ids[0],kinds:ids});
    }
  }
  return [...found.values()];
}
export function cachedRegion(box,selection){
  const ids=osmOnly(selection);
  return ids.length>0&&live.findLast(a=>Date.now()-a.at<10*60*1000 && covers(a,box,ids));
}
export async function updateRegion(box,signal,selection){
  const query=overpassQuery(box,selection);
  const kinds=new Set(osmOnly(selection));
  function record(places){
    const area={box,kinds,places,at:Date.now()};
    live.push(area);if(live.length>12)live.shift();
    return area;
  }
  if(!query)return record([]);
  const endpoints=['https://overpass.private.coffee/api/interpreter'];
  if(contains([20,100,50,145],box))endpoints.unshift('https://ovp.dresel.systems/api-as/interpreter');
  const params=new URLSearchParams({data:query});
  for(const endpoint of endpoints){
    const controller=new AbortController();
    const abort=()=>controller.abort();
    if(signal.aborted)throw new DOMException('Aborted','AbortError');
    signal.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,27000);
    try{
      const post=params.toString().length>5700;
      const response=await fetch(post?endpoint:endpoint+'?'+params,{method:post?'POST':'GET',body:post?params:undefined,signal:controller.signal});
      if(!response.ok)throw Error('overpass '+response.status);
      const result=await response.json();
      if(!Array.isArray(result.elements)||result.remark)throw Error('incomplete response');
      if(signal.aborted)throw new DOMException('Aborted','AbortError');
      const places=result.elements.flatMap(placesForElement).filter(p=>!p.report||contains(box,p.bounds));
      return record(places);
    }catch(err){if(signal.aborted)throw err}
    finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
  }
  throw Error('unavailable');
}

