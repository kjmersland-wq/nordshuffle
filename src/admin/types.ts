export interface Organizer {
  id: number;
  country: string;
  type: string;
  name: string;
  city: string;
  website: string;
  email: string;
  alt_email: string;
  facebook: string;
  verified: string;
  /** "1" = står i den interne kontaktlisten (rene konsertarrangører). */
  in_list: string;
  contact_person: string;
  language: string;
  capacity: string;
  genre: string;
  festival_date: string;
  deadline: string;
  status: string;
  notes: string;
  next_followup: string;
  created_at: string;
  updated_at: string;
}

export interface Band {
  id: number;
  name: string;
  genre: string;
  hometown: string;
  bio: string; // JSON {lang: tekst}
  page_url: string;
  epk_url: string;
  youtube_urls: string;
  periods: string;
  image_url: string;
  created_at: string;
}

export interface Outreach {
  id: number;
  organizer_id: number;
  band_id: number | null;
  kind: string;
  language: string;
  template: string;
  to_email: string;
  subject: string;
  body: string;
  provider: string;
  status: string;
  error: string;
  reply: string;
  scheduled_for: string;
  sent_at: string;
  org_name?: string | null;
  band_name?: string | null;
}

export interface EventRow {
  id: number;
  organizer_id: number;
  at: string;
  kind: string;
  text: string;
}
