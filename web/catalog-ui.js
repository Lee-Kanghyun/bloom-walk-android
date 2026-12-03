import {kinds,describeRules} from './matching.js';
import {conditions} from './conditions.js';
import {sprite,icon} from './icons.js';

const $=id=>document.getElementById(id);
const entries=Object.entries(kinds);
const groups=new Map();
for(const entry of entries){
  const group=entry[1].group;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(entry);
}
function node(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function button(label,fn,cls){
  const b=node('button',cls,label);b.type='button';b.onclick=fn;return b;
}
function searchBox(label){
  const input=node('input','catalog-search');input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);
  return input;
}
function links(parent,items=[]){
  const wrap=node('div','evidence-links');
  for(const [label,url] of items){
    const a=node('a',null,label);a.href=url;a.target='_blank';a.rel='noopener';wrap.append(a);
  }
  if(wrap.childElementCount)parent.append(wrap);
}
function categoryIcon(id){
  const span=node('span','point-icon '+id);span.innerHTML=sprite(id);return span;
}
function findMatch(query,values){
  return values.filter(Boolean).join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}

export function setupCatalog({getSelection,apply,dialog}){
  const filters=$('filters');
  function selectedChip(id){
    const name=kinds[id].name;
    const chip=button('',()=>{
      const remaining=new Set(getSelection());
      remaining.delete(id);
      const index=Array.from(filters.children).indexOf(chip);
      apply(remaining);
      const next=filters.querySelectorAll('button');
      (next[index]||next[index-1]||$('choose-kinds')).focus({preventScroll:true});
    },'selected-kind '+id);
    chip.setAttribute('aria-label',name+' 선택 해제');
    chip.innerHTML=sprite(id);
    chip.append(node('span',null,name));
    chip.insertAdjacentHTML('beforeend',icon('x'));
    return chip;
  }
  function chooser(){
    dialog('지도에 표시할 모종','');
    const root=$('dialog-body');root.classList.add('catalog-body');
    const draft=new Set(getSelection()),input=searchBox('모종 이름이나 데코 검색');
    const toolbar=node('div','catalog-tools'),controls=node('div','catalog-controls'),results=node('div','catalog-results');
    const applyBtn=button('',()=>{apply(draft);$('dialog').close()},'apply-selection');
    controls.append(button('전체 선택',()=>{for(const [id] of entries)draft.add(id);draw()},'text-action'),button('모두 해제',()=>{draft.clear();draw()},'text-action'));
    toolbar.append(input,controls);root.append(toolbar,results,applyBtn);
    function draw(){
      results.replaceChildren();applyBtn.textContent='선택 적용 · '+draft.size+'종';
      for(const [group,items] of groups){
        const list=items.filter(([,k])=>findMatch(input.value,[k.name,k.decor,k.group,k.label,k.note]));
        if(!list.length)continue;
        results.append(node('h3','catalog-group',group));
        const grid=node('div','choose-grid');
        for(const [id,k] of list){
          const b=button('',()=>{if(draft.has(id))draft.delete(id);else draft.add(id);b.setAttribute('aria-pressed',String(draft.has(id)));applyBtn.textContent='선택 적용 · '+draft.size+'종'},'choose-kind');
          b.setAttribute('aria-pressed',String(draft.has(id)));b.setAttribute('aria-label',k.name);
          b.append(categoryIcon(id),node('span','kind-label',k.name));grid.append(b);
        }
        results.append(grid);
      }
      if(!results.childElementCount)results.append(node('p','empty','검색 결과가 없어요.'));
    }
    input.oninput=draw;draw();
  }
  $('choose-kinds').onclick=chooser;
  $('map-legend').onclick=chooser;
  $('nav-guide').onclick=()=>{
    dialog('모종 도감','');
    const root=$('dialog-body');root.classList.add('catalog-body');
    const input=searchBox('모종·데코·획득 조건 검색');
    const bar=node('div','catalog-tools'),tabs=node('div','catalog-controls'),results=node('div','catalog-results');
    const placeRows=entries;
    const tabButtons=new Map();let tab='places';
    for(const [key,label] of [['places','장소 '+placeRows.length+'종'],['special','날씨·레어']]){
      const b=button(label,()=>{tab=key;draw()},'guide-tab');tabButtons.set(key,b);tabs.append(b);
    }
    bar.append(input,tabs);root.append(bar,results);
    function detail(title,summary,note,urls,id,rules){
      const item=node('details','guide-detail'),heading=node('summary','guide-heading');
      if(id)heading.append(categoryIcon(id));
      const names=node('span','guide-names');
      names.append(node('b',null,title));if(summary)names.append(node('small',null,summary));heading.append(names);
      item.append(heading);
      const body=node('div','guide-description');body.append(node('p',null,note));
      if(rules?.length){const list=node('div','rule-list');rules.forEach(r=>list.append(node('code',null,r)));body.append(list)}
      links(body,urls);
      item.append(body);results.append(item);
    }
    function draw(){
      for(const [k,b] of tabButtons)b.setAttribute('aria-pressed',String(k===tab));
      results.replaceChildren();
      if(tab==='places'){
        for(const [id,k] of placeRows){
          const rules=describeRules(k);
          if(findMatch(input.value,[k.name,k.label,k.decor,k.note,k.group,...rules]))
            detail(k.name,k.decor,k.note,k.links,id,rules);
        }
      }else{
        for(const c of conditions)if(findMatch(input.value,[c.name,c.group,c.condition]))
          detail(c.name,c.group,c.condition,c.links);
      }
      if(!results.childElementCount)results.append(node('p','empty','이 분류에서 일치하는 모종이 없어요.'));
      results.scrollTop=0;
    }
    input.oninput=draw;draw();
  };
  return ()=>{
    const selected=getSelection();
    filters.replaceChildren(...Array.from(selected,selectedChip));
    if(!selected.size)filters.append(node('p','no-selection','선택한 모종이 없어요.'));
    $('choose-count').textContent=selected.size+' / '+entries.length+'종';
    const legend=$('map-legend');legend.replaceChildren();
    for(const key of [...selected].slice(0,3)){
      const el=node('span',key);el.append(node('b'),document.createTextNode(kinds[key].name));legend.append(el);
    }
    if(selected.size>3)legend.append(node('span',null,'+'+(selected.size-3)));
    if(!selected.size)legend.append(node('span',null,'모종 선택'));
  };
}

