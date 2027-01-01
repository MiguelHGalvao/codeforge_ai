CREATE TABLE IF NOT EXISTS quota (
  day TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('ip', 'global')),
  subject TEXT NOT NULL,
  used INTEGER NOT NULL CHECK (used >= 0),
  PRIMARY KEY (day, scope, subject)
);
