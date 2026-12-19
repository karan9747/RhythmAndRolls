import menuUI from './menu-bundle.html';
import {expireMenu,menuRequest} from './menu.js';
import {posterQuery,validPoster,savePoster} from './posters.js';
import {actorLabel,entry,logView,activityPage,historyQuery,requestHistory} from './activity.js';
import {archive,restore,binQuery,purge} from './recycle.js';
import {applicationsQuery,deliver,hash} from './mail.js';
import { scheduleChannel, announceSchedule, inbox, notify, send, validSubscription } from './alerts.js';
export { Inbox } from './alerts.js';
import dashboard from './admin.html';

const website = 'https://rhythmnrails.com';
const privateHeaders = {
  'Cache-Control':'no-store', 'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer', 'X-Robots-Tag':'noindex'
};
const publicHeaders = {
  ...privateHeaders, 'Access-Control-Allow-Origin':website,
  'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'GET, POST'
};
const central = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Chicago', year:'numeric', month:'2-digit', day:'2-digit'
});
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
// Both the schedule day and the zero-padded start time are local to Helena.
export function sameDayLabel(start){
  return start<'12:00'?'This morning':start<'17:00'?'This afternoon':'Tonight';
}
function validDay(day) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0,10) === day;
}
function slotFor(config, day) {
  const weekday = new Date(day).getUTCDay();
  const value = rules => Object.hasOwn(rules,day) ? rules[day] : rules[weekday];
  const hours = value(config.hours);
  const slot = value(config.shows);
  if (hours && slot && slot[0]>=hours[0] && slot[1]<=hours[1]) return slot;
}
function availability(config, today, localTime, booked) {
  const slots = {};
  const date = new Date(today);
  for(let i=0;i<=366;i++) {
    const day = date.toISOString().slice(0,10);
    const slot = slotFor(config,day);
    if(slot && !booked.has(day) && (day>today || slot[1]>localTime)) slots[day]=slot;
    date.setUTCDate(date.getUTCDate()+1);
  }
  return slots;
}
const sessionCookie='__Host-rails';
const lifetime=30*86400;
async function adminAccess(request,env,url,auth){
  const path=url.pathname;
  const headers=privateHeaders;
  const error=(message,status)=>Response.json({error:message},{headers,status});
  const post=request.method==='POST';
  if (request.method==='GET' && path==='/admin') return new Response(dashboard.replaceAll('__RELEASE__',env.RELEASE.id),{
    headers:{...headers,'Content-Type':'text/html; charset=utf-8'}
  });
  if(post && (request.headers.get('Origin')!==url.origin || request.headers.get('Content-Type')!=='application/json'))
    return error('Access denied',403);
  if(Number(request.headers.get('Content-Length'))>(path==='/admin/catalog'?5000000:18000)) return error('Request too large',413);
  const db=env.DB;
  if(post && path==='/admin/login'){
    const credentials=await request.json().catch(()=>null);
    if(!env.ADMIN_PASSWORD || credentials?.username!=='rails' || typeof credentials.password!=='string' ||
       !crypto.subtle.timingSafeEqual(new TextEncoder().encode(await hash(credentials.password)),
          new TextEncoder().encode(await hash(env.ADMIN_PASSWORD)))) return error('Check your username and password.',401);
    const token=crypto.randomUUID()+crypto.randomUUID();
    const session=await hash(token);
    await db.batch([
      db.prepare('DELETE FROM admin_sessions WHERE expires<=unixepoch()'),
      db.prepare('INSERT INTO admin_sessions VALUES(?,unixepoch()+?)').bind(session,lifetime),
      entry(db,await actorLabel(session,request),'Account','Signed in')
    ]);
    return Response.json({ok:true},{headers:{...headers,'Set-Cookie':
      sessionCookie+'='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+lifetime}});
  }
  const cookie=request.headers.get('Cookie')?.split(/; */).find(part=>part.startsWith(sessionCookie+'='));
  if(!cookie) return error('Sign in from the installed app.',401);
  const session=await hash(cookie.slice(sessionCookie.length+1));
  if(!await db.prepare('SELECT 1 FROM admin_sessions WHERE token=? AND expires>unixepoch()').bind(session).first())
    return error('Please sign in again.',401);
  if(path==='/admin/live' && request.headers.get('Upgrade')==='websocket'){
    if(request.headers.get('Origin')!==url.origin)return error('Access denied',403);
    return inbox(env).fetch(request);
  }
  if(post)auth.actor=await actorLabel(session,request);
  if(post && path==='/admin/logout'){
    await db.batch([db.prepare('DELETE FROM admin_sessions WHERE token=?').bind(session),entry(db,auth.actor,'Account','Signed out',null,true)]);
    return Response.json({ok:true},{headers:{...headers,'Set-Cookie':sessionCookie+'=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}});
  }
  if(post && path==='/admin/test'){
    const row=await db.prepare('SELECT subscription FROM devices WHERE session=?').bind(session).first();
    if(!row)return error('Enable notifications on this device first.',400);
    try{
      const status=await send(env,row,'test');
      await entry(db,auth.actor,'Account',status>=200 && status<300?'Sent test notification':'Test notification failed').run();
      if(status===404 || status===410)return error('Subscription expired. Enable notifications again.',410);
      if(status<200 || status>=300)return error('Push service unavailable. Retry in a moment.',502);
      return Response.json({ok:true},{headers});
    }catch{
      return error('Push service unavailable. Retry in a moment.',502);
    }
  }
  if(post && path==='/admin/device'){
    const sub=await request.json().catch(()=>null);
    if(!validSubscription(sub))return error('Invalid push subscription.',400);
    await db.batch([
      db.prepare('INSERT OR REPLACE INTO devices(endpoint,subscription,session) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM devices WHERE endpoint=? AND session=? AND subscription=?)')
        .bind(sub.endpoint,JSON.stringify(sub),session,sub.endpoint,session,JSON.stringify(sub)),
      entry(db,auth.actor,'Account','Registered for notifications',null,true)
    ]);
    return Response.json({ok:true},{headers});
  }
}
function matches(slot, row) {
  return slot && slot[0]===row.start && slot[1]===row.end;
}
function validatePerformer(data) {
  const fields = {artist:120,genre:512,email:254,phone:48,video:1000,notes:2500};
  const result = {};
  for (const [key,limit] of Object.entries(fields)) {
    if (typeof data[key]!=='string' || data[key].length>limit) return;
    result[key]=data[key].trim();
  }
  if (!result.artist || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(result.email)) return;
  if(result.video && !/^https?:\/\//i.test(result.video)) return;
  if(!Number.isInteger(data.size) || data.size<1 || data.size>999) return;
  if(!/^\d{1,8}(\.\d{1,2})?$/.test(data.fee)) return;
  return {...result, size:data.size, fee:Number(data.fee)};
}
export default {
  async scheduled(event,env){
    await purge(env.DB);
    await env.DB.prepare("DELETE FROM stage_holds WHERE release_ms<=unixepoch('subsec')*1000").run();
    await expireMenu(env.DB);
  },
  async fetch(request,env,ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if(path==='/schedule/live' && request.method==='GET' &&
       request.headers.get('Origin')===website && request.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      return scheduleChannel(env).fetch(request);
    }
    const admin = path==='/admin' || path.startsWith('/admin/');
    const headers = admin ? privateHeaders : publicHeaders;
    const reply = (data,status=200)=>Response.json(data,{headers,status});
    const fail = (error,status=400)=>reply({error},status);
    const conflict = ()=>fail('Availability changed. Reload to see the latest schedule.',409);
    const auth={};
    if (admin) {
      const response=await adminAccess(request,env,url,auth);
      if(response)return response;
    } else if(path==='/menu'||path.startsWith('/menu/'))return menuRequest(request,env,ctx,path,headers);
    else if (!['/schedule','/apply','/rebook','/proposal'].includes(path)) return fail('Unknown page',404);
    if(path==='/admin/menu'&&request.method==='GET')return new Response(menuUI,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
    if(path==='/admin/catalog')return menuRequest(request,env,ctx,path,headers,auth.actor);
    if(!admin && request.method==='OPTIONS') return new Response(null,{headers,status:204});
    if(path==='/admin/version' && request.method==='GET')return reply({version:env.RELEASE.id});
    const db=env.DB;
    if(request.method==='POST' && (path==='/admin/log'||path==='/admin/view')){
      const input=await request.json().catch(()=>null);
      if(!input || typeof input!=='object')return fail('Invalid request');
      if(path==='/admin/view')return await logView(db,auth.actor,input)?reply({ok:true}):fail('Unknown event');
      const page=await activityPage(db,auth.actor,input);
      return page?reply(page):fail('Invalid log filter');
    }
    const now=new Date();
    const today=central.format(now);
    const localTime=now.toLocaleTimeString('en-GB',{timeZone:'America/Chicago',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    if(path==='/admin/inbox' && request.method==='GET'){
      const [active,deleted,settings]=await db.batch([db.prepare(applicationsQuery),db.prepare(binQuery),db.prepare('SELECT revision FROM settings WHERE id=1')]);
      return reply({applications:active.results,bin:deleted.results,today,localTime,revision:settings.results[0].revision});
    }
    if(path==='/admin/applications' && request.method==='GET'){
      const {results}=await db.prepare(applicationsQuery).all();
      return reply(results);
    }
    if(path==='/admin/visitors' && request.method==='GET'){
      const {results}=await env.MENU_ANALYTICS.prepare(
        'SELECT day, visitors FROM daily_visitors ORDER BY day DESC'
      ).all();
      return reply({today,days:results});
    }
    const readSettings=db.prepare("SELECT *,CAST(unixepoch('subsec')*1000 AS INTEGER) AS now_ms FROM settings WHERE id=1");
    const readBookings=db.prepare(`SELECT day,start,end,json_extract(performer,'$.artist') AS artist,
      json_extract(performer,'$.genre') AS genre FROM applications WHERE status='approved' AND day>=? ORDER BY day`).bind(today);
    const readHolds=db.prepare('SELECT day,release_ms FROM stage_holds WHERE day>=? ORDER BY day').bind(today);
    const queries=[readSettings,readBookings,readHolds];
    if(path==='/schedule')queries.push(db.prepare(posterQuery).bind(today,today,localTime));
    const [settings,bookings,holds,posters]=await db.batch(queries);
    const {revision,config:json,now_ms:serverTime}=settings.results[0];
    const config=JSON.parse(json);
    const slots=availability(config,today,localTime,new Set(bookings.results.map(row=>row.day)));
    const cooling={};
    for(const {day,release_ms} of holds.results){
      if(release_ms>serverTime && slots[day]){
        cooling[day]={range:slots[day],until:release_ms};
        delete slots[day];
      }
    }
    if(request.method==='GET' && path==='/schedule'){
      const booked={};
      for(const {day,start,end,artist,genre} of bookings.results){
        if(day===today && end<=localTime)continue;
        booked[day]={range:[start,end],artist,genre,live:day===today && start<=localTime,
          todayLabel:day===today?sameDayLabel(start):undefined};
      }
      const lineup=posters.results.map(show=>({...show,isToday:show.day===today,
        todayLabel:show.day===today?sameDayLabel(show.start):undefined}));
      return reply({today,localTime,slots,booked,cooling,serverTime,posters:lineup,hours:config.hours});
    }
    if(request.method==='GET' && path==='/admin/data') {
      const [active,deleted,history]=await db.batch([db.prepare(applicationsQuery),db.prepare(binQuery),db.prepare(historyQuery)]);
      return reply({config,revision,today,localTime,slots,bin:deleted.results,applications:active.results,
        history:requestHistory(history.results),pushKey:JSON.parse(env.PUSH_KEYS).publicKey});
    }
    if(request.method!=='POST' || request.headers.get('Origin')!==(admin?url.origin:website) ||
       request.headers.get('Content-Type')!=='application/json') return fail('Access denied',403);
    if(Number(request.headers.get('Content-Length'))>18000) return fail('Request too large',413);
    const data=await request.json().catch(()=>null);
    if(!data || typeof data!=='object') return fail('Invalid form');
    if(path==='/proposal'){
      const expired=()=>fail('This offer is no longer available. Contact the venue for another time.',410);
      if(typeof data.token!=='string' || !/^[a-f0-9]{64}$/.test(data.token))return expired();
      const digest=await hash(data.token);
      const offer=await db.prepare(`SELECT s.application_id,s.day,s.start,s.end,a.email,a.performer
        FROM suggestions s JOIN applications a ON a.id=s.application_id
        WHERE s.digest=? AND s.expires>unixepoch() AND s.state!='accepted' AND a.status='pending'`)
        .bind(digest).first();
      if(!offer || !matches(slots[offer.day],offer))return expired();
      const {day,start,end,application_id:id}=offer;
      if(data.accept!==true)return reply({day,start,end});
      const key=crypto.randomUUID();
      // Move the existing request only once. A concurrent schedule edit or decision cancels the move.
      const [move]=await db.batch([
        db.prepare(`UPDATE OR IGNORE applications SET day=?,start=?,end=? WHERE id=? AND status='pending'
          AND EXISTS(SELECT 1 FROM settings WHERE revision=?)
          AND EXISTS(SELECT 1 FROM suggestions WHERE digest=? AND expires>unixepoch() AND state!='accepted')`)
          .bind(day,start,end,id,revision,digest),
        db.prepare("UPDATE suggestions SET state='accepted' WHERE digest=? AND changes()=1").bind(digest),
        db.prepare("UPDATE settings SET revision=revision+1 WHERE id=1 AND changes()=1"),
        db.prepare(`INSERT OR REPLACE INTO receipt_mail(application_id,delivery_key,state,attempted)
          SELECT ?,?,'sending',unixepoch() WHERE changes()=1`).bind(id,key),
        entry(db,'Artist','Applications','Accepted suggested time · '+day+' '+start+'–'+end+' CT',id,true)
      ]);
      if(!move.meta.changes)return expired();
      ctx.waitUntil(notify(env,'moved-'+id));
      const mail=await deliver(env,offer,'pending',key).catch(()=>'failed');
      return reply({received:true,mail});
    }
    if(path==='/rebook' || (path==='/apply' && data.token)){
      const unavailable=()=>fail('This private link is no longer available.',410);
      if(typeof data.token!=='string' || !/^[a-f0-9]{64}$/.test(data.token))return unavailable();
      const previous=await db.prepare(`SELECT a.performer,a.day,a.start,a.end FROM rebooking_links l
        JOIN applications a ON a.id=l.application_id
        WHERE l.digest=? AND l.expires>unixepoch() AND a.status='declined'`)
        .bind(await hash(data.token)).first();
      if(!previous)return unavailable();
      if(path==='/rebook')return reply({artist:JSON.parse(previous.performer),
        excluded:[previous.day,previous.start,previous.end]});
      if(previous.day===data.day && matches([previous.start,previous.end],data))return conflict();
    }
    if(path==='/apply') {
      if(typeof data.phone!=='string' || data.phone.length>48 ||
         !/^\s*\+?(?:[\s.()-]*[0-9]){7,15}[\s.()-]*$/.test(data.phone)){
        return fail('Enter a phone number with 7 to 15 digits.');
      }
      const artist=validatePerformer(data);
      if(!artist) return fail('Check the name, email, group size, price and link.');
      if(!validDay(data.day) || !matches(slots[data.day],data)) return conflict();
      // Limit bursts of automatic mail to any one address.
      const recent=await db.prepare(`SELECT count(*) AS total FROM applications
        WHERE email=? AND submitted>=datetime('now','-10 minutes')`).bind(artist.email).first();
      if(recent.total>=5)return fail('Please wait a few minutes before requesting another date.',429);
      const digest=data.token?await hash(data.token):null;
      const insert=db.prepare(`INSERT OR IGNORE INTO applications(id,day,start,end,email,performer)
        SELECT last_id+1,?,?,?,?,? FROM application_sequence WHERE singleton=1 AND EXISTS(SELECT 1 FROM settings WHERE revision=?)
        AND NOT EXISTS(SELECT 1 FROM applications WHERE day=? AND status='approved')
        AND (? IS NULL OR EXISTS(SELECT 1 FROM rebooking_links WHERE digest=? AND expires>unixepoch()))`)
        .bind(data.day,data.start,data.end,artist.email,JSON.stringify(artist),revision,data.day,digest,digest);
      // Consume only after a successful insert, so a schedule conflict keeps the link usable.
      const [result]=await db.batch([insert,db.prepare(
        'DELETE FROM rebooking_links WHERE digest=? AND changes()=1').bind(digest)]);
      if(!result.meta.changes) return fail('This slot is unavailable or you already applied with that email.',409);
      const id=result.meta.last_row_id;
      ctx.waitUntil(notify(env,id));
      const receipt=await db.prepare('SELECT delivery_key FROM receipt_mail WHERE application_id=?').bind(id).first();
      const row={day:data.day,start:data.start,end:data.end,email:artist.email,performer:JSON.stringify(artist)};
      const mail=await deliver(env,row,'pending',receipt.delivery_key).catch(()=>'failed');
      return reply({received:true,mail},201);
    }
    if(data.revision!==revision) return conflict();
    if(path==='/admin/poster'){
      const {id,poster}=data;
      if(!Number.isSafeInteger(id) || (poster!==null && !validPoster(poster)))return fail('Invalid poster.');
      const row=await db.prepare("SELECT day,end FROM applications WHERE id=? AND status='approved'").bind(id).first();
      if(!row || (poster && (row.day<today || (row.day===today && row.end<=localTime))))return conflict();
      const [result]=await db.batch([
        db.prepare('UPDATE settings SET revision=revision+1 WHERE id=1 AND revision=?').bind(revision),
        poster?savePoster(db,id,poster):db.prepare('DELETE FROM stage_posters WHERE application_id=? AND changes()=1').bind(id),
        entry(db,auth.actor,'Applications',(poster?'Published':'Removed')+' homepage poster · '+row.day,id,true)
      ]);
      if(!result.meta.changes)return conflict();
      announceSchedule(env,ctx);
      return reply({saved:true});
    }
    if(path==='/admin/erase'){
      const {id,deleted}=data;
      if(!Number.isSafeInteger(id)||!Number.isSafeInteger(deleted))return fail('Invalid recycle bin entry.');
      // Guard against a restore or a second trip to the bin since confirmation opened.
      const [result]=await db.batch([
        db.prepare(`DELETE FROM application_bin WHERE id=? AND deleted=? AND deleted>unixepoch()-45*86400
          AND EXISTS(SELECT 1 FROM settings WHERE revision=?)`).bind(id,deleted,revision),
        db.prepare('UPDATE settings SET revision=revision+1 WHERE id=1 AND changes()=1'),
        entry(db,auth.actor,'Applications','Permanently deleted from recycle bin',id,true)
      ]);
      if(!result.meta.changes)return fail('This recycle bin entry changed or expired. Refresh the list.',409);
      if(env.INBOX)ctx.waitUntil(inbox(env).fetch('https://inbox/new',{method:'POST'}));
      return reply({saved:true});
    }
    if(path==='/admin/trash' || path==='/admin/restore'){
      if(!Number.isSafeInteger(data.id))return fail('Invalid application.');
      const restoring=path==='/admin/restore';
      const row=await db.prepare(restoring ? 'SELECT * FROM application_bin WHERE id=?' :
        'SELECT * FROM applications WHERE id=?').bind(data.id).first();
      if(!row)return fail('Application no longer available. Refresh the list.',409);
      if(restoring && row.status==='approved' && row.day>=today &&
         !matches(slotFor(config,row.day),row)){
        return fail('The original show time is unavailable. Check Stage dates before restoring.',409);
      }
      const log=entry(db,auth.actor,'Applications',restoring?'Restored '+row.status+' application':'Moved '+row.status+' application to recycle bin',row.id,true);
      const saved=restoring?await restore(db,row,revision,log):await archive(db,row.id,revision,log);
      if(!saved)return fail(restoring?'The booking conflicts with another request, changed or expired. Refresh and check the schedule.':'Refresh and try again after any email finishes sending.',409);
      if(row.status==='approved')announceSchedule(env,ctx);
      if(env.INBOX)ctx.waitUntil(inbox(env).fetch('https://inbox/new',{method:'POST'}));
      return reply({saved:true});
    }
    if(path==='/admin/suggest'){
      const {id,day,start,end}=data;
      if(!Number.isInteger(id) || !validDay(day) || !matches(slots[day],data))return conflict();
      const row=await db.prepare("SELECT * FROM applications WHERE id=? AND status='pending'").bind(id).first();
      if(!row)return conflict();
      const key=crypto.randomUUID();
      const digest=await hash(await hash('suggest:'+key));
      const [result]=await db.batch([db.prepare(`INSERT INTO suggestions(application_id,day,start,end,digest,expires,delivery_key,state,attempted)
        SELECT ?,?,?,?,?,unixepoch()+14*86400,?,'sending',unixepoch()
        WHERE EXISTS(SELECT 1 FROM settings WHERE revision=?)
        AND NOT EXISTS(SELECT 1 FROM applications WHERE email=? AND day=? AND start=? AND end=?)
        ON CONFLICT(application_id) DO UPDATE SET day=excluded.day,start=excluded.start,end=excluded.end,
        digest=excluded.digest,expires=excluded.expires,delivery_key=excluded.delivery_key,state='sending',
        attempted=excluded.attempted,provider_id=NULL WHERE attempted<unixepoch()-30 OR state='failed'`)
        .bind(id,day,start,end,digest,key,revision,row.email,day,start,end),
        entry(db,auth.actor,'Applications','Suggested '+day+' '+start+'–'+end+' CT',id,true)]);
      if(!result.meta.changes)return fail('Choose a different opening or wait 30 seconds before sending again.',409);
      return reply({saved:true,mail:await deliver(env,{...row,day,start,end},'suggested',key)});
    }
    if(path==='/admin/rule') {
      const {kind,key,action,start,end}=data;
      if(!['hours','shows'].includes(kind) || typeof key!=='string' ||
         !(/^[0-6]$/.test(key) || validDay(key))) return fail('Choose a weekday or a valid date.');
      const rules=config[kind];
      const original=data.original;
      const priorTime=rules[original??key];
      if(original!==undefined){
        if(typeof original!=='string' || !validDay(original) || !validDay(key) || !Object.hasOwn(rules,original))return conflict();
        if(original!==key && Object.hasOwn(rules,key))return fail('That date already has a custom entry. Edit it directly.');
        delete rules[original];
      }
      if(action==='cancel' && kind==='shows' && validDay(key)){
        if(!slots[key])return conflict();
        // A recurring show needs an explicit exception or it will immediately reappear.
        if(rules[new Date(key).getUTCDay()])rules[key]=null;
        else delete rules[key];
      }
      else if(action==='remove'){
        if(!validDay(key) || !Object.hasOwn(rules,key))return conflict();
        delete rules[key];
      }
      else if(action==='closed') rules[key]=null;
      else if(action==='set' && time.test(start) && time.test(end) && start<end) rules[key]=[start,end];
      else return fail('The end time must be later than the start time.');
      if(kind==='shows' && action==='set') {
        const hours=Object.hasOwn(config.hours,key)?config.hours[key]:config.hours[new Date(key).getUTCDay()];
        if(!hours || start<hours[0] || end>hours[1]) return fail('Choose a time within opening hours.');
      }
      if(bookings.results.some(row=>(row.day>today || row.end>localTime) && !matches(slotFor(config,row.day),row))) return fail('This conflicts with an approved show. Review that booking first.',409);
      const label=key.length===1?['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][key]:key;
      const detail=action==='set'?start+'–'+end+' CT':action==='closed'?'Closed':action==='cancel'?'Removed opening':'Restored weekly schedule';
      // A removed override can expose a recurring show. Hold that opening too.
      const removed=original && original!==key ? original : action==='remove' ? key : null;
      const hold=kind==='shows' && priorTime && removed && removed>=today && slotFor(config,removed)
        ? [db.prepare(`INSERT INTO stage_holds SELECT ?,CAST(unixepoch('subsec')*1000 AS INTEGER)+120000
            WHERE changes()=1 ON CONFLICT(day) DO UPDATE SET release_ms=excluded.release_ms`).bind(removed)] : [];
      const [result]=await db.batch([db.prepare('UPDATE settings SET config=?,revision=revision+1 WHERE revision=?')
        .bind(JSON.stringify(config),revision),
        entry(db,auth.actor,'Schedule',(kind==='hours'?'Opening hours':'Stage dates')+' · '+
          (original && original!==key?original+' → ':'')+label+' · '+detail,null,true),...hold]);
      if(!result.meta.changes)return conflict();
      announceSchedule(env,ctx);
      return reply({saved:true});
    }
    if(path==='/admin/retry' && data.status==='pending' && Number.isInteger(data.id)){
      const row=await db.prepare("SELECT * FROM applications WHERE id=? AND status='pending'").bind(data.id).first();
      if(!row)return conflict();
      const retry=await db.prepare(`UPDATE receipt_mail SET state='sending',attempted=unixepoch()
        WHERE application_id=? AND (state='failed' OR (state='sending' AND attempted<unixepoch()-90))
        AND EXISTS(SELECT 1 FROM applications WHERE id=? AND status='pending') RETURNING delivery_key`)
        .bind(row.id,row.id).first();
      if(!retry)return conflict();
      await entry(db,auth.actor,'Applications','Retried pending email',row.id).run();
      return reply({saved:true,mail:await deliver(env,row,'pending',retry.delivery_key)});
    }
    if(['/admin/decision','/admin/retry'].includes(path) && Number.isInteger(data.id) && ['approved','declined'].includes(data.status)) {
      const row=await db.prepare('SELECT * FROM applications WHERE id=?').bind(data.id).first();
      if(!row) return conflict();
      if(path==='/admin/retry'){
        if(row.status!==data.status)return conflict();
        const retry=await db.prepare(`UPDATE decision_mail SET state='sending',attempted=unixepoch()
          WHERE application_id=? AND decision=? AND (state='failed' OR
          (state='sending' AND attempted < unixepoch()-90))
          AND EXISTS(SELECT 1 FROM settings WHERE revision=?) RETURNING delivery_key`)
          .bind(row.id,row.status,revision).first();
        if(!retry)return conflict();
        await entry(db,auth.actor,'Applications','Retried '+row.status+' email',row.id).run();
        return reply({saved:true,mail:await deliver(env,row,row.status,retry.delivery_key)});
      }
      const poster=data.poster;
      if(poster!==undefined && (data.status!=='approved' || !validPoster(poster)))return fail('Invalid poster.');
      if(row.status===data.status) return conflict();
      if(data.status==='approved' && !matches(slots[row.day],row)) return conflict();
      const key=crypto.randomUUID();
      // Reserve the email and save the decision atomically. A stale request cannot send.
      const [result]=await db.batch([
        db.prepare(`INSERT INTO decision_mail(application_id,decision,delivery_key,state,attempted)
          SELECT id,?,?,'sending',unixepoch() FROM applications WHERE id=? AND status=?
          AND EXISTS(SELECT 1 FROM settings WHERE revision=?)
          ON CONFLICT(application_id) DO UPDATE SET decision=excluded.decision,
          delivery_key=excluded.delivery_key,state='sending',attempted=excluded.attempted,provider_id=NULL
          WHERE state!='sending' OR attempted<unixepoch()-90`)
          .bind(data.status,key,row.id,row.status,revision),
        db.prepare(`UPDATE applications SET status=? WHERE id=? AND EXISTS
          (SELECT 1 FROM decision_mail WHERE delivery_key=?)`).bind(data.status,row.id,key),
        db.prepare(`UPDATE settings SET revision=revision+1 WHERE id=1 AND EXISTS
          (SELECT 1 FROM decision_mail WHERE delivery_key=?)`).bind(key),
        ...(poster?[savePoster(db,row.id,poster,key)]:[]),
        entry(db,auth.actor,'Applications',(poster?'Approved and announced':data.status==='approved'?'Approved':'Declined')+' · '+row.day+' '+row.start+'–'+row.end+' CT',row.id,true),
        db.prepare(`DELETE FROM rebooking_links WHERE application_id=? AND EXISTS
          (SELECT 1 FROM decision_mail WHERE delivery_key=?)`).bind(row.id,key)
      ]);
      if(!result.meta.changes)return conflict();
      if(data.status==='approved' || row.status==='approved')announceSchedule(env,ctx);
      return reply({saved:true,mail:await deliver(env,row,data.status,key)});
    }
    return fail('Unknown action',404);
  }
};
