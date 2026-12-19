CREATE TABLE IF NOT EXISTS menu_state(
 id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL, body TEXT NOT NULL, expires INTEGER
);
INSERT OR IGNORE INTO menu_state VALUES (1,'initial','{"menu":null,"offers":[]}',NULL);
CREATE TABLE IF NOT EXISTS menu_images(id TEXT PRIMARY KEY, jpeg BLOB NOT NULL);
