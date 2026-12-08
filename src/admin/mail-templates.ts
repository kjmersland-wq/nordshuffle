// E-postmaler for henvendelser på mottakerens språk (oversatt fra nordshuffle-admin, Python).
//
// Tre typer (samme for alle land):
// 1. permission = 1. henvendelse: tillatelsesforespørsel. INGEN bandnavn, lenker eller tilbud; spør bare om lov
//    (påkrevd i Polen etter PKE art. 398, og høflig ellers).
// 2. followup   = én oppfølging, tidligst 10 dager etter 1. henvendelse, bare hvis det ikke er kommet svar.
// 3. interest   = svar på interesse: når arrangøren har svart ja/interessert, sendes bandinfo med lenker.
//
// Regler malene følger (beste praksis for booking-henvendelser):
// - Emnelinje under 50 tegn, uten utropstegn og uten "booking inquiry"-klisjé.
// - Under 120 ord totalt, ingen vedlegg: bare lenker (live-video først, så presskit).
// - Personlig, kort og positiv. Ett nysgjerrig spørsmål og én lett avslutning med ett spørsmål (NEPQ-stil).
// - Hver e-post slutter med en avmeldingslinje ({avmelding}).
//
// Malene kan redigeres under «Maler» i /admin (lagres i D1). Standardtekstene under brukes når ingen er lagret.
// Tekst i [[doble klammer]] må fylles ut før sending, ellers stopper sperren sendingen.

export const LANGS = {
  en: "Engelsk",
  pl: "Polsk",
  et: "Estisk",
  lv: "Latvisk",
  lt: "Litauisk",
  de: "Tysk",
  no: "Norsk",
} as const;
export type Lang = keyof typeof LANGS;

export const KINDS = {
  permission: "1. henvendelse (tillatelsesforespørsel)",
  followup: "Oppfølging",
  interest: "Svar på interesse",
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_SHORT: Record<Kind, string> = {
  permission: "1. kontakt",
  followup: "2. kontakt (oppfølging)",
  interest: "Svar på interesse",
};

export const DEFAULT_LANG_BY_COUNTRY: Record<string, Lang> = {
  PL: "pl",
  EE: "et",
  LV: "lv",
  LT: "lt",
  DE: "de",
  AT: "de",
  CH: "de",
  NO: "no",
};

export const MISSING_REASON = "[[SKRIV ÉN KONKRET GRUNN TIL AT BANDET PASSER DENNE SCENEN]]";
export const MISSING_EPK = "[[PRESSKIT-LENKE MANGLER]]";
export const MISSING_VIDEO = "[[VIDEOLENKE MANGLER]]";
export const MISSING_BAND = "[[VELG BAND]]";

export const DEFAULT_SIGNATURE = "Kjell Mersland\nNordshuffle · nordshuffle.com";

export const SUBJECT_MAX = 50;
export const WORDS_MAX = 120;

/** Variablene som kan brukes i malene, med forklaring (vises i mal-editoren). */
export const VARIABLES: Record<string, string> = {
  hilsen: "Hilsen på språket, med kontaktpersonens navn hvis det finnes",
  arrangør: "Navnet på klubben/festivalen",
  kontaktperson: "Kontaktperson",
  by: "By",
  dato: "Festivaldato",
  tidspunkt: "«rundt <dato>» eller «neste sesong» på språket",
  band: "Bandnavn",
  sjanger: "Bandets sjanger",
  hjemby: "Bandets hjemby",
  bio: "Kort bio på mottakerens språk (ellers engelsk)",
  lenke_presskit: "Presskit-lenke",
  lenke_video: "Første YouTube-lenke (live-video)",
  lenke_bandside: "Bandets nettside",
  perioder: "Tilgjengelige perioder",
  grunn: "Én konkret grunn til at bandet passer (skrives i utkastet)",
  sist_dato: "Dato for forrige e-post",
  forrige_emne: "Emnet i forrige e-post",
  signatur: "Signaturen fra Innstillinger",
  avmelding: "Avmeldingslinjen på språket (må stå med)",
};

export interface LangTemplates {
  hi_name: string;
  hi: string;
  sign: string;
  perm_subject: string;
  perm_body: string;
  intro_cold: string;
  intro_yes: string;
  curious: string;
  reason: string;
  links: string;
  close: string;
  when_date: string;
  when_none: string;
  pitch_subjects: string[];
  fu_perm: string;
  fu_pitch: string;
  unsub: string;
}

/** Kildetekstene fra Python-versjonen (uendret). Flettefeltene der har de gamle navnene, se RENAME. */
export const T: Record<Lang, LangTemplates> = {
  en: {
    hi_name: "Hi {kontakt},",
    hi: "Hello,",
    sign: "Best regards,",
    perm_subject: "Norwegian blues, roots & jazz – may I send info?",
    perm_body:
      "My name is Kjell Mersland. I'm Norwegian, live in Gąbin, Poland, and run Nordshuffle – a small project that connects Norwegian blues, Americana, roots and jazz bands with stages in Poland, the Baltics, Czechia, Slovakia and the German-speaking countries.\n\nI'm not sure this is relevant for {arrangor} at all, so I'd rather ask first: would it be okay if I sent you a short note with links about one or two bands?\n\nA simple yes or no is perfectly fine.",
    intro_cold:
      "My name is Kjell Mersland – through Nordshuffle I connect Norwegian blues, Americana, roots and jazz bands with stages in Poland, the Baltics, Czechia, Slovakia and the German-speaking countries.",
    intro_yes: "Thank you for letting me send a few details.",
    curious:
      "I'm curious how you usually find the acts for your stage – mostly through agents, or do some come to you directly?",
    reason: "I'm writing because I think {band} from Norway could fit {arrangor} well – {grunn}.",
    links: "Live video: {video}\nEPK: {epk}",
    close: "No pressure at all – should I check whether the band is free {tid}?",
    when_date: "around {dato}",
    when_none: "next season",
    pitch_subjects: [
      "{band} for {arrangor}?",
      "{band} – Norwegian blues, roots & jazz",
      "Norwegian blues, roots & jazz band",
    ],
    fu_perm:
      "Just a gentle reminder about my question from {sist}: would it be okay to send you a short note about a Norwegian blues, roots or jazz band?\n\nIf now isn't a good time, just let me know – I won't write again.",
    fu_pitch:
      "Just a short follow-up about {band}: did you get a chance to watch the live video? {video}\n\nIf it's not a fit for {arrangor}, that's completely fine – a short \"no\" helps me too, and I won't follow up again.",
    unsub: "Don't want emails from me? Just reply \"unsubscribe\" and I won't contact you again.",
  },
  pl: {
    hi_name: "Dzień dobry,",
    hi: "Dzień dobry,",
    sign: "Z pozdrowieniami,",
    perm_subject: "Norweski blues, roots i jazz – czy mogę napisać?",
    perm_body:
      "Nazywam się Kjell Mersland. Jestem Norwegiem, mieszkam w Gąbinie i prowadzę Nordshuffle – niewielki projekt, który łączy norweskie zespoły bluesowe, rootsowe, americana i jazzowe ze scenami w Polsce, krajach bałtyckich, Czechach, na Słowacji i w krajach niemieckojęzycznych.\n\nNie wiem, czy to w ogóle temat dla Państwa, dlatego wolę najpierw zapytać: czy mogę przesłać krótką wiadomość z linkami o jednym lub dwóch zespołach?\n\nWystarczy krótka odpowiedź „tak” lub „nie”.",
    intro_cold:
      "Nazywam się Kjell Mersland – w ramach Nordshuffle łączę norweskie zespoły bluesowe, rootsowe, americana i jazzowe ze scenami w Polsce, krajach bałtyckich, Czechach, na Słowacji i w krajach niemieckojęzycznych.",
    intro_yes: "Dziękuję za zgodę na przesłanie kilku informacji.",
    curious:
      "Jestem ciekaw, jak zwykle wybierają Państwo wykonawców na swoją scenę – głównie przez agencje, czy część zgłasza się bezpośrednio?",
    reason: "Piszę, bo myślę, że {band} z Norwegii może dobrze pasować do Państwa sceny – {grunn}.",
    links: "Wideo na żywo: {video}\nEPK: {epk}",
    close: "Bez żadnej presji – czy mam sprawdzić, czy zespół jest wolny {tid}?",
    when_date: "w terminie {dato}",
    when_none: "w przyszłym sezonie",
    pitch_subjects: [
      "{band} – norweski blues, roots i jazz",
      "Norweski zespół bluesowy, roots i jazz",
    ],
    fu_perm:
      "Uprzejmie przypominam o moim pytaniu z {sist}: czy mogę przesłać krótką informację o norweskim zespole bluesowym, rootsowym lub jazzowym?\n\nJeśli to nie jest dobry moment, proszę dać znać – nie będę już pisał.",
    fu_pitch:
      "Krótko wracam do wiadomości o {band}: czy udało się Państwu obejrzeć wideo na żywo? {video}\n\nJeśli to nie pasuje do Państwa sceny, nic się nie stało – krótkie „nie” też mi pomoże i nie będę już pisał.",
    unsub:
      "Jeśli nie chcą Państwo otrzymywać ode mnie wiadomości, wystarczy odpisać „wypisz”, a nie będę się już kontaktował.",
  },
  de: {
    hi_name: "Hallo {kontakt},",
    hi: "Guten Tag,",
    sign: "Viele Grüße",
    perm_subject: "Blues, Roots & Jazz aus Norwegen – darf ich?",
    perm_body:
      "mein Name ist Kjell Mersland. Ich bin Norweger, lebe in Gąbin in Polen und betreibe Nordshuffle – ein kleines Projekt, das norwegische Blues-, Americana-, Roots- und Jazzbands mit Bühnen in Polen, im Baltikum, in Tschechien, der Slowakei und im deutschsprachigen Raum zusammenbringt.\n\nIch weiß nicht, ob das für {arrangor} überhaupt passt, deshalb frage ich lieber zuerst: Wäre es in Ordnung, wenn ich Ihnen eine kurze Nachricht mit Links zu ein oder zwei Bands schicke?\n\nEin kurzes Ja oder Nein genügt völlig.",
    intro_cold:
      "mein Name ist Kjell Mersland – über Nordshuffle bringe ich norwegische Blues-, Americana-, Roots- und Jazzbands auf Bühnen in Polen, im Baltikum, in Tschechien, der Slowakei und im deutschsprachigen Raum.",
    intro_yes: "vielen Dank, dass ich Ihnen ein paar Infos schicken darf.",
    curious:
      "Wie finden Sie normalerweise die Acts für Ihre Bühne – eher über Agenturen, oder kommen manche direkt auf Sie zu?",
    reason:
      "Ich schreibe, weil ich glaube, dass {band} aus Norwegen gut zu {arrangor} passen könnte – {grunn}.",
    links: "Live-Video: {video}\nEPK: {epk}",
    close: "Ganz ohne Druck – soll ich nachfragen, ob die Band {tid} Zeit hat?",
    when_date: "um den {dato}",
    when_none: "in der nächsten Saison",
    pitch_subjects: [
      "{band} für {arrangor}?",
      "{band} – Blues, Roots & Jazz aus Norwegen",
      "{band} aus Norwegen",
      "Blues, Roots & Jazz aus Norwegen",
    ],
    fu_perm:
      "ich wollte nur kurz an meine Frage vom {sist} erinnern: Darf ich Ihnen eine kurze Info zu einer norwegischen Blues-, Roots- oder Jazzband schicken?\n\nWenn es gerade nicht passt, sagen Sie einfach Bescheid – dann melde ich mich nicht wieder.",
    fu_pitch:
      "nur eine kurze Nachfrage zu {band}: Hatten Sie Gelegenheit, sich das Live-Video anzusehen? {video}\n\nWenn es nicht zu {arrangor} passt, ist das völlig in Ordnung – ein kurzes Nein hilft mir auch, und ich melde mich dann nicht wieder.",
    unsub: "Keine weiteren E-Mails gewünscht? Antworten Sie einfach „abmelden“.",
  },
  no: {
    hi_name: "Hei {kontakt},",
    hi: "Hei,",
    sign: "Vennlig hilsen",
    perm_subject: "Norsk blues, roots og jazz – kan jeg sende info?",
    perm_body:
      "Jeg heter Kjell Mersland, er norsk, bor i Gąbin i Polen og driver Nordshuffle – et lite prosjekt som kobler norske blues-, americana-, roots- og jazzband med scener i Polen, Baltikum, Tsjekkia, Slovakia og de tyskspråklige landene.\n\nJeg vet ikke om dette er aktuelt for {arrangor} i det hele tatt, så jeg spør heller først: Er det greit at jeg sender en kort melding med lenker til ett eller to band?\n\nEt kort ja eller nei holder lenge.",
    intro_cold:
      "Jeg heter Kjell Mersland og kobler norske blues-, americana-, roots- og jazzband med scener i Polen, Baltikum, Tsjekkia, Slovakia og de tyskspråklige landene gjennom Nordshuffle.",
    intro_yes: "Takk for at jeg fikk sende litt info.",
    curious:
      "Jeg er nysgjerrig på hvordan dere vanligvis finner artistene til scenen – mest via byråer, eller tar noen kontakt direkte?",
    reason: "Jeg skriver fordi jeg tror {band} kan passe godt hos {arrangor} – {grunn}.",
    links: "Livevideo: {video}\nEPK: {epk}",
    close: "Helt uforpliktende – skal jeg sjekke om bandet er ledig {tid}?",
    when_date: "til {dato}",
    when_none: "neste sesong",
    pitch_subjects: [
      "{band} til {arrangor}?",
      "{band} – norsk blues, roots og jazz",
      "Norsk blues-, roots- og jazzband",
    ],
    fu_perm:
      "Bare en vennlig påminnelse om spørsmålet mitt fra {sist}: Er det greit at jeg sender en kort info om et norsk blues-, roots- eller jazzband?\n\nPasser det ikke nå, si gjerne fra – da skriver jeg ikke igjen.",
    fu_pitch:
      "Bare en kort oppfølging om {band}: Fikk du sett livevideoen? {video}\n\nHvis det ikke passer for {arrangor}, er det helt i orden – et kort nei hjelper meg også, og da skriver jeg ikke igjen.",
    unsub:
      "Vil du ikke ha flere e-poster fra meg? Svar bare «avmeld», så tar jeg ikke kontakt igjen.",
  },
  et: {
    hi_name: "Tere, {kontakt}!",
    hi: "Tere!",
    sign: "Parimate soovidega",
    perm_subject: "Norra bluus, roots ja jazz – kas võin kirjutada?",
    perm_body:
      "Minu nimi on Kjell Mersland. Olen norralane, elan Poolas Gąbinis ja juhin Nordshuffle'it – väikest projekti, mis viib Norra bluusi-, americana-, roots- ja jazzbände kokku lavadega Poolas, Baltikumis, Tšehhis, Slovakkias ja saksakeelsetes riikides.\n\nMa ei tea, kas see teile üldse huvi pakub, seega küsin parem enne: kas sobib, kui saadan teile lühikese kirja linkidega ühe-kahe bändi kohta?\n\nLühike „jah” või „ei” on täiesti piisav.",
    intro_cold:
      "Minu nimi on Kjell Mersland – Nordshuffle'i kaudu viin Norra bluusi-, americana-, roots- ja jazzbände kokku lavadega Poolas, Baltikumis, Tšehhis, Slovakkias ja saksakeelsetes riikides.",
    intro_yes: "Aitäh, et lubasite mul veidi infot saata.",
    curious:
      "Mind huvitab, kuidas te tavaliselt oma lavale esinejaid leiate – peamiselt agentuuride kaudu või võtavad mõned ka otse ühendust?",
    reason: "Kirjutan, sest arvan, et {band} Norrast võiks teie lavale hästi sobida – {grunn}.",
    links: "Live-video: {video}\nEPK: {epk}",
    close: "Ilma igasuguse surveta – kas uurin, kas bänd on {tid} vaba?",
    when_date: "{dato} paiku",
    when_none: "järgmisel hooajal",
    pitch_subjects: ["{band} – Norra bluus, roots ja jazz", "Norra bluusi-, roots- või jazzbänd"],
    fu_perm:
      "Tuletan viisakalt meelde oma küsimust ({sist}): kas võin saata lühikese info ühe Norra bluusi-, roots- või jazzbändi kohta?\n\nKui praegu ei sobi, andke palun teada – siis ma enam ei kirjuta.",
    fu_pitch:
      "Lühike järelkiri {band} kohta: kas teil oli võimalust live-videot vaadata? {video}\n\nKui see teie lavale ei sobi, pole midagi – lühike „ei” aitab mind samuti ja ma ei kirjuta enam.",
    unsub:
      "Kui te ei soovi minult rohkem kirju, vastake lihtsalt „loobun”, ja ma ei võta enam ühendust.",
  },
  lv: {
    hi_name: "Labdien, {kontakt}!",
    hi: "Labdien!",
    sign: "Ar cieņu",
    perm_subject: "Norvēģu blūzs, rūtss un džezs – vai drīkstu?",
    perm_body:
      "Mani sauc Kjell Mersland. Esmu norvēģis, dzīvoju Polijā, Gąbinā, un vadu Nordshuffle – nelielu projektu, kas savieno norvēģu blūza, americana, rūtsa un džeza grupas ar skatuvēm Polijā, Baltijā, Čehijā, Slovākijā un vāciski runājošajās valstīs.\n\nNezinu, vai tas jums vispār ir aktuāli, tāpēc labāk vispirms pajautāšu: vai drīkstu jums nosūtīt īsu ziņu ar saitēm par vienu vai divām grupām?\n\nPietiek ar īsu „jā” vai „nē”.",
    intro_cold:
      "Mani sauc Kjell Mersland – ar Nordshuffle palīdzību savienoju norvēģu blūza, americana, rūtsa un džeza grupas ar skatuvēm Polijā, Baltijā, Čehijā, Slovākijā un vāciski runājošajās valstīs.",
    intro_yes: "Paldies, ka atļāvāt nosūtīt nedaudz informācijas.",
    curious:
      "Man ir interesanti, kā jūs parasti atrodat māksliniekus savai skatuvei – galvenokārt caur aģentūrām, vai daži sazinās tieši?",
    reason:
      "Rakstu, jo domāju, ka {band} no Norvēģijas varētu labi iederēties jūsu skatuvē – {grunn}.",
    links: "Koncertvideo: {video}\nEPK: {epk}",
    close: "Bez jebkāda spiediena – vai man noskaidrot, vai grupa ir brīva {tid}?",
    when_date: "ap {dato}",
    when_none: "nākamajā sezonā",
    pitch_subjects: [
      "{band} – norvēģu blūzs, rūtss un džezs",
      "Norvēģu blūza, rūtsa un džeza grupa",
    ],
    fu_perm:
      "Pieklājīgi atgādinu par savu jautājumu no {sist}: vai drīkstu nosūtīt īsu informāciju par kādu norvēģu blūza, rūtsa vai džeza grupu?\n\nJa šobrīd nav piemērots brīdis, lūdzu, dodiet ziņu – tad vairs nerakstīšu.",
    fu_pitch:
      "Īsi atgādinu par {band}: vai jums bija iespēja noskatīties koncertvideo? {video}\n\nJa tas neder jūsu skatuvei, nekas – īss „nē” man arī palīdz, un es vairs nerakstīšu.",
    unsub:
      "Ja nevēlaties saņemt no manis e-pastus, vienkārši atbildiet „atteikties”, un es vairs nesazināšos.",
  },
  lt: {
    hi_name: "Laba diena, {kontakt},",
    hi: "Laba diena,",
    sign: "Pagarbiai",
    perm_subject: "Norvegų bliuzas, roots ir džiazas – ar galiu?",
    perm_body:
      "Mano vardas Kjell Mersland. Esu norvegas, gyvenu Lenkijoje ir vadovauju Nordshuffle – nedideliam projektui, kuris jungia norvegų bliuzo, americana, roots ir džiazo grupes su scenomis Lenkijoje, Baltijos šalyse, Čekijoje, Slovakijoje ir vokiškai kalbančiose šalyse.\n\nNežinau, ar tai jums apskritai aktualu, todėl verčiau pirmiausia paklausiu: ar galėčiau atsiųsti trumpą žinutę su nuorodomis apie vieną ar dvi grupes?\n\nUžtenka trumpo „taip“ arba „ne“.",
    intro_cold:
      "Mano vardas Kjell Mersland – per Nordshuffle jungiu norvegų bliuzo, americana, roots ir džiazo grupes su scenomis Lenkijoje, Baltijos šalyse, Čekijoje, Slovakijoje ir vokiškai kalbančiose šalyse.",
    intro_yes: "Ačiū, kad leidote atsiųsti šiek tiek informacijos.",
    curious:
      "Įdomu, kaip paprastai randate atlikėjus savo scenai – daugiausia per agentūras, ar kai kurie kreipiasi tiesiogiai?",
    reason:
      "Rašau, nes manau, kad {band} iš Norvegijos galėtų puikiai tikti jūsų scenai – {grunn}.",
    links: "Koncerto vaizdo įrašas: {video}\nEPK: {epk}",
    close: "Be jokio spaudimo – ar pasiteirauti, ar grupė laisva {tid}?",
    when_date: "apie {dato}",
    when_none: "kitą sezoną",
    pitch_subjects: [
      "{band} – norvegų bliuzas, roots ir džiazas",
      "Norvegų bliuzo, roots ir džiazo grupė",
    ],
    fu_perm:
      "Mandagiai primenu savo klausimą iš {sist}: ar galėčiau atsiųsti trumpą informaciją apie norvegų bliuzo, roots ar džiazo grupę?\n\nJei dabar netinkamas metas, praneškite – tuomet daugiau nerašysiu.",
    fu_pitch:
      "Trumpai primenu dėl {band}: ar turėjote galimybę pažiūrėti koncerto vaizdo įrašą? {video}\n\nJei tai netinka jūsų scenai, nieko tokio – trumpas „ne“ man taip pat padės, ir daugiau nerašysiu.",
    unsub:
      "Jei nenorite gauti iš manęs laiškų, tiesiog atsakykite „atsisakyti“, ir daugiau su jumis nesusisieksiu.",
  },
};

const RENAME: Record<string, string> = {
  arrangor: "arrangør",
  kontakt: "kontaktperson",
  epk: "lenke_presskit",
  video: "lenke_video",
  bandside: "lenke_bandside",
  tid: "tidspunkt",
  sist: "sist_dato",
};
const modern = (s: string): string =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (RENAME[k] ? `{${RENAME[k]}}` : m));

export const isLang = (v: unknown): v is Lang => typeof v === "string" && Object.hasOwn(LANGS, v);
export const isKind = (v: unknown): v is Kind => typeof v === "string" && Object.hasOwn(KINDS, v);

export interface Template {
  subject: string; // alternativer kan skilles med « | »: den første som blir ≤ 50 tegn brukes
  body: string;
}

/** Standardmalen for en type og et språk. */
export function defaultTemplate(kind: Kind, lang: Lang): Template {
  const t = T[lang];
  const wrap = (main: string): string =>
    `{hilsen}\n\n${main}\n\n${t.sign}\n{signatur}\n\n{avmelding}`;
  if (kind === "permission") return { subject: t.perm_subject, body: wrap(modern(t.perm_body)) };
  if (kind === "followup") return { subject: "Re: {forrige_emne}", body: wrap(modern(t.fu_perm)) };
  return {
    subject: t.pitch_subjects.map(modern).join(" | "),
    body: wrap([t.intro_yes, t.curious, t.reason, t.links, t.close].map(modern).join("\n\n")),
  };
}

export interface Draft {
  subject: string;
  body: string;
}

export type Fields = Record<string, string>;

export interface OrgLike {
  name?: string | null;
  contact_person?: string | null;
  city?: string | null;
  festival_date?: string | null;
}
export interface BandLike {
  name?: string | null;
  genre?: string | null;
  hometown?: string | null;
  bio?: string | null;
  page_url?: string | null;
  epk_url?: string | null;
  youtube_urls?: string | null;
  periods?: string | null;
}

export function bioFor(band: BandLike | null, lang: string): string {
  try {
    const b = JSON.parse(band?.bio || "{}") as Record<string, string>;
    return (b[lang] || b["en"] || Object.values(b).find(Boolean) || "").trim();
  } catch {
    return "";
  }
}

export function templatesFor(lang: string): LangTemplates {
  return isLang(lang) ? T[lang] : T.en;
}

export function unsubscribeLine(lang: string): string {
  return templatesFor(lang).unsub;
}

export function fieldsFor(
  lang: string,
  organizer: OrgLike,
  band: BandLike | null,
  opts: { grunn?: string; lastDate?: string; previousSubject?: string; signature?: string } = {},
): Fields {
  const t = templatesFor(lang);
  const videos = (band?.youtube_urls ?? "")
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean);
  const kontakt = (organizer.contact_person ?? "").trim();
  const dato = (organizer.festival_date ?? "").trim();
  const prev = (opts.previousSubject ?? "").trim().replace(/^re:\s*/i, "");
  return {
    hilsen: kontakt ? t.hi_name.replace("{kontakt}", kontakt) : t.hi,
    arrangør: organizer.name ?? "",
    kontaktperson: kontakt,
    by: organizer.city ?? "",
    dato,
    tidspunkt: dato ? t.when_date.replace("{dato}", dato) : t.when_none,
    band: band?.name || MISSING_BAND,
    sjanger: band?.genre ?? "",
    hjemby: band?.hometown ?? "",
    bio: bioFor(band, lang),
    lenke_presskit: band?.epk_url || MISSING_EPK,
    lenke_video: videos[0] ?? MISSING_VIDEO,
    lenke_bandside: band?.page_url ?? "",
    perioder: band?.periods ?? "",
    grunn: (opts.grunn ?? "").trim() || MISSING_REASON,
    sist_dato: opts.lastDate ?? "",
    forrige_emne: prev,
    signatur: (opts.signature ?? "").trim() || DEFAULT_SIGNATURE,
    avmelding: t.unsub,
  };
}

const VAR_RE = /\{([\p{L}_]+)\}/gu;

export function fill(text: string, f: Fields): string {
  return text.replace(VAR_RE, (m, k: string) => f[k] ?? m);
}

export function render(tpl: Template, f: Fields): Draft {
  const options = tpl.subject
    .split(" | ")
    .map((s) => s.trim())
    .filter(Boolean);
  const usable = options.filter((x) => !x.includes("{band}") || !f["band"]?.startsWith("[["));
  const list = (usable.length ? usable : options).map((x) => fill(x, f));
  let subject = list.find((s) => s.length <= SUBJECT_MAX) ?? list[list.length - 1] ?? "";
  if (subject.length > SUBJECT_MAX && subject.toLowerCase().startsWith("re:")) {
    subject = subject.slice(0, SUBJECT_MAX - 1).trimEnd() + "…";
  }
  return { subject, body: fill(tpl.body, f) };
}

export function wordCount(text: string): number {
  return (text.match(/[^\s–—·]+/gu) ?? []).length;
}

export function unfilled(text: string): string[] {
  return text.match(/\[\[.*?\]\]/g) ?? [];
}

/** Variabler som står igjen i teksten (skrivefeil i malen, f.eks. {arrangor}). */
export function unknownVars(text: string): string[] {
  return [...text.matchAll(VAR_RE)].map((m) => m[0]);
}
