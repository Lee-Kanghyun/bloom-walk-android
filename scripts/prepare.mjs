// Generate the native index from the Android map assets.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {kinds,matchKinds} from '../web/matching.js';
import {placesForElement,makePlace} from '../web/geography.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(root,'web'),assets=path.join(root,'build/assets'),web=path.join(assets,'web');
fs.mkdirSync(assets,{recursive:true});
fs.cpSync(dist,web,{recursive:true});
const readJson=file=>JSON.parse(fs.readFileSync(path.join(dist,'data',file)));
const ids=Object.keys(kinds);
const mask=keys=>keys.reduce((m,k)=>m|(1n<<BigInt(ids.indexOf(k))),0n);
fs.writeFileSync(path.join(assets,'kinds.json'),JSON.stringify(ids.map(id=>[id,kinds[id].name])));
const filename=path.join(assets,'places.db');
if(fs.existsSync(filename))fs.unlinkSync(filename);
const db=new DatabaseSync(filename);
db.exec(`PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
  CREATE TABLE places(id INTEGER PRIMARY KEY, mask INTEGER, name TEXT, lat REAL, lng REAL,
    south REAL, west REAL, north REAL, east REAL, shape TEXT);
  CREATE TABLE cells(cell INTEGER, place INTEGER);
  BEGIN;`);
const place=db.prepare('INSERT INTO places VALUES(?,?,?,?,?,?,?,?,?,?)'),cell=db.prepare('INSERT INTO cells VALUES(?,?)');
let count=0;
function insert(keys,name,lat,lng,b,shape){
  if(!keys.length)return;
  const [s,w,n,e]=b,id=++count;
  place.run(id,mask(keys),name||('이름 없는 '+kinds[keys[0]].label),lat,lng,s,w,n,e,shape);
  // A larger index grid for long rivers keeps each feature in at most four cells.
  let size=.04,level=0;
  while(Math.max(n-s,e-w)>size){size*=4;level++}
  for(let y=Math.floor(s/size);y<=Math.floor(n/size);y++)
    for(let x=Math.floor(w/size);x<=Math.floor(e/size);x++)
      cell.run(level*100000000+y*10000+x,id);
}
function encode(points){
  let lat=0,lon=0,text='';
  function delta(d){let v=d<0?~(d<<1):d<<1;while(v>=32){text+=String.fromCharCode(95+(v&31));v>>>=5}text+=String.fromCharCode(63+v)}
  for(const p of points){const y=Math.round(p.lat*1e5),x=Math.round(p.lon*1e5);delta(y-lat);delta(x-lon);lat=y;lon=x}
  return text;
}
function decode(line){
  const points=[];let i=0,y=0,x=0;
  function delta(){let v=0,shift=0,b;do{b=line.charCodeAt(i++)-63;v|=(b&31)<<shift;shift+=5}while(b>=32);return (v&1)?~(v>>>1):v>>>1}
  while(i<line.length){y+=delta();x+=delta();points.push({lat:y/1e5,lon:x/1e5})}
  return points;
}
function shapeFor(p){return p.paths.map(line=>(p.inner.includes(line)?'i':p.outer.includes(line)?'o':'l')+encode(line)).join('\n')}
const base=new Map();
for(const el of readJson('korea.json').elements)
  for(const p of placesForElement(el))base.set(p.id,p);
for(const [file] of readJson('expanded/index.json').chunks){
  const [dict,rows]=JSON.parse(gunzipSync(fs.readFileSync(path.join(dist,'data/expanded/tiles',file))));
  const matches=dict.map(([tags])=>matchKinds(tags).filter(k=>k!=='stadium'));
  for(const [type,id,sig,name,y,x,box,geometry] of rows){
    const keys=matches[sig],osmType=['node','way','relation'][type],existing=base.get(osmType+'/'+id);
    if(existing){existing.kinds=[...new Set([...existing.kinds,...keys])];continue}
    if(!keys.length)continue;
    const tags=dict[sig][0],bounds=(box||[y,x,y,x]).map(v=>v/1e5);
    let shape='';
    if(type===1){
      const linear=tags.area==='no'||(tags.area!=='yes'&&(tags.highway||tags.railway)&&tags.bridge);
      shape=(linear?'l':'o')+geometry;
    }else if(type===2){
      const members=geometry.map(([ref,inner,line])=>({type:'way',ref,role:inner?'inner':'outer',geometry:decode(line)}));
      shape=shapeFor(makePlace({type:osmType,id,tags,members}));
    }
    insert(keys,name,y/1e5,x/1e5,bounds,shape);
  }
}
for(const p of base.values())insert(p.kinds,p.name,p.lat,p.lng,p.bounds,shapeFor(p));
db.exec('COMMIT; CREATE INDEX cell_lookup ON cells(cell);');
db.close();
console.log('Prepared '+count.toLocaleString()+' distinct candidates and '+ids.length+' kinds');
