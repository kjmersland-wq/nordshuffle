// Konsertsteder på kartet: rene konsertarrangører (klubber og festivaler) i landene vi dekker.
// Samme liste som den interne kontaktlisten (seed/contact-list.csv, -2.csv og -3.csv). Koordinatene er byens sentrum.
// E-post lagres baklengs og settes sammen først når noen klikker, så enkle e-postsamlere ikke
// finner adressene i HTML-en.
export type VenueCountry = "PL" | "EE" | "LV" | "LT" | "DE" | "AT" | "CH" | "CZ" | "SK";
export type VenueType = "club" | "festival" | "both";
export type Venue = {
  name: string;
  city: string;
  country: VenueCountry;
  type: VenueType;
  /** E-post baklengs, bruk venueEmail(). Tom hvis ingen offisiell adresse er funnet. */
  mail: string;
  web: string;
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
  { name: "Blues Club Gdynia", city: "Gdynia", country: "PL", type: "club", mail: "lp.pw@bulcseulb", web: "https://www.bluesclub.pl/", lat: 54.518, lon: 18.531 },
  { name: "Warta River Blues Festival", city: "Poznań", country: "PL", type: "festival", mail: "moc.liamg@seulbatraw", web: "", lat: 52.406, lon: 16.925 },
  { name: "Suwałki Blues Festival", city: "Suwałki", country: "PL", type: "festival", mail: "moc.seulbiklawus@lavitsef", web: "https://suwalkiblues.com/", lat: 54.111, lon: 22.93 },
  { name: "Toruń Blues Meeting", city: "Toruń", country: "PL", type: "festival", mail: "lp.kmu@seulb", web: "https://www.blues.umk.pl/", lat: 53.013, lon: 18.598 },
  { name: "Las, Woda & Blues", city: "Sława", country: "PL", type: "festival", mail: "lp.seulbadowsal@einezsyzrawots", web: "", lat: 51.88, lon: 16.073 },
  { name: "Blues na Świecie", city: "Świecie", country: "PL", type: "festival", mail: "moc.eiceiwsanseulb@sserp", web: "", lat: 53.409, lon: 18.447 },
  { name: "Rawa Blues Festival", city: "Katowice", country: "PL", type: "festival", mail: "moc.seulbawar@kedud.keri", web: "https://rawablues.com/", lat: 50.264, lon: 19.023 },
  { name: "R&B Blues Festival", city: "Ropaži", country: "LV", type: "festival", mail: "moc.liamg@lavitsefseulbbr", web: "https://www.rbbluesfestival.com/", lat: 56.973, lon: 24.633 },
  { name: "Bluesfest Eutin / Baltic Blues", city: "Eutin", country: "DE", type: "festival", mail: "ed.enilno-t@terknokvitaerk", web: "https://www.baltic-blues.de/", lat: 54.137, lon: 10.616 },
  { name: "All is Blues Festival", city: "Würzburg", country: "DE", type: "festival", mail: "ed.lavitsef-seulb-si-lla@ofni", web: "https://www.all-is-blues-festival.de/", lat: 49.792, lon: 9.953 },
  { name: "Bluesfestival Baden", city: "Baden", country: "CH", type: "festival", mail: "hc.nedab-lavitsefseulb@ofni", web: "https://www.bluesfestival-baden.ch/", lat: 47.473, lon: 8.308 },
  { name: "Blues Festival Basel", city: "Basel", country: "CH", type: "festival", mail: "hc.lesabseulb@tairaterkes", web: "https://bluesbasel.ch/", lat: 47.56, lon: 7.588 },
  { name: "Gaildorf Bluesfest", city: "Gaildorf", country: "DE", type: "festival", mail: "ten.xmg@refeoh.gnagflow", web: "https://www.bluesfest.de/", lat: 49.0, lon: 9.77 },
  { name: "Blue Moon Festival", city: "Cottbus", country: "DE", type: "festival", mail: "ed.lavitsefnoomeulb@gnikoob", web: "https://www.bluemoonfestival.de/", lat: 51.756, lon: 14.332 },
  { name: "Blues Alive", city: "Šumperk", country: "CZ", type: "festival", mail: "zc.evilaseulb@ofni", web: "https://www.bluesalive.cz/", lat: 49.965, lon: 16.971 },
  { name: "Blues Sklep", city: "Praha", country: "CZ", type: "club", mail: "zc.pelksseulb@ecavrezer", web: "https://www.bluessklep.cz/", lat: 50.086, lon: 14.414 },
  { name: "Club Blues Bahnhof", city: "Praha", country: "CZ", type: "club", mail: "moc.liamg@trivgnujsamot", web: "https://bluesbahnhof.com/", lat: 50.088, lon: 14.42 },
  { name: "Rusty Nail Music Club", city: "Brno", country: "CZ", type: "club", mail: "zc.manzes@acabeht", web: "https://www.rustynailclub.cz/", lat: 49.195, lon: 16.607 },
  { name: "Music Club Palmovka", city: "Praha", country: "CZ", type: "club", mail: "zc.bulkinbeduh@ofni", web: "https://www.hudebniklub.cz/", lat: 50.104, lon: 14.474 },
  { name: "Slovenská bluesová spoločnosť", city: "Bratislava", country: "SK", type: "both", mail: "ks.murtnec@pyaj", web: "http://www.slovakblues.sk", lat: 48.148, lon: 17.107 },
  { name: "Philly Joe's Jazz Club", city: "Tallinn", country: "EE", type: "club", mail: "moc.seojyllihp@ofni", web: "https://phillyjoes.com/", lat: 59.437, lon: 24.745 },
  { name: "M/Darbnīca (M/House of Jazz)", city: "Rīga", country: "LV", type: "club", mail: "vl.acinbradm@mmm", web: "https://www.mdarbnica.lv/", lat: 56.956, lon: 24.115 },
  { name: "Jazz Cellar 11", city: "Vilnius", country: "LT", type: "club", mail: "moc.liamg@11ralleczzaj", web: "https://www.vilniusjazzclub.lt/", lat: 54.682, lon: 25.287 },
  { name: "Užupio Džiazo Klubas", city: "Vilnius", country: "LT", type: "club", mail: "tl.zzajsipuzu@olleh", web: "", lat: 54.681, lon: 25.297 },
  { name: "Kaunas Jazz", city: "Kaunas", country: "LT", type: "festival", mail: "tl.zzajsanuak@lavitsef", web: "https://www.kaunasjazz.lt/", lat: 54.898, lon: 23.904 },
  { name: "Vilnius Jazz", city: "Vilnius", country: "LT", type: "festival", mail: "tl.zzajsuinliv@eciffo", web: "https://www.vilniusjazz.lt/", lat: 54.687, lon: 25.28 },
  { name: "Jazztikot", city: "Bratislava", country: "SK", type: "club", mail: "ks.tokitzzaj@noitcudorp", web: "https://jazztikot.sk/", lat: 48.144, lon: 17.113 },
  { name: "Blue Note Jazz and Music Club", city: "Nové Mesto nad Váhom", country: "SK", type: "club", mail: "ks.etoneulb@ofni", web: "https://bluenote.sk/", lat: 48.757, lon: 17.832 },
  { name: "JAZZ Club Košice", city: "Košice", country: "SK", type: "club", mail: "ks.bulczzaj@ofni", web: "https://www.jazzclub-ke.sk/", lat: 48.716, lon: 21.261 },
  { name: "Vienna Blues Spring", city: "Wien", country: "AT", type: "festival", mail: "ta.negier@nierevrutluk", web: "https://viennabluesspring.org/", lat: 48.21, lon: 16.37 },
  { name: "Jazzland Wien", city: "Wien", country: "AT", type: "club", mail: "", web: "https://www.jazzland.at/", lat: 48.212, lon: 16.375 },
  { name: "Porgy & Bess Wien", city: "Wien", country: "AT", type: "club", mail: "ta.ygrop@ygrop", web: "https://www.porgy.at/", lat: 48.205, lon: 16.375 },
  { name: "Bluesfestival Falkenstein", city: "Falkenstein", country: "AT", type: "festival", mail: "ta.nietsneklaf-lavitsefseulb@agro", web: "https://www.bluesfestivalfalkenstein.at/", lat: 48.725, lon: 16.577 },
  { name: "Summer Blues Festival", city: "St. Pölten", country: "AT", type: "festival", mail: "ta.seulbremmus@eciffo", web: "https://www.summerblues.at/", lat: 48.225, lon: 15.64 },
  { name: "Jazzclub Badenscher Hof", city: "Berlin", country: "DE", type: "club", mail: "ed.foh-rehcsnedab@ofni", web: "https://badenscher-hof.de/", lat: 52.484, lon: 13.334 },
  { name: "b flat Acoustic Music & Jazz Club", city: "Berlin", country: "DE", type: "club", mail: "ed.nilreb-talf-b@liam", web: "https://b-flat-berlin.de/", lat: 52.527, lon: 13.402 },
  { name: "Jazzhaus Freiburg", city: "Freiburg", country: "DE", type: "club", mail: "ed.suahzzaj@ofni", web: "https://www.jazzhaus.de/", lat: 47.995, lon: 7.846 },
  { name: "Bielefelder JazzClub", city: "Bielefeld", country: "DE", type: "club", mail: "ed.bulczzaj-redlefeleib@gnikoob", web: "https://www.bielefelder-jazzclub.de/", lat: 52.021, lon: 8.534 },
  { name: "Jazzkeller Dinkelsbühl", city: "Dinkelsbühl", country: "DE", type: "club", mail: "ed.bkd-rellekzzaj@gnikoob", web: "", lat: 49.069, lon: 10.32 },
  { name: "Jazzfest Berlin", city: "Berlin", country: "DE", type: "festival", mail: "ed.eleipstsefrenilreb@tsefzzaj", web: "https://www.berlinerfestspiele.de/jazzfest-berlin", lat: 52.5, lon: 13.307 },
  { name: "Freiburg Blues Festival", city: "Freiburg", country: "DE", type: "festival", mail: "", web: "https://www.freiburg-blues-festival.de/", lat: 48.0, lon: 7.855 },
  { name: "Jazz & Blues Open Wendelstein", city: "Wendelstein", country: "DE", type: "festival", mail: "ed.nietslednew@renlleos.aerdna", web: "https://www.jazzandbluesopen.de/", lat: 49.352, lon: 11.152 },
  { name: "Sparda-Bank Blues- und Jazzfestival Bamberg", city: "Bamberg", country: "DE", type: "festival", mail: "ed.grebmab-gnitekramtdats@ofni", web: "https://www.sparda-festival.de/", lat: 49.892, lon: 10.889 },
  { name: "Internationales Kieler Blues Festival", city: "Kiel", country: "DE", type: "festival", mail: "ed.strecnoc-namreg@stekcit", web: "", lat: 54.323, lon: 10.139 },
  { name: "Blackforestjazz", city: "Pforzheim", country: "DE", type: "festival", mail: "ed.dlefretso-suahrutluk@ofni", web: "https://www.blackforestjazz.de/", lat: 48.892, lon: 8.695 },
];

export const venueEmail = (v: Venue): string => [...v.mail].reverse().join("");
