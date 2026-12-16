-- Keep the original ID so restoration preserves submission order.
CREATE TABLE IF NOT EXISTS application_bin (
 id INTEGER PRIMARY KEY, day TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL,
 email TEXT NOT NULL COLLATE NOCASE, performer TEXT NOT NULL, status TEXT NOT NULL,
 submitted TEXT, deleted INTEGER NOT NULL DEFAULT (unixepoch()),
 delivery_key TEXT, state TEXT, attempted INTEGER, provider_id TEXT
);
CREATE INDEX IF NOT EXISTS bin_expiry ON application_bin(deleted);
CREATE TABLE IF NOT EXISTS application_sequence (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), last_id INTEGER NOT NULL
);
INSERT OR IGNORE INTO application_sequence SELECT 1,coalesce(max(id),0) FROM applications;
CREATE TRIGGER IF NOT EXISTS track_application_ids AFTER INSERT ON applications
BEGIN
 UPDATE application_sequence SET last_id=max(last_id,NEW.id) WHERE singleton=1;
END;
-- The archive insert and removal are a single statement. Dependent private links expire on removal.
CREATE TRIGGER IF NOT EXISTS archive_application AFTER INSERT ON application_bin
BEGIN
 DELETE FROM applications WHERE id=NEW.id;
 UPDATE settings SET revision=revision+1 WHERE id=1;
END;
