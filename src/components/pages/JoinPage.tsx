import { useState, type FormEvent } from "react";
import { t, type Dict, type Lang } from "@/i18n";
import { BAND_FORM } from "./band-form-no";
import { LLink } from "@/components/site/LLink";

/*
 * NOTE (draft): these forms are FRONT-END ONLY. Nothing is stored or emailed yet.
 * TODO: connect submission storage / email delivery (band applications + newsletter signups).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isUrl = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);
export const isYouTube = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" && YT_HOSTS.has(u.hostname); } catch { return false; } };
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE = 10 * 1024 * 1024;

type Errors = Record<string, string>;

function Field({ id, label, error, textarea, rows = 4, hint, optional, className, ...rest }: { id: string; label: string; error?: string | undefined; textarea?: boolean; rows?: number; hint?: string; optional?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const cls = "mt-1 w-full border bg-background px-3 py-2.5 text-foreground outline-hidden focus:border-accent " + (error ? "border-destructive" : "border-input") + (className ? " " + className : "");
  const desc = [hint ? `${id}-hint` : "", error ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
        {label}{optional && <span className="ml-2 font-normal normal-case tracking-normal">({optional})</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-foreground/70">{hint}</p>}
      {textarea ? (
        <textarea id={id} name={id} rows={rows} placeholder={rest.placeholder} className={cls} aria-invalid={!!error} aria-describedby={desc} defaultValue={rest.defaultValue as string | undefined} />
      ) : (
        <input id={id} name={id} className={cls} aria-invalid={!!error} aria-describedby={desc} {...rest} />
      )}
      {error && <p id={`${id}-err`} className="mt-1 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t-2 border-foreground pt-5">
      <legend className="pr-3 font-display text-3xl uppercase tracking-wide">{title}</legend>
      {children}
    </fieldset>
  );
}

function validate(fd: FormData, d: Dict, fields: { name: string; required?: boolean; kind?: "email" | "url" }[]): Errors {
  const e: Errors = {};
  for (const f of fields) {
    const v = String(fd.get(f.name) ?? "").trim();
    if (f.required && !v) e[f.name] = d.join.errors.required;
    else if (v && f.kind === "email" && !EMAIL_RE.test(v)) e[f.name] = d.join.errors.email;
    else if (v && f.kind === "url" && !isUrl(v)) e[f.name] = d.join.errors.url;
  }
  return e;
}

/** Validerer bandskjemaet (bare på norsk). */
export function validateBand(fd: FormData): Errors {
  const E = BAND_FORM.errors;
  const e: Errors = {};
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  for (const k of ["bandName", "region", "description", "video1", "people", "contactPerson", "email"]) if (!get(k)) e[k] = E.required;
  for (const k of ["video1", "video2"]) if (get(k) && !isYouTube(get(k))) e[k] = E.youtube;
  const songs = get("songs").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (songs.some((l) => !isYouTube(l))) e["songs"] = E.youtubeLines;
  const n = Number(get("memberCount")) || 0;
  let members = 0;
  for (let i = 0; i < n; i++) {
    const name = get(`member${i}Name`);
    const role = get(`member${i}Role`);
    if (name && !role) e[`member${i}Role`] = E.memberRole;
    if (name && role) members++;
  }
  if (!members && !e["member0Role"]) e["member0Name"] = E.members;
  if (get("people") && !/^\d{1,2}$/.test(get("people"))) e["people"] = E.people;
  if (get("email") && !EMAIL_RE.test(get("email"))) e["email"] = E.email;
  if (get("phone") && !/^\+?[\d\s()-]{8,20}$/.test(get("phone"))) e["phone"] = E.phone;
  const file = fd.get("photoFile");
  const hasFile = typeof file === "object" && file !== null && (file as File).size > 0;
  if (hasFile && (!IMAGE_TYPES.has((file as File).type) || (file as File).size > MAX_IMAGE)) e["photoFile"] = E.image;
  if (get("photoLink") && !isUrl(get("photoLink"))) e["photoLink"] = E.url;
  if (!hasFile && !get("photoLink")) e["photoFile"] = E.photo;
  if ((hasFile || get("photoLink")) && !get("photographer")) e["photographer"] = E.photographer;
  return e;
}

export function JoinPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const j = d.join;
  const F = BAND_FORM;
  const [bandErr, setBandErr] = useState<Errors>({});
  const [bandOk, setBandOk] = useState(false);
  const [members, setMembers] = useState(3);
  const [newsErr, setNewsErr] = useState<Errors>({});
  const [newsOk, setNewsOk] = useState(false);

  const onBand = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const e = validateBand(fd);
    setBandErr(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(first)?.focus();
    if (Object.keys(e).length === 0) {
      // TODO: send to storage / email once a backend is connected.
      setBandOk(true);
    }
  };

  const onNews = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const e = validate(fd, d, [{ name: "nlName", required: true }, { name: "nlEmail", required: true, kind: "email" }]);
    setNewsErr(e);
    if (Object.keys(e).length === 0) {
      // TODO: send to newsletter list once a backend is connected.
      setNewsOk(true);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{j.kicker}</p>
      <h1 className="mt-2 max-w-5xl text-7xl uppercase leading-[0.82] tracking-tight md:text-[10rem]">{j.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-foreground/85">{j.intro}</p>

      <div className="mt-6 grid gap-6 md:mt-12 md:gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {lang !== "no" ? (
          <section className="h-fit border border-border bg-card p-6 md:p-8">
            <p className="text-lg text-foreground/85">{j.formNote}</p>
            <LLink lang="no" to="/join" className="mt-5 inline-block bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground">{j.formLink} →</LLink>
          </section>
        ) : (
        <section className="border border-border bg-card p-6 md:p-8" lang="nb">
          <h2 className="text-4xl uppercase">{F.title}</h2>
          <p className="mb-6 mt-2 text-foreground/85">{F.intro}</p>
          {bandOk ? (
            <p role="status" className="border-l-4 border-accent bg-background p-4 text-lg">{F.success}</p>
          ) : (
            <form noValidate onSubmit={onBand} className="space-y-8" encType="multipart/form-data">
              <Group title={F.sections.band}>
                <Field id="bandName" label={F.bandName} error={bandErr["bandName"]} autoComplete="organization" />
                <Field id="region" label={F.region} hint={F.regionHint} error={bandErr["region"]} placeholder="Kristiansand, Agder" />
                <Field id="description" textarea rows={7} label={F.description} hint={F.descriptionHint} error={bandErr["description"]} />
                <p className="border-l-4 border-accent bg-background p-4 text-sm">{F.editNote}</p>
              </Group>
              <Group title={F.sections.members}>
                <p className="text-sm text-foreground/70">{F.membersHint}</p>
                <input type="hidden" name="memberCount" value={members} />
                {Array.from({ length: members }, (_, i) => (
                  <div key={i} className="grid gap-3 border border-border p-4 sm:grid-cols-2">
                    <p className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-accent sm:col-span-2">
                      {F.memberLabel} {i + 1}
                      {i === members - 1 && members > 1 && (
                        <button type="button" onClick={() => setMembers(members - 1)} className="text-muted-foreground hover:text-primary">{F.removeMember}</button>
                      )}
                    </p>
                    <Field id={`member${i}Name`} label={F.memberName} error={bandErr[`member${i}Name`]} />
                    <Field id={`member${i}Role`} label={F.memberRole} placeholder={F.memberRolePlaceholder} error={bandErr[`member${i}Role`]} />
                    <div className="sm:col-span-2">
                      <Field id={`member${i}About`} textarea rows={2} label={F.memberAbout} placeholder={F.memberAboutPlaceholder} optional={F.optional} />
                    </div>
                  </div>
                ))}
                {members < 12 && (
                  <button type="button" onClick={() => setMembers(members + 1)} className="border-2 border-foreground px-4 py-2 text-sm font-bold uppercase tracking-widest hover:bg-foreground hover:text-background">{F.addMember}</button>
                )}
              </Group>
              <Group title={F.sections.feedbackTitle}>
                <Field id="feedback" textarea label={F.feedback} hint={F.feedbackHint} optional={F.optional} error={bandErr["feedback"]} />
              </Group>
              <Group title={F.sections.music}>
                <p className="text-sm text-foreground/70">{F.videosHint}</p>
                <Field id="video1" type="url" label={F.video1} error={bandErr["video1"]} placeholder="https://www.youtube.com/watch?v=…" />
                <Field id="video2" type="url" label={F.video2} optional={F.optional} error={bandErr["video2"]} placeholder="https://youtu.be/…" />
                <Field id="songs" textarea rows={3} label={F.songs} hint={F.songsHint} optional={F.optional} error={bandErr["songs"]} />
                <Field id="releases" textarea rows={3} label={F.releases} hint={F.releasesHint} optional={F.optional} error={bandErr["releases"]} />
              </Group>
              <Group title={F.sections.photo}>
                <p className="text-sm text-foreground/70">{F.photoHint}</p>
                <Field id="photoFile" type="file" accept="image/jpeg,image/png,image/webp" label={F.photoFile} error={bandErr["photoFile"]} className="file:mr-4 file:border-0 file:bg-foreground file:px-3 file:py-1.5 file:font-bold file:text-background" />
                <Field id="photoLink" type="url" label={F.photoLink} error={bandErr["photoLink"]} placeholder="https://" />
                <Field id="photographer" label={F.photographer} error={bandErr["photographer"]} />
              </Group>
              <Group title={F.sections.live}>
                <Field id="people" type="text" inputMode="numeric" label={F.people} hint={F.peopleHint} error={bandErr["people"]} className="max-w-24" />
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="compact" value="ja" className="mt-0.5 size-4 accent-[var(--accent)]" />
                  {F.compact}
                </label>
                <Field id="tech" textarea label={F.tech} hint={F.techHint} optional={F.optional} error={bandErr["tech"]} />
              </Group>
              <Group title={F.sections.contact}>
                <Field id="contactPerson" label={F.contactPerson} error={bandErr["contactPerson"]} autoComplete="name" />
                <Field id="email" type="email" label={F.email} error={bandErr["email"]} autoComplete="email" />
                <Field id="phone" type="tel" label={F.phone} optional={F.optional} error={bandErr["phone"]} autoComplete="tel" />
                <Field id="message" textarea rows={3} label={F.message} optional={F.optional} error={bandErr["message"]} />
              </Group>
              <button type="submit" className="bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground">{F.submit}</button>
            </form>
          )}
        </section>
        )}
        <section className="h-fit border border-dashed border-accent p-6 md:p-8">
          <h2 className="text-4xl uppercase">{j.newsletterTitle}</h2>
          <p className="mb-6 mt-2 text-muted-foreground">{j.newsletterIntro}</p>
          {newsOk ? (
            <p role="status" className="border-l-4 border-accent bg-card p-4">{j.newsletterSuccess}</p>
          ) : (
            <form noValidate onSubmit={onNews} className="space-y-4">
              <Field id="nlName" label={j.name} error={newsErr["nlName"]} autoComplete="name" />
              <Field id="nlEmail" type="email" label={j.email} error={newsErr["nlEmail"]} autoComplete="email" />
              <button type="submit" className="bg-accent px-6 py-3 font-display text-2xl tracking-wider text-accent-foreground hover:bg-primary hover:text-primary-foreground">{j.subscribe}</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
