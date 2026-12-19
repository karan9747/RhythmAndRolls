const managing=location.pathname==='/admin/menu';
const endpoint=managing?location.origin+'/admin/catalog':'https://rr-stage-preview.krk9747.workers.dev/menu';
const one=s=>document.querySelector(s),many=s=>[...document.querySelectorAll(s)],$=id=>document.getElementById(id);
const groups=many('.list .group'),catalog=[];
const icons={'Cocktails':'M3 4h18l-9 10zM12 14v7m-5 0h10M7 8h10','Beer':'M4 8v13h12V8m0 2h3q2 0 2 2v4q0 2-2 2h-3M8 11v6m4-6v6M4 8a3 3 0 0 1 1-6q3-2 5 1a3 3 0 0 1 5 1q4 1 1 4Z','Wine':'M7 3h10l1 6a6 6 0 0 1-12 0zM6 9h12m-6 6v6m-4 0h8'};
icons.Burgers='M3 10a9 7 0 0 1 18 0H3Zm0 4h18M3 17h18q0 4-4 4H7q-4 0-4-4Z';
icons.Combos='M2 8h11v13H2zm13 2h7l-1 11h-5zM18 10l1-6h3M5 8V3m3 5V2m3 6V4';
const nav=one('nav'),hero=one('.hero'),list=one('.list'),search=one('.search'),input=one('#find input');
const panels=many('.list .panel');

panels.forEach((p,i)=>{
 p.querySelector('h2').dataset.number='0'+(i+1);
 p.dataset.category=p.getAttribute('aria-label');
});
const sections={
 drinks:[list,[],'Drinks <i>Menu</i>','../menu/coltrane.jpg','Live music · Craft cocktails · Cold Alabama beer'],
 food:[$('foodMenu'),[],'Food <i>Menu</i>','food.jpg','Good food made for good company.'],
 happy:[$('specials'),[],'Happy <i>Hour</i>','../menu/drink-images/electric-slide-margarita.jpg','Good company. Great pours.']
};
let page,selected,choices=[],start;
const motion=()=>reducedMotion.matches?'instant':'smooth';
let destination=null;
const header=one('.top');
const pinnedHeight=()=>header.offsetHeight+nav.offsetHeight;
function underline(rail,active){
 if(active)rail.style.setProperty('--line-x',active.offsetLeft+'px');
 rail.style.setProperty('--line-width',(active?.offsetWidth||0)+'px');
}
function alignLines(){
 if(managing)return;
 underline(one('.tabs'),one('.tabs [aria-current]'));
 underline($('sub'),one('#sub [aria-pressed=true]'));
}
new ResizeObserver(alignLines).observe(nav);
document.fonts.ready.then(alignLines);
function mark(category){
 const rail=$('sub');
 if(selected===category&&rail.querySelector('[aria-pressed]'))return;
 selected=category;
 for(const button of rail.children){
  const active=button.dataset.category===category;
  if(button.getAttribute('aria-pressed')===String(active))continue;
  button.setAttribute('aria-pressed',active);
  if(active&&rail.scrollWidth>rail.clientWidth){
   const delta=button.getBoundingClientRect().left-rail.getBoundingClientRect().left;
   if(delta<0||delta+button.offsetWidth>rail.clientWidth)
    rail.scrollBy({left:delta+(button.offsetWidth-rail.clientWidth)/2,behavior:motion()});
  }
 }
 underline(rail,rail.querySelector('[aria-pressed=true]'));
}
function sync(){
 if(!page||managing||$('rail').hidden)return;
 const visible=sections[page][1].filter(el=>!el.hidden);
 const edge=pinnedHeight()+32;
 const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
 let active=visible.filter(el=>el.getBoundingClientRect().top<=edge).pop();
 if(bottom&&scrollY>1)active=visible.at(-1);
 if(!active||scrollY<=1)active=visible[0];
 // A short section may already be visible with no room to scroll it higher.
 if(destination&&bottom&&visible.includes(destination)){
  const y=destination.getBoundingClientRect().top;
  if(y>=pinnedHeight()&&y<innerHeight)active=destination;
 }
 mark(active?.dataset.category);
}
function jump(section){
 destination=section||null;
 const banner=$('banner');
 const top=section?section.getBoundingClientRect().top+scrollY
   -(banner.inert?banner.offsetHeight:0)-pinnedHeight()-16:0;
 scrollTo({top:Math.max(0,top),behavior:motion()});
 sync();
}
for(const event of ['wheel','touchstart','pointerdown','keydown']){
 window.addEventListener(event,()=>{destination=null},{passive:true});
}
function filter(){
 const q=input.value.toLowerCase().trim();
 let count=0;
 for(const item of sections[page][1]){
  if(page==='drinks'){
   for(const r of item.querySelectorAll('li'))r.hidden=!r.textContent.toLowerCase().includes(q);
   for(const g of item.querySelectorAll('.group'))g.hidden=!g.querySelector('li:not([hidden])');
   item.hidden=!item.querySelector('li:not([hidden])');
  }
  if(!item.hidden)count++;
 }
 $('empty').hidden=!!count;sync();
}
function go(k,c){
 const hash='#'+k+(c?'/'+encodeURIComponent(c):'');
 if(location.hash===hash)route();else location.hash=hash;
}
function route(refresh=false){
 if(managing)return;
 sections.drinks[1]=panels.filter(p=>p.querySelector('li'));
 for(const p of panels)p.hidden=!p.querySelector('li');
 sections.food[1]=many('#foodMenu .group');
 sections.happy[1]=many('.dealGroup');
 const available=Object.keys(sections);
 const [key,cat]=location.hash.slice(1).split('/');
 const anchor=groups.find(g=>g.id===key)||panels.find(p=>p.id===key);
 const previous=page;
 page=available.includes(key)?key:available[0]||'drinks';
 const [panel,items,title,src,caption]=sections[page];
 const target=page==='food'&&!items.length?$('kitchen'):panel;
 choices=[...new Set(items.map(i=>i.dataset.category))];
 const category=choices.length>1?choices.find(c=>encodeURIComponent(c)===cat):undefined;
 const section=category?items.find(i=>i.dataset.category===category):null;
 if(!refresh&&category&&!$('find').hidden){
  input.value='';$('find').hidden=true;search.setAttribute('aria-expanded','false');
 }
 $('banner').inert=!!category;
 $('banner').classList.toggle('collapsed',!!category);

 for(const k in sections)sections[k][0].hidden=sections[k][0]!==target;
 $('kitchen').hidden=target!==$('kitchen');
 for(const a of many('.tabs a')){
  if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  a.onclick=e=>{e.preventDefault();go(a.hash.slice(1))};
 }

 if(previous!==page){
  one('h1').innerHTML=title;one('.hero img').src=src;one('.hero img').alt='';one('.hero p:last-child').textContent=caption;
  input.value='';$('find').hidden=true;search.setAttribute('aria-expanded','false');search.hidden=page!=='drinks';
 }
 $('sub').replaceChildren();$('rail').hidden=choices.length<=1;

 for(const c of choices.length>1?choices:[]){
  const b=node('button',c);b.dataset.category=c;
  if(Object.hasOwn(icons,c))b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[c]+'"/></svg>');
  b.onclick=()=>go(page,c);
  $('sub').append(b);
  if(!refresh&&category===c&&previous===page)b.focus({preventScroll:true});
 }
 filter();alignLines();
 if(refresh&&previous){
  if(destination&&!destination.isConnected){
   destination=items.find(el=>el.dataset.category===destination.dataset.category);
   sync();
  }
  return;
 }
 jump(anchor||section);
 if(previous&&previous!==page&&!reducedMotion.matches){
  const dir=available.indexOf(page)-available.indexOf(previous);
  target.animate([{opacity:.1,transform:'translateX('+Math.sign(dir)*28+'px)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
 }
}
search.onclick=()=>{
 $('find').hidden=!$('find').hidden;search.setAttribute('aria-expanded',!$('find').hidden);
 if($('find').hidden){input.value='';filter()}else input.focus({preventScroll:true});
};
input.oninput=()=>{filter();if(scrollY>$('banner').offsetHeight)scrollTo({top:$('banner').offsetHeight,behavior:'instant'})};
document.onkeydown=e=>{if(e.key==='Escape'){if(!$('find').hidden)search.click()}};
window.addEventListener('hashchange',()=>route());window.addEventListener('scroll',sync,{passive:true});
window.addEventListener('resize',()=>{sync();alignLines()});
$('public').addEventListener('touchstart',e=>{start=e.touches.length===1&&!e.target.closest('nav,input')?e.touches[0]:null},{passive:true});
$('public').addEventListener('touchend',e=>{
 if(!start)return;
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
 start=null;if(Math.abs(dx)<58||Math.abs(dx)<Math.abs(dy)*1.5)return;
 const next=choices[choices.indexOf(selected)+(dx<0?1:-1)];
 if(next&&choices.length>1)go(page,next);
},{passive:true});
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const state={live:true,offers:[]};
function localNow(){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts().map(p=>[p.type,p.value]));
 return {day:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute}
}
const formatDay=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const formatTime=t=>new Date('2000-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:t.endsWith(':00')?undefined:'2-digit'});
const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2});
function node(tag,text,cls){const el=document.createElement(tag);el.textContent=text||'';if(cls)el.className=cls;return el}
function renderDeals(){
 const {day,time}=state.live?localNow():state,wd=new Date(day+'T12:00').getDay();
 $('testDay').value=day;$('testTime').value=time;$('now').textContent=formatDay(day)+' · '+formatTime(time)+' CT';
 $('deals').replaceChildren();$('schedule').replaceChildren();
 const byCategory=new Map();
 let count=0;
 state.offers.forEach((o,i)=>{
  const paused=!o.custom&&!catalog.some(p=>p.name===o.name);
  const live=!paused&&(o.date?o.date===day:o.days.includes(wd))&&o.start<=time&&time<o.end;
  const product=!o.custom&&catalog.find(p=>p.name===o.name),photo=node('img');photo.src=o.photo?.thumb||product?.src||'../rhythm-rails-logo.png';photo.alt='';
  const windowLabel=formatTime(o.start)+' – '+formatTime(o.end);
  const label=o.date?formatDay(o.date)+' · '+o.date.slice(0,4)+' · Once':'Every '+o.days.map(n=>days[n]).join(', ');
  if(live){
   count++;
   const card=node('article','','deal'),copy=node('div'),price=node('div','','price');
   card.dataset.category=product?.category||'Specials';
   copy.append(node('span','Until '+formatTime(o.end)),node('h3',o.name),node('p',(product&&product?.tasting)||'House special'));
   price.append(node('b',money(o.price)));if(product&&product.price>o.price)price.append(node('del',money(product.price)));
   card.append(photo.cloneNode(),copy,price);
   const category=card.dataset.category;
   if(!byCategory.has(category)){
    const section=node('section','','dealGroup');
    section.dataset.category=category;
    section.append(node('h3',category));
    byCategory.set(category,section);
    $('deals').append(section);
   }
   byCategory.get(category).append(card);
  }
  const item=node('article','','adminrow'),copy=node('div'),actions=node('div','','actions');
  copy.append(node('small',paused?'Paused · Off menu':live?'● Showing now':o.date&&(o.date<day||o.date===day&&time>=o.end)?'Ended':'Scheduled',live?'active':''),node('h4',o.name+' · '+money(o.price)),node('p',label+' · '+windowLabel));
  const edit=node('button','Edit'),remove=node('button','Remove');edit.disabled=paused;edit.onclick=()=>editItem(i);
  remove.onclick=()=>{if(confirm('Remove '+o.name+' from Happy Hour?'))saveOffers(state.offers.filter((_,index)=>index!==i),'saveStatus')};
  actions.append(edit,remove);item.append(photo,copy,actions);$('schedule').append(item);
 });
 $('count').textContent=count+' showing now';
 if(!count)$('deals').innerHTML='<div class="empty"><h2>Between rounds.</h2><p>Happy Hour is off the clock. The full drinks menu is still here.</p><a class="cta" href="#drinks">Browse drinks →</a></div>';
 document.querySelector('#specials h2').hidden=!count;
}
setInterval(()=>{
 if(document.hidden||!state.live||!state.offers.length)return;
 const now=localNow();
 if($('testTime').value!==now.time||$('testDay').value!==now.day){
  const hadDeals=!!one('.deal');
  renderDeals();
  if(page==='happy'||hadDeals!==!!one('.deal'))route(true);
 }
},1000);
for(const p of catalog)$('drink').add(new Option(p.name+' · '+money(p.price),p.name));
$('drink').add(new Option('Custom item',''));
days.forEach((day,i)=>{const l=node('label'),c=node('input');c.type='checkbox';c.value=i;l.append(c,node('span',day));$('week').append(l)});
const checks=[...$('week').querySelectorAll('input')];
function fields(){
 const once=$('repeat').value==='once';
 $('exact').hidden=!once;$('date').required=once;document.querySelector('fieldset').hidden=once;
 $('photoField').hidden=$('other').hidden=!!$('drink').value;$('nameField').required=!$('drink').value;
}
$('repeat').onchange=fields;$('drink').onchange=fields;
let editing;
function editItem(i){
 editing=i;
 const o=state.offers[i],preset=state.live?localNow():state;
 $('heading').textContent=o?'Edit special':'Add item';
 setPhoto(o?.photo);
 $('drink').value=o?.custom?'':o?catalog.find(p=>p.name===o.name)?.name||'':catalog[0]?.name||'';
 $('nameField').value=o?.name||'';$('amount').value=o?.price??'';
 $('repeat').value=o?.date?'once':'weekly';$('date').value=o?.date||preset.day;
 checks.forEach(c=>c.checked=(o?.days||[new Date(preset.day+'T12:00').getDay()]).includes(+c.value));
 $('start').value=o?.start||'17:00';$('end').value=o?.end||'19:00';$('error').textContent='';
 fields();$('editor').showModal();
}
$('add').onclick=()=>editItem(-1);
$('close').onclick=$('cancel').onclick=()=>$('editor').close();
$('form').onsubmit=async e=>{
 e.preventDefault();
 const o={name:$('drink').value||$('nameField').value.trim(),price:+$('amount').value,start:$('start').value,end:$('end').value};
 if(!o.name)return $('error').textContent='Enter the item name.';
 if(o.start>=o.end)return $('error').textContent='End time must be later on the same day.';
 if($('repeat').value==='once')o.date=$('date').value;
 else{o.days=checks.filter(c=>c.checked).map(c=>+c.value);if(!o.days.length)return $('error').textContent='Select at least one day.'}
 if(!$('drink').value){o.custom=true;o.photo=photoDraft}
 const offers=state.offers.slice();
 if(editing===-1)offers.unshift(o);else offers[editing]=o;
 if(await saveOffers(offers,'error'))$('editor').close()
};

// Keep the uncropped source with the applied square so the crop is reversible.
let photoDraft, image, draft, drag, photoVersion=0;
const canvas=$('crop'),ctx=canvas.getContext('2d',{alpha:false}),size=canvas.width;
function setPhoto(photo){
 photoDraft=photo;
 $('thumb').hidden=$('adjust').hidden=$('clearPhoto').hidden=!photo;
 if(photo)$('thumb').src=photo.thumb;else $('thumb').removeAttribute('src');
 $('pick').textContent=photo?'Replace':'＋ Add photo';
 $('photoNote').textContent=photo?'Square crop · 1:1':'Optional · JPG, PNG or WebP';
}
function paintCrop(){
 const side=Math.min(image.width,image.height)/draft.zoom;
 const clamp=(v,max)=>Math.min(max-side/2,Math.max(side/2,v));
 draft.x=clamp(draft.x,image.width);
 draft.y=clamp(draft.y,image.height);
 ctx.fillStyle='#fcf8ef';ctx.fillRect(0,0,size,size);
 ctx.drawImage(image,draft.x-side/2,draft.y-side/2,side,side,0,0,size,size);
 $('percent').textContent=Math.round(draft.zoom*100)+'%';
 $('zoom').value=draft.zoom;
}
function resetCrop(){
 Object.assign(draft,{zoom:1,x:image.width/2,y:image.height/2});paintCrop();
}
function cropLoading(loading){
 $('cropLoading').hidden=!loading;
 $('cropControls').hidden=loading;
 $('applyCrop').disabled=$('resetCrop').disabled=loading;
}
async function cropPhoto(file){
 const version=++photoVersion;
 $('save').disabled=$('pick').disabled=true;
 cropLoading(true);
 $('cropper').showModal();
 try{
  let source=photoDraft?.source;
  if(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();
   const url=URL.createObjectURL(file);
   try{
    const original=new Image();original.src=url;await original.decode();
    if(version!==photoVersion||!$('cropper').open)return;
    const ratio=Math.min(1,1600/Math.max(original.width,original.height));
    const temp=document.createElement('canvas');
    temp.width=Math.max(1,Math.round(original.width*ratio));temp.height=Math.max(1,Math.round(original.height*ratio));
    const c=temp.getContext('2d');c.fillStyle='#fcf8ef';c.fillRect(0,0,temp.width,temp.height);
    c.drawImage(original,0,0,temp.width,temp.height);source=temp.toDataURL('image/jpeg',.89);
   }finally{URL.revokeObjectURL(url)}
  }
  const loaded=new Image();loaded.crossOrigin='anonymous';loaded.src=source;await loaded.decode();
  if(version!==photoVersion||!$('cropper').open)return;
  image=loaded;draft=file?{source}:{...photoDraft};
  if(file)resetCrop();else paintCrop();
  setPhoto(photoDraft);cropLoading(false);
 }catch{
  if(version!==photoVersion||!$('cropper').open)return;
  $('cropper').close();
  $('photoNote').textContent='Could not open that image. Try a JPG, PNG or WebP.';
 }
 finally{if(version===photoVersion)$('save').disabled=$('pick').disabled=false}
}
$('editor').addEventListener('close',()=>{photoVersion++;$('save').disabled=$('pick').disabled=false});
$('pick').onclick=()=>$('upload').click();
$('upload').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)cropPhoto(file)};
$('adjust').onclick=()=>cropPhoto();
$('clearPhoto').onclick=()=>setPhoto(null);
$('zoom').oninput=e=>{draft.zoom=+e.target.value;paintCrop()};
$('resetCrop').onclick=resetCrop;
$('cancelCrop').onclick=()=>$('cropper').close();
$('applyCrop').onclick=()=>{
 setPhoto({...draft,thumb:canvas.toDataURL('image/jpeg',.89)});
 $('cropper').close();
};
$('cropper').onclose=()=>{
 if($('cropper').open)return;
 photoVersion++;
 $('save').disabled=$('pick').disabled=false;
 drag=null;draft=null;image=null;
};
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return;
 canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
};
function pan(dx,dy){
 const scale=Math.min(image.width,image.height)/draft.zoom/canvas.clientWidth;
 draft.x-=dx*scale;draft.y-=dy*scale;paintCrop();
}
canvas.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 pan(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onkeydown=e=>{
 const delta={ArrowUp:[0,-6],ArrowDown:[0,6],ArrowLeft:[-6,0],ArrowRight:[6,0]}[e.key];
 if(delta){e.preventDefault();pan(...delta)}
};
