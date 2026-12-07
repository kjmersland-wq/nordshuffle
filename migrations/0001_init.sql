-- Nordshuffle admin (/admin): grunnskjema for D1.
-- src/admin/db.ts kjører filen automatisk første gang /admin brukes (alt er IF NOT EXISTS, trygt å kjøre flere ganger).
-- Kan også kjøres manuelt: npx wrangler d1 migrations apply nordshuffle-db --remote

CREATE TABLE IF NOT EXISTS organizers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  country TEXT NOT NULL,                 -- PL, EE, LV, LT (senere flere)
  type TEXT NOT NULL DEFAULT 'festival', -- festival, club, both
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  contact_person TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',   -- en, pl, et, lv, lt, de, no
  capacity TEXT NOT NULL DEFAULT '',
  genre TEXT NOT NULL DEFAULT '',
  festival_date TEXT NOT NULL DEFAULT '',
  deadline TEXT NOT NULL DEFAULT '',     -- søknadsfrist
  status TEXT NOT NULL DEFAULT 'ny',     -- ny, sendt1, oppfolging, interessert, nei, booket, avmeldt
  notes TEXT NOT NULL DEFAULT '',        -- kommentarfelt
  next_followup TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_organizers_country ON organizers(country);
CREATE INDEX IF NOT EXISTS idx_organizers_status ON organizers(status);

CREATE TABLE IF NOT EXISTS bands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  hometown TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '{}',        -- JSON: {"en": "...", "pl": "...", ...}
  page_url TEXT NOT NULL DEFAULT '',     -- nettside
  epk_url TEXT NOT NULL DEFAULT '',      -- presskit
  youtube_urls TEXT NOT NULL DEFAULT '', -- én lenke per linje, live-video først
  periods TEXT NOT NULL DEFAULT '',      -- tilgjengelige perioder
  image_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- Alle henvendelser: sendt, kopiert og sendt manuelt, lagt i kø eller feilet.
CREATE TABLE IF NOT EXISTS outreach (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organizer_id INTEGER NOT NULL,
  band_id INTEGER,
  kind TEXT NOT NULL,                    -- permission, followup, interest
  language TEXT NOT NULL,
  template TEXT NOT NULL DEFAULT '',     -- f.eks. permission/pl (+ «redigert» hvis malen er endret)
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  provider TEXT NOT NULL,                -- manuell, smtp, resend, kø
  status TEXT NOT NULL,                  -- sent, manual, queued, failed
  error TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',        -- '', svar, interessert, nei
  scheduled_for TEXT NOT NULL DEFAULT '',-- dato for kø (YYYY-MM-DD)
  sent_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outreach_org ON outreach(organizer_id);
CREATE INDEX IF NOT EXISTS idx_outreach_sent ON outreach(sent_at);

-- Historikk: statusendringer, kommentarer, svar.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organizer_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'info',     -- info, status, kommentar, svar
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_org ON events(organizer_id);

-- Avmeldte e-postadresser. Blir aldri kontaktet igjen, selv om arrangøren slettes og legges inn på nytt.
CREATE TABLE IF NOT EXISTS suppressions (
  email TEXT PRIMARY KEY,
  at TEXT NOT NULL
);

-- Redigerte maler. Mangler en rad, brukes standardmalen fra koden (src/admin/mail-templates.ts).
CREATE TABLE IF NOT EXISTS templates (
  kind TEXT NOT NULL,
  lang TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, lang)
);

-- Innstillinger (avsender, signatur, dagskvote).
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  at TEXT NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_login_attempts ON login_attempts(ip, at);

-- Intern versjon/seed-markør for automatisk oppsett.
CREATE TABLE IF NOT EXISTS admin_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
