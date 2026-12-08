// Henvendelser fra arrangører (skjemaet på /join): liste, detaljer, notater og «legg i arrangørregisteret».
import { type Html, html, raw } from "./html";
import { COUNTRIES, TYPES } from "./labels";
import { LANGS } from "./mail-templates";
import { A, type View, csrfField, extLink, fmtDate, layout } from "./views";

export interface Lead {
  id: number;
  org_name: string;
  city: string;
  country: string;
  type: string;
  web: string;
  email: string;
  contact_name: string;
  message: string;
  lang: string;
  status: string;
  notes: string;
  organizer_id: number | null;
  created_at: string;
  updated_at: string;
}

export const LEAD_STATUS: Record<string, string> = {
  ny: "Ny",
  kontaktet: "Kontaktet",
  dialog: "I dialog",
  ikke_aktuelt: "Ikke aktuelt nå",
};

const chip = (s: string): Html => html`<span class="chip lead-${s}">${LEAD_STATUS[s] ?? s}</span>`;
const when = (ts: string): string => `${fmtDate(ts.slice(0, 10))} kl. ${ts.slice(11, 16)}`;
const where = (l: Lead): string =>
  [l.city, l.country ? (COUNTRIES[l.country] ?? l.country) : "annet land"]
    .filter(Boolean)
    .join(", ");

export function leadsPage(v: View, rows: Lead[]): string {
  const open = rows.filter((r) => r.status !== "ikke_aktuelt");
  const closed = rows.filter((r) => r.status === "ikke_aktuelt");
  const item = (r: Lead): Html => html`<section class="card">
    <div>
      <h2><a href="${A}/henvendelser/${r.id}">${r.org_name}</a></h2>
      <p class="small muted">
        ${TYPES[r.type] ?? r.type} · ${where(r)} · ${r.email} · ${when(r.created_at)}
      </p>
    </div>
    <p>${chip(r.status)}</p>
  </section>`;
  return layout(
    v,
    "Arrangørhenvendelser",
    html`<h1>Arrangørhenvendelser</h1>
      <p class="muted">
        Klubber og festivaler som har fylt ut skjemaet på /join. De har selv tatt kontakt, så svar
        gjerne personlig og ganske raskt.
      </p>
      <div class="sub-list">
        ${open.length ? open.map(item) : html`<p class="muted">Ingen henvendelser ennå.</p>`}
      </div>
      ${
        closed.length
          ? html`<details class="card">
            <summary>Ikke aktuelt nå (${closed.length})</summary>
            <div class="sub-list">${closed.map(item)}</div>
          </details>`
          : ""
      }`,
  );
}

export function leadPage(v: View, l: Lead, existingOrgId: number | null): string {
  const orgId = l.organizer_id ?? existingOrgId;
  return layout(
    v,
    l.org_name,
    html`<div class="head">
        <h1>${l.org_name} ${chip(l.status)}</h1>
        <p class="actions"><a href="${A}/henvendelser">← Alle henvendelser</a></p>
      </div>
      <section class="card">
        <p class="small muted">Sendt ${when(l.created_at)} · språkversjon: ${LANGS[l.lang as keyof typeof LANGS] ?? l.lang}</p>
        <dl class="facts">
          <dt>Navn</dt>
          <dd>${l.org_name}</dd>
          <dt>Type</dt>
          <dd>${TYPES[l.type] ?? l.type}</dd>
          <dt>Sted</dt>
          <dd>${where(l)}</dd>
          <dt>Nettside</dt>
          <dd>${l.web ? extLink(l.web) : "–"}</dd>
          <dt>E-post</dt>
          <dd><a href="mailto:${l.email}">${l.email}</a></dd>
          <dt>Kontaktperson</dt>
          <dd>${l.contact_name || html`<span class="muted">ikke oppgitt</span>`}</dd>
          <dt>Melding</dt>
          <dd>${l.message ? html`<div class="raw">${l.message}</div>` : html`<span class="muted">–</span>`}</dd>
        </dl>
      </section>

      <section class="card">
        <h2>Ta kontakt</h2>
        ${
          orgId
            ? html`<p>
              ${l.organizer_id ? "Ligger i arrangørregisteret." : "Det finnes allerede en arrangør med denne e-posten."}
              <a class="btn primary" href="${A}/arrangorer/${orgId}">Åpne arrangøren</a>
            </p>
            ${
              !l.organizer_id
                ? html`<form method="post" action="${A}/henvendelser/${l.id}/koble">
                  ${csrfField(v)}<input type="hidden" name="organizer_id" value="${orgId}" />
                  <button>Koble henvendelsen til denne arrangøren</button>
                </form>`
                : ""
            }`
            : html`<p>
                Legg dem i arrangørregisteret, så kan du skrive e-post med malene og følge opp derfra. De
                får status «Svart – interessert», og meldingen deres lagres i historikken.
              </p>
              <form method="post" action="${A}/henvendelser/${l.id}/registrer">
                ${csrfField(v)}<button class="primary">Legg i arrangørregisteret</button>
              </form>`
        }
        <p class="small muted">
          Eller skriv direkte: <a href="mailto:${l.email}">${l.email}</a>
        </p>
      </section>

      <form method="post" action="${A}/henvendelser/${l.id}/status" class="card">
        ${csrfField(v)}
        <h2>Notater og status</h2>
        <label>Notater (bare for deg) <textarea name="notes" rows="3">${l.notes}</textarea></label>
        <label
          >Status
          <select name="status">
            ${Object.entries(LEAD_STATUS).map(([k, t]) => html`<option value="${k}" ${k === l.status ? raw("selected") : ""}>${t}</option>`)}
          </select>
        </label>
        <button>Lagre</button>
      </form>

      <details class="card danger-zone">
        <summary>Slett henvendelsen</summary>
        <p class="small">Sletter bare henvendelsen. En arrangør du har lagt i registeret, blir liggende.</p>
        <form method="post" action="${A}/henvendelser/${l.id}/slett">
          ${csrfField(v)}
          <label class="check"><input type="checkbox" name="confirm" required /> Ja, slett</label>
          <button class="danger">Slett</button>
        </form>
      </details>`,
  );
}
