CREATE TABLE IF NOT EXISTS activity_log (
 id INTEGER PRIMARY KEY,
 occurred INTEGER NOT NULL DEFAULT (unixepoch()),
 actor TEXT NOT NULL,
 category TEXT NOT NULL,
 action TEXT NOT NULL,
 application_id INTEGER
);
CREATE INDEX IF NOT EXISTS activity_category ON activity_log(category,id);
CREATE TRIGGER IF NOT EXISTS log_expired_application AFTER DELETE ON application_bin
WHEN OLD.deleted<=unixepoch()-45*86400 AND NOT EXISTS (SELECT 1 FROM applications WHERE id=OLD.id)
BEGIN
 INSERT INTO activity_log(actor,category,action,application_id)
 VALUES('System','Applications','Permanently deleted after 45 days',OLD.id);
END;
CREATE TRIGGER IF NOT EXISTS log_new_request AFTER INSERT ON applications
WHEN NOT EXISTS(SELECT 1 FROM application_bin WHERE id=NEW.id)
BEGIN
 INSERT INTO activity_log(actor,category,action,application_id)
 VALUES('Artist','Applications','Submitted request · '||NEW.day||' '||NEW.start||'–'||NEW.end||' CT',NEW.id);
END;
