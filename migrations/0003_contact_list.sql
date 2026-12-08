-- Markerer hvilke arrangører som står i den interne kontaktlisten (rene konsertarrangører).
ALTER TABLE organizers ADD COLUMN in_list TEXT NOT NULL DEFAULT '';
