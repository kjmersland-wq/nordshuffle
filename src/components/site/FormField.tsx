// Felles skjemafelt for /join (bandskjema, arrangørskjema og nyhetsbrev).
export function Field({ id, label, error, textarea, rows = 4, hint, optional, className, ...rest }: { id: string; label: string; error?: string | undefined; textarea?: boolean; rows?: number; hint?: string; optional?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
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
