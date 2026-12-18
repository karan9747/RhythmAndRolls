import {hash} from './mail.js';

export async function actorLabel(session,request){
 const ua=request.headers.get('User-Agent')||'';
 const device=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':
  /Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'Browser';
 return 'rails · '+device+' · '+(await hash('activity:'+session)).slice(0,8);
}

// Pass changed=true directly after a guarded write in the same D1 batch.
export function entry(db,actor,category,action,id=null,changed=false){
 return db.prepare('INSERT INTO activity_log(actor,category,action,application_id) SELECT ?,?,?,?'+
  (changed?' WHERE changes()=1':'')).bind(actor,category,action,id);
}
const events={
 eventBtn:'Opened event log',
 performers:'Opened past performers',performer:'Viewed performance history',
 requests:'Opened applications',shows:'Opened stage dates',hours:'Viewed opening hours',
 visitors:'Opened daily visitors',reload:'Refreshed dashboard',checkUpdate:'Checked for updates',
 updateNow:'Requested app update',older:'Viewed older applications',recent:'Viewed recent applications',
 bin:'Viewed recycle bin',filter:'Filtered applications',order:'Sorted applications',
 searchName:'Searched applications',details:'Viewed application details',alert:'Opened application alert',
 enable:'Requested notifications',editor:'Opened schedule editor',offer:'Opened suggestion form'
};
export async function logView(db,actor,data){
 if(typeof data.event!=='string'||!Object.hasOwn(events,data.event))return false;
 const id=['details','offer'].includes(data.event)&&Number.isSafeInteger(data.id)?data.id:null;
 await entry(db,actor,'Dashboard',events[data.event],id).run();
 return true;
}
export async function activityPage(db,actor,data){
 const category=data.category||'';
 const before=data.before||Number.MAX_SAFE_INTEGER;
 if(!Number.isSafeInteger(before)||!['','Applications','Schedule','Account','Dashboard'].includes(category))return null;
 if(data.open===true && !data.before)await entry(db,actor,'Dashboard','Opened activity log').run();
 // Resolve names on read. No copy of the applicant or contact information survives purging.
 const {results}=await db.prepare(`SELECT l.*,json_extract(coalesce(a.performer,b.performer),'$.artist') AS artist
 FROM activity_log l LEFT JOIN applications a ON a.id=l.application_id
 LEFT JOIN application_bin b ON b.id=l.application_id AND b.deleted>unixepoch()-45*86400
 WHERE l.id<? AND (?='' OR l.category=?) ORDER BY l.id DESC LIMIT 51`).bind(before,category,category).all();
 return {entries:results.slice(0,50),more:results.length>50};
}

// Resolve history only for requests still in the inbox or the unexpired bin.
export const historyQuery=`SELECT application_id,occurred,action FROM activity_log
 WHERE category='Applications' AND application_id IN
 (SELECT id FROM applications UNION ALL SELECT id FROM application_bin WHERE deleted>unixepoch()-45*86400)
 AND (action LIKE 'Submitted request %' OR action LIKE 'Approved %' OR action LIKE 'Declined %'
 OR action LIKE 'Moved %' OR action LIKE 'Restored %' OR action LIKE 'Accepted suggested time %')
 ORDER BY id`;

export function requestHistory(rows){
 const history={};
 for(const {application_id,occurred,action} of rows){
  const [label,slot]=action.split(' · ');
  const kind=label==='Submitted request'?'Incoming':
   label==='Approved'||label==='Approved and announced'?'Accepted':
   label==='Declined'?'Rejected':label.startsWith('Moved ')?'Deleted':
   label.startsWith('Restored ')?'Restored':label==='Accepted suggested time'?'Rescheduled':null;
  if(!kind)continue;
  const event={kind,at:occurred};
  const match=slot?.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)–(\d\d:\d\d) CT$/);
  if(match)Object.assign(event,{day:match[1],start:match[2],end:match[3]});
  (history[application_id]??=[]).push(event);
 }
 return history;
}
