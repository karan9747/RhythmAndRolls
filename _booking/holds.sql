-- A day has at most one stage slot. Keep no artist data in the cooldown.
CREATE TABLE IF NOT EXISTS stage_holds (
 day TEXT PRIMARY KEY, release_ms INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS stage_hold_deleted AFTER DELETE ON applications
WHEN OLD.status='approved'
BEGIN
 INSERT INTO stage_holds VALUES(OLD.day,CAST(unixepoch('subsec')*1000 AS INTEGER)+120000)
 ON CONFLICT(day) DO UPDATE SET release_ms=excluded.release_ms;
END;
CREATE TRIGGER IF NOT EXISTS stage_hold_declined AFTER UPDATE OF status ON applications
WHEN OLD.status='approved' AND NEW.status!='approved'
BEGIN
 INSERT INTO stage_holds VALUES(OLD.day,CAST(unixepoch('subsec')*1000 AS INTEGER)+120000)
 ON CONFLICT(day) DO UPDATE SET release_ms=excluded.release_ms;
END;
CREATE TRIGGER IF NOT EXISTS stage_hold_restored AFTER INSERT ON applications
WHEN NEW.status='approved'
BEGIN
 DELETE FROM stage_holds WHERE day=NEW.day;
END;
CREATE TRIGGER IF NOT EXISTS stage_hold_approved AFTER UPDATE OF status ON applications
WHEN NEW.status='approved'
BEGIN
 DELETE FROM stage_holds WHERE day=NEW.day;
END;
