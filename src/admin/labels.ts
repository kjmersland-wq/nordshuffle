export const COUNTRIES: Record<string, string> = {
  PL: "Polen",
  EE: "Estland",
  LV: "Latvia",
  LT: "Litauen",
  DE: "Tyskland",
  AT: "Østerrike",
  CH: "Sveits",
  CZ: "Tsjekkia",
  SK: "Slovakia",
  NO: "Norge",
};
export const TYPES: Record<string, string> = {
  festival: "Festival",
  club: "Klubb",
  both: "Klubb og festival",
  annet: "Annet (forening, band)",
};

/** Status for en arrangør. Rekkefølgen er den naturlige gangen. */
export const STATUSES: Record<string, string> = {
  ny: "Ikke kontaktet",
  sendt1: "1. henvendelse sendt",
  oppfolging: "Oppfølging sendt",
  interessert: "Svart – interessert",
  nei: "Svart – nei",
  booket: "Booket",
  avmeldt: "Avmeldt",
};

/** Svar som kan registreres med «Marker som svart». */
export const REPLIES: Record<string, string> = {
  interessert: "Interessert",
  nei: "Nei takk",
  svar: "Annet svar",
  avmeld: "Vil ikke ha flere e-poster",
};

export const MAIL_STATUS: Record<string, string> = {
  sent: "sendt",
  manual: "sendt manuelt",
  queued: "i kø",
  console: "kun logget",
  failed: "feilet",
};
export const MAIL_STATUS_LONG: Record<string, string> = {
  sent: "Sendt",
  manual: "Kopiert og sendt manuelt",
  queued: "Lagt i kø",
  console: "Kun logget (testmodus)",
  failed: "Feilet",
};
export const PROVIDERS: Record<string, string> = {
  copy: "Forhåndsvis og kopier (ingen automatisk sending)",
  resend: "Resend",
  smtp: "Migadu SMTP",
};
