CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL DEFAULT 1,
  config TEXT NOT NULL
);
INSERT OR IGNORE INTO settings(id,config) VALUES(1,
'{"hours":{"0":["13:00","21:00"],"1":null,"2":null,"3":["17:00","22:00"],"4":["17:00","22:00"],"5":["17:00","22:00"],"6":["13:00","22:00"]},"shows":{"5":["19:00","22:00"],"6":["19:00","22:00"]}}');
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  start TEXT NOT NULL,
  end TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  performer TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('approved','declined','pending')),
  submitted TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(day,email,start,end)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_show_per_night ON applications(day) WHERE status='approved';
