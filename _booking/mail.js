import {decisionEmail} from './decision-email.js';

export async function hash(value){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}

export const applicationsQuery = `SELECT a.*, p.design,p.color,s.day AS proposedDay,s.start AS proposedStart,s.end AS proposedEnd,
  CASE WHEN s.state='accepted' THEN 'accepted'
    WHEN s.expires<=unixepoch() THEN 'expired'
    WHEN s.state='sending' AND s.attempted<unixepoch()-90 THEN 'failed'
    ELSE s.state END AS proposal,
  CASE WHEN a.status='pending' THEN
    CASE WHEN r.state='sending' AND r.attempted < unixepoch()-90 THEN 'failed' ELSE r.state END
  WHEN m.state='sending' AND m.attempted < unixepoch()-90 THEN 'failed'
  ELSE m.state END AS mail
  FROM applications a LEFT JOIN stage_posters p ON p.application_id=a.id LEFT JOIN suggestions s ON s.application_id=a.id LEFT JOIN decision_mail m ON m.application_id=a.id AND m.decision=a.status
  LEFT JOIN receipt_mail r ON r.application_id=a.id
  ORDER BY a.id DESC`;

export async function deliver(env,row,status,key) {
  let providerId=null;
  try {
    if(env.RESEND_API_KEY && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(row.email)){
      // Derive a stable token for provider retries, storing only its digest.
      let token;
      if(status==='suggested')token=await hash('suggest:'+key);
      if(status==='declined'){
        token=await hash('rebook:'+key);
        await env.DB.prepare(`INSERT OR IGNORE INTO rebooking_links(digest,application_id,expires)
          SELECT ?,id,unixepoch()+14*86400 FROM applications WHERE id=? AND status='declined'`)
          .bind(await hash(token),row.id).run();
      }
      const response=await fetch('https://api.resend.com/emails',{
        method:'POST',
        headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
          'Idempotency-Key':'rr-stage-'+key},
        body:JSON.stringify(decisionEmail(row,status,token)),
        signal:AbortSignal.timeout(10000)
      });
      if(response.ok) providerId=(await response.json()).id || null;
      else console.warn('Booking email rejected',response.status);
    }
  } catch {
    console.warn('Booking email could not be confirmed');
  }
  const state=providerId?'sent':'failed';
  const table=status==='suggested'?'suggestions':status==='pending'?'receipt_mail':'decision_mail';
  await env.DB.prepare(`UPDATE ${table} SET state=?,provider_id=? WHERE delivery_key=? AND state='sending'`)
    .bind(state,providerId,key).run();
  return state;
}
