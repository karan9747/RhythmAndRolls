CREATE TABLE IF NOT EXISTS admin_sessions (
  token TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS devices (
  endpoint TEXT PRIMARY KEY,
  subscription TEXT NOT NULL,
  session TEXT NOT NULL UNIQUE REFERENCES admin_sessions(token) ON DELETE CASCADE
);
