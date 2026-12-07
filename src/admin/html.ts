// Minimal HTML-mal med automatisk escaping. Alt som settes inn, escapes, unntatt verdier fra html`` eller raw().

export class Html {
  constructor(readonly s: string) {}
  toString(): string {
    return this.s;
  }
}

const ESC: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
export const esc = (v: unknown): string => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c] ?? c);

function part(v: unknown): string {
  if (v instanceof Html) return v.s;
  if (Array.isArray(v)) return v.map(part).join("");
  if (v === null || v === undefined || v === false) return "";
  return esc(v);
}

export function html(strings: TemplateStringsArray, ...values: unknown[]): Html {
  let out = strings[0] ?? "";
  values.forEach((v, i) => {
    out += part(v) + (strings[i + 1] ?? "");
  });
  return new Html(out);
}

export const raw = (s: string): Html => new Html(s);

export function options(items: Record<string, string>, selected: string, empty?: string): Html {
  const opts = Object.entries(items).map(
    ([k, label]) =>
      html`<option value="${k}" ${k === selected ? raw("selected") : ""}>${label}</option>`,
  );
  return html`${empty !== undefined ? html`<option value="">${empty}</option>` : ""}${opts}`;
}
