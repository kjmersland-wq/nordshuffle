import { useState, type FormEvent } from "react";
import { t, type Dict, type Lang } from "@/i18n";

/*
 * NOTE (draft): these forms are FRONT-END ONLY. Nothing is stored or emailed yet.
 * TODO: connect submission storage / email delivery (band applications + newsletter signups).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isUrl = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };

type Errors = Record<string, string>;

function Field({ id, label, error, textarea, ...rest }: { id: string; label: string; error?: string | undefined; textarea?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const cls = "mt-1 w-full border bg-background px-3 py-2.5 text-foreground outline-hidden focus:border-accent " + (error ? "border-destructive" : "border-input");
  const desc = error ? `${id}-err` : undefined;
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</label>
      {textarea ? (
        <textarea id={id} name={id} rows={4} className={cls} aria-invalid={!!error} aria-describedby={desc} defaultValue={rest.defaultValue as string | undefined} />
      ) : (
        <input id={id} name={id} className={cls} aria-invalid={!!error} aria-describedby={desc} {...rest} />
      )}
      {error && <p id={desc} className="mt-1 text-sm text-destructive">{error}</p>}
    </div>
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

export function JoinPage({ lang }: { lang: Lang }) {
  const d = t(lang);
  const j = d.join;
  const [bandErr, setBandErr] = useState<Errors>({});
  const [bandOk, setBandOk] = useState(false);
  const [newsErr, setNewsErr] = useState<Errors>({});
  const [newsOk, setNewsOk] = useState(false);

  const onBand = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const e = validate(fd, d, [
      { name: "bandName", required: true },
      { name: "contactPerson", required: true },
      { name: "email", required: true, kind: "email" },
      { name: "link", required: true, kind: "url" },
      { name: "message" },
    ]);
    setBandErr(e);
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
        <section className="border border-border bg-card p-6 md:p-8">
          <h2 className="mb-6 text-4xl uppercase">{j.formTitle}</h2>
          {bandOk ? (
            <p role="status" className="border-l-4 border-accent bg-background p-4 text-lg">{j.success}</p>
          ) : (
            <form noValidate onSubmit={onBand} className="space-y-4">
              <Field id="bandName" label={j.bandName} error={bandErr["bandName"]} autoComplete="organization" />
              <Field id="contactPerson" label={j.contactPerson} error={bandErr["contactPerson"]} autoComplete="name" />
              <Field id="email" type="email" label={j.email} error={bandErr["email"]} autoComplete="email" />
              <Field id="link" type="url" label={j.link} error={bandErr["link"]} placeholder="https://" />
              <Field id="message" textarea label={j.message} error={bandErr["message"]} />
              <button type="submit" className="bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground">{j.submit}</button>
            </form>
          )}
        </section>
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
