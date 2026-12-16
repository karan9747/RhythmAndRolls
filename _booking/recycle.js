const lifetime=45*86400;
export const binQuery=`SELECT id,day,start,end,email,performer,status,submitted,deleted,
 deleted+${lifetime} AS expires,unixepoch() AS serverTime FROM application_bin
 WHERE deleted>unixepoch()-${lifetime} ORDER BY deleted,id`;

export async function purge(db){
 await db.prepare('DELETE FROM application_bin WHERE deleted<=unixepoch()-?').bind(lifetime).run();
}

export async function archive(db,id,revision,log){
 const [result]=await db.batch([db.prepare(`INSERT INTO application_bin
  (id,day,start,end,email,performer,status,submitted,delivery_key,state,attempted,provider_id)
  SELECT a.id,a.day,a.start,a.end,a.email,a.performer,a.status,a.submitted,
   coalesce(m.delivery_key,r.delivery_key),coalesce(m.state,r.state),
   coalesce(m.attempted,r.attempted),coalesce(m.provider_id,r.provider_id)
  FROM applications a
  LEFT JOIN decision_mail m ON m.application_id=a.id AND a.status=m.decision
  LEFT JOIN receipt_mail r ON r.application_id=a.id AND a.status='pending'
  WHERE a.id=? AND EXISTS(SELECT 1 FROM settings WHERE revision=?)
  AND NOT (coalesce(m.state,r.state,'')='sending' AND coalesce(m.attempted,r.attempted,0)>=unixepoch()-90)`)
  .bind(id,revision),log]);
 return result.meta.changes>0;
}

export async function restore(db,row,revision,log){
 // No other request can interleave with this batch. A uniqueness conflict leaves the bin intact.
 const shared=' FROM application_bin b JOIN applications a ON a.id=b.id WHERE b.id=?';
 const [result]=await db.batch([
  db.prepare(`INSERT OR IGNORE INTO applications(id,day,start,end,email,performer,status,submitted)
    SELECT id,day,start,end,email,performer,status,submitted FROM application_bin
    WHERE id=? AND deleted>unixepoch()-? AND EXISTS(SELECT 1 FROM settings WHERE revision=?)`)
    .bind(row.id,lifetime,revision),
  db.prepare('UPDATE settings SET revision=revision+1 WHERE id=1 AND changes()=1'),
  log,
  // Replace the automatic receipt reservation with the original delivery status.
  db.prepare(`DELETE FROM receipt_mail WHERE application_id=? AND EXISTS
    (SELECT 1 FROM application_bin WHERE id=?)`).bind(row.id,row.id),
  db.prepare(`INSERT INTO receipt_mail SELECT b.id,b.delivery_key,b.state,b.attempted,b.provider_id
    ${shared} AND b.status='pending' AND b.delivery_key IS NOT NULL`).bind(row.id),
  db.prepare(`INSERT INTO decision_mail SELECT b.id,b.status,b.delivery_key,b.state,b.attempted,b.provider_id
    ${shared} AND b.status!='pending' AND b.delivery_key IS NOT NULL`).bind(row.id),
  db.prepare('DELETE FROM application_bin WHERE id=? AND EXISTS(SELECT 1 FROM applications WHERE id=?)')
    .bind(row.id,row.id)
 ]);
 return result.meta.changes>0;
}
