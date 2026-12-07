// Sending av e-post. Hvilken metode brukes, avgjøres av hvilken secret som er satt (se config.ts):
//
// - copy (standard): ingenting sendes fra serveren. Du kopierer emne og tekst, sender selv
//   fra din egen e-post og trykker «Registrer som sendt». Sperrene gjelder likevel.
// - resend:  RESEND_API_KEY er satt → Resend sitt HTTP-API.
// - smtp:    SMTP_PASSWORD er satt → Migadu SMTP (smtp.migadu.com:465, TLS) fra kjell@nordshuffle.com,
//            via Cloudflare sitt connect()-API. Feiler SMTP og RESEND_API_KEY også er satt, brukes Resend.
//
// Alle e-poster er ren tekst, uten vedlegg, med List-Unsubscribe-header (mailto).
import type { Settings } from "./config";

export interface SendResult {
  provider: string;
  status: "sent" | "failed";
  error: string;
}

const enc = new TextEncoder();
const oneLine = (s: string): string => s.replace(/[\r\n]+/g, " ").trim();

function b64utf8(s: string): string {
  let bin = "";
  for (const b of enc.encode(s)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function encodeWord(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64utf8(s)}?=`;
}

export function buildMime(s: Settings, to: string, subject: string, body: string): string {
  const domain = s.mailFrom.split("@")[1] ?? "nordshuffle.com";
  const id = crypto.randomUUID();
  const b64 = b64utf8(body.replace(/\r?\n/g, "\r\n")).replace(/.{1,76}/g, "$&\r\n");
  return [
    `From: ${encodeWord(s.mailFromName)} <${s.mailFrom}>`,
    `To: <${oneLine(to)}>`,
    `Subject: ${encodeWord(oneLine(subject))}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${id}@${domain}>`,
    `Reply-To: ${s.mailFrom}`,
    `List-Unsubscribe: <mailto:${s.mailFrom}?subject=unsubscribe>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64,
  ].join("\r\n");
}

async function sendResend(s: Settings, to: string, subject: string, body: string): Promise<void> {
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${s.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `${s.mailFromName} <${s.mailFrom}>`,
      to: [to],
      subject,
      text: body,
      reply_to: s.mailFrom,
      headers: { "List-Unsubscribe": `<mailto:${s.mailFrom}?subject=unsubscribe>` },
    }),
  });
  if (!resp.ok) throw new Error(`Resend ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
}

interface Sock {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  close(): Promise<void>;
  startTls(): Sock;
}

async function sendSmtp(s: Settings, to: string, mime: string): Promise<void> {
  const mod = (await import("cloudflare:sockets")) as unknown as {
    connect(addr: { hostname: string; port: number }, opts: { secureTransport: string }): Sock;
  };
  const implicitTls = s.smtpPort === 465;
  let socket = mod.connect(
    { hostname: s.smtpHost, port: s.smtpPort },
    { secureTransport: implicitTls ? "on" : "starttls" },
  );
  let reader = socket.readable.getReader();
  let writer = socket.writable.getWriter();
  const dec = new TextDecoder();
  let buf = "";

  async function reply(): Promise<{ code: number; text: string }> {
    for (;;) {
      const lines = buf.split("\r\n");
      for (let i = 0; i < lines.length - 1; i++) {
        const l = lines[i] ?? "";
        if (/^\d{3} /.test(l)) {
          buf = lines.slice(i + 1).join("\r\n");
          return { code: Number(l.slice(0, 3)), text: lines.slice(0, i + 1).join(" | ") };
        }
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("SMTP-tilkoblingen ble lukket");
      buf += dec.decode(value, { stream: true });
    }
  }
  async function cmd(line: string | null, expect: number, label = line ?? "hilsen"): Promise<void> {
    if (line !== null) await writer.write(enc.encode(line + "\r\n"));
    const r = await reply();
    if (r.code !== expect) throw new Error(`${label.split(" ")[0]}: ${r.text}`);
  }

  const work = (async () => {
    await cmd(null, 220);
    await cmd("EHLO nordshuffle.com", 250);
    if (!implicitTls) {
      await cmd("STARTTLS", 220);
      reader.releaseLock();
      writer.releaseLock();
      socket = socket.startTls();
      reader = socket.readable.getReader();
      writer = socket.writable.getWriter();
      await cmd("EHLO nordshuffle.com", 250);
    }
    await cmd(
      "AUTH PLAIN " + b64utf8(`\0${s.smtpUser || s.mailFrom}\0${s.smtpPassword}`),
      235,
      "AUTH",
    );
    await cmd(`MAIL FROM:<${s.mailFrom}>`, 250);
    await cmd(`RCPT TO:<${oneLine(to)}>`, 250);
    await cmd("DATA", 354);
    await cmd(mime + "\r\n.", 250, "DATA-innhold");
    await writer.write(enc.encode("QUIT\r\n")).catch(() => undefined);
  })();
  const timeout = new Promise<never>((_, rej) =>
    setTimeout(() => rej(new Error("tidsavbrudd (20 s)")), 20_000),
  );
  try {
    await Promise.race([work, timeout]);
  } finally {
    await socket.close().catch(() => undefined);
  }
}

export async function send(
  s: Settings,
  to: string,
  subject: string,
  body: string,
): Promise<SendResult> {
  if (s.provider === "copy")
    return { provider: "copy", status: "failed", error: "E-post er ikke koblet til." };
  if (s.provider === "resend") {
    if (!s.resendApiKey)
      return { provider: "resend", status: "failed", error: "RESEND_API_KEY er ikke satt." };
    try {
      await sendResend(s, to, subject, body);
      return { provider: "resend", status: "sent", error: "" };
    } catch (e) {
      return { provider: "resend", status: "failed", error: String((e as Error).message ?? e) };
    }
  }
  if (!s.smtpPassword)
    return { provider: "smtp", status: "failed", error: "SMTP_PASSWORD er ikke satt." };
  try {
    await sendSmtp(s, to, buildMime(s, to, subject, body));
    return { provider: "smtp", status: "sent", error: "" };
  } catch (e) {
    const err = `SMTP feilet: ${String((e as Error).message ?? e)}`;
    if (!s.resendApiKey) return { provider: "smtp", status: "failed", error: err };
    try {
      await sendResend(s, to, subject, body);
      return { provider: "resend", status: "sent", error: err + " (sendt via Resend i stedet)" };
    } catch (e2) {
      return {
        provider: "resend",
        status: "failed",
        error: `${err}; Resend feilet: ${String(e2)}`,
      };
    }
  }
}
