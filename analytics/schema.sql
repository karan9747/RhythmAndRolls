CREATE TABLE IF NOT EXISTS daily_visitors (
  day TEXT PRIMARY KEY,
  visitors INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS seen_today (
  day TEXT NOT NULL,
  browser TEXT NOT NULL,
  PRIMARY KEY (day, browser)
);
CREATE TRIGGER IF NOT EXISTS count_new_browser AFTER INSERT ON seen_today
BEGIN
  INSERT INTO daily_visitors(day, visitors) VALUES (NEW.day, 1)
  ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1;
END;
