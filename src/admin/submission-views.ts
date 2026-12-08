// Sidene for innsendinger fra bandskjemaet: liste, alt bandet sendte inn, redigering og publisering.
import { type Html, html, raw } from "./html";
import { LANGS } from "./mail-templates";
import {
  GENRE_KEYS,
  type Profile,
  SUBMISSION_STATUS,
  type Submission,
  VENUE_KEYS,
  missingForPublish,
  parseJson,
} from "./profiles";
import { PROFILE_LANGS, members, quotesToLines, videosToLines } from "./submissions";
import { A, type View, csrfField, extLink, fmtDate, layout } from "./views";

const GENRE_LABEL: Record<string, string> = {
  blues: "Blues",
  bluesrock: "Bluesrock",
  americana: "Americana",
  roots: "Roots",
  jazz: "Jazz",
};
const VENUE_LABEL: Record<string, string> = { club: "Klubb", festival: "Festival" };

const chip = (status: string): Html =>
  html`<span class="chip sub-${status}">${SUBMISSION_STATUS[status] ?? status}</span>`;

const when = (ts: string): string => `${fmtDate(ts.slice(0, 10))} kl. ${ts.slice(11, 16)}`;

export function submissionsPage(v: View, rows: Submission[]): string {
  const open = rows.filter((r) => r.status !== "avvist");
  const closed = rows.filter((r) => r.status === "avvist");
  const item = (r: Submission): Html => html`<section class="card">
    <div>
      <h2><a href="${A}/innsendinger/${r.id}">${r.band_name || "(uten navn)"}</a></h2>
      <p class="small muted">${r.region} · ${r.contact_person} · sendt ${when(r.created_at)}</p>
    </div>
    <p>${chip(r.status)}</p>
  </section>`;
  return layout(
    v,
    "Innsendinger",
    html`<h1>Innsendinger</h1>
      <p class="muted">
        Band som har fylt ut skjemaet på /no/join. Det bandet skrev, ser bare du. Nettsiden viser
        kun den versjonen du har redigert og publisert.
      </p>
      <div class="sub-list">
        ${open.length ? open.map(item) : html`<p class="muted">Ingen innsendinger ennå.</p>`}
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

function rawBlock(title: string, text: string, id?: string): Html {
  return html`<dt>${title}</dt>
    <dd>${text ? html`<div class="raw" ${id ? raw(`id="${id}"`) : ""}>${text}</div>` : html`<span class="muted">–</span>`}</dd>`;
}

function langFields(
  name: string,
  label: string,
  json: string,
  opts: { rows?: number; required?: boolean; hint?: string } = {},
): Html {
  const val = parseJson<Record<string, string>>(json, {});
  const rows = opts.rows ?? 2;
  const field = (l: string): Html =>
    html`<label>${LANGS[l as keyof typeof LANGS]}${l === "en" && opts.required ? " (påkrevd)" : ""}
      <textarea name="${name}_${l}" id="${name}_${l}" rows="${rows}">${val[l] ?? ""}</textarea></label>`;
  const others = PROFILE_LANGS.filter((l) => l !== "en" && l !== "no");
  const filled = others.filter((l) => val[l]).length;
  return html`<fieldset class="wide langs">
    <legend>${label}</legend>
    ${opts.hint ? html`<p class="small muted">${opts.hint}</p>` : ""} ${field("en")} ${field("no")}
    <details ${filled ? raw("open") : ""}>
      <summary class="small">Andre språk (valgfritt, ellers vises engelsk)</summary>
      ${others.map(field)}
    </details>
  </fieldset>`;
}

export interface SubmissionPageData {
  s: Submission;
  p: Profile;
  saved: boolean;
  uploadId: number | null;
  approval: { subject: string; body: string };
  siteOrigin: string;
}

export function submissionPage(v: View, d: SubmissionPageData): string {
  const { s, p } = d;
  const ms = members(s);
  const missing = missingForPublish(p);
  const genres = parseJson<string[]>(p.genres, []);
  const venues = parseJson<string[]>(p.venues, []);
  const songs = s.songs
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return layout(
    v,
    s.band_name,
    html`<div class="head">
        <h1>${s.band_name} ${chip(s.status)}</h1>
        <p class="actions"><a href="${A}/innsendinger">← Alle innsendinger</a></p>
      </div>
      ${
        p.published
          ? html`<p class="flash ok">
            Publisert: <a href="${d.siteOrigin}/bands/${p.slug}" target="_blank" rel="noopener">${d.siteOrigin}/bands/${p.slug}</a>
          </p>`
          : ""
      }

      <section class="card">
        <h2>Det bandet sendte inn</h2>
        <p class="small muted">Sendt ${when(s.created_at)}. Dette er råteksten og vises aldri på nettsiden.</p>
        <dl class="facts">
          <dt>Bandnavn</dt>
          <dd>${s.band_name}</dd>
          <dt>By / fylke</dt>
          <dd>${s.region}</dd>
          ${rawBlock("Om bandet", s.description, "raw-description")}
          <dt>Medlemmer</dt>
          <dd>
            ${
              ms.length
                ? html`<ul class="members">
                  ${ms.map((m) => html`<li><b>${m.name}</b> – ${m.role}${m.about ? html`<br /><span class="muted">${m.about}</span>` : ""}</li>`)}
                </ul>`
                : html`<span class="muted">–</span>`
            }
          </dd>
          ${rawBlock("Det folk sier", s.feedback, "raw-feedback")}
          <dt>Livevideoer</dt>
          <dd>${[s.video1, s.video2].filter(Boolean).map((u) => html`${extLink(u)}<br />`)}</dd>
          <dt>Flere låter</dt>
          <dd>${songs.length ? songs.map((u) => html`${extLink(u)}<br />`) : html`<span class="muted">–</span>`}</dd>
          ${rawBlock("Utgivelser", s.releases)}
          <dt>Bilde</dt>
          <dd>
            ${d.uploadId ? html`<img class="sub-photo" src="${A}/innsendinger/${s.id}/bilde" alt="Bilde fra ${s.band_name}" />` : ""}
            ${s.photo_link ? html`<p>Lenke: ${extLink(s.photo_link)}</p>` : ""}
            <p class="small">Fotograf: ${s.photographer || "–"}</p>
          </dd>
          <dt>Reiser</dt>
          <dd>${s.people} personer${s.compact ? " · kan spille med kompakt oppsett" : ""}</dd>
          ${rawBlock("Tekniske ønsker", s.tech, "raw-tech")}
          <dt>Kontakt</dt>
          <dd>
            ${s.contact_person}<br />
            <a href="mailto:${s.email}">${s.email}</a>${s.phone ? html`<br />${s.phone}` : ""}
          </dd>
          ${rawBlock("Melding til deg", s.message)}
        </dl>
      </section>

      <form method="post" action="${A}/innsendinger/${s.id}/profil" class="card grid">
        ${csrfField(v)}
        <h2 class="wide">Offentlig profil (din versjon)</h2>
        <p class="wide small muted">
          Dette er det eneste som kan vises på nettsiden. Skriv det om til en tekst arrangører får lyst
          til å lese videre i. Engelsk vises når et språk mangler.
        </p>
        <label>Bandnavn <input name="name" value="${p.name}" required /></label>
        <label
          >Adresse (/bands/…)
          <input name="slug" value="${p.slug}" pattern="[a-z0-9-]+" required
        /></label>
        <label class="wide">Hjemsted (vises på siden) <input name="hometown" value="${p.hometown}" /></label>
        <fieldset class="wide langs">
          <legend>Sjanger</legend>
          <div class="checks">
            ${GENRE_KEYS.map((g) => html`<label class="check"><input type="checkbox" name="genres" value="${g}" ${genres.includes(g) ? raw("checked") : ""} /> ${GENRE_LABEL[g]}</label>`)}
          </div>
        </fieldset>
        <fieldset class="wide langs">
          <legend>Passer for</legend>
          <div class="checks">
            ${VENUE_KEYS.map((x) => html`<label class="check"><input type="checkbox" name="venues" value="${x}" ${venues.includes(x) ? raw("checked") : ""} /> ${VENUE_LABEL[x]}</label>`)}
          </div>
        </fieldset>

        ${langFields("short_bio", "Kort tekst (2–3 setninger, brukes øverst og på bandkortet)", p.short_bio, { rows: 3, required: true })}
        ${langFields("long_bio", "Lengre tekst (avsnitt skilles med en tom linje)", p.long_bio, { rows: 9, required: true })}
        <p class="wide">
          <button type="button" class="btn" data-fill="#raw-description" data-target="#long_bio_no">Hent bandets egen tekst inn i norsk felt</button>
          <span class="small muted">Fyller bare et tomt felt. Husk å skrive den om før du publiserer.</span>
        </p>

        <label>Antall i bandet <input type="number" name="members_count" min="0" max="30" value="${p.members_count}" /></label>
        <span></span>
        ${langFields("member_roles", "Besetning (f.eks. «Vocals & guitar, bass, drums»)", p.member_roles)}

        <label class="wide"
          >Videoer – én per linje: lenke | tittel | live eller studio
          <textarea name="videos" rows="4">${videosToLines(p.videos)}</textarea>
        </label>
        <label class="wide"
          >Sitater – én per linje: sitat | hvem som sa det (bare det du har lov til å bruke)
          <textarea name="quotes" rows="3">${quotesToLines(p.quotes)}</textarea>
        </label>

        <fieldset class="wide langs">
          <legend>Bilde</legend>
          ${
            d.uploadId
              ? html`<label class="check"><input type="checkbox" name="use_upload" value="1" ${p.image_id ? raw("checked") : ""} /> Bruk bildet bandet lastet opp</label>`
              : html`<p class="small muted">Bandet lastet ikke opp en fil.</p>`
          }
          <label>…eller lenke til bilde <input type="url" name="photo_url" value="${p.photo_url}" placeholder="https://" /></label>
          <label>Fotograf (krediteres) <input name="photo_credit" value="${p.photo_credit}" /></label>
        </fieldset>

        ${langFields("set_length", "Settlengde (f.eks. «2 × 45 min»)", p.set_length)}
        ${langFields("stage_needs", "Scene og teknikk (kort, for arrangøren)", p.stage_needs, { rows: 3 })}
        ${langFields("compact_setup", "Kompakt oppsett (tomt = nei)", p.compact_setup)}
        <label>Tech rider (lenke) <input type="url" name="tech_rider_url" value="${p.tech_rider_url}" /></label>
        <label>Bandets nettside <input type="url" name="website" value="${p.website}" /></label>
        <label class="wide"
          >Kontakt-e-post på siden (arrangører skriver direkte til bandet her; fylt inn fra skjemaet, bytt hvis bandet vil bruke en annen)
          <input type="email" name="contact_email" value="${p.contact_email}"
        /></label>

        <label class="wide check">
          <input type="checkbox" name="approved" value="1" ${p.approved ? raw("checked") : ""} />
          Bandet har sett teksten og sagt ja
        </label>
        <p class="wide"><button class="primary">Lagre</button></p>
      </form>

      ${
        d.saved
          ? html`<section class="card">
            <h2>Send teksten til bandet</h2>
            <p class="small muted">
              Bandet ble lovet å få se teksten før den brukes. Les over, endre det du vil, og send selv.
              Teksten under henter det du sist lagret.
            </p>
            <label>Emne <input id="subject" value="${d.approval.subject}" /></label>
            <label>Tekst <textarea id="body" rows="16">${d.approval.body}</textarea></label>
            <p>
              <button type="button" class="btn" data-copy="#body">Kopier teksten</button>
              <a class="btn" href="mailto:${s.email}" data-mailto="${s.email}">Åpne i e-postprogram</a>
            </p>
          </section>

          <section class="card">
            <h2>Publisering</h2>
            ${
              p.published
                ? html`<p>Profilen er synlig på nettsiden. Endringer du lagrer, vises med en gang.</p>
                  <form method="post" action="${A}/innsendinger/${s.id}/avpubliser">
                    ${csrfField(v)}<button class="danger">Ta ned fra nettsiden</button>
                  </form>`
                : missing.length
                  ? html`<p>Før du kan publisere, mangler: ${missing.join(", ")}.</p>`
                  : html`<form method="post" action="${A}/innsendinger/${s.id}/publiser">
                    ${csrfField(v)}
                    <p>Alt er på plass. Når du trykker, blir profilen synlig på /bands.</p>
                    <button class="primary">Publiser ${p.name}</button>
                  </form>`
            }
          </section>`
          : html`<p class="card muted">Lagre profilen én gang, så får du teksten til bandet og publiseringsknappen her.</p>`
      }

      <form method="post" action="${A}/innsendinger/${s.id}/status" class="card">
        ${csrfField(v)}
        <h2>Notater og status</h2>
        <label>Notater (bare for deg) <textarea name="notes" rows="3">${s.notes}</textarea></label>
        <label
          >Status
          <select name="status">
            ${Object.entries(SUBMISSION_STATUS)
              .filter(([k]) => k !== "publisert" || p.published)
              .map(
                ([k, l]) =>
                  html`<option value="${k}" ${k === s.status ? raw("selected") : ""}>${l}</option>`,
              )}
          </select>
        </label>
        <button>Lagre</button>
      </form>

      <details class="card danger-zone">
        <summary>Slett innsendingen</summary>
        <p class="small">Sletter alt bandet sendte, bildet og profilen (også fra nettsiden). Kan ikke angres.</p>
        <form method="post" action="${A}/innsendinger/${s.id}/slett">
          ${csrfField(v)}
          <label class="check"><input type="checkbox" name="confirm" required /> Ja, slett ${s.band_name}</label>
          <button class="danger">Slett</button>
        </form>
      </details>`,
  );
}
