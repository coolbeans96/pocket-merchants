'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const UN='Unclear',WAIT=300;
let DATE='',D=[],ALL=[],cats=[],centres={},places=new Map(),shown=60,open=new Set(),openRows=new Set();
const S={q:'',area:'',food:'',src:'',near:null,focus:null,view:'list'};
const PIN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21.5S5 15 5 9.6a7 7 0 0 1 14 0C19 15 12 21.5 12 21.5Z"/><circle cx="12" cy="9.6" r="2.4" fill="currentColor"/></svg>';
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g,'');
const words=s=>clean(s).split(/[^a-z0-9]+/).filter(Boolean);
const one=(n,a,b)=>n.toLocaleString('en-GB')+' '+(n===1?a:b);

/* Search ------------------------------------------------------------------ */
/* Words that people write in more than one way in area names */
const SHORT={kampong:'kg',kampung:'kg',jalan:'jln',tanjong:'tg',tanjung:'tg',sg:'sungai',spg:'simpang'};
const placeKey=s=>words(s).map(w=>SHORT[w]||w).join('');
const ALIAS={bsb:'Bandar Seri Begawan',bandar:'Bandar Seri Begawan',kb:'Kuala Belait'};
function findPlace(){
  if(!S.q.trim())return S.area?places.get(placeKey(S.area)):null;
  const k=placeKey(S.q),p=places.get(k)||places.get(placeKey(ALIAS[k]||''))||places.get('kg'+k)||places.get('jln'+k);
  if(p)return p;
  if(k.length<4)return null;
  const near=[...places].filter(([x,v])=>v.area&&x.startsWith(k));
  return near.length===1?near[0][1]:null;
}
/* A field matches when it has the text starting at a word (spaces and punctuation ignored), or anywhere for 4+ letters */
function score(w,q){
  for(let i=0;i<w.length;i++)if(w.slice(i).join('').startsWith(q))return i?3:4;
  return q.length>3&&w.join('').includes(q)?2:0;
}
/* Sets m._s (how well it matches) and m._b (the branches that match) */
function hit(m,q,qs,place){
  const all=m.b||[],s=Math.max(score(m._n,q),...m._t.map(w=>Math.min(1,score(w,q))));
  if(s){m._b=all;return s}
  let b=all.filter(b=>place&&place.has(b)||b._w.some(w=>score(w,q)));
  if(!b.length&&qs.length>1){
    const starts=(ws,t)=>ws.some(w=>w.some(x=>x.startsWith(t))),own=[m._n,...m._t];
    if(qs.every(t=>starts(own,t))){m._b=all;return 1}
    b=all.filter(b=>qs.every(t=>starts(own,t)||starts(b._w,t)));
  }
  m._b=b;return b.length?1:0;
}
function match(skip){
  const qs=words(S.q),q=qs.join(''),place=q?findPlace():null;
  if(S.q.trim()&&!q)return[];
  return D.filter(m=>{
    m._s=0;m._b=m.b||[];
    if(q&&!(m._s=hit(m,q,qs,place)))return false;
    if(skip!=='area'&&S.area){if(!(m.a||[]).includes(S.area))return false;m._b=m._b.filter(b=>b._a.includes(S.area));if(!m._b.length)return false}
    return(skip==='food'||!S.food||m.f===S.food)&&(!S.src||m.s===S.src)});
}
const km=(a,b)=>Math.hypot((a.x-b.x)*110.9,(a.y-b.y)*110.6);
const dist=d=>d<1?Math.max(10,Math.round(d*100)*10)+' m':d.toFixed(1)+' km';
const nearest=m=>S.near?Math.min(...m._b.filter(b=>b.x).map(b=>km(b,S.near)),Infinity):Infinity;

/* List -------------------------------------------------------------------- */
const catName=c=>c===UN?'Unclear category':c;
const areaText=m=>{const a=m.a;if(!a)return m.z?'No open branch found':m.b?'Area unknown':'No fixed location found';return a.length>4?a.slice(0,3).join(', ')+' and '+(a.length-3)+' more areas':a.join(', ')};
const hasPin=m=>(m.b||[]).some(b=>b.x);
function row(m,isOpen,showCat,first,inMap){
  const d=nearest(m),nt=[m.f,m.t].filter(Boolean).join('. ');
  return `<li class="m${isOpen?' on':''}"><button class="open" type="button" data-m="${m._i}" aria-expanded="${!!isOpen}"><span class="top"><span class="nm">${esc(m.n)}</span>${d<Infinity?`<span class="km">${dist(d)}</span>`:''}</span>${showCat?`<span class="ar">${esc(catName(m.c))}</span>`:''}<span class="ar">${esc(areaText(m))}</span>${nt?`<span class="nt">${esc(nt)}</span>`:''}${m.w?`<span class="wn">${esc(m.w)}</span>`:''}</button>${hasPin(m)&&!inMap?`<button class="pin" type="button" data-show="${m._i}" aria-label="Show ${esc(m.n)} on map" title="Show on map">${PIN}</button>`:''}${isOpen?detail(m,first,inMap):''}</li>`;
}
function detail(m,first,inMap){
  const bs=(m.b||[]).map((b,i)=>({...b,i}));
  if(S.near)bs.sort((a,b)=>(a.x?km(a,S.near):1e9)-(b.x?km(b,S.near):1e9));
  if(first!=null)bs.sort((a,b)=>(b.i===first)-(a.i===first));
  const li=bs.map(b=>{const at=[b.b,b.a].filter(x=>x&&x!==b.n).join(', ');
    return `<li><strong>${esc(b.n)}</strong>${at?`<span>${esc(at)}</span>`:''}${b.k?'<span class="ok">Confirmed in the Pocket app</span>':''}${b.p?'<span>Approximate pin: marks the building, not the shop</span>':''}${b.h?'<span>May be a home. Contact them before you visit</span>':''}${b.o?'':'<span>Location not recently checked</span>'}<div class="go">${/^https:\/\//.test(b.u||'')?`<a href="${esc(b.u)}" target="_blank" rel="noopener noreferrer">${b.x&&!b.p?'Open':'Search'} Google Maps<span class="sr"> for ${esc(m.n+', '+b.n)}</span></a>`:''}${b.x?`<button type="button" data-near="${m._i},${b.i}">Near here<span class="sr">: sort by distance from ${esc(m.n+', '+b.n)}</span></button>`:''}</div></li>`}).join('');
  const none=`<p>${m.z?'No open branch found.':'No fixed location found. It may sell online, from home or at events.'} Check the Pocket app before you go.</p>`;
  const show=!inMap&&hasPin(m)?`<div class="go"><button type="button" data-show="${m._i}">Show on map</button></div>`:'';
  return `<div class="det">${bs.length?`<p>Branches found online. Check the Pocket app before you go.</p>${show}<ul class="br">${li}</ul>`:none}${m.c===UN?'':`<p class="hint">How the category was decided: ${esc(m.s)}</p>`}</div>`;
}
const filtered=()=>S.q.trim()||S.area||S.food||S.src;
let res=[];
function draw(){
  const f=filtered(),g=[];
  if(S.area){const n=match('area').filter(m=>!m.a).length;if(n)g.push(one(n,'more merchant has','more merchants have')+' no known area, so '+(n===1?'it is':'they are')+' not included.')}
  if(S.food){const n=match('food').filter(m=>!m.f&&/^(Rest|Cafes)/.test(m.c)).length;if(n)g.push(one(n,'more restaurant or cafe has','more restaurants and cafes have')+' no food type listed.')}
  res=match();
  $('count').textContent=S.near?one(res.length,'merchant','merchants')+', nearest to '+S.near.label:f?one(res.length,'merchant matches','merchants match'):one(res.length,'merchant accepts','merchants accept')+' Pocket';
  $('gaps').innerHTML=g.map(t=>`<p class="hint">${t}</p>`).join('');
  $('clear').hidden=!(f||S.near);
  const n=[S.area,S.food,S.src,S.near&&!S.near.me].filter(Boolean).length;$('fBtn').textContent=n?`Filters (${n})`:'Filters';
  $('nearBtn').setAttribute('aria-pressed',!!S.near?.me);
  if(!res.length)$('listPane').innerHTML=`<div class="empty"><h2>Not in this list</h2><p>Nothing here matches${S.q.trim()?` "${esc(S.q.trim())}"`:' those filters'}. The list is dated ${esc(DATE)}, so check the Pocket app to be sure.</p></div>`;
  else if(S.near){
    const a=res.map(m=>[nearest(m),m]).filter(x=>x[0]<Infinity).sort((x,y)=>x[0]-y[0]),miss=res.length-a.length;
    $('listPane').innerHTML=`${a.length?`<ul class="rows">${a.slice(0,shown).map(x=>row(x[1],openRows.has(x[1]._i),true)).join('')}</ul>`:''}${a.length>shown?'<button class="plain more" id="moreBtn" type="button">Show more</button>':''}${miss?`<p class="hint">${one(miss,'merchant has','merchants have')} no exact location, so no distance can be shown.</p>`:''}`;
  }else{
    $('listPane').innerHTML=cats.map((c,i)=>{const r=res.filter(m=>m.c===c);if(!r.length)return'';
      const o=f?!open.has('x'+i):open.has(i);if(S.q)r.sort((a,b)=>b._s-a._s);
      return `<section class="cat"><h2><button type="button" data-c="${i}" aria-expanded="${o}"><i class="chev"></i><span>${esc(catName(c))}</span><b>${r.length}</b></button></h2>${o?`<ul class="rows">${r.map(m=>row(m,openRows.has(m._i))).join('')}</ul>`:''}</section>`}).join('');
  }
}

/* Map --------------------------------------------------------------------- */
let map=null,rest,hot,meMark=null,sel=null,stale=true,hotPins=[],target=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mapVisible=()=>$('mapbox').clientWidth>0;
const icon=(cls,html='')=>L.divIcon({className:'dot '+cls,html:`<i>${html}</i>`,iconSize:[44,44]});
function startMap(){
  if(map||!window.L||!L.markerClusterGroup||!mapVisible())return;
  const touch=matchMedia('(pointer:coarse)').matches;
  /* On touch screens one finger scrolls the page and two fingers move the map */
  map=L.map('map',{zoomControl:false,dragging:!touch,maxZoom:19,minZoom:8,zoomAnimation:!calm,fadeAnimation:!calm,markerZoomAnimation:!calm,tap:false});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  for(const p of ['rest','hot','me'])map.createPane(p);
  let good=0,bad=0;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'})
    .on('tileload',()=>{good++;$('tileNote').hidden=true}).on('tileerror',()=>{if(++bad>2&&!good)$('tileNote').hidden=false}).addTo(map);
  const group=(pane,cls)=>L.markerClusterGroup({clusterPane:pane,maxClusterRadius:44,showCoverageOnHover:false,animate:!calm,spiderLegPolylineOptions:{weight:1.5,color:'#7f95c4',opacity:.9},
    iconCreateFunction:c=>{const n=c.getChildCount();return icon(`many ${cls} ${n<10?'d1':n<50?'d2':'d3'}`,n)}}).addTo(map)
    .on('clusterclick',e=>{const ps=e.layer.getAllChildMarkers().map(k=>k.p),b=e.layer.getBounds();if(b.getNorthWest().distanceTo(b.getSouthEast())<60)pickMany(ps)})
    .on('click',e=>pickOne(e.layer.p));
  rest=group('rest','');hot=group('hot','hot');
  for(const p of ALL){p.k=L.marker([p.b.y,p.b.x],{title:p.m.n+', '+p.b.n+(p.b.p?' (approximate)':''),icon:icon('')});p.k.p=p}
  map.fitBounds(bounds(ALL),{animate:false});
  /* The hint is for people who drag with one finger. Once two fingers are used, it never returns */
  if(touch){let t,learned=false;const h=$('twoFingers');
    $('map').addEventListener('touchstart',e=>{if(e.touches.length>1){learned=true;h.classList.remove('show')}},{passive:true});
    $('map').addEventListener('touchmove',e=>{if(learned)return;const s=e.touches.length===1;h.classList.toggle('show',s);clearTimeout(t);if(s)t=setTimeout(()=>h.classList.remove('show'),900)},{passive:true})}
}
const bounds=l=>L.latLngBounds(l.map(p=>p.b?[p.b.y,p.b.x]:[p.y,p.x]));
function fit(l,animate=false){
  if(!l.length)return;
  const b=bounds(l),o={animate};
  if(b.getNorthEast().equals(b.getSouthWest()))map.setView(b.getCenter(),17,o);
  else map.fitBounds(b,{...o,paddingTopLeft:[64,50],paddingBottomRight:[34,34],maxZoom:17});
}
/* Decide what the search means for the map: pins to highlight, where to look, what to say */
function plan(){
  const f=filtered(),list=S.focus?[S.focus]:res;
  const br=m=>S.focus?m.b||[]:m._b,pins=[],off=[],lost=list.filter(m=>!br(m).length).length;
  for(const m of list)for(const b of br(m))b.x?pins.push(b._p):off.push(b);
  const who=new Set(pins.map(p=>p.m)).size,place=S.focus?null:findPlace();
  if(!S.focus&&!f){
    const extra=`${one(pins.length,'pin','pins')} for ${one(who,'merchant','merchants')}. ${one(D.length-who,'merchant has','merchants have')} no pin.`;
    return{pins:[],look:ALL,say:extra};
  }
  if(!list.length)return{pins:[],look:null,say:'No matches to show.'};
  if(place){
    const inside=pins.filter(p=>place.has(p.b)),out=off.filter(b=>place.has(b)).length,ms=new Set(inside.map(p=>p.m)).size;
    if(inside.length)return{pins,look:inside,say:`${place.name}: ${one(inside.length,'pin','pins')} for ${one(ms,'merchant','merchants')}.`+(out?` ${one(out,'branch has','branches have')} no exact location.`:'')};
    return{pins,look:pins.length?pins:null,say:`${place.name}: Exact location unknown.`};
  }
  const name=list.length===1?list[0].n:'';
  if(!pins.length){
    if(!off.length)return{pins,look:null,say:(name?name+': ':'')+'No fixed location found.'};
    const areas=new Set(off.flatMap(b=>b._a)),look=ALL.filter(p=>p.b._a.some(a=>areas.has(a)));
    return{pins,look:look.length?look:null,say:(name?name+(areas.size?' is in '+[...areas].join(', '):'')+'. ':'')+'Exact location unknown.'};
  }
  if(name)return{pins,look:pins,say:!off.length?`${name}: ${pins.length===1?'1 branch, shown on the map':pins.length+' branches, all with pins'}.`:`${name}: ${one(pins.length,'branch has a pin','branches have pins')}, ${off.length} ${off.length===1?'does':'do'} not.`};
  return{pins,look:pins,say:`${one(pins.length,'pin','pins')} for ${one(who,'merchant','merchants')}.`+(off.length?` ${one(off.length,'branch has','branches have')} no pin.`:'')+(lost?` ${one(lost,'merchant has','merchants have')} no fixed location found.`:'')};
}
function drawMap(){
  const p=plan();$('mapNote').textContent=p.say;
  startMap();
  if(!map){stale=true;if(!window.L)$('tileNote').hidden=false;return}
  if(!mapVisible()){stale=true;return}
  stale=false;map.invalidateSize({animate:false});
  deselect();rest.clearLayers();hot.clearLayers();
  hotPins=p.pins;const on=new Set(hotPins);
  target=S.near&&!S.focus?[...(hotPins.length?hotPins:ALL)].sort((a,b)=>km(a.b,S.near)-km(b.b,S.near)).slice(0,20).concat(S.near):p.look;
  if(target)fit(target);
  $('map').classList.toggle('faded',on.size>0);
  for(const x of ALL){const h=on.has(x);x.k.options.pane=h?'hot':'rest';x.k.setIcon(icon(h?'hot':''));}
  rest.addLayers(ALL.filter(x=>!on.has(x)).map(x=>x.k));hot.addLayers(hotPins.map(x=>x.k));
  meMark?.remove();meMark=null;
  if(S.near)meMark=L.marker([S.near.y,S.near.x],{pane:'me',interactive:false,keyboard:false,icon:L.divIcon({className:'me',html:'<i></i>',iconSize:[26,26]})}).addTo(map);
  if(hotPins.length===1)mark(hotPins[0]);
}
function deselect(){if(sel){sel.k.unbindTooltip();sel.k.setIcon(icon(hotPins.includes(sel)?'hot':''));sel=null}}
function mark(p){deselect();sel=p;p.k.setIcon(icon('hot'));p.k.bindTooltip(esc(p.m.n),{permanent:true,direction:'top',offset:[0,-12]}).openTooltip()}
function pickOne(p){mark(p);$('pick').innerHTML=`<ul class="rows">${row(p.m,true,true,p.i,true)}</ul>`}
function pickMany(ps){const ms=[...new Set(ps.map(p=>p.m))];if(ms.length===1)return pickOne(ps[0]);$('pick').innerHTML=`<h2>${ms.length} merchants here</h2><ul class="rows">${ms.map(m=>row(m,false,true,null,true)).join('')}</ul>`}
$('zi').onclick=()=>map?.zoomIn();$('zo').onclick=()=>map?.zoomOut();$('zr').onclick=()=>map&&fit(ALL,!calm);
new ResizeObserver(()=>{if(!D.length||!mapVisible())return;if(stale)drawMap();else map?.invalidateSize({animate:false})}).observe($('mapbox'));

/* Header picture: every pin as a light, title over the sea ----------------- */
function lights(){const el=$('lights'),w=el.clientWidth,h=el.clientHeight;if(!w||!ALL.length)return;const x0=114.17,y1=5.045,edge=Math.max(17,(w-1240)/2+17),k=Math.min((w-34)/.95,(h-18)/.5),left=w-edge-.95*k,top=9;
  const X=x=>((x-x0)*k+left).toFixed(1),Y=y=>((y1-y)*k+top).toFixed(1);el.setAttribute('viewBox',`0 0 ${w} ${h}`);
  el.innerHTML=`<path d="${LAND.map(r=>'M'+r.map(([x,y])=>X(x)+' '+Y(y)).join('L')+'Z').join('')}" fill="#103a94"/>`+ALL.map(p=>`<circle cx="${X(p.b.x)}" cy="${Y(p.b.y)}" r="1.7" fill="#eaf3ff" fill-opacity=".8"/>`).join('')}
new ResizeObserver(lights).observe($('lights'));

/* Controls ---------------------------------------------------------------- */
let listY=0;
const barBox=()=>document.querySelector('.bar');
const mainTop=()=>document.querySelector('main').getBoundingClientRect().top+scrollY-barBox().offsetHeight;
const top0=()=>{const t=mainTop();if(scrollY>t)scrollTo(0,t)};
function view(v){
  if(v===S.view)return;
  const y=scrollY;S.view=v;document.body.dataset.view=v;$('vList').setAttribute('aria-pressed',v==='list');$('vMap').setAttribute('aria-pressed',v==='map');
  if(v==='map'){listY=y;scrollTo(0,Math.max(0,mainTop()));if(stale)drawMap()}
  else scrollTo(0,listY);
}
function change(){
  clearTimeout(timer);S.focus=null;$('pick').innerHTML='';listY=0;
  open=new Set([...open].filter(x=>typeof x==='number'));openRows.clear();shown=60;draw();drawMap();top0();
}
const toggle=(b,p,o)=>{$(p).hidden=!o;$(b).setAttribute('aria-expanded',o)};
function filtersOpen(o){if(o)$('nearBox').hidden=true;toggle('fBtn','filters',o);if(o)scrollTo(0,$('filters').getBoundingClientRect().top+scrollY-barBox().offsetHeight)}
$('rulesBtn').onclick=()=>toggle('rulesBtn','rules',$('rules').hidden);
$('rulesClose').onclick=()=>{toggle('rulesBtn','rules',false);$('rulesBtn').focus()};
$('fBtn').onclick=()=>filtersOpen($('filters').hidden);
$('fDone').onclick=()=>{filtersOpen(false);top0();$('fBtn').focus({preventScroll:true})};
$('vList').onclick=()=>view('list');$('vMap').onclick=()=>view('map');
let timer=0;
$('q').oninput=e=>{S.q=e.target.value;$('qx').hidden=!S.q;clearTimeout(timer);timer=setTimeout(change,S.q?WAIT:0)};
$('q').onkeydown=e=>{if(e.key==='Enter'){change();e.target.blur()}};
$('qx').onclick=()=>{S.q='';sync();change();$('q').focus({preventScroll:true})};
$('fArea').onchange=e=>{S.area=e.target.value;change()};
$('fSrc').onchange=e=>{S.src=e.target.value;change()};
const nearArea=v=>{S.near=centres[v]?{x:centres[v].x,y:centres[v].y,label:v}:null;sync();change()};
$('fNear').onchange=e=>nearArea(e.target.value);
$('nArea').onchange=e=>{if(e.target.value){$('nearBox').hidden=true;nearArea(e.target.value)}};
$('foods').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.food=S.food===b.dataset.f?'':b.dataset.f;sync();change()};
$('clear').onclick=()=>{Object.assign(S,{q:'',area:'',food:'',src:'',near:null});sync();change()};
function sync(){$('q').value=S.q;$('qx').hidden=!S.q;$('fArea').value=S.area;$('fSrc').value=S.src;const s=$('fNear');[...s.options].forEach(o=>o.dataset.shop&&o.remove());
  if(S.near&&!centres[S.near.label]){const o=new Option(S.near.me?'My location':S.near.label,'shop',true,true);o.dataset.shop=1;s.add(o,1)}s.value=S.near?(centres[S.near.label]?S.near.label:'shop'):'';$('nArea').value='';
  for(const b of $('foods').children)b.setAttribute('aria-pressed',b.dataset.f===S.food)}

/* Near me: asks only on tap. The position is kept in memory and nowhere else */
let asking=false;
function noLocation(t){filtersOpen(false);$('nearBox').hidden=false;$('nearMsg').textContent=t;scrollTo(0,Math.max(0,$('nearBox').getBoundingClientRect().top+scrollY-barBox().offsetHeight));$('nArea').focus({preventScroll:true})}
$('nearBtn').onclick=()=>{
  if(asking)return;
  if(S.near?.me){S.near=null;sync();change();return}
  if(!navigator.geolocation)return noLocation('This browser cannot share a location. Choose an area instead.');
  asking=true;$('nearBtn').textContent='Finding you';
  const done=()=>{asking=false;$('nearBtn').textContent='Near me'};
  navigator.geolocation.getCurrentPosition(p=>{done();
    const me={x:p.coords.longitude,y:p.coords.latitude,label:'you',me:true};
    if(Math.min(...ALL.map(p=>km(p.b,me)))>80)return noLocation('You seem to be outside Brunei. Choose an area instead.');
    $('nearBox').hidden=true;S.near=me;sync();change()},
  e=>{done();noLocation(e.code===1?'Location is turned off for this site. Choose an area instead.':'Your location could not be found. Choose an area instead.')},
  {timeout:12000,maximumAge:60000});
};
document.querySelector('main').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.c!=null){const i=+b.dataset.c,k=filtered()?'x'+i:i;open.has(k)?open.delete(k):open.add(k);draw();document.querySelector(`[data-c="${i}"]`)?.focus({preventScroll:true})}
  else if(b.dataset.m!=null){const m=D[+b.dataset.m],o=b.getAttribute('aria-expanded')!=='true',li=b.closest('.m');b.setAttribute('aria-expanded',o);li.classList.toggle('on',o);if(o)li.insertAdjacentHTML('beforeend',detail(m,null,!!b.closest('#pick')));else li.querySelector('.det')?.remove();if(b.closest('#listPane'))o?openRows.add(m._i):openRows.delete(m._i)}
  else if(b.dataset.show!=null){S.focus=D[+b.dataset.show];stale=true;const was=S.view;view('map');if(was==='map'||stale)drawMap();$('pick').innerHTML=`<button class="plain" id="backBtn" type="button">${filtered()?'Show all matches':'Show all pins'}</button><ul class="rows">${row(S.focus,true,true,null,true)}</ul>`}
  else if(b.id==='backBtn'){S.focus=null;$('pick').innerHTML='';drawMap()}
  else if(b.dataset.near){const [i,j]=b.dataset.near.split(',').map(Number),m=D[i],p=m.b[j];Object.assign(S,{q:'',near:{x:p.x,y:p.y,label:m.n+(p.n&&p.n!=='Branch'?', '+p.n:'')}});sync();change()}
  else if(b.id==='moreBtn'){shown+=60;draw()}});

/* Start ------------------------------------------------------------------- */
async function start(){
  try{const r=await fetch('merchants.json');if(!r.ok)throw 0;const j=await r.json();DATE=j.updated;D=j.merchants}
  catch(e){$('count').textContent='The list did not load';$('listPane').innerHTML='<div class="empty"><p>Check your connection, then reload the page.</p></div>';return}
  $('date').textContent=', '+DATE;
  D.sort((a,b)=>a.n.localeCompare(b.n,'en',{sensitivity:'base',numeric:true}));
  const at={},ac={},fc={},cc={},sc={};
  const place=(name,b,area)=>{const k=placeKey(name);let p=places.get(k);if(!p)places.set(k,p=new Set());if(area||!p.name){p.name=name;p.area=p.area||area}p.add(b)};
  D.forEach((m,i)=>{m._i=i;cc[m.c]=(cc[m.c]||0)+1;sc[m.s]=(sc[m.s]||0)+1;if(m.f)fc[m.f]=(fc[m.f]||0)+1;(m.a||[]).forEach(a=>ac[a]=(ac[a]||0)+1);
    m._n=words(m.n);m._t=[m.f,m.t].filter(Boolean).map(words);m._b=m.b||[];
    (m.b||[]).forEach((b,j)=>{b._a=(b.a||'').split(', ').filter(Boolean);b._w=[b.n,b.b,...b._a].filter(Boolean).map(words);
      if(b.b)place(b.b,b,false);b._a.forEach(a=>place(a,b,true));
      if(b.x){b._p={m,b,i:j};ALL.push(b._p);b._a.forEach(a=>(at[a]=at[a]||[]).push(b))}})});
  const mid=(l,k)=>{const s=l.map(b=>b[k]).sort((a,b)=>a-b);return s[s.length>>1]};
  for(const a in at)centres[a]={x:mid(at[a],'x'),y:mid(at[a],'y')};
  cats=Object.keys(cc).sort((a,b)=>(a===UN)-(b===UN)||cc[b]-cc[a]);
  const az=o=>Object.keys(o).sort((a,b)=>a.localeCompare(b)),opt=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
  $('fArea').innerHTML=opt('','All areas')+az(ac).map(a=>opt(a,`${a} (${ac[a]})`)).join('');
  $('fNear').innerHTML=opt('','Off')+az(centres).map(a=>opt(a,a)).join('');
  $('nArea').innerHTML=opt('','Choose an area')+az(centres).map(a=>opt(a,a)).join('');
  $('fSrc').innerHTML=opt('','Any')+Object.keys(sc).sort((a,b)=>sc[b]-sc[a]).map(s=>opt(s,`${s} (${sc[s]})`)).join('');
  $('foods').innerHTML=Object.keys(fc).filter(f=>fc[f]>2).sort((a,b)=>fc[b]-fc[a]||a.localeCompare(b)).map(f=>`<button type="button" aria-pressed="false" data-f="${esc(f)}">${esc(f)} ${fc[f]}</button>`).join('');
  S.q=$('q').value;sync();lights();draw();drawMap();
}
start();
}
