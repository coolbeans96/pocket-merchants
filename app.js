'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const UN='Unclear',WAIT=300;
let DATE='',D=[],ALL=[],cats=[],centres={},places=new Map(),shown=60,open=new Set(),openRows=new Set();
const S={q:'',cats:new Set(),area:'',food:'',near:null};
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
    return(skip==='food'||!S.food||m.f===S.food)&&(!S.cats.size||S.cats.has(m.c))});
}
/* Close matches, only for a search that finds nothing: a wrong "not in this list" is worse than a question.
   slips: how many letters to add, drop, change or swap to turn the search into the start of the name, from any of its words.
   Another first letter, ending in the middle of a word or starting after the first one counts a little against it */
const plain=ws=>ws.filter(w=>w!=='and'&&w!=='n');
function slips(q,ws){
  let best=99;
  for(let i=0;i<ws.length;i++){
    const w=ws.slice(i).join('').slice(0,q.length+3),ends=new Set();let end=0,a,b=[...Array(w.length+1).keys()];
    for(const x of ws.slice(i))ends.add(end+=x.length);
    for(let r=1;r<=q.length;r++){
      const c=[r];
      for(let j=1;j<=w.length;j++){c[j]=Math.min(b[j]+1,c[j-1]+1,b[j-1]+(q[r-1]!==w[j-1]));if(a&&j>1&&q[r-1]===w[j-2]&&q[r-2]===w[j-1])c[j]=Math.min(c[j],a[j-2]+1)}
      a=b;b=c;
    }
    b.forEach((d,j)=>{if(j)best=Math.min(best,d+(ends.has(j)?0:.5)+(i?.25:0)+(w[0]===q[0]?0:.25))});
  }
  return best;
}
/* Longer searches may have more slips. Under 4 letters almost anything is close, so nothing is suggested */
const allowed=n=>n<4?0:n<5?1.25:n<8?1.75:n<13?2.75:3.75;
/* Runs f as if this were the search and these the chosen categories */
const as=(q,chosen,f)=>{const was=[S.q,S.cats];S.q=q;S.cats=chosen;const r=f();[S.q,S.cats]=was;return r};
const findAs=t=>as(t,S.cats,match);
/* Category names. A search looks only at merchants, so "pharmacy" would find nothing and "restaurant" only the names with that word.
   A word from a category's name offers that category, also together with a place: "cafe kiulap".
   whole: the search has the full word. The start of one, such as "pharm", is offered only when nothing else is found */
const stem=w=>w.replace(/ies$/,'y').replace(/(.{3})s$/,'$1');
const catWords=c=>[...new Set(words(c+' '+shortName(c)))].filter(w=>w.length>2&&w!=='and'&&w!=='etc').map(stem);
function catHits(){
  const qs=words(S.q).filter(w=>w!=='and'),out=[];
  for(const c of cats){
    if(c===UN||S.cats.has(c))continue;
    const own=catWords(c),rest=qs.filter(w=>!own.includes(stem(w))).join(' '),whole=qs.length>0&&(!rest||rest.split(' ').length<qs.length&&!!as(rest,S.cats,findPlace));
    if(!whole&&!(qs.length===1&&rest.length>2&&own.some(w=>w.startsWith(rest))))continue;
    const q=whole?rest:'',n=as(q,new Set([c]),match).length;
    if(n)out.push({c,q,n,whole});
  }
  return out;
}
function guesses(){
  const qs=words(S.q),q=plain(qs).join(''),max=allowed(q.length),out=[];
  if(!max)return out;
  /* Only merchants that pass the chosen categories and filters, and areas, buildings and foods that lead to some of those */
  const pool=findAs(''),seen=new Set(),add=(d,t,m,kind,c)=>{if(d<=max&&!seen.has(clean(t))){seen.add(clean(t));out.push({d,t,m,kind,c})}};
  for(const m of pool)add(slips(q,plain(m._n)),m.n,m);
  /* Short searches are too often close to a building: "subway" to Sunway Centre */
  for(const p of places.values())if(p.area||q.length>7)add(slips(q,plain(words(p.name))),p.name,null,p.area?'Area':'Building');
  for(const f of new Set(pool.map(m=>m.f).filter(Boolean)))add(slips(q,plain(words(f))),f,null,'Food');
  for(const c of cats)if(c!==UN&&!S.cats.has(c))add(Math.min(...catWords(c).map(w=>slips(q,[w]))),c,null,'Category',c);
  /* Several words, such as a name and an area: correct each word that starts no known word */
  if(!out.length&&qs.length>1){
    const known=new Set(pool.flatMap(m=>[m._n,...m._t,...m._b.flatMap(b=>b._w)]).flat()),fixed=qs.map(w=>{
      let best=w,least=allowed(w.length);
      if(least&&![...known].some(k=>k.startsWith(w)))for(const k of known){const d=slips(w,[k]);if(d<least){best=k;least=d}}
      return best});
    if(fixed.join()!==qs.join())add(0,fixed.join(' '),null,'');
  }
  out.sort((a,b)=>a.d-b.d||a.t.length-b.t.length);
  /* "Burgers" already leads to "Burgers and chicken" */
  const covered=(g,i)=>out.slice(0,i).some(h=>!h.m&&clean(g.t).startsWith(clean(h.t)));
  return out.filter((g,i)=>g.d<=out[0].d+.75&&(g.m||!covered(g,i)&&(g.n=g.c?as('',new Set([g.c]),match).length:findAs(g.t).length))).slice(0,4);
}
const km=(a,b)=>Math.hypot((a.x-b.x)*110.9,(a.y-b.y)*110.6);
const dist=d=>d<1?Math.max(10,Math.round(d*100)*10)+' m':d.toFixed(1)+' km';
const nearest=m=>S.near?Math.min(...m._b.filter(b=>b.x).map(b=>km(b,S.near)),Infinity):Infinity;

/* List -------------------------------------------------------------------- */
const catName=c=>c===UN?'Unclear category':c;
const areaText=m=>{const a=m.a;if(!a)return m.z?'No open branch found':m.b?'Area not listed':'No location listed';return a.length>4?a.slice(0,3).join(', ')+' and '+(a.length-3)+' more areas':a.join(', ')};
const pinsOf=bs=>bs.filter(b=>b.x).map(b=>b._p);
const hasPin=m=>pinsOf(m.b||[]).length>0;
/* A filled badge looks like the pin on the map. An outlined one means there is no pin */
const badge=(m,pin)=>`<span class="bd ${tone(m.c)}${pin?' has':''}">${pic(m.c)}</span>`;
/* Logos show in the list and on the card. The map pins keep the category icons. The logos belong to the businesses.
   To remove one, delete its picture from the logos folder: the category icon then shows again. */
const logo=(m,pin)=>m.l?`<span class="logo"><img src="logos/${esc(m.l)}" alt="" width="44" height="44" loading="lazy"></span>`:badge(m,pin);
function row(m,isOpen,showCat){
  const d=nearest(m),nt=[m.f,m.t].filter(Boolean).join('. '),pin=pinsOf(m._b).length>0;
  return `<li class="m${isOpen?' on':''}"><button class="open" type="button" data-m="${m._i}" aria-expanded="${!!isOpen}">${logo(m,pin)}<span class="tx"><span class="nm">${esc(m.n)}</span>${showCat?`<span class="ar">${esc(catName(m.c))}</span>`:''}<span class="ar">${esc(areaText(m))}</span>${nt?`<span class="nt">${esc(nt)}</span>`:''}${m.w?`<span class="wn">${esc(m.w)}</span>`:''}</span>${d<Infinity?`<span class="km">${dist(d)}</span>`:pin?'':`<span class="no">${hasPin(m)?'No pin here':'No pin'}</span>`}</button>${isOpen?detail(m):''}</li>`;
}
const LOOK='<span class="bd look"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/></svg></span>';
/* Tapping this chooses the category, and keeps only the place of the search */
const catRow=h=>`<li class="m"><button class="open" type="button" data-cat="${esc(h.c)}" data-rest-q="${esc(h.q||'')}"><span class="bd has ${tone(h.c)}">${pic(h.c)}</span><span class="tx"><span class="nm">${esc(h.c)}</span><span class="ar">Category, ${one(h.n,'merchant','merchants')}${h.q?` for "${esc(h.q)}"`:''}</span></span></button></li>`;
/* The same above a list of matches, as one line that does not look like a heading of that list */
const allRow=h=>`<li class="m"><button class="open" type="button" data-cat="${esc(h.c)}" data-rest-q="${esc(h.q)}"><span class="bd has ${tone(h.c)}">${pic(h.c)}</span><span class="tx">See all ${h.n} in ${esc(shortName(h.c))}${h.q?` for "${esc(h.q)}"`:''}</span><i class="chev"></i></button></li>`;
/* A close match looks like a row, but tapping it searches for it */
const guessRow=g=>g.c?catRow(g):`<li class="m"><button class="open" type="button" data-try="${esc(g.t)}"${g.m?` data-i="${g.m._i}"`:''}>${g.m?logo(g.m,hasPin(g.m)):LOOK}<span class="tx"><span class="nm">${esc(g.t)}</span><span class="ar">${esc(g.m?catName(g.m.c):[g.kind,one(g.n,'merchant','merchants')].filter(Boolean).join(', '))}</span>${g.m?`<span class="ar">${esc(areaText(g.m))}</span>`:''}</span></button></li>`;
function branch(m,b,i){
  const at=[b.b,b.a].filter(x=>x&&x!==b.n).join(', '),sr=esc(m.n+', '+b.n);
  return `<strong>${esc(b.n)}</strong>${at?`<span>${esc(at)}</span>`:''}${b.k?'<span class="ok">Confirmed in the Pocket app</span>':''}${b.p?'<span>Approximate pin: marks the building, not the shop</span>':''}${b.h?'<span>May be a home. Contact them before you visit</span>':''}${b.o?'':'<span>Location not recently checked</span>'}<div class="go">${/^https:\/\//.test(b.u||'')?`<a href="${esc(b.u)}" target="_blank" rel="noopener noreferrer">${b.x&&!b.p?'Open':'Search'} Google Maps<span class="sr"> for ${sr}</span></a>`:''}${b.x?`<button type="button" data-near="${m._i},${i}">Sort list from here<span class="sr">: ${sr}</span></button>`:''}</div>`;
}
const moreBranches=(n,items)=>`<button class="rest" type="button" data-rest aria-expanded="false"><i class="chev"></i>${one(n,'other branch','other branches')}</button><ul class="br" hidden>${items}</ul>`;
const openRest=b=>{const o=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',o);b.nextElementSibling.hidden=!o};
function detail(m){
  const bs=(m.b||[]).map((b,i)=>[b,i]);
  if(S.near)bs.sort((a,b)=>(a[0].x?km(a[0],S.near):1e9)-(b[0].x?km(b[0],S.near):1e9));
  /* Branches that match the search or area come first. The others, and any after the third in a long list, wait behind a button */
  const fits=bs.filter(x=>m._b.includes(x[0])),head=fits.length&&fits.length<bs.length?fits:bs.length>4?bs.slice(0,3):bs,rest=bs.filter(x=>!head.includes(x)),items=l=>l.map(x=>`<li>${branch(m,...x)}</li>`).join('');
  const none=`<p>${m.z?'No open branch found.':'No location listed. It may sell online, from home or at events.'} Check the Pocket app before you go.</p>`;
  const show=hasPin(m)?`<div class="go toMap"><button type="button" data-show="${m._i}">Show on map</button></div>`:'';
  return `<div class="det">${bs.length?`<p>Branches found online. Check the Pocket app before you go.</p>${show}<ul class="br">${items(head)}</ul>${rest.length?moreBranches(rest.length,items(rest)):''}`:none}</div>`;
}
const filtered=()=>S.q.trim()||S.cats.size>0||S.area||S.food;
let res=[];
function draw(){
  const f=filtered(),g=[];
  if(S.area){const n=match('area').filter(m=>!m.a).length;if(n)g.push(one(n,'more merchant has','more merchants have')+' no known area, so '+(n===1?'it is':'they are')+' not included.')}
  if(S.food){const n=match('food').filter(m=>!m.f&&/^(Rest|Cafes)/.test(m.c)).length;if(n)g.push(one(n,'more restaurant or cafe has','more restaurants and cafes have')+' no food type listed.')}
  const hits=S.q.trim()?catHits():[];
  res=match();
  $('count').textContent=S.near?one(res.length,'merchant','merchants')+', nearest to '+S.near.label:f?one(res.length,'merchant matches','merchants match'):one(res.length,'merchant accepts','merchants accept')+' Pocket';
  const pin=res.filter(m=>pinsOf(m._b).length).length,no=res.length-pin;
  $('pinNote').textContent=!res.length?'':!no?(pin===1?'It has a pin on the map.':'All have a pin on the map.'):!pin?(no===1?'It has no pin on the map and is only in this list.':'None have a pin on the map. They are only in this list.'):
    `${pin.toLocaleString('en-GB')} ${pin===1?'has a pin':'have pins'} on the map. ${no.toLocaleString('en-GB')} ${no===1?'has no pin and is':'have no pin and are'} only in this list.`;
  $('gaps').innerHTML=g.map(t=>`<p class="hint">${t}</p>`).join('');
  $('clear').hidden=!(f||S.near);
  const n=[S.area,S.food,S.near&&!S.near.me].filter(Boolean).length;$('fBtn').textContent=n?`Filters (${n})`:'Filters';
  for(const b of ['nearBtn','nearFull'])$(b).setAttribute('aria-pressed',!!S.near?.me);
  $('fDone').textContent='Show '+one(res.length,'merchant','merchants');
  const offer=hits.filter(h=>h.whole||!res.length).slice(0,3),close=res.length||offer.length?[]:guesses();
  if(!res.length&&offer.length){
    $('count').textContent='No match. '+one(offer.length,'category','categories')+' to try';
    $('listPane').innerHTML=`<div class="empty try"><h2>Try a category</h2><p>No merchant's name or details match "${esc(S.q.trim())}".</p></div><ul class="rows">${offer.map(catRow).join('')}</ul><p class="hint">The list is dated ${esc(DATE)}, so check the Pocket app to be sure.</p>`;
  }else if(close.length){
    $('count').textContent='No exact match. '+one(close.length,'close match','close matches');
    $('listPane').innerHTML=`<div class="empty try"><h2>Did you mean?</h2><p>Nothing here matches "${esc(S.q.trim())}" as typed.</p></div><ul class="rows">${close.map(guessRow).join('')}</ul><p class="hint">Not what you meant? The list is dated ${esc(DATE)}, so check the Pocket app to be sure.</p>`;
  }else if(!res.length)$('listPane').innerHTML=`<div class="empty"><h2>Not in this list</h2><p>Nothing here matches${S.q.trim()?` "${esc(S.q.trim())}"`:' those filters'}${S.cats.size>2?` in the ${S.cats.size} chosen categories`:S.cats.size?` in ${esc([...S.cats].map(shortName).join(' or '))}`:''}. The list is dated ${esc(DATE)}, so check the Pocket app to be sure.</p></div>`;
  else if(S.near){
    const a=res.map(m=>[nearest(m),m]).sort((x,y)=>x[0]===y[0]?0:x[0]-y[0]);
    $('listPane').innerHTML=`<ul class="rows">${a.slice(0,shown).map(x=>row(x[1],openRows.has(x[1]._i),true)).join('')}</ul>${a.length>shown?'<button class="plain more" id="moreBtn" type="button">Show more</button>':''}`;
  }else{
    $('listPane').innerHTML=cats.map((c,i)=>{const r=res.filter(m=>m.c===c);if(!r.length)return'';
      const o=f?!open.has('x'+i):open.has(i);if(S.q)r.sort((a,b)=>b._s-a._s);
      return `<section class="cat"><h2><button type="button" data-c="${i}" aria-expanded="${o}"><span class="bd has ${tone(c)}">${pic(c)}</span><span class="gn">${esc(catName(c))}</span><b>${r.length}</b><i class="chev"></i></button></h2>${o?`<ul class="rows">${r.map(m=>row(m,openRows.has(m._i))).join('')}</ul>`:''}</section>`}).join('');
  }
  if(res.length&&offer.length)$('listPane').insertAdjacentHTML('afterbegin',`<ul class="rows offer">${offer.map(allRow).join('')}</ul>`);
}

/* Map --------------------------------------------------------------------- */
/* From this zoom level on, every merchant has its own pin. Below it, close pins join into numbered circles */
const HOME=7,SPLIT=15,TOUCHING=()=>map.getZoom()<16?17:20;
let map=null,group,hot,meMark=null,stale=true,before=null,after=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const wide=matchMedia('(min-width:1000px)');
const mapVisible=()=>$('mapbox').clientWidth>0;
const icon=(cls,html,size)=>L.divIcon({className:'dot '+cls,html:`<i>${html}</i>`,iconSize:[size,size]});
const pinIcon=p=>icon('one '+tone(p.m.c),pic(p.m.c),32),hotIcon=p=>icon('hot',pic(p.m.c),44);
const pinName=p=>p.m.n+(p.b.n==='Branch'?'':', '+p.b.n)+(p.b.p?' (approximate)':'');
function startMap(){
  if(map||!window.L||!L.markerClusterGroup||!mapVisible())return;
  map=L.map('map',{zoomControl:false,maxZoom:19,minZoom:8,zoomAnimation:!calm,fadeAnimation:!calm,markerZoomAnimation:!calm});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  map.createPane('hot');map.createPane('me');
  let good=0,bad=0;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'})
    .once('load',()=>{if(good)$('map').classList.add('ready')}).on('tileload',()=>{good++;$('tileNote').hidden=true}).on('tileerror',()=>{if(++bad>2&&!good)$('tileNote').hidden=false}).addTo(map);
  group=L.markerClusterGroup({maxClusterRadius:z=>z<12?44:32,disableClusteringAtZoom:SPLIT,spiderfyOnMaxZoom:false,zoomToBoundsOnClick:false,showCoverageOnHover:false,animate:!calm,
    iconCreateFunction:c=>{const n=c.getChildCount();return icon('many '+(n<10?'d1':n<50?'d2':'d3'),n,44)}}).addTo(map)
    .on('clusterclick clusterkeypress',e=>{if(e.type==='clusterkeypress'&&e.originalEvent.key!=='Enter')return;const b=e.layer.getBounds();map.setView(b.getCenter(),Math.max(map.getZoom()+1,Math.min(16,map.getBoundsZoom(b,false,L.point(70,70)))))})
    .on('click',e=>tapPin(e.layer.p));
  hot=L.layerGroup().addTo(map);
  for(const p of ALL){p.k=L.marker([p.b.y,p.b.x],{title:pinName(p),alt:pinName(p),icon:pinIcon(p)});p.k.p=p;p.k.on('keypress',e=>{if(e.originalEvent.key==='Enter')tapPin(p)})}
  /* Pins are a little smaller until streets are readable, so fewer of them overlap */
  map.on('zoomend',()=>$('map').classList.toggle('far',map.getZoom()<16));
  map.on('click',()=>{closeCard();pickCats(false)});
  home(false);
}
const bounds=l=>L.latLngBounds(l.map(p=>p.b?[p.b.y,p.b.x]:[p.y,p.x]));
const whole=animate=>map.fitBounds(bounds(ALL),{animate,padding:[8,8]});
/* The first view: the busiest part of the country, around the middle of all pins. "Whole map" shows the rest */
function home(animate){
  const mid=k=>ALL.map(p=>p.b[k]).sort((a,b)=>a-b)[ALL.length>>1],c={x:mid('x'),y:mid('y')};
  map.fitBounds(bounds(ALL.filter(p=>km(p.b,c)<HOME)),{animate,...(wide.matches?{paddingTopLeft:[62,4],paddingBottomRight:[4,4]}:{paddingTopLeft:[4,4],paddingBottomRight:[34,4]})});
}
function fit(l,animate=false){
  if(l===ALL)return home(animate);
  map.fitBounds(bounds(l),{animate,paddingTopLeft:[wide.matches?70:30,50],paddingBottomRight:[30,34],maxZoom:16});
}
/* Where the map should look for this search */
function look(pins){
  if(!filtered())return ALL;
  const place=findPlace(),inside=place?pins.filter(p=>place.has(p.b)):[];
  if(inside.length)return inside;
  if(pins.length)return pins;
  const areas=new Set(res.flatMap(m=>m._b).flatMap(b=>b._a)),l=ALL.filter(p=>p.b._a.some(a=>areas.has(a)));
  return l.length?l:null;
}
/* stay: keep the map where it is if any of the new pins are already in view */
function drawMap(stay){
  startMap();
  if(!map){stale=true;if(!window.L)$('tileNote').hidden=false;return}
  if(!mapVisible()){stale=true;return}
  stale=false;before=null;map.invalidateSize({animate:false});
  const pins=res.flatMap(m=>pinsOf(m._b));
  group.clearLayers();setHot([]);
  if(!(stay&&pins.some(p=>map.getBounds().contains(p.k.getLatLng())))){
    const l=S.near?[...(pins.length?pins:ALL)].sort((a,b)=>km(a.b,S.near)-km(b.b,S.near)).slice(0,20).concat(S.near):look(pins);
    if(l)fit(l);
  }
  group.addLayers(pins.map(p=>p.k));
  $('mapMsg').hidden=pins.length>0;$('mapMsg').textContent=pins.length?'':'No pins for these results';
  meMark?.remove();meMark=null;
  if(S.near)meMark=L.marker([S.near.y,S.near.x],{pane:'me',interactive:false,keyboard:false,icon:L.divIcon({className:'me',html:'<i></i>',iconSize:[26,26]})}).addTo(map);
}
/* Highlighted pins are drawn on top, so the pins and circles below never change */
function setHot(ps){
  if(!map)return;hot.clearLayers();
  for(const p of ps){const k=L.marker([p.b.y,p.b.x],{pane:'hot',keyboard:false,title:pinName(p),icon:hotIcon(p)}).on('click',()=>tapPin(p)).addTo(hot);
    if(ps.length===1){const y=map.latLngToContainerPoint(k.getLatLng()).y,low=depth&&wide.matches?y>map.getSize().y/2:y<70;k.bindTooltip(esc(p.m.n),{permanent:true,direction:low?'bottom':'top',className:'name',offset:[0,low?18:-18]})}}
}
/* A merchant opened in the list: light up its pins and show them. Closing it puts the map back, unless it was moved since */
const viewNow=()=>map.getCenter().toString()+map.getZoom();
function showRow(m){
  closeCard();
  if(!map||!mapVisible())return;
  const ps=pinsOf(m._b).length?pinsOf(m._b):pinsOf(m.b||[]);
  setHot(ps);
  if(!ps.length)return;
  if(!before)before={c:map.getCenter(),z:map.getZoom()};
  before.m=m;after=null;map.once('moveend',()=>after=viewNow());fit(ps,!calm);
}
function hideRow(m){
  if(!before||before.m!==m){return}
  const b=before;before=null;setHot([]);
  if(after===viewNow())map.setView(b.c,b.z,{animate:!calm});
}
$('zi').onclick=()=>map?.zoomIn();$('zo').onclick=()=>map?.zoomOut();$('zr').onclick=()=>map&&whole(!calm);
new ResizeObserver(()=>{if(!D.length||!mapVisible())return;if(stale)drawMap();else map?.invalidateSize({animate:false})}).observe($('mapbox'));

/* Merchant card ------------------------------------------------------------ */
/* cards holds what is open: one merchant, or a list of overlapping merchants and then the one chosen. full: the map fills the window.
   Each of these is also a step in the browser's history, so the phone's Back button undoes it: first the card, then the full map.
   at: the step the browser is on. PAGE marks steps made since the page was loaded; older ones do nothing. */
let cards=[],depth=0,full=false,at=0,skip=0,next=null,skipTimer=0;
const PAGE=Date.now(),steps=()=>depth+full;
const push=()=>history.pushState({page:PAGE,step:++at,full},'');
const settle=()=>{clearTimeout(skipTimer);skip=0;const f=next;next=null;f?.()};
/* After something closes, take its steps out of the history */
function goBack(){const n=at-steps();if(n<1)return;at-=n;skip=1;clearTimeout(skipTimer);skipTimer=setTimeout(settle,600);history.go(-n)}
function openCard(ps,deeper){
  if(skip){next=()=>openCard(ps,deeper);return}
  before=null;
  if(deeper||!depth){cards=[...cards.slice(0,depth),ps];depth++;push()}
  else{cards=[ps];depth=1;goBack()}
  drawCard();
}
function closeCard(){if(!depth)return;depth=0;drawCard();goBack()}
addEventListener('popstate',e=>{
  if(skip)return settle();
  const s=e.state?.page===PAGE?e.state:{step:0},big=s.step>at?full||s.full:full&&s.step>0,was=depth;
  at=s.step;depth=mapVisible()?Math.min(Math.max(0,at-big),cards.length):0;
  sizeMap(big);if(depth!==was)drawCard();goBack();
});
history.scrollRestoration='manual';if(history.state)history.replaceState(null,'');
/* Expand map: the map keeps its middle and zoom, and the page behind it stays where it was */
function sizeMap(on){
  if(on===full||!map)return;
  const y=scrollY,still=after===viewNow();
  full=on;document.documentElement.classList.toggle('full',on);$('xText').textContent=$('xBtn').title=on?'Small map':'Expand map';
  for(const x of document.querySelectorAll('body>:not(main,script),#listCol'))x.inert=on;
  pickCats(false);scrollTo(0,y);map.invalidateSize({animate:false});if(still)after=viewNow();
  if(depth&&!$('card').hidden){if(!on)map.panInside(cards[depth-1][0].k.getLatLng(),{padding:[40,40],animate:false});setHot(cards[depth-1]);placeCard()}
}
function expand(on){
  if(skip){next=()=>expand(on);return}
  if(on===full||!map)return;
  sizeMap(on);on?push():goBack();
}
$('xBtn').onclick=()=>expand(!full);
/* The page's category buttons are behind the full map, so it has its own. They stay open while choosing, and close for a card */
function pickCats(o){toggle('catBtn','mapCats',o)}
$('catBtn').onclick=()=>pickCats($('mapCats').hidden);
/* Pins that cover each other open a list to choose from */
function tapPin(p){
  const at=q=>map.latLngToLayerPoint(q.k.getLatLng()),o=at(p);
  const near=res.flatMap(m=>pinsOf(m._b)).map(q=>[q===p?-1:at(q).distanceTo(o),q]).filter(x=>x[0]<TOUCHING()&&group.getVisibleParent(x[1].k)===x[1].k).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  openCard(near.length?near:[p]);
}
const X='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',BACK='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/></svg>';
function drawCard(){
  const c=$('card'),ps=depth?cards[depth-1]:null,had=c.contains(document.activeElement);
  document.body.classList.toggle('carded',!!ps);c.hidden=!ps;setHot(ps||[]);
  if(!ps){c.innerHTML='';if(had)$('map').focus({preventScroll:true});return}
  pickCats(false);
  const close=`<button class="close" type="button" data-close>${X}<span>Close</span></button>`;
  if(ps.length>1)c.innerHTML=`<div class="hd"><h2 id="cardName">${ps.length} pins here</h2>${close}</div><ul class="rows">${ps.map((p,i)=>`<li class="m"><button class="open" type="button" data-pick="${i}">${logo(p.m,true)}<span class="tx"><span class="nm">${esc(p.m.n)}</span><span class="ar">${esc([shortName(p.m.c),p.b.n==='Branch'?'':p.b.n].filter(Boolean).join(', '))}</span></span></button></li>`).join('')}</ul>`;
  else{
    const {m,b,i}=ps[0],more=(m.b||[]).length-1,nt=[m.f,m.t].filter(Boolean).join('. ');
    c.innerHTML=`${depth>1?`<div class="hd"><button class="back" type="button" data-back>${BACK}Back to ${cards[0].length} pins</button>${close}</div>`:''}<div class="hd">${logo(m,true)}<div class="tx"><h2 id="cardName">${esc(m.n)}</h2><span class="ar">${esc(catName(m.c))}</span></div>${depth>1?'':close}</div>${nt?`<p class="nt">${esc(nt)}</p>`:''}${m.w?`<p class="wn">${esc(m.w)}</p>`:''}<div class="br"><div>${branch(m,b,i)}</div></div>${more?moreBranches(more,m.b.map((b,j)=>j===i?'':`<li>${branch(m,b,j)}</li>`).join('')):''}<p class="hint">Found online. Check the Pocket app before you go.</p>`;
  }
  c.querySelectorAll('.logo img').forEach(x=>{const row=x.closest('[data-pick]'),m=ps[row?+row.dataset.pick:0].m;x.onerror=()=>x.parentNode.outerHTML=badge(m,true)});
  c.scrollTop=0;placeCard();
  c.focus({preventScroll:true});
}
/* Keep the pin visible: beside the map the card moves to the other half. On phones only the page header scrolls away, or the full map moves up */
function placeCard(){
  const c=$('card'),ps=cards[depth-1],y=map.latLngToContainerPoint(ps[0].k.getLatLng()).y,r=$('mapbox').getBoundingClientRect();
  c.classList.toggle('up',y>r.height/2);c.style.maxHeight=wide.matches?(y>r.height/2?y-12:r.height-y-30)-26+'px':'';
  if(!wide.matches){const over=r.top+y+26-c.getBoundingClientRect().top;if(full){if(over>0)map.panBy([0,over+8],{animate:!calm})}else if(over>0&&r.top>barBox().offsetHeight)scrollBy(0,Math.min(over,r.top-barBox().offsetHeight))}
}
$('card').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.close!=null)closeCard();
  else if(d.back!=null)history.back();
  else if(d.pick!=null)openCard([cards[depth-1][+d.pick]],true);
  else if(d.rest!=null)openRest(b);
};
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('mapCats').hidden){pickCats(false);$('catBtn').focus()}else if(depth)closeCard();else expand(false)});

/* Header picture: every pin as a light, title over the sea ----------------- */
function lights(){const el=$('lights'),w=el.clientWidth,h=el.clientHeight;if(!w||!ALL.length)return;const x0=114.17,y1=5.045,edge=Math.max(17,(w-1240)/2+17),k=Math.min((w-34)/.95,(h-18)/.5),left=w-edge-.95*k,top=9;
  const X=x=>((x-x0)*k+left).toFixed(1),Y=y=>((y1-y)*k+top).toFixed(1);el.setAttribute('viewBox',`0 0 ${w} ${h}`);
  el.innerHTML=`<path d="${LAND.map(r=>'M'+r.map(([x,y])=>X(x)+' '+Y(y)).join('L')+'Z').join('')}" fill="#103a94"/>`+ALL.map(p=>`<circle cx="${X(p.b.x)}" cy="${Y(p.b.y)}" r="1.7" fill="#eaf3ff" fill-opacity=".8"/>`).join('')}
new ResizeObserver(lights).observe($('lights'));

/* Controls ---------------------------------------------------------------- */
const barBox=()=>document.querySelector('.bar');
const mainTop=()=>document.querySelector('main').getBoundingClientRect().top+scrollY-barBox().offsetHeight;
const top0=()=>{const t=mainTop();if(scrollY>t)scrollTo(0,t)};
/* Hiding or showing the map keeps the list still on the screen. The choice lasts until the page is reloaded */
function showMap(on){
  if(!on)closeCard();
  const y=$('listPane').getBoundingClientRect().top;
  document.body.classList.toggle('nomap',!on);$('mapBtn').textContent=on?'Hide map':'Show map';$('mapBtn').setAttribute('aria-expanded',on);
  if(scrollY>0&&!wide.matches)scrollBy(0,$('listPane').getBoundingClientRect().top-y);
  if(on){if(stale)drawMap();else map?.invalidateSize({animate:false})}
}
/* On phones the keyboard covers the list, so the map folds away while typing in the search field and the matches move up.
   It comes back when the search is sent, another control is used, a result is opened, or the empty field is left.
   Leaving the field with words in it does not bring it back: that would move the list under the finger that taps a result.
   A map that was already hidden stays hidden */
let folded=false;
function fold(on){
  if(on===folded||on&&(wide.matches||!mapVisible()))return;
  showMap(!on);folded=on;document.body.classList.toggle('typing',on);
  if(on)scrollTo(0,mainTop());
}
/* A list that was at its start is still at its start below the map */
function unfold(){const start=scrollY<=mainTop()+1;fold(false);if(start)scrollTo(0,mainTop())}
function change(stay,typing){
  clearTimeout(timer);closeCard();
  open=new Set([...open].filter(x=>typeof x==='number'));openRows.clear();shown=60;draw();
  if(folded&&!typing){stale=true;fold(false)}else drawMap(stay===true);
  top0();
}
const typed=()=>change(false,true);
const toggle=(b,p,o)=>{$(p).hidden=!o;$(b).setAttribute('aria-expanded',o)};
function filtersOpen(o){if(o)$('nearBox').hidden=true;toggle('fBtn','filters',o);if(o)scrollTo(0,$('filters').getBoundingClientRect().top+scrollY-barBox().offsetHeight)}
$('rulesBtn').onclick=()=>toggle('rulesBtn','rules',$('rules').hidden);
$('rulesClose').onclick=()=>{toggle('rulesBtn','rules',false);$('rulesBtn').focus()};
$('fBtn').onclick=()=>filtersOpen($('filters').hidden);
$('fDone').onclick=()=>{filtersOpen(false);top0();$('fBtn').focus({preventScroll:true})};
$('mapBtn').onclick=()=>folded?unfold():showMap(document.body.classList.contains('nomap'));
/* Several categories can be on at once. "All" turns them off */
const catRows=[$('cats'),$('mapCats')];
for(const el of catRows)el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=b.dataset.k;if(!c)S.cats.clear();else if(!S.cats.delete(c))S.cats.add(c);sync();change(true)};
/* The category row fades on a side only while there are more buttons that way */
const strip=document.querySelector('.kinds .w');
function fadeRow(){const x=strip.scrollLeft,end=strip.scrollWidth-strip.clientWidth;strip.classList.toggle('more-l',x>2);strip.classList.toggle('more-r',x<end-2)}
strip.addEventListener('scroll',fadeRow,{passive:true});
for(const el of [strip,$('cats')])new ResizeObserver(fadeRow).observe(el);
let timer=0;
$('q').oninput=e=>{S.q=e.target.value;$('qx').hidden=!S.q;clearTimeout(timer);timer=setTimeout(typed,S.q?WAIT:0)};
$('q').onfocus=()=>fold(true);
$('q').onblur=()=>setTimeout(()=>{if(!S.q.trim()&&document.activeElement!==$('q')&&folded)unfold()},300);
$('q').onkeydown=e=>{if(e.key==='Enter'){change();e.target.blur()}};
$('qx').onclick=()=>{S.q='';sync();typed();$('q').focus({preventScroll:true})};
$('fArea').onchange=e=>{S.area=e.target.value;change()};
const nearArea=v=>{S.near=centres[v]?{x:centres[v].x,y:centres[v].y,label:v}:null;sync();change()};
$('fNear').onchange=e=>nearArea(e.target.value);
$('nArea').onchange=e=>{if(e.target.value){$('nearBox').hidden=true;nearArea(e.target.value)}};
$('foods').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.food=S.food===b.dataset.f?'':b.dataset.f;sync();change()};
$('clear').onclick=()=>{Object.assign(S,{q:'',cats:new Set(),area:'',food:'',near:null});sync();change()};
function sync(){$('q').value=S.q;$('qx').hidden=!S.q;$('fArea').value=S.area;const s=$('fNear');[...s.options].forEach(o=>o.dataset.shop&&o.remove());
  if(S.near&&!centres[S.near.label]){const o=new Option(S.near.me?'My location':S.near.label,'shop',true,true);o.dataset.shop=1;s.add(o,1)}s.value=S.near?(centres[S.near.label]?S.near.label:'shop'):'';$('nArea').value='';
  for(const b of $('foods').children)b.setAttribute('aria-pressed',b.dataset.f===S.food);
  for(const el of catRows)for(const b of el.children)b.setAttribute('aria-pressed',b.dataset.k?S.cats.has(b.dataset.k):!S.cats.size);
  $('catText').textContent=S.cats.size?`Categories (${S.cats.size})`:'Categories'}

/* Near me: asks only on tap. The position is kept in memory and nowhere else */
let asking=false;
function noLocation(t){expand(false);filtersOpen(false);$('nearBox').hidden=false;$('nearMsg').textContent=t;scrollTo(0,Math.max(0,$('nearBox').getBoundingClientRect().top+scrollY-barBox().offsetHeight));$('nArea').focus({preventScroll:true})}
const nearLabel=t=>{$('nearBtn').textContent=$('nearText').textContent=t};
/* The expanded map has its own button. Without a location, the page behind it comes back to offer the areas */
$('nearFull').onclick=()=>{pickCats(false);$('nearBtn').click()};
$('nearBtn').onclick=()=>{
  if(asking)return;
  if(S.near?.me){S.near=null;sync();change();return}
  if(!navigator.geolocation)return noLocation('This browser cannot share a location. Choose an area instead.');
  asking=true;nearLabel('Finding you');
  const done=()=>{asking=false;nearLabel('Near me')};
  navigator.geolocation.getCurrentPosition(p=>{done();
    const me={x:p.coords.longitude,y:p.coords.latitude,label:'you',me:true};
    if(Math.min(...ALL.map(p=>km(p.b,me)))>80)return noLocation('You seem to be outside Brunei. Choose an area instead.');
    $('nearBox').hidden=true;S.near=me;sync();change()},
  e=>{done();noLocation(e.code===1?'Location is turned off for this site. Choose an area instead.':'Your location could not be found. Choose an area instead.')},
  {timeout:12000,maximumAge:60000});
};
/* A logo that does not load becomes the category icon. Error events do not bubble, so this listens on the way down */
$('listPane').addEventListener('error',e=>{const b=e.target.closest('.logo')?.closest('button');if(b){const m=D[+(b.dataset.m??b.dataset.i)];e.target.parentNode.outerHTML=badge(m,pinsOf(m._b).length>0)}},true);
document.querySelector('main').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.c!=null){const i=+b.dataset.c,k=filtered()?'x'+i:i,y=b.getBoundingClientRect().top;open.has(k)?open.delete(k):open.add(k);draw();
    /* The name stays where it was tapped, even when a long list above it closes */
    const h=document.querySelector(`[data-c="${i}"]`);if(h){h.focus({preventScroll:true});scrollBy(0,h.getBoundingClientRect().top-y)}}
  else if(b.dataset.m!=null){const m=D[+b.dataset.m],o=b.getAttribute('aria-expanded')!=='true',li=b.closest('.m'),wasFolded=folded;fold(false);b.setAttribute('aria-expanded',o);li.classList.toggle('on',o);
    if(o){li.insertAdjacentHTML('beforeend',detail(m));openRows.add(m._i);showRow(m);
      /* The map that came back must not cover the row that was tapped */
      if(wasFolded){const under=$('mapbox').getBoundingClientRect().bottom+(li.closest('.cat')?.firstElementChild.offsetHeight||0),y=li.getBoundingClientRect().top;if(y<under)scrollBy(0,y-under)}}else{li.querySelector('.det')?.remove();openRows.delete(m._i);hideRow(m)}}
  else if(b.dataset.cat!=null){S.cats=new Set([b.dataset.cat]);S.q=b.dataset.restQ;sync();change();document.querySelector('#listPane .open')?.focus({preventScroll:true})}
  else if(b.dataset.try!=null){S.q=b.dataset.try;sync();change();document.querySelector('#listPane .open')?.focus({preventScroll:true})}
  else if(b.dataset.rest!=null&&b.closest('.det'))openRest(b);
  else if(b.dataset.show!=null){showMap(true);showRow(D[+b.dataset.show]);const r=$('mapbox').getBoundingClientRect(),h=barBox().offsetHeight;if(r.top<h-5||r.bottom>innerHeight)scrollBy(0,r.top-h)}
  else if(b.dataset.near){if(full){depth=0;drawCard();expand(false)}const [i,j]=b.dataset.near.split(',').map(Number),m=D[i],p=m.b[j];Object.assign(S,{q:'',near:{x:p.x,y:p.y,label:m.n+(p.n&&p.n!=='Branch'?', '+p.n:'')}});sync();change()}
  else if(b.id==='moreBtn'){shown+=60;draw()}});

/* Start ------------------------------------------------------------------- */
async function start(){
  try{const r=await fetch('merchants.json');if(!r.ok)throw 0;const j=await r.json();DATE=j.updated;D=j.merchants}
  catch(e){$('count').textContent='The list did not load';$('listPane').innerHTML='<div class="empty"><p>Check your connection, then reload the page.</p></div>';return}
  $('date').textContent=', '+DATE;
  D.sort((a,b)=>a.n.localeCompare(b.n,'en',{sensitivity:'base',numeric:true}));
  const at={},ac={},fc={},cc={};
  const place=(name,b,area)=>{const k=placeKey(name);let p=places.get(k);if(!p)places.set(k,p=new Set());if(area||!p.name){p.name=name;p.area=p.area||area}p.add(b)};
  D.forEach((m,i)=>{m._i=i;cc[m.c]=(cc[m.c]||0)+1;if(m.f)fc[m.f]=(fc[m.f]||0)+1;(m.a||[]).forEach(a=>ac[a]=(ac[a]||0)+1);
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
  for(const el of catRows)el.innerHTML=`<button type="button" data-k="">All</button>`+cats.map(c=>`<button type="button" data-k="${esc(c)}"><span class="bd has ${tone(c)}">${pic(c)}</span>${esc(shortName(c))}</button>`).join('');
  $('foods').innerHTML=Object.keys(fc).filter(f=>fc[f]>2).sort((a,b)=>fc[b]-fc[a]||a.localeCompare(b)).map(f=>`<button type="button" aria-pressed="false" data-f="${esc(f)}">${esc(f)} ${fc[f]}</button>`).join('');
  S.q=$('q').value;sync();lights();draw();drawMap();
}
start();
}
