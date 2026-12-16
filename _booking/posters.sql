CREATE TABLE IF NOT EXISTS stage_posters (
  application_id INTEGER PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  design INTEGER NOT NULL CHECK(design BETWEEN 0 AND 24),
  color INTEGER NOT NULL CHECK(color BETWEEN 0 AND 24),
  published INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS withdraw_stage_poster AFTER UPDATE OF status ON applications
WHEN NEW.status!='approved'
BEGIN
  DELETE FROM stage_posters WHERE application_id=NEW.id;
END;
