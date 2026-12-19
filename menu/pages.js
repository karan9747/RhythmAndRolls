const managing=location.pathname==='/admin/menu';
const endpoint=managing?location.origin+'/admin/catalog':'https://rr-stage-preview.krk9747.workers.dev/menu';
const rows=[...document.querySelectorAll('.list li')],panels=[...document.querySelectorAll('.list .panel')],links=[...document.querySelectorAll('nav a')];
const find=document.querySelector('#find'),input=find.querySelector('input'),toggle=document.querySelector('.search'),nav=document.querySelector('nav');
panels.forEach((p,i)=>p.querySelector('h2').dataset.number='0'+(i+1));
for(const [i,row] of rows.entries()){
 const img=new Image();
 img.alt='';img.loading=i<4?'eager':'lazy';img.src=profiles[row.querySelector('h4').textContent].image.file;
 row.prepend(img);
 row.onclick=e=>{if(!e.target.closest('button'))row.querySelector('button').click()};
}
const $=id=>document.getElementById(id), groups=[...document.querySelectorAll('.list .group')];
const pages=['drinks','food','happy'],targets=[document.querySelector('.list'),$('kitchen'),$('specials')],hero=document.querySelector('.hero');
const tabs=[...document.querySelectorAll('.tabs a')];
let page=0;
groups.forEach((g,i)=>{
 g.id='group'+i;
 const a=document.createElement('a');a.href='#'+g.id;a.textContent=g.querySelector('h3').textContent;
 const small=document.createElement('small');small.textContent=g.closest('.panel').getAttribute('aria-label');a.append(small);$('jumpList').append(a);
});
function dropdown(on){$('jumpList').hidden=!on;$('current').setAttribute('aria-expanded',on)}
$('current').onclick=()=>dropdown($('jumpList').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('#current,#jumpList'))dropdown(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')dropdown(false)});
function sync(){
 if(page!==0||$('public').hidden)return;
 const compact=nav.getBoundingClientRect().top<=1;
 nav.classList.toggle('compact',compact);
 if(!compact)dropdown(false);
 const active=groups.filter(g=>!g.hidden);
 const edge=nav.offsetHeight+74;
 const g=active.filter((group,i)=>{
  const panel=group.parentElement;
  const first=panel!==active[i-1]?.parentElement;
  return (first?panel:group).getBoundingClientRect().top<edge;
 }).pop()||active[0];
 const next=g?.querySelector('h3').textContent||'No matches';
 const label=g?.closest('.panel').getAttribute('aria-label')||'Drinks';
 if($('current').querySelector('strong').textContent!==next||$('current').querySelector('small').textContent!==label){
  $('current').querySelector('small').textContent=label;
  $('current').querySelector('strong').textContent=next;
  if(!reducedMotion.matches)$('current').querySelector('span').animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:210});
 }
}
function filter(){
 const q=input.value.trim().toLowerCase();
 for(const r of rows)r.hidden=!r.textContent.toLowerCase().includes(q);
 for(const group of document.querySelectorAll('.list .group'))group.hidden=!group.querySelector('li:not([hidden])');
 for(const p of panels)p.hidden=!p.querySelector('li:not([hidden])');
 document.querySelector('#empty').hidden=panels.some(p=>!p.hidden);
 sync();
}
function search(open){
 find.hidden=!open;toggle.setAttribute('aria-expanded',open);toggle.querySelector('span').textContent=open?'Close search':'Search drinks';
 if(open)input.focus({preventScroll:true});else{input.value='';filter();toggle.focus({preventScroll:true})}
}
toggle.onclick=()=>search(find.hidden);
input.onkeydown=e=>{if(e.key==='Escape')search(false)};
input.oninput=()=>{filter();scrollTo({top:hero.offsetTop+hero.offsetHeight,behavior:'instant'})};
window.addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',sync);
function route(){
 const hash=managing?'admin':location.hash.slice(1).replace(/^admin$/,'drinks');
 $('public').hidden=hash==='admin';$('admin').hidden=hash!=='admin';
 dropdown(false);
 if(hash!=='top')$('foodMenu').hidden=true;
 if(hash==='admin'){scrollTo({top:0,behavior:'instant'});renderDeals();return}
 const anchor=groups.find(g=>g.id===hash)||panels.find(p=>p.id===hash);
 if(!find.hidden)search(false);
 if(anchor&&page!==0){
  page=0;targets.forEach((t,i)=>t.hidden=i!==0);
  hero.hidden=false;toggle.hidden=false;
  hero.querySelector('h1').innerHTML='Drinks <i>Menu</i>';
  hero.querySelector('img').src='../menu/coltrane.jpg';
  hero.querySelector('img').alt='The Coltrane';
  hero.querySelector('p:last-child').textContent='Live music · Craft cocktails · Cold Alabama beer';
  tabs.forEach(a=>a.hash==='#drinks'?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 }
 if(!anchor&&hash!=='top'){
  const old=page;
  page=Math.max(0,pages.indexOf(hash));
  targets.forEach((t,i)=>t.hidden=i!==page);
  if(page===1&&$('foodMenu').querySelector('li')){$('foodMenu').hidden=false;$('kitchen').hidden=true}
  nav.classList.remove('compact');
  toggle.hidden=page!==0;
  tabs.forEach(a=>a.hash==='#'+pages[page]?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  hero.hidden=false;
  const [heading,image,alt,caption]=[
   ['Drinks <i>Menu</i>','../menu/coltrane.jpg','The Coltrane','Live music · Craft cocktails · Cold Alabama beer'],
   ['Food <i>Menu</i>','food.jpg','Double cheeseburger on a toasted bun','Good food made for good company.'],
   ['Happy <i>Hour</i>','../menu/drink-images/electric-slide-margarita.jpg','Electric Slide Margarita','Good company. Great pours.']
  ][page];
  hero.querySelector('h1').innerHTML=heading;
  hero.querySelector('img').src=image;
  hero.querySelector('img').alt=alt;
  hero.querySelector('p:last-child').textContent=caption;
  renderDeals();
  if(old!==page&&!reducedMotion.matches)for(const t of [targets[page],hero])t.animate([{opacity:.1,transform:'translateX('+((page-old)>0?35:-35)+'px)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
 }
 if(anchor)anchor.scrollIntoView();else scrollTo({top:0,behavior:'instant'});
 sync();
}
document.querySelectorAll('.tabs a,#jumpList>a,.brand,footer a').forEach(a=>a.onclick=e=>{
 e.preventDefault();if(location.hash===a.hash)route();else location.hash=a.hash;
});
window.addEventListener('hashchange',route);
let finger;
$('public').addEventListener('touchstart',e=>{finger=e.touches.length===1&&!e.target.closest('input')?e.touches[0]:null},{passive:true});
$('public').addEventListener('touchend',e=>{
 if(!finger)return;
 const x=e.changedTouches[0].clientX-finger.clientX,y=e.changedTouches[0].clientY-finger.clientY;
 const dest=page+(x<0?1:-1);
 if(Math.abs(x)>65&&Math.abs(x)>Math.abs(y)*1.8&&pages[dest])location.hash=pages[dest];
 finger=null;
},{passive:true});
const catalog=rows.map(r=>({name:r.querySelector('h4').textContent,price:+r.querySelector('.item>span').textContent.slice(1),src:r.querySelector('img').src}));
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
   copy.append(node('span','Until '+formatTime(o.end)),node('h3',o.name),node('p',(product&&product?.tasting)||'House special'));
   price.append(node('b',money(o.price)));if(product&&product.price>o.price)price.append(node('del',money(product.price)));
   card.append(photo.cloneNode(),copy,price);$('deals').append(card);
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
setInterval(()=>{if(state.live)renderDeals()},10000);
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
route();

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
