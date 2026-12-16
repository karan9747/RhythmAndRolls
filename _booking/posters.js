// Only the public stage name, genres and show details leave the application.
export const posterQuery=`SELECT a.day,a.start,a.end,p.design,p.color,
 json_extract(a.performer,'$.artist') AS artist,json_extract(a.performer,'$.genre') AS genre
 FROM stage_posters p JOIN applications a ON a.id=p.application_id
 WHERE a.status='approved' AND (a.day>? OR (a.day=? AND a.end>?))
 ORDER BY p.published DESC,a.day`;

export function validPoster(p){
 return p && [p.design,p.color].every(n=>Number.isInteger(n)&&n>=0&&n<25);
}

// The revision or mail reservation must have succeeded in this same transaction.
export function savePoster(db,id,poster,key){
 const guard=key?'EXISTS(SELECT 1 FROM decision_mail WHERE application_id=? AND delivery_key=?)':'changes()=1';
 return db.prepare(`INSERT INTO stage_posters(application_id,design,color,published)
   SELECT ?,?,?,(SELECT revision FROM settings WHERE id=1) WHERE ${guard}
   ON CONFLICT(application_id) DO UPDATE SET design=excluded.design,color=excluded.color,published=excluded.published`)
   .bind(id,poster.design,poster.color,...(key?[id,key]:[]));
}
