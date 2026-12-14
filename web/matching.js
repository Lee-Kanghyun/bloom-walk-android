import {kinds as ordinary} from './catalog.js';
import {stadiumReports} from './stadium-reports.js';
export {ordinary as kinds};

const entries=Object.entries(ordinary);
export const initialKinds=['mountain','theme','stadium'];
function matchingValues(raw,allowed){
  if(!raw)return [];
  return raw.split(';').map(v=>v.trim()).filter(v=>v&&(allowed.includes(v)||allowed.includes('*')));
}
function matches(rule,tags){
  return Object.entries(rule).every(([key,allowed])=>matchingValues(tags[key],allowed).length>0);
}
export function matchedRules(id,tags){
  const rules=ordinary[id]?.rules||[];
  return rules.filter(rule=>matches(rule,tags)).map(rule=>Object.entries(rule)
    .map(([key,allowed])=>key+'='+matchingValues(tags[key],allowed).join(';')).join(' + '));
}
export function matchKinds(tags){
  return entries.filter(([,k])=>k.rules.some(rule=>matches(rule,tags))).map(([id])=>id);
}
export function osmOnly(selection){return [...selection].filter(id=>ordinary[id])}
function filterQL([key,values]){
  if(values.includes('*'))return '['+JSON.stringify(key)+']';
  const tokens=values.map(value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const pattern='(^|;)[[:space:]]*('+tokens.join('|')+')[[:space:]]*(;|$)';
  return '['+JSON.stringify(key)+'~'+JSON.stringify(pattern)+']';
}
// Combine simple alternatives on the same tag into one query. Multi-tag clauses
// stay together so e.g. cuisine and venue type can be required on the same object.
function selectors(list,bbox,area=''){
  const simple=new Map(),multi=new Set();
  for(const info of list)for(const rule of info.rules){
    const fields=Object.entries(rule);
    if(fields.length===1){
      const [key,values]=fields[0];if(!simple.has(key))simple.set(key,new Set());
      for(const v of values)simple.get(key).add(v);
    }else multi.add(fields.map(filterQL).join(''));
  }
  const clauses=[...multi,...[...simple].map(([key,values])=>filterQL([key,[...values]]))];
  return clauses.map(tags=>'nwr'+tags+area+'('+bbox+');').join('');
}
export function overpassQuery(box,selection){
  const b=box.map(n=>n.toFixed(5)).join(',');
  const selected=osmOnly(selection).filter(id=>id!=='stadium').map(id=>ordinary[id]);
  let clauses=selectors(selected,b);
  if(selection.has('stadium')){
    const venues=new Map(stadiumReports.filter(({lat,lng})=>
      lat>=box[0]&&lat<=box[2]&&lng>=box[1]&&lng<=box[3]).map(report=>[report.osmId,report.leisure||'stadium']));
    for(const [venue,leisure] of venues){
      const [type,id]=venue.split('/');
      clauses+=type+'('+id+')["leisure"="'+leisure+'"];';
    }
  }
  return clauses?'[out:json][timeout:22];('+clauses+');out geom;':null;
}
export function describeRules(info){
  return info.rules.map(rule=>Object.entries(rule).map(([key,values])=>key+'='+values.join(' / ')).join(' + '));
}

