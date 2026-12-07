import { useState } from "react";
import { Check, Copy, Facebook, Linkedin, Mail, MessageCircle, Send } from "lucide-react";
import { SITE_URL, localePath, t, type Lang } from "@/i18n";

/** Plain share links, no SDKs or tracking. Shares the canonical URL of the page in the current language. */
export function shareLinks(url: string, title: string) {
  const u = encodeURIComponent(url);
  const tt = encodeURIComponent(title);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://x.com/intent/post?url=${u}&text=${tt}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    // Messenger has no plain web share URL without a Facebook app id; this opens the Messenger app on phones.
    messenger: `fb-messenger://share/?link=${u}`,
    email: `mailto:?subject=${tt}&body=${encodeURIComponent(`${title}\n\n${url}`)}`,
  };
}

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-7.5 8.6L23 22h-6.8l-5.3-6.9L4.8 22H1.7l8-9.2L1 2h7l4.8 6.3L18.9 2Zm-1.2 18h1.9L7.4 3.9h-2L17.7 20Z" /></svg>
);

export function ShareButtons({ lang, path, title, className = "" }: { lang: Lang; path: string; title: string; className?: string }) {
  const s = t(lang).share;
  const url = SITE_URL + localePath(lang, path);
  const links = shareLinks(url, title);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  const items = [
    { k: "facebook", label: s.facebook, icon: <Facebook className="h-4 w-4" aria-hidden="true" /> },
    { k: "x", label: s.x, icon: <XIcon /> },
    { k: "linkedin", label: s.linkedin, icon: <Linkedin className="h-4 w-4" aria-hidden="true" /> },
    { k: "whatsapp", label: s.whatsapp, icon: <MessageCircle className="h-4 w-4" aria-hidden="true" /> },
    { k: "messenger", label: s.messenger, icon: <Send className="h-4 w-4" aria-hidden="true" /> },
    { k: "email", label: s.email, icon: <Mail className="h-4 w-4" aria-hidden="true" /> },
  ] as const;
  const btn = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border-2 border-foreground px-3 text-xs font-bold uppercase tracking-widest transition-colors hover:bg-foreground hover:text-background";
  return (
    <div className={className}>
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-accent">{s.title}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.k}>
            <a href={links[i.k]} {...(i.k === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })} aria-label={`${s.on} ${i.label}`} className={btn}>
              {i.icon}<span className="max-sm:sr-only">{i.label}</span>
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={copy} className={btn} aria-label={s.copy}>
            {copied ? <Check className="h-4 w-4 text-accent" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? s.copied : s.copy}</span>
          </button>
        </li>
      </ul>
      <p className="sr-only" aria-live="polite">{copied ? s.copied : ""}</p>
    </div>
  );
}
