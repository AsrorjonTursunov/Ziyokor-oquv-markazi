-- Public website details entered in the admin panel (nothing is pre-filled).

-- A teacher's experience as the admin words it, e.g. "8 yil" or "IELTS 8.0, 6 yillik tajriba".
ALTER TABLE teachers ADD COLUMN experience TEXT NOT NULL DEFAULT '' CHECK (length(experience) <= 100);

-- A photo of the certificate, shown with a published result.
ALTER TABLE results ADD COLUMN certificate_path TEXT;
