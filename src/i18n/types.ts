export type Step = { t: string; d: string };
export type Dict = {
  langName: string;
  nav: { home: string; bands: string; about: string; join: string; menu: string; close: string; language: string; skip: string };
  meta: {
    home: { title: string; desc: string };
    bands: { title: string; desc: string };
    about: { title: string; desc: string };
    join: { title: string; desc: string };
    band: { title: string; desc: string };
  };
  home: {
    /** Beskrivende H1 for søkemotorer og skjermlesere; den synlige logoen er aria-hidden. */
    h1: string;
    kicker: string; heroTitle: string; heroSub: string; heroCta: string; heroCta2: string;
    whatKicker: string; whatTitle: string; whatBody1: string; whatBody2: string; whatPoints: string[];
    featuredTitle: string; featuredAll: string;
    orgKicker: string; orgTitle: string; steps: Step[];
    venueCols: { kicker: string; title: string; d: string; points: string[] }[];
    finalOrgTitle: string; finalOrgBody: string; finalOrgCta: string;
    finalBandTitle: string; finalBandBody: string; finalBandCta: string;
  };
  bands: {
    /** Skjult tillegg til H1 «Bands» for søkemotorer og skjermlesere. */
    h1Sub: string;
    kicker: string; title: string; intro: string; filters: string;
    genre: string; lineup: string; availability: string; any: string; reset: string;
    results: string; emptyTitle: string; emptyBody: string;
    venue: string; venueOpts: { club: string; festival: string; both: string };
    lineupOpts: { solo: string; trio: string; small: string; large: string };
    seasonsLabel: string; monthsLabel: string;
    seasons: { winter: string; spring: string; summer: string; autumn: string };
    moreTitle: string; moreBody: string; moreCta: string; viewProfile: string; members: string;
  };
  genres: { blues: string; bluesrock: string; americana: string; roots: string; jazz: string };
  countries: Record<"PL" | "EE" | "LV" | "LT" | "DE" | "AT" | "CH" | "CZ" | "SK", string>;
  map: { kicker: string; title: string; intro: string; city: string; country: string; type: string; email: string; hint: string; list: string; close: string; label: string; web: string; noEmail: string };
  months: string[];
  band: {
    placeholderNote: string; from: string; contact: string; contactNote: string; website: string;
    bio: string; readMore: string; readLess: string;
    gallery: string; liveShot: string; photo: string; openPhoto: string;
    videos: string; liveVideos: string; studio: string; videoPlaceholder: string; playVideo: string; privacyNote: string;
    facts: string; members: string; genre: string; setLength: string; stage: string; bestFor: string; compact: string; clubReady: string; festivalReady: string; no: string;
    techRider: string; downloadRider: string; epk: string; epkIntro: string;
    press: string; quotes: string; festivals: string; awards: string;
    availability: string; availabilityIntro: string; available: string; regions: string;
    mailSubject: string; mailBody: string; back: string; close: string; prev: string; next: string; notFound: string;
  };
  about: { kicker: string; title: string; p1: string; p2: string; p3: string; whyTitle: string; whyP: string; notAgency: string; initialsNote: string };
  join: {
    kicker: string; title: string; intro: string; formNote: string; formLink: string; email: string;
    newsletterTitle: string; newsletterIntro: string; name: string; subscribe: string; newsletterSuccess: string;
    org: {
      kicker: string; title: string; intro: string; orgName: string; city: string; country: string; countryPick: string; countryOther: string;
      type: string; club: string; festival: string; web: string; webHint: string; email: string; contactName: string; optional: string;
      message: string; messageHint: string; submit: string; sending: string; success: string;
      errors: { tooLong: string; send: string; tooMany: string };
    };
    errors: { required: string; email: string; url: string };
  };
  /** Hvor Nordshuffle starter (Agder og Sørlandet). full: About og Join; short: forsiden. */
  start: { label: string; full: string; short: string };
  footer: { line: string; copyright: string; contact: string; languages: string };
  share: { title: string; on: string; facebook: string; x: string; linkedin: string; whatsapp: string; messenger: string; email: string; copy: string; copied: string };
  common: { placeholder: string; notFoundTitle: string; notFoundBody: string; goHome: string };
};
