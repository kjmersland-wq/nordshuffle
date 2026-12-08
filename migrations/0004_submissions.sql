-- Innsendinger fra bandskjemaet (/no/join) og den redigerte, offentlige bandprofilen.
-- submissions: råteksten slik bandet skrev den. Vises bare i /admin, aldri offentlig.
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  band_name TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  members TEXT NOT NULL DEFAULT '[]',
  feedback TEXT NOT NULL DEFAULT '',
  video1 TEXT NOT NULL DEFAULT '',
  video2 TEXT NOT NULL DEFAULT '',
  songs TEXT NOT NULL DEFAULT '',
  releases TEXT NOT NULL DEFAULT '',
  photo_link TEXT NOT NULL DEFAULT '',
  photographer TEXT NOT NULL DEFAULT '',
  people TEXT NOT NULL DEFAULT '',
  compact TEXT NOT NULL DEFAULT '',
  tech TEXT NOT NULL DEFAULT '',
  contact_person TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ny',
  notes TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS submissions_created ON submissions (created_at);

-- Opplastede bilder (base64, skalert ned i nettleseren). Offentlige bare når en publisert profil bruker dem.
CREATE TABLE IF NOT EXISTS submission_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Den redigerte versjonen. Bare denne vises på nettsiden, og bare når published = 1.
-- Tekstfelt med flere språk er JSON {en, no, de, ...}; en er påkrevd før publisering.
CREATE TABLE IF NOT EXISTS band_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  hometown TEXT NOT NULL DEFAULT '',
  genres TEXT NOT NULL DEFAULT '[]',
  venues TEXT NOT NULL DEFAULT '[]',
  members_count INTEGER NOT NULL DEFAULT 0,
  member_roles TEXT NOT NULL DEFAULT '{}',
  short_bio TEXT NOT NULL DEFAULT '{}',
  long_bio TEXT NOT NULL DEFAULT '{}',
  quotes TEXT NOT NULL DEFAULT '[]',
  videos TEXT NOT NULL DEFAULT '[]',
  image_id INTEGER,
  photo_url TEXT NOT NULL DEFAULT '',
  photo_credit TEXT NOT NULL DEFAULT '',
  compact_setup TEXT NOT NULL DEFAULT '{}',
  stage_needs TEXT NOT NULL DEFAULT '{}',
  set_length TEXT NOT NULL DEFAULT '{}',
  tech_rider_url TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  approved INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
