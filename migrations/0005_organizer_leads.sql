-- Henvendelser fra arrangører via skjemaet på /join (alle språk). Vises bare i /admin/henvendelser.
CREATE TABLE IF NOT EXISTS organizer_leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_name TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',      -- PL, EE, ... eller tom (annet land)
  type TEXT NOT NULL DEFAULT '',         -- club, festival
  web TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en',       -- språkversjonen skjemaet ble sendt fra
  status TEXT NOT NULL DEFAULT 'ny',     -- ny, kontaktet, avtale, ikke_aktuelt
  notes TEXT NOT NULL DEFAULT '',
  organizer_id INTEGER,                  -- satt når henvendelsen er lagt i arrangørregisteret
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS organizer_leads_created ON organizer_leads (created_at);
