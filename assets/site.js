(() => {
"use strict";
const $=(el,s)=>el.querySelector(s), $$=(el,s)=>Array.from(el.querySelectorAll(s));
const fmt=t=>{if(!Number.isFinite(t))t=0;t=Math.max(0,Math.floor(t));let h=Math.floor(t/3600), m=Math.floor(t%3600/60),s=t%60;return h?String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
const modal=document.querySelector('#subscribe-modal');
$$ (document,'[data-subscribe]').forEach(b=>b.addEventListener('click',()=>{if(modal&&!modal.open){modal.showModal();let f=modal.querySelector('iframe[data-src]');if(f&&!f.src)f.src=f.dataset.src;}}));
if(modal){modal.querySelector('.close-modal').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});}
const nav=document.querySelector('.nav-items'), mob=document.querySelector('.mobile-toggle');
if(mob)mob.addEventListener('click',()=>{let open=nav.classList.toggle('open');mob.setAttribute('aria-expanded',String(open));});
const search=document.querySelector('.search-wrap'),toggle=document.querySelector('.search-toggle'),query=document.querySelector('.search-input'),list=document.querySelector('.search-results'),info=document.querySelector('.search-info');
const base=new URL(document.body.dataset.root||'./',location.href);let indexPromise=null;
const getIndex=()=>indexPromise||(indexPromise=fetch(new URL('search-index.json',base)).then(r=>{if(!r.ok)throw Error('Search index unavailable');return r.json()}).catch(e=>{indexPromise=null;throw e}));
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const compact=s=>normalize(s).replace(/ /g,'');
const rank=(data,term)=>{const norm=normalize(term),key=compact(term),words=norm.split(' ').filter(Boolean);
if(!words.length)return data.map(d=>({...d,score:0}));
const numberMatch=String(term).trim().match(/^(?:episode\s*#?\s*|#\s*)?(\d{1,2})$/i);
if(numberMatch&&Number(numberMatch[1])<=80)return data.filter(d=>d.number===Number(numberMatch[1])).map(d=>({...d,score:120}));
return data.map(d=>{const title=normalize(d.title),primary=normalize(d.title.split(' - ')[0]),aliases=d.aliases||[],body=String(d.search||'').toLowerCase();let score=0;
if(aliases.some(a=>compact(a)===key))score=110;
else if(primary===norm||primary.replace(/^\d+ /,'')===norm)score=105;
else if(title.includes(norm))score=90;
else if(aliases.some(a=>normalize(a).includes(norm)))score=75;
else if(words.every(w=>title.includes(w)))score=65;
else if(words.every(w=>body.includes(w)||title.includes(w)))score=30;
return {...d,score}}).filter(d=>d.score>0).sort((a,b)=>b.score-a.score||b.number-a.number)};
const archive=document.querySelector('.archive-tools'), cards=$$(document,'.episode[data-number]');
const archiveInput=document.querySelector('#archive-search'),sector=document.querySelector('#archive-sector'),year=document.querySelector('#archive-year'),count=document.querySelector('.archive-count'),reset=document.querySelector('.archive-reset'),status=document.querySelector('.archive-status'),empty=document.querySelector('.no-results');
const cardById=new Map(cards.map(c=>[Number(c.dataset.number),c])), localData=cards.map(c=>({number:Number(c.dataset.number),title:$(c,'h3').textContent,search:$(c,'.excerpt').textContent.toLowerCase()}));
let filterVersion=0, debounce=0, fullIndex=null,lastOrder=cards.map(c=>Number(c.dataset.number)).join();
function setArchiveStatus(message){if(status){status.textContent=message;status.hidden=!message;}}
function renderArchive(data,term,hasFull){let found=(term?rank(data,term):data).filter(d=>{const c=cardById.get(d.number);return c&&(!sector.value||c.dataset.sector.split(' ').includes(sector.value))&&(!year.value||c.dataset.year===year.value)});
const ids=new Set(found.map(d=>d.number));for(const c of cards)c.classList.toggle('hide',!ids.has(Number(c.dataset.number)));
const order=[...found.map(d=>d.number),...cards.map(c=>Number(c.dataset.number)).filter(n=>!ids.has(n))],orderKey=order.join();
if(orderKey!==lastOrder){order.forEach((id,i)=>cardById.get(id).style.order=String(i));lastOrder=orderKey;}
count.textContent=found.length+(found.length===1?' episode':' episodes');if(empty)empty.style.display=found.length||(!hasFull&&term)?'none':'block';reset.hidden=!(term||sector.value||year.value);}
function archiveFilter(){const version=++filterVersion;clearTimeout(debounce);const term=archiveInput.value.trim();
renderArchive(fullIndex||localData,term,!!fullIndex||!term);setArchiveStatus(term&&!fullIndex?'Searching full episode notes…':'');
if(term&&!fullIndex){debounce=setTimeout(async()=>{try{fullIndex=await getIndex();if(version===filterVersion){renderArchive(fullIndex,archiveInput.value.trim(),true);setArchiveStatus('')}}catch{if(version===filterVersion){renderArchive(localData,archiveInput.value.trim(),true);setArchiveStatus('Full notes unavailable; showing title and summary matches.')}}},100);}}
if(archive){archive.hidden=false;archiveInput.addEventListener('input',archiveFilter);sector.addEventListener('change',archiveFilter);year.addEventListener('change',archiveFilter);reset.addEventListener('click',()=>{archiveInput.value='';sector.value='';year.value='';archiveFilter();archiveInput.focus()});archiveInput.addEventListener('focus',()=>getIndex().catch(()=>{}),{once:true});
const params=new URLSearchParams(location.search);if(params.has('q'))archiveInput.value=params.get('q');if(params.has('sector'))sector.value=params.get('sector');if(params.has('year'))year.value=params.get('year');archiveFilter();}
function searchToggle(force){if(archive){if(force===false)return;if(mob){nav.classList.remove('open');mob.setAttribute('aria-expanded','false')}archiveInput.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});archiveInput.focus({preventScroll:true});return;}
const on=force??!search.classList.contains('open');search.classList.toggle('open',on);toggle.setAttribute('aria-expanded',String(on));if(on){query.focus();getIndex().catch(()=>{});}else{query.value='';list.replaceChildren();info.textContent='';}}
if(toggle){toggle.addEventListener('click',()=>searchToggle());document.addEventListener('keydown',e=>{if(e.key==='Escape'&&search.classList.contains('open'))searchToggle(false);});if(!archive)query.addEventListener('input',async()=>{const term=query.value.trim();if(!term){list.replaceChildren();info.textContent='';return;}try{const data=await getIndex();if(query.value.trim()!==term)return;const found=rank(data,term);list.replaceChildren();info.textContent=found.length+' episode'+(found.length===1?'':'s')+' found';const fragment=document.createDocumentFragment();for(const d of found){const li=document.createElement('li'),a=document.createElement('a');a.href=new URL('episode/'+d.slug+'/',base);a.textContent=d.title;li.append(a);fragment.append(li);}list.append(fragment);}catch{info.textContent='Search temporarily unavailable; please try again.';}});}
let active=null;const players=new WeakMap();let openShare=null;
function initPlayer(el){if(players.has(el))return players.get(el);const audio=$(el,'audio'),play=$(el,'.play'),glyph=$(play,'.play-glyph'),slider=$(el,'.timeline'),current=$(el,'.time'),total=$(el,'.duration'),mute=$(el,'.mute'),speed=$(el,'.speed'),panel=$(el,'.share-panel'),error=$(el,'.error-text');let duration=Number(el.dataset.duration)||0,pending=null;slider.max=String(duration||1);total.textContent=fmt(duration);const update=()=>{const t=audio.currentTime||0;current.textContent=fmt(t);slider.value=String(t);slider.style.setProperty('--progress',(duration?Math.min(100,t/duration*100):0)+'%');};function state(){let playing=!audio.paused;play.setAttribute('aria-label',playing?'Pause':'Play');glyph.setAttribute('d',playing?'M11 9h2.8v10H11zm5 0h2.8v10H16z':'M11 8l10 6-10 6z');}function setTime(t){t=Math.max(0,Math.min(t,duration||t));try{audio.currentTime=t;}catch{pending=t;}update();}async function start(seek){if(active&&active!==audio)active.pause();active=audio;if(typeof seek==='number'){pending=seek;setTime(seek);}try{await audio.play();if(pending!==null&&audio.readyState>=1){setTime(pending);pending=null;}}catch(e){if(e?.name==='AbortError'||active!==audio)return;if(error)error.textContent='Playback could not start. Try again or open the episode in your podcast app.';}}
play.addEventListener('click',()=>{if(audio.paused)start();else audio.pause();});
$(el,'.rewind').addEventListener('click',()=>setTime((audio.currentTime||0)-10));$(el,'.forward').addEventListener('click',()=>setTime((audio.currentTime||0)+30));slider.addEventListener('input',()=>{setTime(Number(slider.value));});mute.addEventListener('click',()=>{audio.muted=!audio.muted;mute.setAttribute('aria-label',audio.muted?'Unmute':'Mute');mute.style.opacity=audio.muted?'.5':'1';});const speeds=[1,1.5,2];speed.addEventListener('click',()=>{audio.playbackRate=speeds[(speeds.indexOf(audio.playbackRate)+1)%speeds.length];speed.textContent=audio.playbackRate+'x';});
audio.addEventListener('loadedmetadata',()=>{if(Number.isFinite(audio.duration)){duration=audio.duration;slider.max=String(duration);total.textContent=fmt(duration);}if(pending!==null){setTime(pending);pending=null;}update()});
['timeupdate','seeked','durationchange'].forEach(e=>audio.addEventListener(e,update));['play','pause','ended'].forEach(e=>audio.addEventListener(e,state));audio.addEventListener('play',()=>{if(active&&active!==audio)active.pause();active=audio;if(error)error.textContent='';});audio.addEventListener('error',()=>{if(error)error.textContent='Audio is temporarily unavailable from the podcast host.';state();});
const share=$(el,'.share');share.addEventListener('click',e=>{e.stopPropagation();if(openShare&&openShare.el!==el)openShare.close();let v=panel.classList.toggle('open');share.setAttribute('aria-expanded',String(v));openShare=v?{el,close:()=>{panel.classList.remove('open');share.setAttribute('aria-expanded','false');openShare=null}}:null;});
const shareURL=new URL('episode/'+el.dataset.slug+'/',base).href, title=el.dataset.title;
$$ (panel,'a').forEach(a=>{const p=a.dataset.platform;if(p==='x')a.href='https://twitter.com/intent/tweet?text='+encodeURIComponent(title+' — '+shareURL);if(p==='facebook')a.href='https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareURL);if(p==='linkedin')a.href='https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(shareURL);});
$(panel,'.copy-link').addEventListener('click',async e=>{try{await navigator.clipboard.writeText(shareURL);e.target.textContent='Copied!';}catch{window.prompt('Copy this episode link:',shareURL)}});
$(panel,'.copy-time').addEventListener('click',async e=>{let u=new URL(shareURL);u.searchParams.set('t',Math.floor(audio.currentTime||0));try{await navigator.clipboard.writeText(u.href);e.target.textContent='Copied!'}catch{window.prompt('Copy episode at this time:',u.href)}});
const player={audio,start,el,setTime};players.set(el,player);return player;
}
const playerElements=$$(document,'.player');let primary=null;
if(!archive&&playerElements.length)primary=initPlayer(playerElements[0]);
/* Lazy hydrate only the player the listener interacts with, before the event reaches its control. */
for(const event of ['pointerdown','focusin','click','input','keydown'])document.addEventListener(event,e=>{const p=e.target.closest?.('.player');if(p)initPlayer(p);},true);
document.addEventListener('click',e=>{if(openShare&&!openShare.el.contains(e.target))openShare.close();const a=e.target.closest?.('.timecode');if(a&&primary){e.preventDefault();let t=Number(a.dataset.seconds);if(Number.isFinite(t)){primary.el.scrollIntoView({block:'center',behavior:'smooth'});primary.start(t);}}});
const requestedTime=Number(new URLSearchParams(location.search).get('t'));if(requestedTime>0&&primary)primary.setTime(requestedTime);
const top=document.querySelector('.to-top');if(top){let show=false,ticking=false;addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;const next=scrollY>350;if(next!==show){show=next;top.classList.toggle('show',show)}})},{passive:true});top.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));}
})();
