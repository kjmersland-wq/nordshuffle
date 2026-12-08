// Konsertsteder på kartet: rene konsertarrangører (klubber og festivaler) i landene vi dekker.
// Samme liste som den interne kontaktlisten (seed/contact-list.csv). Koordinatene er byens sentrum.
// E-post lagres baklengs og settes sammen først når noen klikker, så enkle e-postsamlere ikke
// finner adressene i HTML-en.
export type VenueCountry = "PL" | "EE" | "LV" | "LT" | "DE" | "AT" | "CH" | "CZ" | "SK";
export type VenueType = "club" | "festival" | "both";
export type Venue = {
  name: string;
  city: string;
  country: VenueCountry;
  type: VenueType;
  /** E-post baklengs, bruk venueEmail(). */
  mail: string;
  lat: number;
  lon: number;
};

export const COVERED_COUNTRIES: VenueCountry[] = [
  "PL",
  "EE",
  "LV",
  "LT",
  "DE",
  "AT",
  "CH",
  "CZ",
  "SK",
];

export const venues: Venue[] = [
  {
    name: "Blues Club Gdynia",
    city: "Gdynia",
    country: "PL",
    type: "club",
    mail: "lp.pw@bulcseulb",
    lat: 54.518,
    lon: 18.531,
  },
  {
    name: "Warta River Blues Festival",
    city: "Poznań",
    country: "PL",
    type: "festival",
    mail: "moc.liamg@seulbatraw",
    lat: 52.406,
    lon: 16.925,
  },
  {
    name: "Suwałki Blues Festival",
    city: "Suwałki",
    country: "PL",
    type: "festival",
    mail: "moc.seulbiklawus@lavitsef",
    lat: 54.111,
    lon: 22.93,
  },
  {
    name: "Toruń Blues Meeting",
    city: "Toruń",
    country: "PL",
    type: "festival",
    mail: "lp.kmu@seulb",
    lat: 53.013,
    lon: 18.598,
  },
  {
    name: "Las, Woda & Blues",
    city: "Sława",
    country: "PL",
    type: "festival",
    mail: "lp.seulbadowsal@einezsyzrawots",
    lat: 51.88,
    lon: 16.073,
  },
  {
    name: "Blues na Świecie",
    city: "Świecie",
    country: "PL",
    type: "festival",
    mail: "moc.eiceiwsanseulb@sserp",
    lat: 53.409,
    lon: 18.447,
  },
  {
    name: "Rawa Blues Festival",
    city: "Katowice",
    country: "PL",
    type: "festival",
    mail: "moc.seulbawar@kedud.keri",
    lat: 50.264,
    lon: 19.023,
  },
  {
    name: "R&B Blues Festival",
    city: "Ropaži",
    country: "LV",
    type: "festival",
    mail: "moc.liamg@lavitsefseulbbr",
    lat: 56.973,
    lon: 24.633,
  },
  {
    name: "Bluesfest Eutin / Baltic Blues",
    city: "Eutin",
    country: "DE",
    type: "festival",
    mail: "ed.enilno-t@terknokvitaerk",
    lat: 54.137,
    lon: 10.616,
  },
  {
    name: "All is Blues Festival",
    city: "Würzburg",
    country: "DE",
    type: "festival",
    mail: "ed.lavitsef-seulb-si-lla@ofni",
    lat: 49.792,
    lon: 9.953,
  },
  {
    name: "Gaildorf Bluesfest",
    city: "Gaildorf",
    country: "DE",
    type: "festival",
    mail: "ten.xmg@refeoh.gnagflow",
    lat: 49.0,
    lon: 9.77,
  },
  {
    name: "Blue Moon Festival",
    city: "Cottbus",
    country: "DE",
    type: "festival",
    mail: "ed.lavitsefnoomeulb@gnikoob",
    lat: 51.756,
    lon: 14.332,
  },
  {
    name: "Bluesfestival Baden",
    city: "Baden",
    country: "CH",
    type: "festival",
    mail: "hc.nedab-lavitsefseulb@ofni",
    lat: 47.473,
    lon: 8.308,
  },
  {
    name: "Blues Festival Basel",
    city: "Basel",
    country: "CH",
    type: "festival",
    mail: "hc.lesabseulb@tairaterkes",
    lat: 47.56,
    lon: 7.588,
  },
  {
    name: "Blues Alive",
    city: "Šumperk",
    country: "CZ",
    type: "festival",
    mail: "zc.evilaseulb@ofni",
    lat: 49.965,
    lon: 16.971,
  },
  {
    name: "Blues Sklep",
    city: "Praha",
    country: "CZ",
    type: "club",
    mail: "zc.pelksseulb@ecavrezer",
    lat: 50.086,
    lon: 14.414,
  },
  {
    name: "Club Blues Bahnhof",
    city: "Praha",
    country: "CZ",
    type: "club",
    mail: "moc.liamg@trivgnujsamot",
    lat: 50.088,
    lon: 14.42,
  },
  {
    name: "Rusty Nail Music Club",
    city: "Brno",
    country: "CZ",
    type: "club",
    mail: "zc.manzes@acabeht",
    lat: 49.195,
    lon: 16.607,
  },
  {
    name: "Music Club Palmovka",
    city: "Praha",
    country: "CZ",
    type: "club",
    mail: "zc.bulkinbeduh@ofni",
    lat: 50.104,
    lon: 14.474,
  },
  {
    name: "Slovenská bluesová spoločnosť",
    city: "Bratislava",
    country: "SK",
    type: "both",
    mail: "ks.murtnec@pyaj",
    lat: 48.148,
    lon: 17.107,
  },
];

export const venueEmail = (v: Venue): string => [...v.mail].reverse().join("");
