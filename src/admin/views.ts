// Sidene i /admin (norsk UI), server-rendret HTML med meny i venstre kant (på mobil: meny øverst).
import { type Html, html, options, raw } from "./html";
import type { GuardResult } from "./guards";
import type { MailProvider } from "./config";
import {
  KINDS,
  KIND_SHORT,
  LANGS,
  SUBJECT_MAX,
  VARIABLES,
  WORDS_MAX,
  type Kind,
  type Lang,
  type Template,
} from "./mail-templates";
import {
  COUNTRIES,
  MAIL_STATUS,
  MAIL_STATUS_LONG,
  PROVIDERS,
  REPLIES,
  STATUSES,
  TYPES,
} from "./labels";
import type { AppSettings } from "./store";
import type { Band, EventRow, Organizer, Outreach } from "./types";

export const A = "/admin";

export interface View {
  user: string | null;
  csrf: string;
  provider: MailProvider;
  path: string;
  msg: string;
  err: string;
}

const label = (map: Record<string, string>, k: string | null | undefined): string =>
  map[k ?? ""] ?? k ?? "";
export const csrfField = (v: View): Html =>
  html`<input type="hidden" name="csrf" value="${v.csrf}" />`;
const mailChip = (status: string): Html =>
  html`<span class="chip st-${status}">${label(MAIL_STATUS, status)}</span>`;
const statusChip = (s: string): Html =>
  html`<span class="chip s-${s}">${label(STATUSES, s)}</span>`;
const kindLabel = (k: string): string => label(KIND_SHORT, k);
/** Bare http(s)-lenker blir klikkbare; alt annet vises som tekst. */
const isHttp = (u: string): boolean => /^https?:\/\/[^\s"'<>]+$/i.test(u);
export const extLink = (u: string, text?: string): Html | string =>
  isHttp(u)
    ? html`<a href="${u}" rel="noopener noreferrer nofollow" target="_blank">${text ?? u}</a>`
    : u;
export const fmtDate = (d: string): string =>
  /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : d;

const MENU: [string, string][] = [
  ["", "Oversikt"],
  ["/arrangorer", "Arrangører"],
  ["/kontakter", "Kontaktliste"],
  ["/utsendelse", "Ny utsendelse"],
  ["/utsendelser", "Utsendelser og kø"],
  ["/henvendelser", "Henvendelser"],
  ["/innsendinger", "Innsendinger"],
  ["/band", "Band"],
  ["/maler", "Maler"],
  ["/innstillinger", "Innstillinger"],
];

export function layout(v: View, title: string, content: Html): string {
  const active = (p: string): boolean =>
    p === ""
      ? v.path === A
      : v.path === A + p || (v.path.startsWith(A + p + "/") && p !== "/utsendelse");
  const side = v.user
    ? html`<aside class="side">
        <a class="brand" href="${A}">NORD<span>SHUFFLE</span> <small>admin</small></a>
        <nav aria-label="Meny">
          ${MENU.map(([p, l]) => html`<a href="${A}${p}" ${active(p) ? raw('aria-current="page"') : ""}>${l}</a>`)}
        </nav>
        <form method="post" action="${A}/logout" class="logout">
          ${csrfField(v)}<button class="link">Logg ut</button>
        </form>
      </aside>`
    : "";
  return html`<!doctype html>
    <html lang="nb">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <meta name="referrer" content="same-origin" />
        <title>${title} · Nordshuffle admin</title>
        <link rel="stylesheet" href="${A}/style.css" />
        <script src="${A}/admin.js" defer></script>
      </head>
      <body class="${v.user ? "with-side" : ""}">
        ${side}
        <div class="content">
          ${v.user && v.provider === "copy" ? html`<div class="banner">Ingen automatisk sending: forhåndsvis, kopier eller åpne i e-postprogram, og trykk «Registrer som sendt».</div>` : ""}
          <main>
            ${v.msg ? html`<p class="flash ok" role="status">${v.msg}</p>` : ""}
            ${v.err ? html`<p class="flash bad" role="alert">${v.err}</p>` : ""} ${content}
          </main>
        </div>
      </body>
    </html>`.s;
}

// ---------- innlogging ----------

export function loginPage(v: View, pre: string, configured: boolean): string {
  return layout(
    v,
    "Logg inn",
    html`<section class="login card">
      <h1>NORD<span class="accent">SHUFFLE</span></h1>
      <p class="muted">Privat adminpanel</p>
      ${
        !configured
          ? html`<div class="flash bad">
              <p>Innlogging er ikke satt opp ennå.</p>
              <p class="small">
                Legg inn <code>ADMIN_EMAIL</code> og <code>ADMIN_PASSWORD</code> i Cloudflare:
                Workers &amp; Pages → nordshuffle → Settings → Variables and Secrets.
              </p>
            </div>`
          : ""
      }
      <form method="post" action="${A}/login">
        <input type="hidden" name="csrf" value="${pre}" />
        <label
          >E-post <input type="email" name="email" autocomplete="username" required autofocus
        /></label>
        <label
          >Passord <input type="password" name="password" autocomplete="current-password" required
        /></label>
        <button class="primary big">Logg inn</button>
      </form>
    </section>`,
  );
}

// ---------- 1. Oversikt ----------

export function overviewPage(
  v: View,
  d: {
    per: Record<string, Record<string, number>>;
    week: number;
    awaiting: number;
    interested: Pick<Organizer, "id" | "name" | "country">[];
    dueToday: Pick<Organizer, "id" | "name" | "country" | "next_followup">[];
    queuedToday: number;
    sentToday: number;
    dailyLimit: number;
    failed: number;
    statusCounts: Record<string, number>;
  },
): string {
  const left = Math.max(0, d.dailyLimit - d.sentToday);
  const rows = Object.entries(COUNTRIES)
    .filter(([code]) => d.per[code])
    .map(([code, name]) => {
      const per = d.per[code] ?? {};
      const total = Object.values(per).reduce((a, b) => a + b, 0);
      return html`<tr>
        <td><a href="${A}/arrangorer?land=${code}">${name}</a></td>
        ${Object.keys(TYPES).map((t) => html`<td class="num"><a href="${A}/arrangorer?land=${code}&amp;type=${t}">${per[t] ?? 0}</a></td>`)}
        <td class="num"><b>${total}</b></td>
      </tr>`;
    });
  return layout(
    v,
    "Oversikt",
    html`<h1>Oversikt</h1>
      <div class="stats">
        <div class="stat ${left === 0 ? "warn" : "good"}">
          <b>${left}</b><span>e-poster igjen i dag (av ${d.dailyLimit})</span>
        </div>
        <div class="stat"><b>${d.week}</b><span>utsendelser denne uken</span></div>
        <div class="stat"><b>${d.awaiting}</b><span>venter på svar</span></div>
        <div class="stat ${d.dueToday.length ? "warn" : ""}">
          <b>${d.dueToday.length}</b><span>oppfølginger forfaller i dag</span>
        </div>
        <div class="stat"><b>${d.queuedToday}</b><span>i kø for i dag</span></div>
      </div>
      ${d.failed ? html`<p class="flash bad">${d.failed} sending(er) har feilet. Se <a href="${A}/utsendelser">Utsendelser</a>.</p>` : ""}
      ${d.queuedToday ? html`<p class="note">${d.queuedToday} e-post(er) i kø er klare for i dag. <a href="${A}/utsendelser#ko">Åpne køen</a>.</p>` : ""}
      <div class="cols">
        <section class="card">
          <h2>Oppfølginger som forfaller</h2>
          ${
            d.dueToday.length
              ? html`<ul class="list">
                  ${d.dueToday.map(
                    (f) =>
                      html`<li>
                        <a href="${A}/arrangorer/${f.id}/henvendelse?kind=followup">${f.name}</a>
                        <span class="muted"
                          >${label(COUNTRIES, f.country)} · fra ${f.next_followup}</span
                        >
                      </li>`,
                  )}
                </ul>`
              : html`<p class="muted">Ingen i dag.</p>`
          }
        </section>
        <section class="card">
          <h2>Svar som venter på deg</h2>
          ${
            d.interested.length
              ? html`<ul class="list">
                  ${d.interested.map(
                    (f) =>
                      html`<li>
                        <a href="${A}/arrangorer/${f.id}/henvendelse?kind=interest">${f.name}</a>
                        <span class="muted"
                          >${label(COUNTRIES, f.country)} · svarte interessert</span
                        >
                      </li>`,
                  )}
                </ul>`
              : html`<p class="muted">Ingen interesserte som venter på svar.</p>`
          }
        </section>
      </div>
      <h2>Arrangører per land og type</h2>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Land</th>
              ${Object.values(TYPES).map((l) => html`<th class="num">${l}</th>`)}
              <th class="num">Totalt</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows
                : html`<tr>
                    <td colspan="5" class="muted">
                      Registeret er tomt. <a href="${A}/arrangorer/import">Importer CSV</a>.
                    </td>
                  </tr>`
            }
          </tbody>
        </table>
      </div>
      <h2>Status</h2>
      <p class="chips">
        ${Object.entries(STATUSES).map(([k, l]) => html`<a class="chip s-${k}" href="${A}/arrangorer?status=${k}">${l}: ${d.statusCounts[k] ?? 0}</a>`)}
      </p>`,
  );
}

// ---------- 2. Arrangører ----------

export interface Filters {
  land: string;
  type: string;
  by: string;
  sjanger: string;
  status: string;
  q: string;
}

function filterForm(action: string, f: Filters, extra: Html | string = ""): Html {
  return html`<form class="filters" method="get" action="${action}">
    ${extra}
    <label
      >Land
      <select name="land">
        ${options(COUNTRIES, f.land, "Alle")}
      </select></label
    >
    <label
      >Type
      <select name="type">
        ${options(TYPES, f.type, "Alle")}
      </select></label
    >
    <label>By <input name="by" value="${f.by}" /></label>
    <label>Sjanger <input name="sjanger" value="${f.sjanger}" /></label>
    <label
      >Status
      <select name="status">
        ${options(STATUSES, f.status, "Alle")}
      </select></label
    >
    <label class="grow"
      >Søk <input type="search" name="q" value="${f.q}" placeholder="Navn, by, e-post, kommentar"
    /></label>
    <button>Filtrer</button>
  </form>`;
}

// ---------- intern kontaktliste ----------

export const CONTACT_GROUPS: [string, string, string[]][] = [
  ["pl", "Polen", ["PL"]],
  ["baltikum", "Baltikum", ["EE", "LV", "LT"]],
  ["dach", "Tyskland, Østerrike og Sveits", ["DE", "AT", "CH"]],
  ["czsk", "Tsjekkia og Slovakia", ["CZ", "SK"]],
];

export function contactsPage(v: View, rows: Organizer[], showAll: boolean): string {
  const known = new Set(CONTACT_GROUPS.flatMap(([, , c]) => c));
  const groups: [string, string, Organizer[]][] = [
    ...CONTACT_GROUPS.map(([id, title, cs]): [string, string, Organizer[]] => [
      id,
      title,
      rows.filter((o) => cs.includes(o.country)),
    ]),
    ["andre", "Andre land", rows.filter((o) => !known.has(o.country))],
  ];
  const card = (o: Organizer): Html => html`<article class="contact">
    <div class="contact-head">
      <h3><a href="${A}/arrangorer/${o.id}">${o.name}</a></h3>
      ${statusChip(o.status)}
    </div>
    <p class="muted small">
      ${[label(TYPES, o.type), o.city, label(COUNTRIES, o.country)].filter(Boolean).join(" · ")}
      ${o.verified ? html` · <span class="ok">✓ verifisert ${fmtDate(o.verified)}</span>` : ""}
      ${showAll && o.in_list ? html` · <span class="ok">i kontaktlisten</span>` : ""}
    </p>
    <dl class="facts">
      <dt>E-post</dt>
      <dd>
        ${
          o.email
            ? html`<code id="e${o.id}">${o.email}</code>
              <button type="button" class="link" data-copy="#e${o.id}">Kopier</button>`
            : html`<span class="muted">mangler</span>`
        }
      </dd>
      ${
        o.alt_email
          ? html`<dt>Alternativ</dt>
            <dd>
              <code id="a${o.id}">${o.alt_email}</code>
              <button type="button" class="link" data-copy="#a${o.id}">Kopier</button>
            </dd>`
          : ""
      }
      ${o.website ? html`<dt>Nettside</dt><dd>${extLink(o.website)}</dd>` : ""}
      ${o.facebook ? html`<dt>Facebook</dt><dd>${extLink(o.facebook)}</dd>` : ""}
    </dl>
    ${
      o.email
        ? html`<p class="small"><a href="${A}/arrangorer/${o.id}/henvendelse">Skriv e-post (med reglene)</a></p>`
        : ""
    }
  </article>`;
  return layout(
    v,
    "Kontaktliste",
    html`<div class="head">
        <h1>Kontaktliste</h1>
        <p class="actions">
          ${
            showAll
              ? html`<a class="btn" href="${A}/kontakter">Bare kontaktlisten</a>`
              : html`<a class="btn" href="${A}/kontakter?alle=1">Vis hele registeret</a>`
          }
        </p>
      </div>
      <p class="muted">
        ${
          showAll
            ? "Hele registeret, også arrangører som ikke står i kontaktlisten."
            : "Intern oversikt over rene konsertarrangører: klubber og festivaler som selv booker og arrangerer konserter."
        }
        E-post sendes alltid via «Skriv e-post», så kvote, pauser og avmeldinger gjelder.
      </p>
      <nav class="jump">
        ${groups
          .filter(([, , list]) => list.length)
          .map(([id, title, list]) => html`<a href="#${id}">${title} (${list.length})</a>`)}
      </nav>
      ${groups
        .filter(([, , list]) => list.length)
        .map(
          ([id, title, list]) => html`<section id="${id}">
            <h2>${title}</h2>
            <div class="contacts">${list.map(card)}</div>
          </section>`,
        )}
      ${rows.length ? "" : html`<p class="muted">Ingen kontakter ennå.</p>`}`,
  );
}

export function organizersPage(v: View, rows: Organizer[], f: Filters, query: string): string {
  return layout(
    v,
    "Arrangører",
    html`<div class="head">
        <h1>Arrangører</h1>
        <p class="actions">
          <a class="btn primary" href="${A}/arrangorer/ny">+ Ny arrangør</a>
          <a class="btn" href="${A}/arrangorer/import">Importer CSV</a>
          <a class="btn" href="${A}/arrangorer.csv${query ? `?${query}` : ""}">Eksporter CSV</a>
        </p>
      </div>
      ${filterForm(`${A}/arrangorer`, f)}
      <p class="muted">
        ${rows.length} arrangører
        ${query ? html`· <a href="${A}/arrangorer">Nullstill filter</a>` : ""}
      </p>
      <div class="tablewrap">
        <table class="register">
          <thead>
            <tr>
              <th>Navn</th>
              <th>By</th>
              <th>Land</th>
              <th>Type</th>
              <th>Sjanger</th>
              <th>E-post</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows.map(
                    (o) =>
                      html`<tr>
                        <td data-l="Navn">
                          <a href="${A}/arrangorer/${o.id}"><b>${o.name}</b></a>
                        </td>
                        <td data-l="By">${o.city}</td>
                        <td data-l="Land">${o.country}</td>
                        <td data-l="Type">${label(TYPES, o.type)}</td>
                        <td data-l="Sjanger">${o.genre}</td>
                        <td data-l="E-post">
                          ${o.email ? o.email : html`<span class="muted">mangler</span>`}
                        </td>
                        <td data-l="Status">${statusChip(o.status)}</td>
                      </tr>`,
                  )
                : html`<tr>
                    <td colspan="7" class="muted">Ingen treff.</td>
                  </tr>`
            }
          </tbody>
        </table>
      </div>`,
  );
}

export function importPage(v: View): string {
  return layout(
    v,
    "Importer CSV",
    html`<h1>Importer CSV</h1>
      <p>
        Kolonner (semikolon eller komma): <code>country;type;name;city;website;booking_email</code>.
        Valgfritt også
        <code>contact_person;language;capacity;genre;festival_date;deadline;status;notes</code>.
      </p>
      <p class="muted">
        Arrangører som allerede finnes (samme navn og land), hoppes over. E-post gjettes aldri.
      </p>
      <form
        method="post"
        action="${A}/arrangorer/import"
        enctype="multipart/form-data"
        class="card"
      >
        ${csrfField(v)}
        <label>CSV-fil <input type="file" name="file" accept=".csv,text/csv" /></label>
        <label
          >… eller lim inn
          <textarea
            name="text"
            rows="10"
            placeholder="country;type;name;city;website;booking_email"
          ></textarea>
        </label>
        <button class="primary">Importer</button>
      </form>`,
  );
}

export function organizerFormPage(
  v: View,
  o: Partial<Organizer>,
  isNew: boolean,
  error = "",
): string {
  const val = (k: keyof Organizer): string => String(o[k] ?? "");
  return layout(
    v,
    isNew ? "Ny arrangør" : `Rediger ${val("name")}`,
    html`<h1>${isNew ? "Ny arrangør" : `Rediger ${val("name")}`}</h1>
      ${error ? html`<p class="flash bad">${error}</p>` : ""}
      <form
        method="post"
        action="${isNew ? `${A}/arrangorer/ny` : `${A}/arrangorer/${val("id")}/rediger`}"
        class="card grid"
      >
        ${csrfField(v)}
        <label class="wide">Navn <input name="name" value="${val("name")}" required /></label>
        <label
          >Type
          <select name="type">
            ${options(TYPES, val("type"))}
          </select></label
        >
        <label
          >Land
          <select name="country">
            ${options(COUNTRIES, val("country"))}
          </select></label
        >
        <label>By <input name="city" value="${val("city")}" /></label>
        <label>Nettside <input type="url" name="website" value="${val("website")}" /></label>
        <label>E-post (booking) <input type="email" name="email" value="${val("email")}" /></label>
        <label
          >Alternativ e-post <input type="email" name="alt_email" value="${val("alt_email")}"
        /></label>
        <label
          >Facebook <input type="url" name="facebook" value="${val("facebook")}"
            placeholder="https://www.facebook.com/…"
        /></label>
        <label class="check"
          ><input type="checkbox" name="in_list" value="1" ${val("in_list") ? "checked" : ""} /> Med i
          kontaktlisten (ren konsertarrangør)</label
        >
        <label
          >Kontaktperson <input name="contact_person" value="${val("contact_person")}"
        /></label>
        <label
          >Språk for henvendelser
          <select name="language">
            ${options(LANGS, val("language"))}
          </select></label
        >
        <label
          >Kapasitet <input name="capacity" value="${val("capacity")}" placeholder="f.eks. 300"
        /></label>
        <label
          >Sjanger <input name="genre" value="${val("genre")}" placeholder="f.eks. blues, rock"
        /></label>
        <label
          >Festivaldato
          <input
            name="festival_date"
            value="${val("festival_date")}"
            placeholder="f.eks. 24.–26.07.2027"
        /></label>
        <label
          >Søknadsfrist
          <input name="deadline" value="${val("deadline")}" placeholder="f.eks. 31.01.2027"
        /></label>
        <label
          >Status
          <select name="status">
            ${options(STATUSES, val("status"))}
          </select></label
        >
        <label
          >Neste oppfølging <input type="date" name="next_followup" value="${val("next_followup")}"
        /></label>
        <label class="wide"
          >Kommentar <textarea name="notes" rows="4">${val("notes")}</textarea>
        </label>
        <p class="wide">
          <button class="primary">Lagre</button>
          <a href="${isNew ? `${A}/arrangorer` : `${A}/arrangorer/${val("id")}`}">Avbryt</a>
        </p>
      </form>`,
  );
}

// ---------- 6. Historikk per arrangør ----------

export type HistoryItem = { at: string; event?: EventRow; mail?: Outreach };

export function organizerPage(
  v: View,
  o: Organizer,
  history: HistoryItem[],
  bands: Pick<Band, "id" | "name">[],
  suppressed: boolean,
  suggested: Kind | null,
  defaultLang: string,
): string {
  const fact = (k: string, val: string | Html): Html =>
    html`<dt>${k}</dt>
      <dd>${val || "–"}</dd>`;
  return layout(
    v,
    o.name,
    html`<p><a href="${A}/arrangorer">← Arrangører</a></p>
      <div class="head">
        <h1>${o.name}</h1>
        ${statusChip(o.status)}
      </div>
      ${suppressed || o.status === "avmeldt" ? html`<p class="flash bad">Avmeldt: denne arrangøren kontaktes aldri igjen.</p>` : ""}
      <div class="cols">
        <section class="card">
          <h2>Opplysninger</h2>
          <dl class="facts">
            ${fact("Type", `${label(TYPES, o.type)} · ${label(COUNTRIES, o.country)}`)}
            ${fact("By", o.city)}
            ${fact("Nettside", extLink(o.website))}
            ${fact("Facebook", extLink(o.facebook))}
            ${fact("E-post", o.email || "mangler")} ${fact("Alternativ e-post", o.alt_email)}
            ${fact("Kontaktperson", o.contact_person)}
            ${fact("Kontaktinfo verifisert", fmtDate(o.verified))}
            ${fact("Kontaktliste", o.in_list ? "Ja" : "")}
            ${fact("Språk", label(LANGS, o.language))} ${fact("Kapasitet", o.capacity)}
            ${fact("Sjanger", o.genre)} ${fact("Festivaldato", o.festival_date)}
            ${fact("Søknadsfrist", o.deadline)} ${fact("Neste oppfølging", o.next_followup)}
          </dl>
          ${
            o.notes
              ? html`<h3>Kommentar</h3>
                  <p class="pre">${o.notes}</p>`
              : ""
          }
          <p><a class="btn" href="${A}/arrangorer/${o.id}/rediger">Rediger</a></p>
        </section>
        <section class="card">
          <h2>Ny e-post</h2>
          ${suggested ? html`<p class="note">Neste steg: <b>${KINDS[suggested]}</b>.</p>` : ""}
          <form method="get" action="${A}/arrangorer/${o.id}/henvendelse">
            <label
              >Type
              <select name="kind">
                ${options(KINDS, suggested ?? "permission")}
              </select></label
            >
            <label
              >Band
              <select name="band_id">
                <option value="">–</option>
                ${bands.map((b) => html`<option value="${b.id}">${b.name}</option>`)}
              </select></label
            >
            <label
              >Språk
              <select name="lang">
                ${options(LANGS, defaultLang)}
              </select></label
            >
            <button class="primary big">Lag utkast →</button>
            <p class="muted small">
              Du ser og kan redigere e-posten før noe sendes eller registreres.
            </p>
          </form>
          <h2>Marker som svart</h2>
          <form method="post" action="${A}/arrangorer/${o.id}/svar">
            ${csrfField(v)}
            <label
              >Hva svarte de?
              <select name="reply">
                ${options(REPLIES, "interessert")}
              </select></label
            >
            <label
              >Svaret (valgfritt)
              <textarea
                name="text"
                rows="3"
                placeholder="Lim inn eller oppsummer svaret"
              ></textarea>
            </label>
            <button class="good">Marker som svart</button>
          </form>
          <h2>Status</h2>
          <form method="post" action="${A}/arrangorer/${o.id}/status" class="row">
            ${csrfField(v)}
            <select name="status">
              ${options(STATUSES, o.status)}
            </select>
            <button>Lagre status</button>
          </form>
        </section>
      </div>
      <section class="card">
        <h2>Historikk</h2>
        <form method="post" action="${A}/arrangorer/${o.id}/notat" class="row">
          ${csrfField(v)}
          <input
            name="text"
            placeholder="Ny kommentar (telefon, møte, avtale …)"
            class="grow"
            required
          />
          <button>Legg til kommentar</button>
        </form>
        <ol class="timeline">
          ${
            history.length
              ? history.map((h) => {
                  if (h.mail) {
                    const x = h.mail;
                    return html`<li class="t-mail">
                      <time>${x.sent_at.slice(0, 16)}</time>
                      <div>
                        <b>✉ ${kindLabel(x.kind)}</b> ${mailChip(x.status)}
                        ${x.reply ? html`<span class="chip s-${x.reply === "interessert" ? "interessert" : x.reply === "nei" ? "nei" : "sendt1"}">svar: ${x.reply}</span>` : ""}
                        <p class="muted small">
                          ${x.band_name ? html`Band: ${x.band_name} · ` : ""}Mal:
                          ${x.template || `${x.kind}/${x.language}`} · Til:
                          ${x.to_email}${x.scheduled_for ? ` · Kø: ${x.scheduled_for}` : ""}
                        </p>
                        <details>
                          <summary>«${x.subject}»</summary>
                          <pre class="mail">${x.body}</pre>
                        </details>
                      </div>
                    </li>`;
                  }
                  const e = h.event;
                  return html`<li class="t-${e?.kind ?? "info"}">
                    <time>${h.at.slice(0, 16)}</time>
                    <div>
                      ${e?.kind === "kommentar" ? html`<b>💬</b> ` : e?.kind === "svar" ? html`<b>↩ Svar:</b> ` : ""}<span
                        class="pre"
                        >${e?.text ?? ""}</span
                      >
                    </div>
                  </li>`;
                })
              : html`<li class="muted">Ingen historikk ennå.</li>`
          }
        </ol>
      </section>
      <details class="card danger-zone">
        <summary>Slett arrangør</summary>
        <form method="post" action="${A}/arrangorer/${o.id}/slett">
          ${csrfField(v)}
          <label class="check"
            ><input type="checkbox" name="confirm" required /> Ja, slett ${o.name}</label
          >
          <button class="danger">Slett</button>
        </form>
      </details>`,
  );
}

// ---------- utkast (forhåndsvisning), brukes både enkeltvis og i veiviseren ----------

export interface ComposeData {
  o: Organizer;
  kind: string;
  lang: string;
  band: Band | null;
  bands: Pick<Band, "id" | "name">[];
  g: GuardResult;
  canSend: boolean;
  canQueue: boolean;
  subject: string;
  body: string;
  textBlocks: string[];
  grunn: string;
  words: number;
  template: string;
  queueId: number;
  wizard: { ids: number[]; pos: number; total: number } | null;
}

export function composePage(v: View, d: ComposeData): string {
  const { o, g } = d;
  const all = [...g.blocks, ...d.textBlocks];
  const copy = v.provider === "copy";
  const mailto = `mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
  const rest = d.wizard ? d.wizard.ids.join(",") : "";
  const keep = html`${d.wizard ? html`<input type="hidden" name="ids" value="${rest}" /><input type="hidden" name="pos" value="${d.wizard.pos}" /><input type="hidden" name="total" value="${d.wizard.total}" />` : ""}`;
  const skip = d.wizard
    ? d.wizard.ids.length
      ? `${A}/utsendelse/utkast?band_id=${d.band?.id ?? ""}&ids=${rest}&pos=${d.wizard.pos + 1}&total=${d.wizard.total}`
      : `${A}/utsendelse`
    : "";
  return layout(
    v,
    `Utkast · ${o.name}`,
    html`${
      d.wizard
        ? html`<p class="wizard-step">
              Ny utsendelse · e-post ${d.wizard.pos} av ${d.wizard.total} ·
              <a href="${skip}">Hopp over →</a> · <a href="${A}/utsendelse">Avslutt</a>
            </p>`
        : html`<p><a href="${A}/arrangorer/${o.id}">← ${o.name}</a></p>`
    }
      <h1>${label(KINDS, d.kind)} · ${o.name}</h1>
      <p class="muted">${label(COUNTRIES, o.country)} · ${o.city} · ${statusChip(o.status)}</p>
      <form method="get" action="${A}/arrangorer/${o.id}/henvendelse" class="filters">
        ${d.wizard ? keep : ""}
        ${d.queueId ? html`<input type="hidden" name="ko" value="${d.queueId}" />` : ""}
        <label
          >Type
          <select name="kind">
            ${options(KINDS, d.kind)}
          </select></label
        >
        <label
          >Band
          <select name="band_id">
            <option value="">–</option>
            ${d.bands.map((b) => html`<option value="${b.id}" ${d.band?.id === b.id ? raw("selected") : ""}>${b.name}</option>`)}
          </select></label
        >
        <label
          >Språk
          <select name="lang">
            ${options(LANGS, d.lang)}
          </select></label
        >
        ${d.kind === "interest" ? html`<label class="grow">Én konkret grunn til at bandet passer <input name="grunn" value="${d.grunn}" placeholder="f.eks. de spiller rå Chicago-shuffle som passer lørdagskvelden deres" /></label>` : ""}
        <button>Oppdater utkast</button>
      </form>
      ${
        all.length
          ? html`<div class="flash bad" role="alert">
              <b>Kan ikke sendes nå:</b>
              <ul>
                ${all.map((b) => html`<li>${b}</li>`)}
              </ul>
            </div>`
          : ""
      }
      ${g.notes.map((n) => html`<p class="note">${n}</p>`)}
      ${d.words > WORDS_MAX ? html`<p class="note">Teksten er ${d.words} ord. Anbefalt: under ${WORDS_MAX}.</p>` : ""}
      <form method="post" action="${A}/arrangorer/${o.id}/henvendelse" class="card compose">
        ${csrfField(v)} ${keep}
        <input type="hidden" name="kind" value="${d.kind}" />
        <input type="hidden" name="lang" value="${d.lang}" />
        <input type="hidden" name="band_id" value="${d.band ? d.band.id : ""}" />
        <input type="hidden" name="template" value="${d.template}" />
        <input type="hidden" name="queue_id" value="${d.queueId || ""}" />
        <div class="field-row">
          <p class="muted">
            Til: <b id="to">${o.email || "mangler e-post"}</b> · Mal: ${d.template} · Ingen vedlegg
          </p>
          ${copy && o.email ? html`<button type="button" class="small-btn" data-copy="#to">Kopier adresse</button>` : ""}
        </div>
        <label for="subject"
          >Emne <span class="muted small">(${d.subject.length}/${SUBJECT_MAX} tegn)</span></label
        >
        <div class="field-row">
          <input
            id="subject"
            name="subject"
            value="${d.subject}"
            maxlength="80"
            required
          />${copy ? html`<button type="button" class="small-btn" data-copy="#subject">Kopier emne</button>` : ""}
        </div>
        <label for="body">Tekst <span class="muted small">(${d.words} ord)</span></label>
        <textarea id="body" name="body" rows="20" required>${d.body}</textarea>
        <p class="muted small">
          Rediger fritt. Tekst i [[doble klammer]] må fylles ut, og avmeldingslinjen nederst må stå
          med.
        </p>
        ${
          copy
            ? html`<div class="buttons">
                  <button type="button" data-copy="#body">Kopier tekst</button>
                  ${o.email && d.canSend ? html`<a class="btn" id="mailto" href="${mailto}" data-mailto="${o.email}">Åpne i e-postprogram</a>` : ""}
                </div>
                <ol class="steps small">
                  <li>Kopier emne og tekst, eller trykk «Åpne i e-postprogram».</li>
                  <li>Send e-posten selv fra din egen e-postadresse.</li>
                  <li>
                    Trykk «Registrer som sendt», så teller den med i kvoten, pausen og oppfølgingen.
                  </li>
                </ol>`
            : html`<p class="muted small">
                Sendes som ren tekst via ${label(PROVIDERS, v.provider)} fra avsenderadressen i
                Innstillinger.
              </p>`
        }
        <div class="buttons">
          <button
            class="primary big"
            name="action"
            value="send"
            ${d.canSend ? "" : raw("disabled")}
          >
            ${copy ? "Registrer som sendt" : "Send"}
          </button>
          <button name="action" value="queue" ${d.canQueue ? "" : raw("disabled")}>
            Legg i kø til i morgen
          </button>
        </div>
      </form>`,
  );
}

// ---------- 5. Ny utsendelse (veiviser) ----------

export interface Candidate {
  o: Organizer;
  kind: Kind | null;
  blocks: string[];
}

export function wizardPage(
  v: View,
  d: {
    f: Filters;
    bandId: string;
    bands: Pick<Band, "id" | "name">[];
    rows: Candidate[];
    left: number;
    searched: boolean;
  },
): string {
  const ready = d.rows.filter((r) => r.kind && !r.blocks.length);
  return layout(
    v,
    "Ny utsendelse",
    html`<h1>Ny utsendelse</h1>
      <ol class="steps small">
        <li><b>Velg band og filtrer arrangører.</b></li>
        <li>Huk av hvem som skal få e-post (systemet foreslår riktig type og mal).</li>
        <li>
          Se, rediger og send (eller registrer) hver e-post én om gangen, eller legg den i kø.
        </li>
      </ol>
      <p class="note">
        Igjen av dagens kvote: <b>${d.left}</b>. E-poster utover kvoten kan legges i kø til i
        morgen.
      </p>
      ${filterForm(
        `${A}/utsendelse`,
        d.f,
        html`<label
            >Band
            <select name="band_id">
              <option value="">–</option>
              ${d.bands.map((b) => html`<option value="${b.id}" ${String(b.id) === d.bandId ? raw("selected") : ""}>${b.name}</option>`)}
            </select></label
          ><input type="hidden" name="vis" value="1" />`,
      )}
      ${
        d.searched
          ? html`<form method="get" action="${A}/utsendelse/utkast" class="card">
              <input type="hidden" name="band_id" value="${d.bandId}" />
              <p>
                <b>${ready.length}</b> klare av ${d.rows.length} treff. Avmeldte, de som har svart
                nei og de som er sperret av reglene, kan ikke velges.
              </p>
              <div class="tablewrap">
                <table class="register">
                  <thead>
                    <tr>
                      <th></th>
                      <th>Arrangør</th>
                      <th>Land</th>
                      <th>Språk</th>
                      <th>Status</th>
                      <th>Forslag</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${d.rows.map((r) => {
                      const ok = Boolean(r.kind) && !r.blocks.length;
                      return html`<tr class="${ok ? "" : "dim"}">
                        <td data-l="Velg">
                          <input
                            type="checkbox"
                            name="id"
                            value="${r.o.id}"
                            ${ok ? raw("checked") : raw("disabled")}
                            aria-label="Velg ${r.o.name}"
                          />
                        </td>
                        <td data-l="Arrangør">
                          <a href="${A}/arrangorer/${r.o.id}">${r.o.name}</a>
                        </td>
                        <td data-l="Land">${r.o.country}</td>
                        <td data-l="Språk">${label(LANGS, r.o.language)}</td>
                        <td data-l="Status">${statusChip(r.o.status)}</td>
                        <td data-l="Forslag">
                          ${r.kind ? kindLabel(r.kind) : html`<span class="muted">venter</span>`}${r.blocks.length ? html`<br /><span class="muted small">${r.blocks[0]}</span>` : ""}
                        </td>
                      </tr>`;
                    })}
                  </tbody>
                </table>
              </div>
              <button class="primary big" ${ready.length ? "" : raw("disabled")}>
                Lag utkast for valgte →
              </button>
            </form>`
          : ""
      }`,
  );
}

// ---------- utsendelser og kø ----------

export function outboxPage(
  v: View,
  queued: Outreach[],
  rows: Outreach[],
  todayStr: string,
): string {
  return layout(
    v,
    "Utsendelser og kø",
    html`<h1>Utsendelser og kø</h1>
      <h2 id="ko">Kø</h2>
      ${
        queued.length
          ? html`<ul class="list">
              ${queued.map(
                (x) =>
                  html`<li>
                    <span class="${x.scheduled_for <= todayStr ? "due" : "muted"}"
                      >${x.scheduled_for <= todayStr ? "Klar" : x.scheduled_for}</span
                    >
                    <a href="${A}/arrangorer/${x.organizer_id}">${x.org_name ?? "(slettet)"}</a>
                    <span class="muted">${kindLabel(x.kind)} · «${x.subject}»</span>
                    <span class="actions"
                      ><a
                        class="btn small-btn"
                        href="${A}/arrangorer/${x.organizer_id}/henvendelse?ko=${x.id}"
                        >Åpne</a
                      >
                      <form method="post" action="${A}/utsendelser/${x.id}/fjern" class="inline">
                        ${csrfField(v)}<button class="small-btn">Fjern</button>
                      </form></span
                    >
                  </li>`,
              )}
            </ul>`
          : html`<p class="muted">Køen er tom.</p>`
      }
      <h2>Logg</h2>
      <p class="muted">
        Alle e-poster som er sendt, registrert som sendt manuelt eller feilet. Siste 200.
      </p>
      <div class="tablewrap">
        <table class="register">
          <thead>
            <tr>
              <th>Tid (UTC)</th>
              <th>Arrangør</th>
              <th>Type</th>
              <th>Emne</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows.map(
                    (x) =>
                      html`<tr>
                        <td data-l="Tid">${x.sent_at.slice(0, 16)}</td>
                        <td data-l="Arrangør">
                          ${x.org_name ? html`<a href="${A}/arrangorer/${x.organizer_id}">${x.org_name}</a>` : html`<span class="muted">(slettet)</span>`}
                        </td>
                        <td data-l="Type">${kindLabel(x.kind)} · ${x.language}</td>
                        <td data-l="Emne"><a href="${A}/utsendelser/${x.id}">${x.subject}</a></td>
                        <td data-l="Status">
                          ${mailChip(x.status)}${x.reply ? html` <span class="chip">${x.reply}</span>` : ""}
                        </td>
                      </tr>`,
                  )
                : html`<tr>
                    <td colspan="5" class="muted">Ingen utsendelser ennå.</td>
                  </tr>`
            }
          </tbody>
        </table>
      </div>`,
  );
}

export function outboxItemPage(v: View, x: Outreach): string {
  return layout(
    v,
    x.subject,
    html`<p><a href="${A}/utsendelser">← Utsendelser</a></p>
      <h1>${x.subject}</h1>
      <dl class="facts card">
        <dt>Arrangør</dt>
        <dd>
          ${x.org_name ? html`<a href="${A}/arrangorer/${x.organizer_id}">${x.org_name}</a>` : "(slettet)"}
        </dd>
        <dt>Til</dt>
        <dd>${x.to_email}</dd>
        <dt>Tid (UTC)</dt>
        <dd>${x.sent_at}</dd>
        <dt>Type</dt>
        <dd>${kindLabel(x.kind)} · ${label(LANGS, x.language)}</dd>
        <dt>Band</dt>
        <dd>${x.band_name || "–"}</dd>
        <dt>Mal</dt>
        <dd>${x.template || "–"}</dd>
        <dt>Status</dt>
        <dd>${label(MAIL_STATUS_LONG, x.status)} (${x.provider})</dd>
        ${
          x.error
            ? html`<dt>Melding</dt>
                <dd>${x.error}</dd>`
            : ""
        }
      </dl>
      <pre class="mail card">${x.body}</pre>`,
  );
}

// ---------- 3. Band ----------

export function bandsPage(v: View, rows: Band[]): string {
  const link = (u: string): Html =>
    html`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`;
  return layout(
    v,
    "Band",
    html`<div class="head">
        <h1>Band</h1>
        <p class="actions"><a class="btn primary" href="${A}/band/ny">+ Nytt band</a></p>
      </div>
      ${
        rows.length
          ? rows.map((b) => {
              const urls = b.youtube_urls.split("\n").filter(Boolean);
              let bios: Record<string, string> = {};
              try {
                bios = JSON.parse(b.bio || "{}") as Record<string, string>;
              } catch {
                bios = {};
              }
              const langs = Object.keys(LANGS).filter((l) => bios[l]);
              return html`<section class="card band">
                ${b.image_url ? html`<img src="${b.image_url}" alt="" loading="lazy" />` : ""}
                <div>
                  <h2>${b.name}</h2>
                  <dl class="facts">
                    <dt>Sjanger</dt>
                    <dd>${b.genre || "–"}</dd>
                    <dt>Hjemby</dt>
                    <dd>${b.hometown || "–"}</dd>
                    <dt>Bio</dt>
                    <dd>
                      ${langs.length ? langs.map((l) => label(LANGS, l)).join(", ") : html`<span class="muted">mangler</span>`}
                    </dd>
                    <dt>Nettside</dt>
                    <dd>
                      ${b.page_url ? link(b.page_url) : html`<span class="muted">mangler</span>`}
                    </dd>
                    <dt>Presskit</dt>
                    <dd>
                      ${b.epk_url ? link(b.epk_url) : html`<span class="muted">mangler</span>`}
                    </dd>
                    <dt>YouTube</dt>
                    <dd>
                      ${urls.length ? urls.map((u, i) => html`${link(u)}${i === 0 ? html` <span class="muted small">(brukes i e-post)</span>` : ""}<br />`) : html`<span class="muted">mangler</span>`}
                    </dd>
                    <dt>Ledig</dt>
                    <dd class="pre">${b.periods || "–"}</dd>
                  </dl>
                  <p>
                    <a class="btn" href="${A}/band/${b.id}/rediger">Rediger</a>
                    <a class="btn" href="${A}/utsendelse?band_id=${b.id}"
                      >Ny utsendelse med ${b.name}</a
                    >
                  </p>
                </div>
              </section>`;
            })
          : html`<p class="muted">
              Ingen band ennå. <a href="${A}/band/ny">Legg til det første</a>.
            </p>`
      }`,
  );
}

export function bandFormPage(v: View, b: Partial<Band>, isNew: boolean, error = ""): string {
  const val = (k: keyof Band): string => String(b[k] ?? "");
  let bios: Record<string, string> = {};
  try {
    bios = JSON.parse(val("bio") || "{}") as Record<string, string>;
  } catch {
    bios = {};
  }
  return layout(
    v,
    isNew ? "Nytt band" : `Rediger ${val("name")}`,
    html`<h1>${isNew ? "Nytt band" : `Rediger ${val("name")}`}</h1>
      ${error ? html`<p class="flash bad">${error}</p>` : ""}
      <form
        method="post"
        action="${isNew ? `${A}/band/ny` : `${A}/band/${val("id")}/rediger`}"
        class="card grid"
      >
        ${csrfField(v)}
        <label class="wide">Navn <input name="name" value="${val("name")}" required /></label>
        <label
          >Sjanger <input name="genre" value="${val("genre")}" placeholder="f.eks. Chicago blues"
        /></label>
        <label>Hjemby <input name="hometown" value="${val("hometown")}" /></label>
        <label
          >Nettside
          <input
            type="url"
            name="page_url"
            value="${val("page_url")}"
            placeholder="https://www.nordshuffle.com/bands/…"
        /></label>
        <label>Presskit (EPK) <input type="url" name="epk_url" value="${val("epk_url")}" /></label>
        <label class="wide"
          >YouTube-lenker (én per linje, live-video først)
          <textarea name="youtube_urls" rows="3">${val("youtube_urls")}</textarea>
        </label>
        <label class="wide"
          >Tilgjengelige perioder
          <textarea name="periods" rows="2" placeholder="f.eks. juli–august 2027, uke 40–44">
${val("periods")}</textarea>
        </label>
        <label class="wide"
          >Bilde (lenke)
          <input
            type="url"
            name="image_url"
            value="${val("image_url")}"
            placeholder="https://…/bilde.jpg"
        /></label>
        <fieldset class="wide">
          <legend>Kort bio (2–3 setninger per språk, brukes som {bio})</legend>
          ${Object.entries(LANGS).map(([l, n]) => html`<label>${n} <textarea name="bio_${l}" rows="2">${bios[l] ?? ""}</textarea></label>`)}
        </fieldset>
        <p class="wide"><button class="primary">Lagre</button> <a href="${A}/band">Avbryt</a></p>
      </form>
      ${
        !isNew
          ? html`<details class="card danger-zone">
              <summary>Slett band</summary>
              <form method="post" action="${A}/band/${val("id")}/slett">
                ${csrfField(v)}
                <label class="check"
                  ><input type="checkbox" name="confirm" required /> Ja, slett ${val("name")}</label
                >
                <button class="danger">Slett</button>
              </form>
            </details>`
          : ""
      }`,
  );
}

// ---------- 4. Maler ----------

export function templatesPage(v: View, custom: Set<string>): string {
  return layout(
    v,
    "Maler",
    html`<h1>Maler</h1>
      <p class="muted">
        Én mal per type og språk. Klikk for å redigere og forhåndsvise. «Redigert» betyr at du har
        endret standardteksten.
      </p>
      <div class="tablewrap">
        <table class="tpl">
          <thead>
            <tr>
              <th>Språk</th>
              ${Object.values(KINDS).map((k) => html`<th>${k}</th>`)}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(LANGS).map(
              ([l, n]) =>
                html`<tr>
                  <td data-l="Språk"><b>${n}</b></td>
                  ${Object.keys(KINDS).map(
                    (k) =>
                      html`<td data-l="${label(KINDS, k)}">
                        <a href="${A}/maler/${k}/${l}"
                          >${custom.has(`${k}/${l}`) ? html`<span class="chip st-manual">redigert</span>` : html`<span class="chip">standard</span>`}
                          Rediger</a
                        >
                      </td>`,
                  )}
                </tr>`,
            )}
          </tbody>
        </table>
      </div>
      <h2>Variabler</h2>
      <dl class="facts vars">
        ${Object.entries(VARIABLES).map(
          ([k, d]) =>
            html`<dt><code>{${k}}</code></dt>
              <dd>${d}</dd>`,
        )}
      </dl>`,
  );
}

export function templateEditPage(
  v: View,
  d: {
    kind: Kind;
    lang: Lang;
    tpl: Template;
    custom: boolean;
    preview: { subject: string; body: string; words: number; problems: string[] };
    sampleOrg: Pick<Organizer, "id" | "name"> | null;
    sampleBand: Pick<Band, "id" | "name"> | null;
    orgs: Pick<Organizer, "id" | "name">[];
    bands: Pick<Band, "id" | "name">[];
  },
): string {
  return layout(
    v,
    `Mal · ${KINDS[d.kind]} · ${LANGS[d.lang]}`,
    html`<p><a href="${A}/maler">← Maler</a></p>
      <h1>${KINDS[d.kind]} · ${LANGS[d.lang]}</h1>
      ${d.kind === "permission" ? html`<p class="note">Tillatelsesforespørselen skal ikke inneholde bandnavn, lenker eller tilbud. Den spør bare om lov.</p>` : ""}
      <div class="cols">
        <form method="post" action="${A}/maler/${d.kind}/${d.lang}" class="card">
          ${csrfField(v)}
          <label
            >Emne
            <span class="muted small"
              >(alternativer skilles med « | »; den første som blir ≤ ${SUBJECT_MAX} tegn
              brukes)</span
            >
            <input name="subject" value="${d.tpl.subject}" required
          /></label>
          <label>Tekst <textarea name="body" rows="18" required>${d.tpl.body}</textarea></label>
          <div class="buttons">
            <button class="primary" name="action" value="save">Lagre mal</button>
            ${d.custom ? html`<button name="action" value="reset" class="danger">Tilbakestill til standard</button>` : ""}
          </div>
          <p class="muted small">
            Variabler: ${Object.keys(VARIABLES).map((k) => html`<code>{${k}}</code> `)}
          </p>
        </form>
        <section class="card">
          <h2>Forhåndsvisning</h2>
          <form method="get" action="${A}/maler/${d.kind}/${d.lang}" class="filters">
            <label
              >Arrangør
              <select name="org">
                ${d.orgs.map((o) => html`<option value="${o.id}" ${o.id === d.sampleOrg?.id ? raw("selected") : ""}>${o.name}</option>`)}
              </select></label
            >
            <label
              >Band
              <select name="band">
                <option value="">–</option>
                ${d.bands.map((b) => html`<option value="${b.id}" ${b.id === d.sampleBand?.id ? raw("selected") : ""}>${b.name}</option>`)}
              </select></label
            >
            <button>Vis</button>
          </form>
          ${
            d.preview.problems.length
              ? html`<div class="flash bad">
                  <ul>
                    ${d.preview.problems.map((p) => html`<li>${p}</li>`)}
                  </ul>
                </div>`
              : html`<p class="flash ok">Ingen problemer funnet.</p>`
          }
          <p>
            <b>Emne:</b> ${d.preview.subject}
            <span class="muted small">(${d.preview.subject.length} tegn)</span>
          </p>
          <pre class="mail">${d.preview.body}</pre>
          <p class="muted small">
            ${d.preview.words} ord (anbefalt under ${WORDS_MAX}). Lagret mal brukes neste gang du
            lager et utkast.
          </p>
        </section>
      </div>`,
  );
}

// ---------- 7. Innstillinger ----------

export function settingsPage(
  v: View,
  a: AppSettings,
  info: { provider: MailProvider; hasResend: boolean; hasSmtp: boolean },
): string {
  return layout(
    v,
    "Innstillinger",
    html`<h1>Innstillinger</h1>
      <div class="cols">
        <form method="post" action="${A}/innstillinger" class="card">
          ${csrfField(v)}
          <h2>Avsender og kvote</h2>
          <label
            >Avsendernavn <input name="mail_from_name" value="${a.mailFromName}" required
          /></label>
          <label
            >Avsenderadresse <input type="email" name="mail_from" value="${a.mailFrom}" required
          /></label>
          <label
            >Signatur (brukes som {signatur})
            <textarea name="signature" rows="3">${a.signature}</textarea>
          </label>
          <label
            >Dagskvote (maks 15)
            <input type="number" name="daily_limit" min="1" max="15" value="${a.dailyLimit}"
          /></label>
          <h2>Varsel om nye innsendinger</h2>
          <label
            >Send en kort e-post hit når et band sender inn skjemaet
            <input type="email" name="notify_email" value="${a.notifyEmail}" placeholder="din@adresse.no"
          /></label>
          <p class="small muted">
            ${info.provider === "copy" ? "E-post er ikke koblet til ennå, så varselet sendes først når Resend eller SMTP er satt opp (se til høyre). Innsendingene ligger uansett under Innsendinger." : "La feltet stå tomt hvis du ikke vil ha varsel."}
          </p>
          <button class="primary">Lagre</button>
        </form>
        <section class="card">
          <h2>E-postoppsett</h2>
          <p>Nå: <b>${label(PROVIDERS, info.provider)}</b></p>
          ${
            info.provider === "copy"
              ? html`<p>
                  Ingen e-post sendes fra serveren. Du forhåndsviser, kopierer eller åpner e-posten
                  i e-postprogrammet og registrerer den som sendt.
                </p>`
              : html`<p>
                  E-post sendes fra serveren når du trykker «Send» på et utkast. Ingen
                  massutsendelse: én e-post per trykk.
                </p>`
          }
          <h3>Slå på sending senere (én secret)</h3>
          <p class="small">
            Cloudflare → Workers &amp; Pages → nordshuffle → Settings → Variables and Secrets → Add
            → Type «Secret»:
          </p>
          <ul class="small">
            <li>
              <code>RESEND_API_KEY</code> = API-nøkkel fra Resend (domenet må være verifisert i
              Resend). ${info.hasResend ? html`<b>✓ satt</b>` : ""}
            </li>
            <li>
              <i>eller</i> <code>SMTP_PASSWORD</code> = passordet til postkassen i Migadu
              (smtp.migadu.com:465, brukernavn = avsenderadressen).
              ${info.hasSmtp ? html`<b>✓ satt</b>` : ""}
            </li>
          </ul>
          <p class="small muted">
            Vil du tilbake til kopier-modus uten å slette secreten: legg til variabelen
            <code>MAIL_PROVIDER</code> = <code>copy</code>.
          </p>
          <h3>Passord</h3>
          <p class="small">
            Nytt passord: bytt verdien til secreten <code>ADMIN_PASSWORD</code> i Cloudflare
            (Settings → Variables and Secrets) og trykk Deploy. Da logges du ut overalt.
          </p>
        </section>
      </div>`,
  );
}

export function messagePage(v: View, title: string, text = ""): string {
  return layout(
    v,
    title,
    html`<h1>${title}</h1>
      ${text ? html`<p>${text}</p>` : ""}
      <p><a href="${A}">Til oversikten</a></p>`,
  );
}
