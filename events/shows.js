import {watchSchedule} from '/hours.js?v=lineup1';
import {setupSharing} from './share.js?v=1';
 let shows=[];
 function escapeText(value){
  const el=document.createElement('span');
  el.textContent=value;
  return el.innerHTML;
 }
 const $=id=>document.getElementById(id);
 let art,palette;
 const date=(s,opts)=>s.todayLabel && !opts.weekday?s.todayLabel:new Date(s.day+'T12:00').toLocaleDateString('en-US',opts);
 const time=t=>new Date('2000-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:t.endsWith('00')?undefined:'2-digit'});
 const deck=$('deck'),list=$('list'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const sheet=setupSharing(()=>shows[active],time);
 const icons={
 date:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2',
 time:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'};
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
 const wrap=i=>(i+shows.length)%shows.length;
 let active=0,current,drag=null,sequence=0;
 const ease='cubic-bezier(.17,.83,.2,1)';
 const animate=(el,frames,duration,delay=0,easing=ease)=>motion.matches?null:el.animate(frames,{duration,delay,easing,fill:'backwards'});
 function make(i){
  const s=shows[i],p=palette(s.color,s),[a,b,c,d]=p;
  const card=document.createElement('article');
  card.className='card';card.setAttribute('aria-label',s.artist);
  card.style.cssText='--a:'+a+';--b:'+b+';--c:'+c+';--d:'+d;
  const parts=s.artist.split(' '),last=parts.pop();
  card.innerHTML=`<div class="poster">
  <div class="scenery">${art(s.design,p,'card'+(++sequence))}
  <div class="sparks">${Array.from({length:12},(_,j)=>'<i style="top:'+(8+(j*17)%53)+'%;left:'+(8+(j*37)%87)+'%;animation-delay:-'+j*.43+'s;font-size:'+(8+j%4*4)+'px">✦</i>').join('')}</div></div>
  <div class="copy"><div class="label"><span class="eq" aria-hidden="true">${[5,13,22,10,19,26,10,17,7].map((h,j)=>'<i style="height:'+h+'px;animation-delay:-'+j*.31+'s"></i>').join('')}</span>Live at Rhythm &amp; Rails</div>
  <h1><span class="first">${escapeText(parts.join(' '))}</span><span class="last">${escapeText(last)}</span></h1>
  <div class="badges">${s.genre.split(', ').map(escapeText).join('<b>✦</b>')}</div></div></div>
  <div class="info">
   <div class="part">${icon('date')}<div><small>${date(s,{weekday:'long'})}</small><strong>${date(s,{month:'short',day:'numeric',year:'numeric'})}</strong></div></div>
   <div class="part">${icon('time')}<div><small>Central time</small><strong>${time(s.start)} – ${time(s.end)}</strong></div></div>
   <div class="venue">${icon('pin')}<div><small>Old Town Helena</small><strong>4161 Helena Rd, Helena, AL</strong></div></div>
  </div>`;
  deck.append(card);
  fit(card);
  return card
 }
 function fit(card){
  if(!card)return;
  const width=card.querySelector('.copy').offsetWidth;
  for(const title of card.querySelectorAll('h1 span')){
  title.style.transform='scaleX('+Math.min(1,width*(width<card.clientWidth*.8?.83:.91)/Math.max(1,title.offsetWidth))+')';
  }
 }
 function reveal(card,dir){
  const scene=card.querySelector('.scenery');
  animate(scene,[{transform:'translateX('+dir*18+'%) scale(1.28)',opacity:.15},{transform:'translateX(0) scale(1)',opacity:1}],940);
  const artboard=scene.querySelector('svg');
  if(!motion.matches)artboard.animate([{transform:'scale(1.01)'},{transform:'scale(1.065) translateY(-.5%)'}],{duration:7300,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  card.querySelectorAll('.label,.first,.last,.badges,.part,.venue').forEach((el,j)=>{
   animate(el,[{translate:dir*50+'px 38px',opacity:0,clipPath:'inset(0 0 100% 0)'},{translate:'0 -3px',opacity:1,clipPath:'inset(0 0 0 0)',offset:.77},{translate:'0 0',opacity:1,clipPath:'inset(0)'}],540,75+j*53)
  });
 }
 function update(){
  const s=shows[active],p=palette(s.color,s);
  document.body.style.setProperty('--night',p[3]);
  document.body.style.setProperty('--accent',p[2]);
  $('upnext').textContent=shows[wrap(active+1)].artist;
  $('announce').textContent=s.artist+', '+date(s,{dateStyle:'full'})+', '+time(s.start)+' Central';
  for(const id of ['progress','items'])Array.from($(id).children).forEach((el,i)=>el.setAttribute('aria-current',String(active===i)));
 }
 function go(i,dir=Math.sign(i-active)){
  if(drag||shows.length<2)return;
  i=wrap(i);if(i===active)return;
  const old=current;
  deck.querySelectorAll('.out').forEach(e=>e.remove());
  active=i;current=make(i);update();
  old.classList.add('out');old.setAttribute('aria-hidden','true');old.style.zIndex='2';old.style.pointerEvents='none';
  const start=getComputedStyle(old).transform;
  old.getAnimations().forEach(a=>a.cancel());
  const exit=animate(old,[{transform:start,opacity:1},{transform:'translate3d('+(-dir*112)+'%,8%,0) rotate('+(-dir*13)+'deg) scale(.9)',opacity:.2}],580,0,'cubic-bezier(.35,.02,.19,1)');
  if(exit)exit.onfinish=()=>old.remove();else old.remove();
  animate(current,[{transform:'translate3d('+dir*48+'%,0,-330px) rotateY('+(-dir*32)+'deg) rotate('+dir*5+'deg)',opacity:.5},{transform:'translate3d(0,0,0)',opacity:1}],760);
  reveal(current,dir)
 }
 function buildList(){
 $('items').replaceChildren();
 $('progress').replaceChildren();
 shows.forEach((s,i)=>{
  for(const id of ['progress','items']){
   const b=document.createElement('button');
   b.setAttribute('aria-label',s.artist+' · '+date(s,{dateStyle:'medium'}));
   if(id==='items')b.innerHTML=art(s.design,palette(s.color,s),'mini'+i)+'<span><b>'+escapeText(s.artist)+'</b><small>'+date(s,{month:'short',day:'numeric'})+' · '+time(s.start)+' CT</small></span><span>↗</span>';
   b.onclick=()=>{if(list.open)list.close();go(i)};
   $(id).append(b);
  }
 });
 }
 $('next').onclick=()=>go(active+1);$('prev').onclick=()=>go(active-1);
 $('browse').onclick=()=>list.showModal();$('close').onclick=()=>list.close();
 list.onclick=e=>{if(e.target===list)list.close()};
 document.onkeydown=e=>{
  if(sheet.open||list.open||e.repeat||e.metaKey||e.altKey||e.ctrlKey)return;
  if(e.key==='ArrowRight')go(active+1);
  if(e.key==='ArrowLeft')go(active-1);
 };
 deck.onpointerdown=e=>{
  if(shows.length<2||!e.isPrimary||e.button!==0)return;
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,t:performance.now()};
  deck.setPointerCapture(e.pointerId);deck.classList.add('drag');
 };
 deck.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||motion.matches)return;
  const x=e.clientX-drag.x,dx=x/deck.offsetWidth;
  current.style.transform='translate3d('+x+'px,'+Math.abs(dx)*6+'%,0) rotate('+dx*12+'deg) rotateY('+dx*15+'deg)';
  current.querySelector('.scenery').style.translate=x*.14+'px 0';
 };
 function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,dt=performance.now()-drag.t;
  drag=null;deck.classList.remove('drag');
  if(e.type==='pointerup' && Math.abs(dx)>Math.abs(dy)*1.1 && Math.abs(dx)>(dt<300?32:Math.min(95,deck.offsetWidth*.18)))go(active+(dx<0?1:-1));
  else{
   const from=current.style.transform;current.style.transform='';current.querySelector('.scenery').style.translate='';
   if(from)animate(current,[{transform:from},{transform:'none'}],420,0,'cubic-bezier(.2,1.45,.42,1)')
  }
 }
 deck.onpointerup=deck.onpointercancel=deck.onlostpointercapture=release;
 let lastWheel=-1000;
 deck.addEventListener('wheel',e=>{
  if(e.ctrlKey || sheet.open || list.open)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(Math.abs(delta)<14||performance.now()-lastWheel<850)return;
  lastWheel=performance.now();go(active+Math.sign(delta));
 },{passive:true});

 document.fonts.ready.then(()=>fit(current));
 window.addEventListener('resize',()=>fit(current));

const intermission=$('between');
let initialized=false;
function render(next){
 const previous=shows[active];
 shows=next;
 document.body.classList.toggle('single',shows.length<2);
 $('browse').disabled=!shows.length;
 document.body.classList.toggle('between',!shows.length);
 buildList();
 if(!shows.length){
  sheet.close();
  list.close();
  $('upnext').textContent='';
  $('announce').textContent='Between sets. New shows will appear here automatically.';
  document.body.style.removeProperty('--night');
  document.body.style.removeProperty('--accent');
  if(!intermission.isConnected)deck.replaceChildren(intermission);
  active=0;
  current=drag=null;
  deck.classList.remove('drag');
  return;
 }
 const found=shows.findIndex(s=>s.day===previous?.day && s.start===previous.start);
 active=found<0 ? Math.min(active,shows.length-1) : found;
 if(JSON.stringify(previous)!==JSON.stringify(shows[active]) || shows.length===1 && drag){
  sheet.close();
  drag=null;
  deck.classList.remove('drag');
  deck.replaceChildren();
  current=make(active);
  reveal(current,1);
 }
 update();
}

async function refresh(){
 try{
  const response=await fetch('https://rr-stage-preview.krk9747.workers.dev/schedule',{
   cache:'no-store',signal:AbortSignal.timeout(9000)
  });
  if(!response.ok)throw Error('Schedule unavailable');
  const {posters}=await response.json();
  const next=posters.map(s=>({...s,genre:s.genre||'Live music'}))
   .sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
  if(next.length && !window.venuePosters){
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://rr-stage-preview.krk9747.workers.dev/lineup.js?v=4';
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
   });
  }
  if(next.length)({art,palette}=window.venuePosters);
  if(!initialized || JSON.stringify(next)!==JSON.stringify(shows))render(next);
  initialized=true;
 }catch(error){
  if(!initialized)$('announce').textContent='Reconnecting to the lineup…';
  console.warn('Lineup update failed',error);
 }
}

// Serialize the initial fetch with socket updates and background retries.
let loading=false,again=false;
async function sync(){
 if(loading){again=true;return}
 loading=true;
 do{
  again=false;
  await refresh();
 }while(again);
 loading=false;
}
watchSchedule(sync,15000);
sync();
