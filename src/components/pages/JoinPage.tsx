import { useState, type FormEvent } from "react";
import { t, type Dict, type Lang } from "@/i18n";
import { BAND_FORM } from "./band-form-no";
import { LLink } from "@/components/site/LLink";

// Bandskjemaet sendes til /api/band-innsending (lagres i D1 og vises i /admin/innsendinger).
// Nyhetsbrevet er fortsatt bare front-end.
import { EMAIL_RE, isUrl, validateBand, type Errors } from "@/lib/band-submission";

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

/** Skalerer bildet ned til maks 1600 px (JPEG) før sending, så det får plass i databasen. Null hvis det ikke går. */
async function shrinkImage(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    for (const q of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= 1_300_000) return blob;
    }
    return null;
  } catch {
    return null;
  }
}

export function JoinPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const j = d.join;
  const F = BAND_FORM;
  const [bandErr, setBandErr] = useState<Errors>({});
  const [bandOk, setBandOk] = useState(false);
  const [members, setMembers] = useState(3);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [newsErr, setNewsErr] = useState<Errors>({});
  const [newsOk, setNewsOk] = useState(false);

  const onBand = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (sending) return;
    const form = ev.currentTarget;
    const fd = new FormData(form);
    const e = validateBand(fd);
    setBandErr(e);
    setSendErr("");
    const first = Object.keys(e)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setSending(true);
    try {
      const file = fd.get("photoFile");
      if (file instanceof File && file.size > 0) {
        const small = await shrinkImage(file);
        if (small) fd.set("photoFile", small, "bilde.jpg");
      }
      const res = await fetch("/api/band-innsending", { method: "POST", body: fd, headers: { Accept: "application/json" } });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: Errors };
      if (res.ok && data.ok) {
        setBandOk(true);
        return;
      }
      if (data.errors && Object.keys(data.errors).length) {
        setBandErr(data.errors);
        const key = Object.keys(data.errors)[0] ?? "";
        if (key === "_form") setSendErr(data.errors["_form"] ?? F.errors.send);
        else document.getElementById(key)?.focus();
      } else setSendErr(res.status === 429 ? F.errors.tooMany : F.errors.send);
    } catch {
      setSendErr(F.errors.send);
    } finally {
      setSending(false);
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
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              {sendErr && <p role="alert" className="border-l-4 border-destructive bg-background p-4 text-sm">{sendErr}</p>}
              <button type="submit" disabled={sending} aria-busy={sending} className="bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-60">{sending ? F.sending : F.submit}</button>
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
