// Run with Node 24. No network or persistent applicant records.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
registerHooks({load(url,ctx,next){
  if(url.endsWith('.html'))return {shortCircuit:true,format:'module',source:'export default ""'};
  if(url.endsWith('/alerts.js'))return {shortCircuit:true,format:'module',source:'export let scheduleChannel,announceSchedule=()=>{},inbox,notify=async()=>{},send,validSubscription,Inbox'};
  return next(url,ctx);
}});
const {default:worker,sameDayLabel}=await import('./worker.js');
assert.deepEqual(['11:59','12:00','16:59','17:00','21:00'].map(sameDayLabel),
  ['This morning','This afternoon','This afternoon','Tonight','Tonight']);
const db=new DatabaseSync(':memory:');
for(const file of ['schema','alerts','mail','receipts','rebooking','suggestions','recycle','activity','holds','posters','menu'])db.exec(readFileSync(new URL('./'+file+'.sql',import.meta.url),'utf8'));
const env={RELEASE:{id:'test'},RESEND_API_KEY:'test',PUSH_KEYS:'{}',DB:{
  prepare(sql){
    const stmt=db.prepare(sql);
    let args=[];
    return {bind(...values){args=values;return this},first:()=>stmt.get(...args),
      all:()=>({results:stmt.all(...args)}),run:()=>{const meta=stmt.run(...args);return {meta:{...meta,last_row_id:meta.lastInsertRowid}}}};
  },
  batch:queries=>queries.map(q=>q.allWithMeta ? q.allWithMeta():q.all())
}};
const prepare=env.DB.prepare;
env.DB.prepare=sql=>{
  const q=prepare(sql);
  q.allWithMeta=/^SELECT/i.test(sql)?q.all:q.run;
  return q;
};
const origin='https://example.test';
db.prepare('INSERT INTO admin_sessions VALUES(?,unixepoch()+600)').run(createHash('sha256').update('test').digest('hex'));
const call=(path,body)=>worker.fetch(new Request(origin+'/admin/'+path,{method:body?'POST':'GET',
  headers:{Origin:origin,Cookie:'__Host-rails=test','Content-Type':'application/json'},body:JSON.stringify(body)}),env);
let calls=[];
globalThis.fetch=async(url,options)=>{
  calls.push({url,key:options.headers['Idempotency-Key'],payload:JSON.parse(options.body)});
  return calls.length===2?new Response(null,{status:503}):Response.json({id:'simulated'});
};
const lineup=async()=> (await worker.fetch(new Request(origin+'/schedule'),env)).json();
const elapse=day=>db.prepare('UPDATE stage_holds SET release_ms=release_ms-120001 WHERE day=?').run(day);
const day=Object.keys(await (await worker.fetch(new Request(origin+'/schedule'),env)).json().then(r=>r.slots))[0];
db.prepare("INSERT INTO applications(day,start,end,email,performer) VALUES(?,'19:00','22:00','test@example.org',?)")
  .run(day,JSON.stringify({artist:'A & <B>'}));
const approve={id:1,status:'approved',revision:1,poster:{design:24,color:23}};
assert.equal((await call('decision',{...approve,poster:{design:25,color:0}})).status,400);
assert.equal((await lineup()).posters.length,0);
assert.equal((await (await call('decision',approve)).json()).mail,'sent');
assert.equal((await call('decision',approve)).status,409);
assert.equal((await call('decision',{...approve,revision:2})).status,409);
const announced=await lineup();
assert.deepEqual(announced.posters,[{...(day===announced.today?{todayLabel:"Tonight"}:{}),isToday:day===announced.today,artist:'A & <B>',genre:null,day,start:'19:00',end:'22:00',design:24,color:23}]);
assert.deepEqual((await (await call('data')).json()).history[1].map(e=>e.kind),['Incoming','Accepted']);
const decline={id:1,status:'declined',revision:2};
assert.equal((await (await call('decision',decline)).json()).mail,'failed');
assert.deepEqual((await lineup()).posters,[]);
assert.equal((await (await call('applications')).json())[0].mail,'failed');
assert.equal((await (await call('retry',{...decline,revision:3})).json()).mail,'sent');
assert.equal((await call('retry',{...decline,revision:3})).status,409);
assert.equal(calls.length,3);
assert.equal(calls[1].key,calls[2].key);
assert.notEqual(calls[0].key,calls[1].key);
for(const {payload} of calls){
  assert.match(payload.html,/A &amp; &lt;B&gt;/);
  assert.match(payload.text,/7:00 PM – 10:00 PM Central Time/);
  assert.equal(payload.from,'Rhythm & Rails <info@rhythmnrails.com>');
  assert.deepEqual(payload.to,['test@example.org']);
}
assert.match(calls[0].payload.text,/Performance approved/);
assert.match(calls[1].payload.text,/Request declined/);
console.log('Decision, duplicate, failure, retry and template checks passed.');
const rebook='https://rhythmnrails.com/stage/#skip='+day+',19:00,22:00';
const token=calls[1].payload.text.match(/&rebook=([a-f0-9]{64})/)[1];
assert.ok(calls[1].payload.html.includes('href="'+rebook+'&amp;rebook='+token+'"'));
assert.ok(calls[2].payload.text.includes(rebook+'&rebook='+token));
const restore=token=>worker.fetch(new Request(origin+'/rebook',{method:'POST',
  headers:{Origin:'https://rhythmnrails.com','Content-Type':'application/json'},
  body:JSON.stringify({token})}),env);
assert.equal((await restore('0'.repeat(64))).status,410);
assert.equal((await restore(token)).headers.get('Cache-Control'),'no-store');
assert.equal((await (await restore(token)).json()).artist.artist,'A & <B>');
const form={artist:'The Test Band',email:'test@example.org',day,start:'19:00',end:'22:00',size:3,fee:'400',phone:'+1 (205) 555-0123',genre:'',video:'',notes:''};
const apply=(fields)=>worker.fetch(new Request(origin+'/apply',{method:'POST',
  headers:{Origin:'https://rhythmnrails.com','Content-Type':'application/json'},
  body:JSON.stringify({...form,...fields})}),env,{waitUntil(){}});
assert.equal((await apply({email:'TEST@example.org'})).status,409);
assert.equal(calls.length,3);
const other={email:'other@example.org'};
const held=await lineup();
assert.equal(held.slots[day],undefined);
assert.equal(held.booked[day],undefined);
assert.ok(Math.abs(held.cooling[day].until-held.serverTime-120000)<2000);
assert.equal((await apply(other)).status,409);
elapse(day);
for(const phone of [undefined,null,'','   ','not a number','12345','1234567890123456']){
  const invalid=await apply({...other,phone});
  assert.equal(invalid.status,400);
  assert.match((await invalid.json()).error,/phone number/);
}
assert.equal(calls.length,3);
assert.equal((await (await apply(other)).json()).mail,'sent');
assert.equal((await apply(other)).status,409);
assert.equal(calls.length,4);
assert.match(calls[3].payload.text,/Pending approval/);
assert.match(calls[3].payload.html,/PENDING APPROVAL/);
assert.deepEqual(calls[3].payload.to,[other.email]);
assert.equal((await call('decision',{id:2,status:'approved',revision:3})).status,200);
assert.equal((await apply({email:'new@example.org'})).status,409);
const schedule=await (await worker.fetch(new Request(origin+'/schedule'),env)).json();
assert.ok(!schedule.slots[day]);
assert.deepEqual(schedule.booked[day],{...(day===schedule.today?{todayLabel:"Tonight"}:{}),live:day===schedule.today && schedule.localTime>='19:00',artist:form.artist,genre:form.genre,range:['19:00','22:00']});
const next=Object.keys(schedule.slots)[0];
env.RESEND_API_KEY='';
assert.equal((await (await apply({day:next})).json()).mail,'failed');
env.RESEND_API_KEY='test';
const retry={id:3,status:'pending',revision:4};
assert.equal((await (await call('retry',retry)).json()).mail,'sent');
assert.equal((await call('retry',retry)).status,409);
assert.equal((await call('decision',retry)).status,404);
console.log('Pending receipt, retry, rebooking, declined and reserved slot checks passed.');
assert.equal((await apply({token,email:'different@example.org'})).status,409);
assert.equal((await restore(token)).status,200);
const later=Object.keys(schedule.slots)[1];
assert.equal((await apply({token,day:later})).status,201);
assert.equal((await restore(token)).status,410);
assert.equal((await apply({token,day:later})).status,410);
assert.equal((await call('decision',{id:4,status:'declined',revision:4})).status,200);
const second=calls.at(-1).payload.text.match(/&rebook=([a-f0-9]{64})/)[1];
const restored=await (await restore(second)).json();
assert.deepEqual(restored.artist,{artist:form.artist,size:3,fee:400,email:form.email,genre:'',phone:form.phone,video:'',notes:''});
assert.deepEqual(restored.excluded,[later,form.start,form.end]);
db.exec('UPDATE rebooking_links SET expires=0');
assert.equal((await restore(second)).status,410);
console.log('Rebooking details, private link validation, expiry and reuse checks passed.');

const {decisionEmail}=await import('./decision-email.js');
const {palettes}=await import('../stage/palettes.js');
for(const status of ['pending','approved','declined']){
  const render=genre=>decisionEmail({...form,performer:JSON.stringify({...form,genre})},status,'example');
  const base=render('');
  assert.match(base.html,/bgcolor="#123d31"/);
  for(const [genre,ink,light] of palettes){
    const mail=render(genre);
    assert.ok(mail.html.includes('bgcolor="'+ink+'"'));
    assert.ok(mail.html.includes('bgcolor="'+light+'"'));
    assert.equal(mail.text,base.text);
  }
  const mix=render('JAZZ, blues, Jazz');
  assert.match(mix.html,/linear-gradient\(110deg,#174989,#523285\)/);
  assert.ok(mix.html.includes('bgcolor="#523285"'));
  assert.ok(mix.html.includes('bgcolor="#174989"'));
  const custom=render('Swing <script>bad()</script>').html;
  assert.match(custom,/bgcolor="#345964"/);
  assert.ok(!custom.includes('<script>'));
}
console.log('All booking email themes, safe custom styles and plain text passed.');

const info=async()=> (await call('data')).json();
const settings=await info();
assert.equal((await (await call('version')).json()).version,'test');
const offer={id:3,revision:settings.revision,day:later,start:'19:00',end:'22:00'};
assert.equal((await call('suggest',{...offer,day})).status,409);
assert.equal((await call('suggest',{...offer,day:next})).status,409);
assert.equal((await call('suggest',{...offer,id:2})).status,409);
offer.day=Object.keys(settings.slots)[2];
assert.equal((await (await call('suggest',offer)).json()).mail,'sent');
const proposed=calls.at(-1).payload;
assert.match(proposed.html,/Review new time/);
const proposalToken=proposed.text.match(/#proposal=([a-f0-9]{64})/)[1];
const respond=(accept,token=proposalToken)=>worker.fetch(new Request(origin+'/proposal',{method:'POST',
 headers:{Origin:'https://rhythmnrails.com','Content-Type':'application/json'},
 body:JSON.stringify({token,accept})}),env,{waitUntil(){}});
assert.equal((await respond(true,'0'.repeat(64))).status,410);
assert.equal((await (await respond(false)).json()).day,offer.day);
const current=async()=> (await info()).applications.find(a=>a.id===3);
assert.equal((await current()).day,next);
assert.equal((await (await respond(true)).json()).mail,'sent');
assert.equal((await respond(true)).status,410);
assert.equal((await current()).day,offer.day);
assert.equal((await current()).status,'pending');
assert.equal((await current()).proposal,'accepted');
assert.equal((await call('decision',{id:3,status:'approved',revision:offer.revision})).status,409);
const rule=async body=>call('rule',{revision:(await info()).revision,...body});
for(const kind of ['hours','shows']){
 const entry={kind,key:next,start:'18:00',end:'20:00',action:'set'};
 assert.equal((await rule(entry)).status,200);
 assert.equal((await rule({...entry,original:next,key:later})).status,200);
 const rules=(await info()).config[kind];
 assert.equal(rules[next],undefined);
 assert.deepEqual(rules[later],['18:00','20:00']);
 assert.equal((await rule({kind,key:later,action:'remove'})).status,200);
 assert.equal((await info()).config[kind][later],undefined);
 assert.equal((await rule({kind,key:day,action:'closed'})).status,409);
}
console.log('Suggestions, private acceptance, schedule edits, deletion and approved booking protections passed.');

for(const date of [next,later]){
 assert.ok((await lineup()).cooling[date]);
 elapse(date);
}
const cancel=async key=>rule({kind:'shows',action:'cancel',key});
assert.equal((await cancel(day)).status,409);
assert.equal((await cancel(next)).status,200);
const publicSlots=async()=> (await (await worker.fetch(new Request(origin+'/schedule'),env)).json()).slots;
assert.equal((await publicSlots())[next],undefined);
assert.deepEqual((await publicSlots())[later],['19:00','22:00']);
assert.equal((await rule({kind:'shows',key:next,action:'remove'})).status,200);
assert.deepEqual((await publicSlots())[next],['19:00','22:00']);
assert.equal((await rule({kind:'shows',key:next,start:'18:00',end:'21:00',action:'set'})).status,200);
assert.equal((await cancel(next)).status,200);
assert.equal((await publicSlots())[next],undefined);
console.log('Deleting one recurring date, custom override, approved show and restoration passed.');

const trash=async id=>call('trash',{id,revision:(await info()).revision});
const restoreRow=async id=>call('restore',{id,revision:(await info()).revision});
const beforeBin=calls.length;
const publish=async poster=>call('poster',{id:2,poster,revision:(await info()).revision});
assert.deepEqual((await lineup()).posters,[]);
assert.equal((await publish({design:0,color:0})).status,200);
assert.equal((await lineup()).posters.length,1);
assert.equal((await publish(null)).status,200);
assert.equal((await lineup()).posters.length,0);
assert.equal((await publish({design:1,color:1})).status,200);
assert.equal(calls.length,beforeBin);
assert.equal((await worker.fetch(new Request(origin+'/admin/inbox'),env)).status,401);
assert.equal((await trash(2)).status,200);
assert.equal((await trash(2)).status,409);
assert.equal((await (await call('data')).json()).history[2].at(-1).kind,'Deleted');
assert.deepEqual((await lineup()).posters,[]);
assert.ok((await lineup()).cooling[day]);
assert.equal((await publicSlots())[day],undefined);
assert.equal((await apply({email:'during@example.org'})).status,409);
const recycled=(await info()).bin[0];
assert.equal(recycled.id,2);
assert.equal(recycled.expires-recycled.deleted,45*86400);
assert.equal((await restoreRow(2)).status,200);
assert.equal((await lineup()).cooling[day],undefined);
assert.equal((await lineup()).booked[day].artist,form.artist);
assert.equal((await publicSlots())[day],undefined);
assert.equal((await info()).applications.find(r=>r.id===2).mail,'sent');
assert.equal((await trash(3)).status,200);
assert.equal((await restoreRow(3)).status,200);
assert.equal((await current()).mail,'sent');
assert.equal((await trash(4)).status,200);
assert.equal(calls.length,beforeBin);
assert.equal((await apply({day:later,email:'newperson@example.org'})).status,201);
assert.equal((await info()).applications[0].id,5);
assert.equal((await restoreRow(4)).status,200);
assert.equal((await trash(2)).status,200);
db.prepare("INSERT INTO applications(day,start,end,email,performer,status) VALUES(?,'19:00','22:00','different@example.org','{}','approved')").run(day);
assert.equal((await restoreRow(2)).status,409);
assert.equal((await info()).bin[0].id,2);
db.exec('UPDATE application_bin SET deleted=unixepoch()-45*86400+60');
await worker.scheduled({},env);
assert.equal((await info()).bin.length,1);
db.exec('UPDATE application_bin SET deleted=unixepoch()-45*86400');
assert.equal((await restoreRow(2)).status,409);
assert.equal((await info()).bin.length,0);
await worker.scheduled({},env);
assert.equal(db.prepare('SELECT count(*) AS n FROM application_bin').get().n,0);
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
console.log('Recycle, restore, email metadata, ID safety, reservation conflict and 45-day expiry passed.');

const log=async body=>(await call('log',body)).json();
assert.equal((await worker.fetch(new Request(origin+'/admin/log',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}),env)).status,401);
assert.equal((await call('view',{event:'Approved'})).status,400);
const activity=(await log({})).entries;
assert.ok(activity.some(e=>e.action.startsWith('Approved') && e.actor.startsWith('rails · ')));
assert.ok(activity.some(e=>e.action.startsWith('Accepted suggested time')));
assert.ok(activity.some(e=>e.action.startsWith('Permanently deleted') && e.artist===null));
assert.ok(activity.some(e=>e.action.startsWith('Restored pending')));
assert.ok(activity.some(e=>e.category==='Schedule'));
assert.ok(!JSON.stringify(activity).includes('@example.org'));
const originalCount=activity.length;
await trash(99999);
assert.equal((await log({})).entries.length,originalCount);
for(let n=0;n<52;n++)await call('view',{event:'reload'});
const page=await log({category:'Dashboard'});
assert.equal(page.entries.length,50);
assert.ok(page.more);
assert.equal((await log({category:'Dashboard',before:page.entries.at(-1).id})).entries.length,2);
assert.ok((await log({category:'Schedule'})).entries.every(e=>e.category==='Schedule'));
console.log('Private activity, redaction, failed writes, filters and pagination passed.');

const beforeErase=calls.length;
assert.equal((await trash(5)).status,200);
const binState=await info();
const {id,deleted}=binState.bin.find(r=>r.id===5);
const erase={id,deleted,revision:binState.revision};
assert.equal((await worker.fetch(new Request(origin+'/admin/erase',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(erase)}),env)).status,401);
assert.equal((await call('erase',{...erase,id:3})).status,409);
assert.equal((await call('erase',{...erase,deleted:deleted-1})).status,409);
assert.equal((await call('erase',{...erase,revision:erase.revision-1})).status,409);
assert.equal((await call('erase',erase)).status,200);
const afterErase=await info();
assert.equal(afterErase.revision,erase.revision+1);
assert.equal(afterErase.history[id],undefined);
assert.ok(afterErase.applications.some(r=>r.id===3));
assert.equal(db.prepare('SELECT id FROM application_bin WHERE id=?').get(id),undefined);
assert.equal((await restoreRow(id)).status,409);
assert.equal((await call('erase',{...erase,revision:afterErase.revision})).status,409);
const erased=(await log({category:'Applications'})).entries.filter(e=>e.action==='Permanently deleted from recycle bin');
assert.equal(erased.length,1);
assert.equal(erased[0].artist,null);
assert.equal(calls.length,beforeErase);
console.log('Permanent deletion, authentication, stale requests, audit and restore checks passed.');
