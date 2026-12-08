// Skjema for interesserte klubber og festivaler (/join, alle språk). Sendes til /api/arrangor og vises i
// /admin/henvendelser, der Kjell tar kontakt selv.
import { useState, type FormEvent } from "react";
import { t, type Lang } from "@/i18n";
import { LEAD_COUNTRIES, type LeadErrors, validateLead } from "@/lib/organizer-lead";
import { Field } from "./FormField";

export function OrganizerForm({ lang }: { lang: Lang }) {
  const d = t(lang);
  const j = d.join;
  const o = j.org;
  const [errors, setErrors] = useState<LeadErrors>({});
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [ok, setOk] = useState(false);

  const msg = (k: string): string | undefined => {
    const code = errors[k];
    if (!code) return undefined;
    return code === "tooLong" ? o.errors.tooLong : j.errors[code];
  };

  const onSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (sending) return;
    const fd = new FormData(ev.currentTarget);
    const e = validateLead(fd);
    setErrors(e);
    setSendErr("");
    const first = Object.keys(e)[0];
    if (first) {
      document.getElementById(first === "type" ? "type-club" : first)?.focus();
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/arrangor", { method: "POST", body: fd, headers: { Accept: "application/json" } });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: LeadErrors };
      if (res.ok && data.ok) setOk(true);
      else if (data.errors && Object.keys(data.errors).length) setErrors(data.errors);
      else setSendErr(res.status === 429 ? o.errors.tooMany : o.errors.send);
    } catch {
      setSendErr(o.errors.send);
    } finally {
      setSending(false);
    }
  };

  const label = "text-xs font-bold uppercase tracking-widest text-muted-foreground";
  const select =
    "mt-1 w-full border bg-background px-3 py-2.5 text-foreground outline-hidden focus:border-accent " +
    (errors["country"] ? "border-destructive" : "border-input");

  return (
    <section id="organizers" className="scroll-mt-24 border-2 border-foreground bg-card p-6 md:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{o.kicker}</p>
      <h2 className="mt-1 text-4xl uppercase md:text-5xl">{o.title}</h2>
      <p className="mb-6 mt-2 max-w-2xl text-foreground/85">{o.intro}</p>
      {ok ? (
        <p role="status" className="border-l-4 border-accent bg-background p-4 text-lg">{o.success}</p>
      ) : (
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <input type="hidden" name="lang" value={lang} />
          <Field id="orgName" label={o.orgName} error={msg("orgName")} autoComplete="organization" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="city" label={o.city} error={msg("city")} autoComplete="address-level2" />
            <div>
              <label htmlFor="country" className={label}>{o.country}</label>
              <select id="country" name="country" defaultValue="" className={select} aria-invalid={!!errors["country"]} aria-describedby={errors["country"] ? "country-err" : undefined}>
                <option value="" disabled>{o.countryPick}</option>
                {LEAD_COUNTRIES.map((c) => <option key={c} value={c}>{c === "OTHER" ? o.countryOther : d.countries[c]}</option>)}
              </select>
              {errors["country"] && <p id="country-err" className="mt-1 text-sm text-destructive">{msg("country")}</p>}
            </div>
          </div>
          <fieldset aria-describedby={errors["type"] ? "type-err" : undefined}>
            <legend className={label}>{o.type}</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {(["club", "festival"] as const).map((v) => (
                <label key={v} className="flex cursor-pointer items-center gap-2 border border-input bg-background px-4 py-2.5 has-[:checked]:border-accent has-[:checked]:text-accent">
                  <input id={`type-${v}`} type="radio" name="type" value={v} className="size-4 accent-[var(--accent)]" />
                  {v === "club" ? o.club : o.festival}
                </label>
              ))}
            </div>
            {errors["type"] && <p id="type-err" className="mt-1 text-sm text-destructive">{msg("type")}</p>}
          </fieldset>
          <Field id="web" type="text" inputMode="url" label={o.web} hint={o.webHint} error={msg("web")} placeholder="https://" autoComplete="url" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="email" type="email" label={o.email} error={msg("email")} autoComplete="email" />
            <Field id="contactName" label={o.contactName} optional={o.optional} error={msg("contactName")} autoComplete="name" />
          </div>
          <Field id="message" textarea rows={5} label={o.message} hint={o.messageHint} optional={o.optional} error={msg("message")} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          {sendErr && <p role="alert" className="border-l-4 border-destructive bg-background p-4 text-sm">{sendErr}</p>}
          <button type="submit" disabled={sending} aria-busy={sending} className="bg-primary px-6 py-3 font-display text-2xl tracking-wider text-primary-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-60">
            {sending ? o.sending : o.submit}
          </button>
        </form>
      )}
    </section>
  );
}
