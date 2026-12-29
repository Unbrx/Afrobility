(()=>{'use strict';
const $=s=>document.querySelector(s),form=$('#global-search-form'),input=$('#global-query'),scope=$('#global-scope'),sector=$('#global-sector'),year=$('#global-year'),status=$('#global-status'),results=$('#global-results'),reset=$('#global-reset');
if(!form)return;
const labels=new Map([...sector.options].filter(o=>o.value).map(o=>[o.value,o.textContent]));
const getJSON=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Search index unavailable');return r.json()};
const numeric=/^(?:episode\s*#?\s*|#\s*)?(\d{1,2})$/i,limit=10;
let promise=null,version=0,timer=null,expanded=new Set(),last='';
function prepare(episodes,writing,facets){
  const map=new Map(episodes.map(e=>[e.number,e]));
  const ep=episodes.map(e=>{const f=facets.episodes[e.number];if(!f)throw Error('Missing episode facets');return {...e,year:f.year,sectors:f.sectors}});
  const articles=writing.articles.map((a,i)=>{
    const f=facets.writing[a.url];if(!f)throw Error('Missing writing facets');
    const mentions=f.mentions.map(n=>map.get(n)).filter(Boolean);
    const aliases=[...new Set([a.topic,...mentions.flatMap(e=>e.aliases.filter(v=>!/^\d+$/.test(v)))])];
    return {...a,number:1000-i,year:a.date.slice(0,4),sectors:f.sectors,aliases,search:[a.title,a.topic,a.description,...mentions.flatMap(e=>[e.title,...e.aliases.filter(v=>!/^\d+$/.test(v))])].join(' ')};
  });
  return {episodes:ep,articles};
}
function metadata(){return promise||(promise=Promise.all([getJSON('/search-index.json?v=archive-20261229e'),getJSON('/writing-index.json?v=writing-20261229'),getJSON('/assets/global-facets.json?v=20261229')]).then(([e,w,f])=>prepare(e,w,f)).catch(e=>{promise=null;throw e}));}
function getMatches(data,term,s,sec,y,rank){
  const matches=d=>(!sec||d.sectors.includes(sec))&&(!y||d.year===y);
  const exact=term.match(numeric);
  const ep=s==='writing'?[]:(term?rank(data.episodes,term):data.episodes).filter(matches);
  const wr=s==='episodes'?[]:(exact&&Number(exact[1])<=80?data.articles.filter(a=>a.episodes.includes(Number(exact[1]))):term?rank(data.articles,term):data.articles).filter(matches);
  return [ep,wr];
}
function updateOptions(data,s){
  const available=s==='episodes'?data.episodes:s==='writing'?data.articles:[...data.episodes,...data.articles];
  const allowedS=new Set(available.flatMap(d=>d.sectors)),allowedY=new Set(available.map(d=>d.year));
  for(const [control,allowed] of [[sector,allowedS],[year,allowedY]]){
    if(control.value&&!allowed.has(control.value))control.value='';
    for(const option of control.options){const disabled=!!option.value&&!allowed.has(option.value);option.disabled=disabled;option.hidden=disabled;}
  }
}
function elem(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function section(title,kind,items){
  if(!items.length)return;
  const sec=elem('section','global-group'),head=elem('div','global-group-head');
  head.append(elem('h2','',title),elem('span','global-count',`${items.length} result${items.length===1?'':'s'}`));sec.append(head);
  const list=elem('ul','global-list'),max=expanded.has(kind)?items.length:limit;
  for(const item of items.slice(0,max)){
    const li=elem('li','global-card'),meta=elem('div','global-meta');
    meta.append(elem('span','global-type',kind==='episodes'?'Episode':'Writing'),elem('span','global-meta-sep','·'),elem('span','',item.year));
    if(kind==='writing'){meta.append(elem('span','global-meta-sep','·'),elem('span','','Substack subscriber access'));}
    const tags=elem('span','global-tags');
    for(const key of item.sectors){const label=labels.get(key);if(label)tags.append(elem('span','global-tag',label));}
    if(tags.children.length)meta.append(tags);
    const a=elem('a','global-result-title',item.title);
    if(kind==='episodes')a.href='/episode/'+item.slug+'/';
    else{a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';}
    li.append(meta,a);if(kind==='writing'&&item.description)li.append(elem('p','global-description',item.description));list.append(li);
  }
  sec.append(list);
  if(items.length>limit){
    const more=elem('button','global-more',expanded.has(kind)?'Show fewer':`Show all ${items.length}`);
    more.type='button';more.setAttribute('aria-expanded',String(expanded.has(kind)));
    more.addEventListener('click',async()=>{if(expanded.has(kind))expanded.delete(kind);else expanded.add(kind);await render(false);document.querySelector(`[data-group="${kind}"] .global-more`)?.focus({preventScroll:true})});
    sec.dataset.group=kind;sec.append(more);
  }
  results.append(sec);
}
function setURL(q,s,sec,y){const u=new URL(location.href);for(const [k,v] of [['q',q],['scope',s==='all'?'':s],['sector',sec],['year',y]]){if(v)u.searchParams.set(k,v);else u.searchParams.delete(k)}if(u.href!==location.href)history.replaceState(null,'',u.href)}
async function render(resetExpansion=true){
  const current=++version,term=input.value.trim(),s=scope.value;
  results.replaceChildren();status.textContent=term?'Searching…':'Loading archive…';
  try{
    const data=await metadata();if(current!==version)return;
    if(typeof window.afrobilityRank!=='function')throw Error('Ranking unavailable');
    updateOptions(data,s);const sec=sector.value,y=year.value,key=[term,s,sec,y].join('|');
    if(resetExpansion&&key!==last){expanded.clear();last=key}
    setURL(term,s,sec,y);reset.hidden=!(term||s!=='all'||sec||y);
    const [a,b]=getMatches(data,term,s,sec,y,window.afrobilityRank);
    const total=a.length+b.length;
    if(total){const parts=[];if(s!=='writing')parts.push(`${a.length} episode${a.length===1?'':'s'}`);if(s!=='episodes')parts.push(`${b.length} article${b.length===1?'':'s'}`);status.textContent=`${total} ${term||sec||y?'matching':'available'} result${total===1?'':'s'} · ${parts.join(' · ')}`;}
    else status.textContent='No matches. Try another keyword, sector or year, or clear your filters.';
    section('Podcast episodes','episodes',a);section('Writing','writing',b);
  }catch(e){if(current===version){status.textContent='Search is temporarily unavailable. Please try again or browse the archive and Writing.';const retry=elem('button','global-more','Retry search');retry.type='button';retry.addEventListener('click',()=>render());results.append(retry);}}
}
const params=new URLSearchParams(location.search);
input.value=params.get('q')||'';if(['episodes','writing'].includes(params.get('scope')))scope.value=params.get('scope');
if([...sector.options].some(o=>o.value===params.get('sector')))sector.value=params.get('sector');
if([...year.options].some(o=>o.value===params.get('year')))year.value=params.get('year');
form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);render()});
input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>render(),100)});
for(const control of [scope,sector,year])control.addEventListener('change',()=>{clearTimeout(timer);render()});
reset.addEventListener('click',()=>{clearTimeout(timer);input.value='';scope.value='all';sector.value='';year.value='';render();input.focus()});
render();
})();