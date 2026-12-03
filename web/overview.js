import {readGzipJSON} from './data/expanded/loader.js';

let data,pending;
export function loadOverview(){
  if(!pending)pending=readGzipJSON(new URL('./data/overview.json.gz',import.meta.url))
    .then(result=>{data=result}).catch(error=>{pending=null;throw error});
  return pending;
}
export function wideView(zoom,box){
  return zoom<11||zoom<=12&&(box[3]-box[1]>.7||box[2]-box[0]>.55);
}
export function overviewGroups(box,zoom,selected,index=data){
  if(!index||!selected.size)return [];
  const {scale,signatures,rows}=index;
  const matches=signatures.map(keys=>keys.filter(k=>selected.has(k)));
  const step=Math.max(1,Math.round(scale*360*72/(256*2**zoom)));
  const groups=new Map();
  for(const row of rows){
    const [y,x]=row;
    const lat=(y+.5)/scale,lng=(x+.5)/scale;
    if(lat<box[0]||lat>box[2]||lng<box[1]||lng>box[3])continue;
    let count=0;
    const key=Math.floor(y/step)+','+Math.floor(x/step);
    let group=groups.get(key);
    for(let i=2;i<row.length;i+=2){
      const kinds=matches[row[i]];
      if(!kinds.length)continue;
      if(!group){
        group={count:0,kinds:new Set(),anchor:{lat,lng},largest:0};
        groups.set(key,group);
      }
      count+=row[i+1];
      for(const kind of kinds)group.kinds.add(kind);
    }
    if(count){
      group.count+=count;
      if(count>group.largest){group.largest=count;group.anchor={lat,lng}}
    }
  }
  return [...groups.values()].sort((a,b)=>b.count-a.count);
}
