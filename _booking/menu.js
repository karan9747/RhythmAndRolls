import {entry} from './activity.js';
const lifetime=30*86400000;
const media='https://rr-stage-preview.krk9747.workers.dev/menu/photo/';
const network=env=>env.INBOX.get(env.INBOX.idFromName('menu'));
const expired=it=>it.shelf==='bin'&&it.changedAt+lifetime<=Date.now();
const active=it=>!it.shelf;
function clean(data,publicOnly){
 if(!data.menu)return data;
 const names=new Set();
 for(const g of data.menu){
  g.items=g.items.filter(it=>publicOnly?active(it):!expired(it));
  for(const it of g.items)names.add(it.name);
 }
 data.offers=data.offers.filter(o=>o.custom||names.has(o.name));
 if(publicOnly){
  data.menu=data.menu.filter(g=>g.items.length);
  for(const o of data.offers)if(o.photo)delete o.photo.source;
 }
 return data;
}
async function write(db,revision,data,images,actor){
 const next=crypto.randomUUID(),body=JSON.stringify(data);
 if(new TextEncoder().encode(body).length>1500000)throw Error('Menu too large');
 const deadlines=data.menu.flatMap(g=>g.items.filter(i=>i.shelf==='bin').map(i=>i.changedAt+lifetime));
 const batch=[db.prepare('UPDATE menu_state SET revision=?,body=?,expires=? WHERE revision=?').bind(next,body,deadlines.length?Math.min(...deadlines):null,revision),
 entry(db,actor,'Menu',actor==='System'?'Expired recycled menu items':'Updated menu or Happy Hour',null,true)];
 for(const [id,bytes] of images)batch.push(db.prepare('INSERT INTO menu_images SELECT ?,? WHERE EXISTS(SELECT 1 FROM menu_state WHERE revision=?)').bind(id,bytes,next));
 batch.push(db.prepare('DELETE FROM menu_images WHERE NOT EXISTS (SELECT 1 FROM menu_state WHERE instr(body,menu_images.id)>0)'));
 const [result]=await db.batch(batch);
 return result.meta.changes?next:null;
}
export async function expireMenu(db){
 const row=await db.prepare('SELECT revision,body FROM menu_state WHERE expires<=?').bind(Date.now()).first();
 if(row)await write(db,row.revision,clean(JSON.parse(row.body),false),[],'System');
}
async function normalize(data,old){
 const images=[],ids=new Set(),names=new Set(),known=new Map(old.menu?.flatMap(g=>g.items.map(it=>[it.id,it]))||[]);
 const check=ok=>{if(!ok)throw Error('Invalid menu')};
 const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=150;
 const price=v=>Number.isFinite(v)&&v>=0&&v<1000000;
 const unique=id=>{check(text(id)&&/^[\w-]+$/.test(id)&&!ids.has(id));ids.add(id)};
 const saved=JSON.stringify(old);
 function photo(src){
  if(src.startsWith('data:image/jpeg;base64,')){
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(src.slice(23)):Uint8Array.from(atob(src.slice(23)),c=>c.charCodeAt(0));
   check(bytes.length<1900000&&bytes[0]===255&&bytes[1]===216);
   const id=crypto.randomUUID();images.push([id,bytes.buffer]);return media+id;
  }
  check(src==='../rhythm-rails-logo.png'||/^\.\.\/menu\/(drink-images\/)?[\w.-]+\.(jpg|webp|png)$/.test(src)||(src.startsWith(media)&&src.length===media.length+36&&saved.includes(src)));
  return src;
 }
 for(const g of data.menu){
  unique(g.id);check(text(g.name)&&['cocktails','beer','wine','foodMenu'].includes(g.cat));
  for(const it of g.items){
   unique(it.id);check(text(it.name)&&price(it.price)&&!names.has(it.name));names.add(it.name);
   check(!it.shelf||['archive','bin'].includes(it.shelf));
   const prev=known.get(it.id);
   check(!prev||!expired(prev));
   if(it.shelf)it.changedAt=prev?.shelf===it.shelf?prev.changedAt:Date.now();
   it.photo.src=photo(it.photo.src);
  }
 }
 for(const it of known.values())check(ids.has(it.id)||it.shelf==='bin');
 const time=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
 for(const o of data.offers){
  check(text(o.name)&&price(o.price)&&(o.custom||names.has(o.name))&&time(o.start)&&time(o.end)&&o.start<o.end);
  check(o.date?/^\d{4}-\d\d-\d\d$/.test(o.date):Array.isArray(o.days)&&o.days.length&&o.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6));
  if(o.photo){o.photo.source=photo(o.photo.source);o.photo.thumb=photo(o.photo.thumb)}
 }
 return images;
}
export async function menuRequest(request,env,ctx,path,headers,actor){
 const db=env.DB,reply=(v,status=200)=>Response.json(v,{headers,status});
 if(path==='/menu/live'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket'&&request.headers.get('Origin')===headers['Access-Control-Allow-Origin'])return network(env).fetch(request);
 if(path.startsWith('/menu/photo/')&&request.method==='GET'){
  const jpeg=await db.prepare('SELECT jpeg FROM menu_images WHERE id=?').bind(path.slice(12)).first('jpeg');
  return new Response(jpeg?new Uint8Array(jpeg):null,{headers:{...headers,'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'},status:jpeg?200:404});
 }
 const admin=path==='/admin/catalog';
 if(!admin&&path!=='/menu')return reply({},404);
 const {revision,body}=await db.prepare('SELECT revision,body FROM menu_state').first();
 if(request.method==='GET'){
  if(new URL(request.url).searchParams.get('rev')===revision)return reply({revision});
  return reply({revision,...clean(JSON.parse(body),!admin)});
 }
 if(!admin||request.method!=='POST'||!actor)return reply({},403);
 const conflict=()=>reply({error:'Menu changed elsewhere. Reopen Menu to see the latest changes.'},409);
 let data,images;
 try{
  const payload=await request.json();
  if(payload.revision!==revision)return conflict();
  data={menu:payload.menu,offers:payload.offers};
  images=await normalize(data,JSON.parse(body));
 }catch{return reply({error:'Check the menu details or try a smaller photo.'},400)}
 const next=await write(db,revision,data,images,actor);
 if(!next)return conflict();
 ctx.waitUntil(network(env).fetch('https://inbox/menu',{method:'POST'}));
 return reply({revision:next,...data});
}
