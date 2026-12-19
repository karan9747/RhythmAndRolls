function showPhoto(img,photo){
 const {src,x=0.5,y=0.5,z=1}=photo;
 if(img.getAttribute('src')!==src)img.src=src;
 img.style.objectPosition=img.style.transformOrigin=x*100+'% '+y*100+'%';
 img.style.transform='scale('+z+')';
}
(()=>{
const get=id=>document.getElementById(id),labels={cocktails:'Cocktails',beer:'Beer',wine:'Wine',foodMenu:'Food'};
const uid=()=>crypto.randomUUID();
const initial=groups.map((group,i)=>{
 const cat=group.closest('.panel').id,name=group.querySelector('h3').textContent,note=group.querySelector(':scope > div > p')?.textContent||'';
 const items=[...group.querySelectorAll('li')].map((row,j)=>{
  const n=row.querySelector('h4').textContent,profile=profiles[n],desc=row.querySelector('p')?.textContent||'';
  return {id:i+'-'+j,name:n,desc,price:+row.querySelector('.item>span').textContent.slice(1),tasting:profile.tasting,story:profile.story,pairing:profile.pairing,spec:cat==='cocktails'?'':[name,note||desc].filter(Boolean).join(' · '),photo:{src:profile.image.file}};
 });
 return {id:String(i),cat,name,note,items};
});
let menu=initial,revision,busy=false;
let view='active';
const dayMs=86400000;
const daysLeft=it=>Math.ceil((it.changedAt+30*dayMs-Date.now())/dayMs);
const statusOf=it=>it.shelf||'active';
let groupId,itemId,photo,crop,pointer;
const placeholder='../rhythm-rails-logo.png';
const all=()=>menu.flatMap(g=>g.items);
const byId=id=>menu.find(g=>g.id===id);
const action=(text,fn,cls)=>{const b=node('button',text,cls);b.onclick=fn;return b};
function menuTab(main){
 get('manager').hidden=!main;get('hh').hidden=main;
 get('mainTab').setAttribute('aria-pressed',main);get('specialTab').setAttribute('aria-pressed',!main);
}
get('mainTab').onclick=()=>menuTab(true);
get('specialTab').onclick=()=>menuTab(false);
menuTab(true);
function buildGroup(g,items=g.items){
 const section=node('section','','group'),head=node('div'),list=node('ul');
 head.append(node('h3',g.name));if(g.note)head.append(node('p',g.note));section.append(head,list);
 for(const item of items){
  const row=node('li'),info=node('div','','item'),img=node('img');
  row.product=item;img.alt='';img.loading='lazy';img.src=item.photo.src;img.style.objectPosition=(item.photo.x??.5)*100+'% '+(item.photo.y??.5)*100+'%';
  const b=action('',()=>openDetail(b),'drink-info');
  b.setAttribute('aria-label','About '+item.name);b.setAttribute('aria-haspopup','dialog');b.append(node('span','i'));
  info.append(node('h4',item.name),b,node('span',money(item.price)));
  row.append(img,info);if(item.desc)row.append(node('p',item.desc));
  row.onclick=e=>{if(!e.target.closest('button'))b.click()};
  list.append(row);
 }
 return section;
}
function rebuild(){
 groups.length=rows.length=catalog.length=0;
 document.querySelectorAll('#jumpList>a').forEach(a=>a.remove());
 get('drink').replaceChildren();
 for(const cat in labels){
  const panel=get(cat);
  panel.querySelectorAll('.group').forEach(g=>g.remove());
  for(const source of menu.filter(g=>g.cat===cat)){
   const group={...source,items:source.items.filter(it=>!it.shelf)};
   if(!group.items.length)continue;
   const section=buildGroup(group);panel.append(section);
   if(cat!=='foodMenu'){
    section.id='group'+group.id;groups.push(section);rows.push(...section.querySelectorAll('li'));
    const a=node('a',group.name);a.href='#'+section.id;a.append(node('small',labels[cat]));
    a.onclick=e=>{e.preventDefault();if(location.hash===a.hash)route();else location.hash=a.hash};
    get('jumpList').append(a);
   }
   for(const it of group.items){
    catalog.push({...it,src:it.photo.src});get('drink').add(new Option(it.name+' · '+money(it.price),it.name));
   }
  }
 }
 get('drink').add(new Option('Custom item',''));
 filter();renderDeals();if(managing)listAdmin();
 if(page===1){
  const food=!!get('foodMenu').querySelector('li');
  get('foodMenu').hidden=!food;get('kitchen').hidden=food;
 }
 if(!managing&&dialog.open){
  const row=[...document.querySelectorAll('#public li')].find(r=>r.product?.id===current?.product?.id);
  if(row){const y=dialog.scrollTop;opener=row.querySelector('button');display(row);dialog.scrollTop=y}
  else dialog.close();
 }
}
function applyCatalog(data){
 if(revision===data.revision)return;
 revision=data.revision;menu=data.menu||initial;state.offers=data.offers;
 rebuild();
}
let loading=false,again=false,socket;
async function refreshMenu(){
 if(loading||busy){again=true;return}
 if(managing&&document.querySelector('dialog[open]'))return;
 loading=true;
 try{
  const r=await fetch(endpoint+(revision?'?rev='+revision:''),{cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Could not load the menu. Return to the dashboard and sign in again.');
  const data=await r.json();
  if(!busy&&(!managing||!document.querySelector('dialog[open]'))){
   const first=!revision;applyCatalog(data);
   if(first&&!managing&&location.hash.startsWith('#group'))route();
   if(managing){
    get('manager').inert=get('hh').inert=false;
    if(get('saveStatus').textContent.startsWith('Loading'))get('saveStatus').textContent='Connected';
   }
  }
 }catch(e){if(managing)get('saveStatus').textContent=e.message}
 finally{loading=false;if(again&&!busy){again=false;refreshMenu()}}
}
function connect(){
 if(managing||socket||!navigator.onLine)return;
 socket=new WebSocket(endpoint.replace('https:','wss:')+'/live');
 socket.onopen=socket.onmessage=refreshMenu;
 socket.onclose=()=>{socket=null;setTimeout(connect,3500)};
}
async function commit(next,error,offers=state.offers){
 if(!managing||busy||!revision)return false;
 busy=true;
 get(error).textContent='Saving…';
 const pending=document.querySelectorAll('#admin button:not(:disabled)');
 pending.forEach(b=>b.disabled=true);
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,menu:next,offers})});
  const data=await response.json().catch(()=>({error:'Could not save. Please try again.'}));
  if(!response.ok)throw Error(data.error||'Save failed');
  applyCatalog(data);get(error).textContent='';get('saveStatus').textContent='Saved · Guest menu updated';
  return true;
 }catch(e){get('saveStatus').textContent='Changes were not saved.';get(error).textContent=e.message||'Save failed. Check your connection.';return false}
 finally{busy=false;pending.forEach(b=>b.disabled=false)}
}
window.saveOffers=(offers,error)=>commit(menu,error,offers);
function purge(items,error){
 const ids=new Set(items.map(it=>it.id)), names=new Set(items.map(it=>it.name));
 const next=menu.map(g=>({...g,items:g.items.filter(it=>!ids.has(it.id))}));
 const offers=state.offers.filter(o=>o.custom||!names.has(o.name));
 return commit(next,error,offers.length===state.offers.length?state.offers:offers);
}
async function moveItem(item,dest){

 if(!all().includes(item)){get('itemAction').close();return}
 const error=get('itemAction').open?'actionError':'shelfError';
 if(dest==='delete'){
  if(await purge([item],error))get('itemAction').close();
  return;
 }
 const updated={...item,shelf:dest,changedAt:Date.now()};
 if(dest==='active'){delete updated.shelf;delete updated.changedAt}
 if(await commit(menu.map(g=>({...g,items:g.items.map(it=>it===item?updated:it)})),error)){
  get('itemAction').close();get('product').close();
  get('total').textContent=item.name+' · '+({active:'Restored to menu',archive:'Archived',bin:'Moved to recycle bin'})[dest];
 }
}
function itemActions(item){
 const deleting=item.shelf==='bin', archived=item.shelf==='archive';
 const linked=state.offers.some(o=>!o.custom&&o.name===item.name);
 get('actionTitle').textContent=deleting?'Delete permanently?':archived?'Move to recycle bin?':item.name;
 get('actionNote').textContent=deleting?
  item.name+' and its photo'+(linked?' and linked Happy Hour specials':'')+' will be permanently deleted. This cannot be undone.':
  archived?item.name+' will be permanently deleted in 30 days unless you restore it.':
  'Archive keeps this item indefinitely. The recycle bin keeps it for 30 days. Both hide it from guests.'+(linked?' Linked Happy Hour specials pause until you restore it.':'')+(get('product').open?' Only saved details will be kept.':'');
 get('actionError').textContent='';
 const choices=get('choices');choices.replaceChildren();
 if(!item.shelf)choices.append(action('Archive',()=>moveItem(item,'archive'),'primary'));
 choices.append(action(deleting?'Delete permanently':'Move to bin',()=>moveItem(item,deleting?'delete':'bin'),'danger'));
 get('itemAction').showModal();
}
for(const tab of get('shelves').children)tab.onclick=()=>{
 view=tab.dataset.view;get('lookup').value='';get('category').value='';
 listAdmin();
};
function listAdmin(){
 for(const tab of get('shelves').children){
  tab.setAttribute('aria-pressed',tab.dataset.view===view);
  tab.querySelector('span').textContent=all().filter(it=>statusOf(it)===tab.dataset.view).length;
 }
 get('newGroup').hidden=view!=='active';
 get('shelfNote').textContent=({active:'',archive:'Hidden from guests. Items stay here until you restore them or move them to the bin.',bin:'Items are permanently deleted after 30 days. Restore returns them to their original subcategory.'})[view];
 const cat=get('category').value,q=get('lookup').value.trim().toLowerCase();
 const container=get('sections');container.replaceChildren();
 let count=0,n=0;
 for(const g of menu){
  if(cat&&cat!==g.cat)continue;
  const items=g.items.filter(it=>statusOf(it)===view&&(g.name+' '+it.name).toLowerCase().includes(q));
  if(view!=='active'&&!items.length)continue;
  if(q&&!items.length&&!g.name.toLowerCase().includes(q))continue;
  count+=items.length;n++;
  const section=node('section','','groupBlock'),head=node('div','','sectionhead'),text=node('div'),ops=node('div','','rightBtns');
  text.append(node('small',labels[g.cat]),node('h3',g.name));
  if(view==='active')ops.append(action('Manage',()=>openGroup(g)),action('＋ Item',()=>openItem(g), 'primary'));
  head.append(text,ops);section.append(head);
  for(const item of items){
   const card=node('div','','productRow'),pic=node('div','','picture'),img=node('img'),copy=node('div');
   img.alt='';showPhoto(img,item.photo);pic.append(img);
   copy.append(node('h4',item.name),node('p',item.tasting||item.desc||'Add description'));
   const edit=action('Edit',()=>openItem(g,item));edit.setAttribute('aria-label','Edit '+item.name);
   card.append(pic,copy,node('b',money(item.price)));
   if(view==='active'){
    const more=action('•••',()=>itemActions(item),'more');
    more.title='Archive or move to bin';more.setAttribute('aria-label',more.title+' · '+item.name);
    card.append(edit,more);
   }else{
    card.classList.add('retained');
    const left=daysLeft(item),bin=view==='bin';
    const stamp=new Date(item.changedAt).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
    copy.lastChild.textContent=(bin?'Deleted ':'Archived ')+stamp;
    if(bin)copy.append(node('strong',left+(left===1?' day left':' days left'),left<=5?'urgent':'remaining'));
    const controls=node('div','','rightBtns');
    controls.append(action('Restore',()=>moveItem(item,'active'),'primary'),action(bin?'Delete permanently':'Move to bin',()=>itemActions(item),'danger'));
    card.append(controls);
   }
   section.append(card);
  }
  if(!items.length)section.append(node('p','No items yet. Add the first one above.','emptyGroup'));
  container.append(section);
 }
 get('total').textContent=count+' items · '+n+' subcategories';
 if(!n)container.append(node('p',q||cat?'No matches. Try another filter.':view==='bin'?'The recycle bin is empty.':view==='archive'?'No archived items yet.':'Add a subcategory to get started.','emptyGroup'));
}
get('lookup').oninput=listAdmin;get('category').onchange=listAdmin;
for(const [value,label] of Object.entries(labels))get('parent').add(new Option(label,value));
function openGroup(g){
 groupId=g?.id;
 get('groupTitle').textContent=g?'Manage subcategory':'Add subcategory';
 get('parent').value=g?.cat||get('category').value||'cocktails';
 get('groupName').value=g?.name||'';get('serving').value=g?.note||'';
 get('removeGroup').hidden=!g;get('groupError').textContent='';
 get('groupEdit').showModal();
}
get('newGroup').onclick=()=>openGroup();
get('groupForm').onsubmit=async e=>{
 e.preventDefault();
 const name=get('groupName').value.trim(),cat=get('parent').value;
 if(!name||menu.some(g=>g.cat===cat&&g.id!==groupId&&g.name.toLowerCase()===name.toLowerCase()))return get('groupError').textContent='Enter a unique subcategory name.';
 const group={id:groupId??uid(),name,cat,note:get('serving').value.trim(),items:byId(groupId)?.items||[]};
 get('lookup').value='';get('category').value=cat;
 if(await commit(groupId?menu.map(g=>g.id===groupId?group:g):[group,...menu],'groupError'))get('groupEdit').close();
};
get('removeGroup').onclick=async ()=>{
 const g=byId(groupId);
 if(g.items.length)return get('groupError').textContent='Move all items first. Restore archived or binned items before moving them.';
 if(confirm('Remove '+g.name+' from the menu?')&&await commit(menu.filter(t=>t!==g),'groupError'))get('groupEdit').close();
};
const mapping={itemName:'name',itemPrice:'price',shortCopy:'desc',taste:'tasting',story:'story',spec:'spec',pair:'pairing'};
function draftItem(){
 const it={id:itemId,photo};
 for(const [id,k] of Object.entries(mapping))it[k]=get(id).value.trim();
 it.price=+it.price;return it;
}
function update(){
 const it=draftItem(),g=byId(get('belongs').value);
 get('sampleCat').textContent=labels[g.cat]+' / '+g.name;
 get('sampleName').textContent=it.name||'Item name';get('samplePrice').textContent=money(it.price);
 get('sampleTaste').textContent=it.tasting;
 get('sampleText').textContent=it.story||it.desc||'Your description will appear here.';
 showPhoto(get('sampleImg'),photo);
 get('recrop').hidden=photo.src===placeholder;
 get('replaceImage').textContent=photo.src===placeholder?'Add photo':'Replace photo';
}
function openItem(g,it){
 itemId=it?.id;groupId=g.id;
 get('productTitle').textContent=it?'Edit item':'Add item';
 get('productError').textContent='';get('removeProduct').hidden=!it;
 get('belongs').replaceChildren(...menu.map(t=>new Option(labels[t.cat]+' / '+t.name,t.id)));
 get('belongs').value=g.id;
 for(const [id,k] of Object.entries(mapping))get(id).value=it?.[k]??'';
 photo=it?.photo||{src:placeholder};update();get('product').showModal();get('product').scrollTop=0;
}
get('productForm').oninput=update;
get('viewInfo').onclick=()=>{
 const g=byId(get('belongs').value),panel=node('section','','panel'),it=draftItem();
 it.name||='Item name';panel.id=g.cat;panel.setAttribute('aria-label',labels[g.cat]);panel.append(buildGroup(g,[it]));
 const r=panel.querySelector('li');r.dataset.preview='true';opener=get('viewInfo');display(r);dialog.showModal();
};
async function saveItem(){
 const it=draftItem(),id=get('belongs').value;
 const prev=all().find(t=>t.id===itemId);
 if(itemId&&(!prev||prev.shelf))return get('productError').textContent='This item is no longer on the menu. Close the editor to see the latest list.';
 const linked=o=>prev&&!o.custom&&o.name===prev.name;
 const error=msg=>get('productError').textContent=msg;
 if(!it.name||all().some(t=>t.id!==itemId&&t.name.toLowerCase()===it.name.toLowerCase()))return error('Enter a unique item name.');
 it.id??=uid();
 const next=menu.map(g=>{
  let items=g.items.filter(t=>t.id!==itemId);
  if(g.id===id)items.splice(id===groupId&&prev?g.items.indexOf(prev):items.length,0,it);
  return {...g,items};
 });
 const offers=prev&&it.name!==prev.name?state.offers.map(o=>linked(o)?{...o,name:it.name}:o):state.offers;
 get('lookup').value='';if(get('category').value)get('category').value=byId(id).cat;
 if(await commit(next,'productError',offers))get('product').close();
}
get('productForm').onsubmit=e=>{e.preventDefault();saveItem()};
get('removeProduct').onclick=()=>{
 const item=all().find(it=>it.id===itemId);
 if(!item||item.shelf)return get('product').close();
 itemActions(item);
};
document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const box=get('cropBox'),img=get('wideImg');
function redraw(){
 showPhoto(img,crop);get('wideZoom').value=crop.z;get('widePct').textContent=Math.round(crop.z*100)+'%';
}
async function openCrop(file){
 get('wideCrop').showModal();get('useWide').disabled=true;get('wideReset').disabled=true;
 crop={x:.5,y:.5,z:1,...(file?{}:photo)};
 img.style.visibility='hidden';
 try{
  if(file){
   const url=URL.createObjectURL(file);
   try{
    const raw=new Image();raw.src=url;await raw.decode();
    const scale=Math.min(1,1600/Math.max(raw.width,raw.height)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(raw.width*scale));c.height=Math.max(1,Math.round(raw.height*scale));
    const context=c.getContext('2d');context.fillStyle='#fcf8ef';context.fillRect(0,0,c.width,c.height);
    context.drawImage(raw,0,0,c.width,c.height);crop.src=c.toDataURL('image/jpeg',.88);
   }finally{URL.revokeObjectURL(url)}
  }
  redraw();await img.decode();img.style.visibility='visible';get('useWide').disabled=get('wideReset').disabled=false;
 }catch{get('wideCrop').close();get('productError').textContent='Could not load the photo. Try a JPG, PNG or WebP.'}
}
get('infoReplace').onclick=()=>get('newImage').click();
get('infoCrop').onclick=()=>openCrop();
get('replaceImage').onclick=()=>get('newImage').click();
get('newImage').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openCrop(f)};
get('recrop').onclick=()=>openCrop();
get('wideZoom').oninput=e=>{crop.z=+e.target.value;redraw()};
get('wideReset').onclick=()=>{Object.assign(crop,{x:.5,y:.5,z:1});redraw()};
get('useWide').onclick=()=>{photo=crop;update();
 if(dialog.open){showPhoto(get('detail-photo'),photo);get('infoCrop').hidden=false}
 get('wideCrop').close()};
function move(dx,dy){
 const scale=Math.max(box.clientWidth/img.naturalWidth,box.clientHeight/img.naturalHeight)*crop.z;
 const offset=(value,d,extra)=>extra<.5?.5:Math.max(0,Math.min(1,value-d/extra));
 crop.x=offset(crop.x,dx,img.naturalWidth*scale-box.clientWidth);
 crop.y=offset(crop.y,dy,img.naturalHeight*scale-box.clientHeight);
 redraw();
}
box.onpointerdown=e=>{if(e.isPrimary){box.setPointerCapture(e.pointerId);pointer=e}};
box.onpointermove=e=>{if(pointer?.pointerId===e.pointerId){move(e.clientX-pointer.clientX,e.clientY-pointer.clientY);pointer=e}};
box.onlostpointercapture=()=>pointer=null;
box.onkeydown=e=>{
 const d={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];
 if(d){e.preventDefault();move(...d)}
};
if(managing)get('manager').inert=get('hh').inert=true;
rebuild();route();refreshMenu();connect();
setInterval(()=>{if(!document.hidden)refreshMenu()},15000);
setInterval(()=>{if(managing&&view==='bin'&&!busy&&!get('itemAction').open)listAdmin()},60000);
window.addEventListener('online',()=>{refreshMenu();connect()});
window.addEventListener('pageshow',()=>{refreshMenu();connect()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshMenu();connect()}});
})();
