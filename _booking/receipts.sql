CREATE TABLE IF NOT EXISTS receipt_mail (
  application_id INTEGER PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  delivery_key TEXT UNIQUE NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('sending','sent','failed')),
  attempted INTEGER NOT NULL,
  provider_id TEXT
);
CREATE TRIGGER IF NOT EXISTS reserve_receipt
AFTER INSERT ON applications WHEN NEW.status='pending'
BEGIN
  INSERT INTO receipt_mail(application_id,delivery_key,state,attempted)
  VALUES(NEW.id,lower(hex(randomblob(16))),'sending',unixepoch());
END;
