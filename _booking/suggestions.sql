CREATE TABLE IF NOT EXISTS suggestions (
  application_id INTEGER PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  day TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL,
  digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL,
  delivery_key TEXT UNIQUE NOT NULL, attempted INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('sending','sent','failed','accepted')),
  provider_id TEXT
);
CREATE TRIGGER IF NOT EXISTS clear_suggestion AFTER UPDATE OF status ON applications
WHEN NEW.status<>OLD.status BEGIN
  DELETE FROM suggestions WHERE application_id=NEW.id;
END;
