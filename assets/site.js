(() => {
"use strict";
const $=(el,s)=>el.querySelector(s), $$=(el,s)=>Array.from(el.querySelectorAll(s));
const fmt=t=>{if(!Number.isFinite(t))t=0;t=Math.max(0,Math.floor(t));let h=Math.floor(t/3600), m=Math.floor(t%3600/60),s=t%60;return h?String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
const modal=document.querySelector('#subscribe-modal');
$$ (document,'[data-subscribe]').forEach(b=>b.addEventListener('click',()=>{if(modal&&!modal.open){const heading=modal.querySelector('h3');if(heading)heading.textContent='Listen in your podcast app';const f=modal.querySelector('iframe[data-src]');if(f)f.hidden=true;modal.showModal();}}));
if(modal){modal.querySelector('.close-modal').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});}
const nav=document.querySelector('.nav-items'), mob=document.querySelector('.mobile-toggle');
if(mob)mob.addEventListener('click',()=>{if(search?.classList.contains('open'))searchToggle(false);let open=nav.classList.toggle('open');mob.setAttribute('aria-expanded',String(open));});
const search=document.querySelector('.search-wrap'),toggle=document.querySelector('.search-toggle'),query=document.querySelector('.search-input'),list=document.querySelector('.search-results'),info=document.querySelector('.search-info');
const base=new URL(document.body.dataset.root||'./',location.href);let indexPromise=null;
const getIndex=()=>indexPromise||(indexPromise=fetch(new URL('search-index.json?v=archive-20261229e',base)).then(r=>{if(!r.ok)throw Error('Search index unavailable');return r.json()}).catch(e=>{indexPromise=null;throw e}));
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const compact=s=>normalize(s).replace(/ /g,'');
const synonyms=[
 ['health','healthcare','health care','healthtech','health technology','digital health','medical','medicine','health services'],
 ['insurance','insurtech','insuretech','insurance technology','microinsurance','insurance tech'],
 ['pharmacy','pharmacies','pharma','pharmaceutical','medicines','drugs'],
 ['finance','financial services','fintech','financial technology','fin tech'],
 ['payments','payment','payment processing','payment gateway','payment platform','merchant payments','point of sale','pos','payment infrastructure','mobile money','digital payments','cashless payments'],
 ['remittance','remittances','cross border payments','money transfer','money transfers','international transfers'],
 ['loan','loans','credit','lending','consumer credit','consumer loans','bnpl','buy now pay later'],
 ['banking','bank','banks','digital bank','digital banks','neobank','neobanks','online banking','mobile banking'],
 ['wealthtech','wealth tech','investing','investment','investments','investment platform','savings','brokerage','stock trading','wealth management'],
 ['crypto','cryptocurrency','cryptocurrencies','bitcoin','defi','digital assets','blockchain','decentralized finance'],
 ['transport','transportation','mobility','mobility tech','ride hailing','ride sharing','rideshare','ridesharing','ridehail','motorbike taxi'],
 ['logistics','delivery','last mile','shipping','distribution','supply chain'],
 ['agriculture','agritech','agri tech','agtech','farm','farms','farming','farmers','agribusiness','smallholder','food systems'],
 ['ecommerce','e commerce','online retail','online shopping','marketplace','marketplaces','classifieds','online marketplace'],
 ['retail','retailers','merchant','merchants','informal retail','b2b retail','wholesale','smb','sme','small business','small businesses'],
 ['telecom','telco','telecommunications','telecommunication','mobile network','mobile networks','mobile carrier','network operator','mobile operator'],
 ['internet','internet access','broadband','connectivity','mobile data','digital connectivity'],
 ['education','edtech','ed tech','education technology','school','schools','learning','educational technology','online learning'],
 ['talent','hiring','recruitment','recruiting','staffing','software developers','engineering hiring'],
 ['media','entertainment','streaming','television','pay tv','video on demand','film','cinema','nollywood'],
 ['sports betting','betting','gambling','gaming'],
 ['venture capital','vc','vcs','venture funding','startup funding','startup investment','fundraising','venture investing'],
 ['startup','startups','entrepreneur','entrepreneurs','entrepreneurship','technology ecosystem','tech ecosystem'],
 ['innovation hub','innovation hubs','incubator','incubators','accelerator','accelerators','coworking','co working'],
 ['energy','electricity','solar','solar power','off grid','power access'],
 ['mobile phone','mobile phones','smartphone','smartphones','handset','handsets','phone manufacturer'],
 ['kenya','kenyan'],['nigeria','nigerian'],['ghana','ghanaian'],['egypt','egyptian'],['uganda','ugandan'],['south africa','south african'],['tanzania','tanzanian'],['ethiopia','ethiopian'],['senegal','senegalese'],['rwanda','rwandan'],['morocco','moroccan'],['bangladesh','bangladeshi'],['india','indian']

].map(group=>group.map(normalize));
const synonymMap=new Map();for(const group of synonyms)for(const term of group){const set=synonymMap.get(term)||new Set();for(const x of group)set.add(x);synonymMap.set(term,set)}
const allSynonyms=[...synonymMap.keys()];
const distance=(a,b,limit)=>{if(Math.abs(a.length-b.length)>limit)return limit+1;let prev=Array.from({length:b.length+1},(_,j)=>j),prev2=null;
for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++){let v=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,prev2[j-2]+1);row[j]=v}prev2=prev;prev=row}return prev[b.length]};
const fuzzy=(a,b)=>{if(a.length<4||b.length<4||a.length>80||b.length>80||/^\d+$/.test(a)||/^\d+$/.test(b))return false;const limit=a.length>=8?2:1;return Math.abs(a.length-b.length)<=limit&&distance(a,b,limit)<=limit};
const exactPhrase=(hay,needle)=>hay.includes(' '+needle+' ');
const docCache=new WeakMap();
function searchDoc(d){let v=docCache.get(d);if(v)return v;const title=normalize(d.title),primary=normalize(d.title.split(' - ')[0]).replace(/^\d+ /,''),aliases=(d.aliases||[]).map(normalize),names=[primary,...aliases],keys=names.filter(x=>x&&!/^\d+$/.test(x)).map(compact);
v={title:' '+title+' ',primary,aliases,names,keys,body:' '+normalize(d.search||'')+' '};docCache.set(d,v);return v}
const rank=(data,term)=>{const norm=normalize(term),key=compact(term),rawWords=norm.split(' ').filter(Boolean),meaningful=rawWords.filter(w=>!['the','a','an','of','and','for','in','to','about','on','with'].includes(w)),words=meaningful.length?meaningful:rawWords;
if(!words.length)return data.map(d=>({...d,score:0}));
const numberMatch=String(term).trim().match(/^(?:episode\s*#?\s*|#\s*)?(\d{1,2})$/i);
if(numberMatch&&Number(numberMatch[1])<=80)return data.filter(d=>d.number===Number(numberMatch[1])).map(d=>({...d,score:120}));
// One-hop, curated expansions avoid uncontrolled semantic drift. Prefer longer phrases.
const terms=[];for(let i=0;i<words.length;){let phrase=null;for(let len=Math.min(4,words.length-i);len>1;len--){const test=words.slice(i,i+len).join(' ');if(synonymMap.has(test)){phrase=test;break}}terms.push(phrase||words[i]);i+=phrase?phrase.split(' ').length:1}
const expansions=terms.map(w=>{const exact=synonymMap.get(w);if(exact)return [w,...exact];if(w.length>=5){const similar=allSynonyms.filter(x=>!x.includes(' ')&&fuzzy(w,x));if(similar.length&&similar.every(x=>synonymMap.get(similar[0]).has(x)))return [w,...synonymMap.get(similar[0])]}return [w]});
const directName=data.some(d=>searchDoc(d).keys.includes(key));const results=data.map(d=>{const x=searchDoc(d);let score=0;
if(x.keys.some(a=>a===key))score=110;
else if(x.primary===norm)score=105;
else if(exactPhrase(x.title,norm))score=95;
else if(x.aliases.some(a=>exactPhrase(' '+a+' ',norm)))score=87;
else if(words.every(w=>exactPhrase(x.title,w)))score=82;
else if(!directName&&words.length<=3&&x.keys.some(a=>fuzzy(key,a)))score=80;
else if(words.every(w=>x.title.includes(w)))score=76;
else if(expansions.every(group=>group.some(w=>exactPhrase(x.title,w)||x.aliases.some(a=>a===w))))score=70;
else if(words.every(w=>exactPhrase(x.body,w)||exactPhrase(x.title,w)))score=60;
else if(expansions.every(group=>group.some(w=>exactPhrase(x.body,w)||exactPhrase(x.title,w))))score=expansions.some(group=>group.some(w=>exactPhrase(x.title,w)))?53:40;
else if(words.every(w=>x.body.includes(w)||x.title.includes(w)))score=30;
return {...d,score}}).filter(d=>d.score>0).sort((a,b)=>b.score-a.score||b.number-a.number);const strong=results.some(d=>d.score>=70);return strong?results.filter(d=>d.score>=53):results};
if(document.getElementById('global-search-form')||document.getElementById('writing-controls'))window.afrobilityRank=rank;
const archive=document.querySelector('.archive-tools'), cards=$$(document,'.episode[data-number]');
const archiveInput=document.querySelector('#archive-search'),sector=document.querySelector('#archive-sector'),year=document.querySelector('#archive-year'),count=document.querySelector('.archive-count'),reset=document.querySelector('.archive-reset'),archiveCopy=document.querySelector('.archive-copy'),status=document.querySelector('.archive-status'),empty=document.querySelector('.no-results');
const cardById=new Map(cards.map(c=>[Number(c.dataset.number),c])), localData=cards.map(c=>({number:Number(c.dataset.number),title:$(c,'h3').textContent,search:$(c,'.excerpt').textContent.toLowerCase()}));
let filterVersion=0, debounce=0, fullIndex=null,lastOrder=cards.map(c=>Number(c.dataset.number)).join();
function setArchiveStatus(message){if(status){status.textContent=message;status.hidden=!message;}}
function renderArchive(data,term,hasFull){let found=(term?rank(data,term):data).filter(d=>{const c=cardById.get(d.number);return c&&(!sector.value||c.dataset.sector.split(' ').includes(sector.value))&&(!year.value||c.dataset.year===year.value)});
const ids=new Set(found.map(d=>d.number));for(const c of cards)c.classList.toggle('hide',!ids.has(Number(c.dataset.number)));
const order=[...found.map(d=>d.number),...cards.map(c=>Number(c.dataset.number)).filter(n=>!ids.has(n))],orderKey=order.join();
if(orderKey!==lastOrder){order.forEach((id,i)=>cardById.get(id).style.order=String(i));lastOrder=orderKey;}
count.textContent=found.length+(found.length===1?' episode':' episodes');if(empty)empty.style.display=found.length||(!hasFull&&term)?'none':'block';reset.hidden=!(term||sector.value||year.value);}
function searchURL(canonical=false){const url=new URL(canonical?base.href:location.href);for(const [key,value] of [['q',archiveInput.value.trim()],['sector',sector.value],['year',year.value]]){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);}if(canonical)url.hash='';return url;}
function archiveFilter(){const version=++filterVersion;clearTimeout(debounce);const term=archiveInput.value.trim();const next=searchURL();if(next.href!==location.href)history.replaceState(null,'',next.href);if(archiveCopy){archiveCopy.hidden=!(term||sector.value||year.value);archiveCopy.textContent='Copy search link';}
renderArchive(fullIndex||localData,term,!!fullIndex||!term);setArchiveStatus(term&&!fullIndex?'Searching full episode notes…':'');
if(term&&!fullIndex){debounce=setTimeout(async()=>{try{fullIndex=await getIndex();if(version===filterVersion){renderArchive(fullIndex,archiveInput.value.trim(),true);setArchiveStatus('')}}catch{if(version===filterVersion){renderArchive(localData,archiveInput.value.trim(),true);setArchiveStatus('Full notes unavailable; showing title and summary matches.')}}},100);}}
if(archive){archive.hidden=false;archiveInput.addEventListener('input',archiveFilter);sector.addEventListener('change',archiveFilter);year.addEventListener('change',archiveFilter);reset.addEventListener('click',()=>{archiveInput.value='';sector.value='';year.value='';archiveFilter();archiveInput.focus()});archiveInput.addEventListener('focus',()=>getIndex().catch(()=>{}),{once:true});if(archiveCopy)archiveCopy.addEventListener('click',async()=>{const url=searchURL(true).href;try{await navigator.clipboard.writeText(url);archiveCopy.textContent='Copied!';}catch{window.prompt('Copy this archive search:',url)}});
const params=new URLSearchParams(location.search);if(params.has('q'))archiveInput.value=params.get('q');if(params.has('sector'))sector.value=params.get('sector');if(params.has('year'))year.value=params.get('year');archiveFilter();}
function searchToggle(force){if(archive){if(force===false)return;if(mob){nav.classList.remove('open');mob.setAttribute('aria-expanded','false')}archiveInput.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});archiveInput.focus({preventScroll:true});return;}
const on=force??!search.classList.contains('open');if(on&&mob&&getComputedStyle(mob).display!=='none'){nav.classList.remove('open');mob.setAttribute('aria-expanded','false');}search.classList.toggle('open',on);toggle.setAttribute('aria-expanded',String(on));if(on){query.focus();getIndex().catch(()=>{});}else{query.value='';list.replaceChildren();info.textContent='';}}
if(toggle){toggle.addEventListener('click',()=>searchToggle());document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(search.classList.contains('open')){searchToggle(false);(mob&&getComputedStyle(mob).display!=='none'?mob:toggle).focus();}else if(nav?.classList.contains('open')){nav.classList.remove('open');mob?.setAttribute('aria-expanded','false');mob?.focus();}}});if(!archive)query.addEventListener('input',async()=>{const term=query.value.trim();if(!term){list.replaceChildren();info.textContent='';return;}try{const data=await getIndex();if(query.value.trim()!==term)return;const found=rank(data,term);list.replaceChildren();info.textContent=found.length+' episode'+(found.length===1?'':'s')+' found';const fragment=document.createDocumentFragment();for(const d of found){const li=document.createElement('li'),a=document.createElement('a');a.href=new URL('episode/'+d.slug+'/',base);a.textContent=d.title;li.append(a);fragment.append(li);}list.append(fragment);}catch{info.textContent='Search temporarily unavailable; please try again.';}});}
if(!toggle&&mob)document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav?.classList.contains('open')){nav.classList.remove('open');mob.setAttribute('aria-expanded','false');mob.focus();}});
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
const cite=$(panel,'.copy-citation');if(cite)cite.addEventListener('click',async e=>{const t=Math.floor(audio.currentTime||0);await copyCitation(t,el,e.currentTarget);});

const player={audio,start,el,setTime};players.set(el,player);return player;
}
function citationText(t,el,chapter=''){const url=new URL('episode/'+el.dataset.slug+'/',base);if(t>0)url.searchParams.set('t',String(t));const date=document.querySelector('.episode-heading .meta time')?.getAttribute('datetime')||el.dataset.published||'';const published=date?' ('+date+')':'';const where=t>0?' ['+fmt(t)+(chapter?' — '+chapter:'')+']':'';return 'Ogunsanwo, O., & Makanju, B.'+published+'. '+el.dataset.title+'. Afrobility: Africa Tech and Business.'+where+' '+url.href;}
async function copyCitation(t,el,button,chapter=''){const value=citationText(t,el,chapter);try{await navigator.clipboard.writeText(value);const old=button.textContent;button.textContent='Copied!';setTimeout(()=>{button.textContent=old},1800)}catch{window.prompt('Copy this citation:',value);}}
const playerElements=$$(document,'.player');let primary=null;
if(!archive&&playerElements.length)primary=initPlayer(playerElements[0]);
/* Lazy hydrate only the player the listener interacts with, before the event reaches its control. */
for(const event of ['pointerdown','focusin','click','input','keydown'])document.addEventListener(event,e=>{const p=e.target.closest?.('.player');if(p)initPlayer(p);},true);
document.addEventListener('click',e=>{if(openShare&&!openShare.el.contains(e.target))openShare.close();const cite=e.target.closest?.('[data-cite-seconds]');if(cite&&primary){e.preventDefault();const t=Number(cite.dataset.citeSeconds);if(Number.isFinite(t))copyCitation(t,primary.el,cite,cite.dataset.citeChapter||'');return;}const a=e.target.closest?.('.timecode');if(a&&primary){e.preventDefault();let t=Number(a.dataset.seconds);if(Number.isFinite(t)){primary.el.scrollIntoView({block:'center',behavior:'smooth'});primary.start(t);}}});
const requestedTime=Number(new URLSearchParams(location.search).get('t'));if(requestedTime>0&&primary)primary.setTime(requestedTime);
const top=document.querySelector('.to-top');if(top){let show=false,ticking=false;addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;const next=scrollY>350;if(next!==show){show=next;top.classList.toggle('show',show)}})},{passive:true});top.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));}
})();
