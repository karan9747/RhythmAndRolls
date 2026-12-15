CREATE TABLE IF NOT EXISTS rebooking_links (
  digest TEXT PRIMARY KEY,
  application_id INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
