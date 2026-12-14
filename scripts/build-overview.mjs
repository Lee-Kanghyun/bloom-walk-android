// Rebuild after updating the Korea extract, catalog rules or stadium reports.
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {placesForElement} from '../web/geography.js';
import {matchKinds} from '../web/matching.js';

const data=new URL('../web/data/',import.meta.url);
const read=path=>readFileSync(new URL(path,data));
const base=JSON.parse(read('korea.json'));
const {chunks}=JSON.parse(read('expanded/index.json'));
const basePlaces=new Map();
for(const element of base.elements){
  for(const p of placesForElement(element))basePlaces.set(p.id,p);
}
const cells=new Map(),signatures=[],signatureIds=new Map(),scale=40;
function add(lat,lng,kinds){
  if(!kinds.length)return;
  const signature=[...new Set(kinds)].sort().join(',');
  if(!signatureIds.has(signature)){
    signatureIds.set(signature,signatures.length);
    signatures.push(signature.split(','));
  }
  const y=Math.floor(lat*scale),x=Math.floor(lng*scale),key=y+','+x;
  if(!cells.has(key))cells.set(key,{y,x,counts:new Map()});
  const counts=cells.get(key).counts,id=signatureIds.get(signature);
  counts.set(id,(counts.get(id)||0)+1);
}
for(const [filename] of chunks){
  const [dictionary,rows]=JSON.parse(gunzipSync(read('expanded/tiles/'+filename)));
  const matches=dictionary.map(([tags])=>matchKinds(tags).filter(k=>k!=='stadium'));
  for(const [type,id,signature,,y,x] of rows){
    const key=['node','way','relation'][type]+'/'+id;
    const existing=basePlaces.get(key);
    if(existing)existing.kinds=[...new Set([...existing.kinds,...matches[signature]])];
    else add(y/100000,x/100000,matches[signature]);
  }
}
for(const p of basePlaces.values())add(p.lat,p.lng,p.kinds);
const rows=[...cells.values()].sort((a,b)=>a.y-b.y||a.x-b.x)
  .map(({y,x,counts})=>[y,x,...[...counts].flat()]);
const output=gzipSync(JSON.stringify({scale,signatures,rows}),{level:9});
writeFileSync(new URL('overview.json.gz',data),output);
console.log(rows.length+' cells, '+output.length+' bytes');
