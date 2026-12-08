-- Alternativ e-post, Facebook-side og dato for når kontaktinfo sist ble verifisert.
ALTER TABLE organizers ADD COLUMN alt_email TEXT NOT NULL DEFAULT '';
ALTER TABLE organizers ADD COLUMN facebook TEXT NOT NULL DEFAULT '';
ALTER TABLE organizers ADD COLUMN verified TEXT NOT NULL DEFAULT '';
