// Sperrer for henvendelser. Sjekkes når utkastet vises, rett før sending/registrering og før noe legges i kø.
//
// Regler (gjelder alle land):
// - Første kontakt er ALLTID tillatelsesforespørselen. «Svar på interesse» (med band og lenker) er sperret til
//   arrangøren har svart interessert (registreres med «Marker som svart»). I Polen er dette lovpålagt (PKE art. 398).
// - Maks 15 e-poster per døgn (UTC), uansett type. Dagskvoten kan settes lavere i Innstillinger, aldri høyere.
// - 30 dagers pause per arrangør før en ny 1. henvendelse, og også per e-postadresse (samme adresse kan høre til
//   flere arrangører). Oppfølging og svar på interesse hører til samme runde og er unntatt.
// - Maks én oppfølging per runde, tidligst 10 dager etter 1. henvendelse, og bare hvis det ikke er kommet svar.
// - Avmeldte (status «Avmeldt» eller e-post på avmeldingslisten) og arrangører som har svart nei, hoppes over.
// - Ligger det allerede en e-post i kø for arrangøren, lages ingen ny.
import { DAILY_LIMIT, FOLLOWUP_MIN_DAYS, ORGANIZER_PAUSE_DAYS } from "./config";
import { type Db, ago, parseTs, today } from "./db";
import {
  type Kind,
  SUBJECT_MAX,
  isKind,
  unfilled,
  unknownVars,
  unsubscribeLine,
} from "./mail-templates";
import type { Band, Organizer } from "./types";

export const INTEREST_OK_STATUSES = new Set(["interessert", "booket"]);
/** Utsendelser som teller (sendt via leverandør, eller kopiert og registrert som sendt manuelt). */
export const COUNTED = "('sent','manual','console')";

export interface Previous {
  id: number;
  kind: string;
  subject: string;
  sent_at: string;
  reply: string;
  band_id: number | null;
}

export interface GuardResult {
  blocks: string[];
  notes: string[];
  previous: Previous | null;
}

const daysSince = (ts: string): number => (Date.now() - parseTs(ts)) / 86_400_000;

export async function sentToday(db: Db): Promise<number> {
  const row = await db.one<{ n: number }>(
    `SELECT COUNT(*) AS n FROM outreach WHERE status IN ${COUNTED} AND sent_at >= ?`,
    [today() + " 00:00:00"],
  );
  return Number(row?.n ?? 0);
}

/** Hvilken type henvendelse som er neste naturlige steg for arrangøren. */
export function suggestKind(org: Pick<Organizer, "status">): Kind | null {
  switch (org.status || "ny") {
    case "ny":
      return "permission";
    case "sendt1":
      return "followup";
    case "interessert":
      return "interest";
    default:
      return null;
  }
}

export async function check(
  db: Db,
  org: Organizer,
  kind: string,
  band: Band | null,
  opts: { dailyLimit?: number; ignoreQueueId?: number } = {},
): Promise<GuardResult> {
  const r: GuardResult = { blocks: [], notes: [], previous: null };
  const limit = Math.min(DAILY_LIMIT, opts.dailyLimit ?? DAILY_LIMIT);
  const email = (org.email ?? "").trim().toLowerCase();
  const status = org.status || "ny";

  if (!isKind(kind)) {
    r.blocks.push("Ukjent type henvendelse.");
    return r;
  }
  if (!email) r.blocks.push("Arrangøren har ingen e-postadresse.");
  if (status === "avmeldt") r.blocks.push("Arrangøren er avmeldt og skal aldri kontaktes igjen.");
  if (email && (await db.one("SELECT email FROM suppressions WHERE email = ?", [email]))) {
    r.blocks.push(`${email} står på avmeldingslisten og skal aldri kontaktes igjen.`);
  }
  if (status === "nei") r.blocks.push("Arrangøren har svart nei.");
  if (status === "booket" && kind !== "interest") r.blocks.push("Arrangøren er allerede booket.");

  const n = await sentToday(db);
  if (n >= limit)
    r.blocks.push(
      `Dagens kvote er brukt opp (${limit} e-poster). Legg e-posten i kø til i morgen.`,
    );
  else r.notes.push(`Sendt i dag: ${n} av ${limit}.`);

  const queued = await db.one<{ id: number; scheduled_for: string }>(
    "SELECT id, scheduled_for FROM outreach WHERE organizer_id = ? AND status = 'queued' AND id != ? LIMIT 1",
    [org.id, opts.ignoreQueueId ?? 0],
  );
  if (queued)
    r.blocks.push(
      `Det ligger allerede en e-post i kø for denne arrangøren (${queued.scheduled_for}).`,
    );

  const history = await db.all<Previous>(
    "SELECT id, kind, subject, sent_at, reply, band_id FROM outreach " +
      `WHERE organizer_id = ? AND status IN ${COUNTED} ORDER BY sent_at DESC, id DESC`,
    [org.id],
  );
  const lastFirst = history.find((h) => h.kind === "permission") ?? null;

  if (kind === "interest") {
    if (!band) r.blocks.push("Velg et band.");
    if (!INTEREST_OK_STATUSES.has(status)) {
      r.blocks.push(
        "Første kontakt er alltid tillatelsesforespørselen. «Svar på interesse» låses opp når arrangøren har " +
          "svart interessert (Marker som svart → Interessert)." +
          (org.country === "PL" ? " Polen: påkrevd etter PKE art. 398." : ""),
      );
    }
  }

  if (kind === "followup") {
    if (!lastFirst) {
      r.blocks.push("Det finnes ingen 1. henvendelse å følge opp.");
    } else {
      r.previous = lastFirst;
      const later = history.filter((h) => h.sent_at >= lastFirst.sent_at && h.id !== lastFirst.id);
      if (later.some((h) => h.kind === "followup")) {
        r.blocks.push("Det er allerede sendt én oppfølging. Maks én oppfølging.");
      }
      if (lastFirst.reply || ["interessert", "nei", "booket"].includes(status)) {
        r.blocks.push("Arrangøren har allerede svart. Ingen oppfølging.");
      }
      const d = daysSince(lastFirst.sent_at);
      if (d < FOLLOWUP_MIN_DAYS) {
        r.blocks.push(
          `Oppfølging tidligst ${FOLLOWUP_MIN_DAYS} dager etter 1. henvendelse (det har gått ${Math.floor(d)} dager).`,
        );
      }
    }
  }

  if (kind === "permission") {
    if (INTEREST_OK_STATUSES.has(status)) {
      r.notes.push("Arrangøren har allerede svart interessert. Velg «Svar på interesse» i stedet.");
    }
    const recent = await db.one<{ sent_at: string }>(
      `SELECT sent_at FROM outreach WHERE organizer_id = ? AND status IN ${COUNTED} ` +
        "AND sent_at >= ? ORDER BY sent_at DESC LIMIT 1",
      [org.id, ago({ days: ORGANIZER_PAUSE_DAYS })],
    );
    if (recent) {
      const left = ORGANIZER_PAUSE_DAYS - Math.floor(daysSince(recent.sent_at));
      r.blocks.push(
        `${ORGANIZER_PAUSE_DAYS} dagers pause per arrangør: siste e-post ble sendt ` +
          `${recent.sent_at.slice(0, 10)} (${left} dager igjen).`,
      );
    }
    if (email) {
      const other = await db.one<{ sent_at: string; name: string | null }>(
        "SELECT x.sent_at, o.name FROM outreach x LEFT JOIN organizers o ON o.id = x.organizer_id " +
          `WHERE lower(x.to_email) = ? AND x.organizer_id != ? AND x.status IN ${COUNTED} ` +
          "AND x.sent_at >= ? ORDER BY x.sent_at DESC LIMIT 1",
        [email, org.id, ago({ days: ORGANIZER_PAUSE_DAYS })],
      );
      if (other) {
        r.blocks.push(
          `${email} fikk en e-post ${other.sent_at.slice(0, 10)} (via ${other.name || "annen arrangør"}). ` +
            `${ORGANIZER_PAUSE_DAYS} dagers pause gjelder også per e-postadresse.`,
        );
      }
    }
  }
  return r;
}

/** Sperrer på selve teksten (etter at du har redigert den). */
export function checkText(subject: string, body: string, lang: string): string[] {
  const blocks: string[] = [];
  if (!subject.trim()) blocks.push("Emnelinjen er tom.");
  if (subject.length > SUBJECT_MAX)
    blocks.push(`Emnelinjen er ${subject.length} tegn. Maks ${SUBJECT_MAX}.`);
  const missing = unfilled(subject + "\n" + body);
  if (missing.length) blocks.push("Fyll ut: " + [...new Set(missing)].join(", "));
  const vars = unknownVars(subject + "\n" + body);
  if (vars.length) blocks.push("Ukjent variabel i teksten: " + [...new Set(vars)].join(", "));
  if (!body.includes(unsubscribeLine(lang)))
    blocks.push("Avmeldingslinjen mangler i teksten. Den må stå med.");
  return blocks;
}
