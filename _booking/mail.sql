CREATE TABLE IF NOT EXISTS decision_mail (
  application_id INTEGER PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK(decision IN ('approved','declined')),
  delivery_key TEXT UNIQUE NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('sending','sent','failed')),
  attempted INTEGER NOT NULL,
  provider_id TEXT
);
