# NordShuffle

Build the first draft of NORDSHUFFLE (nordshuffle.com): a showcase website presenting Norwegian blues/roots bands to festival and club organizers in Poland, the Baltics (Estonia, Latvia, Lithuania) and German-speaking countries.

CONCEPT
Nordshuffle is run by Kjell Mersland, a Norwegian living in Gąbin, Poland. He scouts gig opportunities and connects bands with organizers. It is NOT a booking agency: organizers contact the bands DIRECTLY. First band is a blues band from Kristiansand, Norway; its name is not known yet, so use a clearly marked placeholder 'Band Name (placeholder)' with placeholder data everywhere. Build it so more bands can be added easily from a single data file (src/data/bands.ts) with per-language fields.

DESIGN
Cool, raw, gritty. Dark palette (near-black, warm charcoal, with a rusty red / amber accent and off-white text). Film grain / noise overlay, subtle scratches, halftone/photocopy textures, big bold condensed display type (e.g. Bebas Neue / Anton / Oswald-style) paired with a readable sans or slab for body. Juke-joint, blues, roots mood with a Nordic edge. Include a subtle 'shuffle rhythm' motif (the long-short triplet swing pattern, e.g. as a divider, equalizer-like bars or animated dots). Mobile-first, fast, accessible contrast, no heavy libraries. Use placeholder images (dark grainy gradients/stock-style placeholders) clearly marked as placeholders. Logo: text wordmark NORDSHUFFLE.

LANGUAGES AND ROUTING
English at the root / (default). Other languages under prefixes: /pl (Polish), /et (Estonian), /lv (Latvian), /lt (Lithuanian), /de (German). All routes exist in each language, e.g. /pl/bands, /de/bands/band-name-placeholder, /about, /join etc. Include a language switcher in the header that keeps the user on the same page in the new language. Add proper <link rel="alternate" hreflang="..."> tags (en, pl, et, lv, lt, de, plus x-default pointing to English root), <html lang> per language, and per-page title/meta description/og tags in each language. Write REAL translated UI text for all 6 languages (navigation, buttons, labels, section headings, form labels, filter labels, footer, etc.), natural-sounding. Placeholder band content (bio, quotes) may stay English in all languages, with a small visible note such as 'Band content placeholder – translation coming'. Keep all strings in per-language dictionary files.

PAGES
1. Home: big hero (tagline along the lines of 'Norwegian blues & roots, straight to your stage' + short sub text + CTA to bands), a 'What is Nordshuffle' section (Norwegian blues/roots bands made available to organizers in Poland, the Baltics and German-speaking countries; Kjell scouts and connects; organizers talk directly with the bands), featured bands (cards), 'For organizers' section (3 simple steps: browse bands, watch/listen, contact the band directly), and a final CTA (for organizers: browse bands; for bands: join).
2. Bands overview: grid of band cards with working client-side filters: genre (e.g. Blues, Delta/Country blues, Blues rock, Roots, Soul/R&B, Americana), lineup size (solo/duo, trio, 4-5 members, 6+), and availability window (e.g. by month or season windows for 2027, matching the band's tour availability). Show empty state when nothing matches. Include 2 more clearly-marked placeholder cards (e.g. 'Your band here' / 'Coming soon') OR just the one real placeholder band plus a 'More bands coming' card.
3. Band profile page template (rich, driven by band data): hero with band name, genre tags, home town (Kristiansand, Norway); short bio + long bio (expandable); photo gallery with hi-res placeholder photos, landscape and portrait, one marked live shot, with photographer credit captions and a lightbox; YouTube embeds for audio and video (LIVE VIDEOS FIRST, then studio/audio), using privacy-friendly youtube-nocookie.com lazy-loaded embeds with placeholder video IDs clearly marked as placeholders. ABSOLUTELY NO SPOTIFY anywhere (no embeds, links or mentions) - only YouTube. Fact box: members (count + roles), genre, set length (e.g. 2 x 60 min), stage needs (summary). Tech rider / stage plot PDF download button (placeholder file link). Press kit (EPK) download buttons PER LANGUAGE (EN, PL, ET, LV, LT, DE; placeholder files). Press quotes / references section (placeholder quotes, festivals played, awards - clearly marked placeholder). Tour availability calendar: visual calendar or month-strip for 2027 showing windows when the band can come to Poland/Baltics/DACH, highlighted in accent color. A prominent 'Contact band' button linking DIRECTLY to the band (mailto: placeholder address band@example.com plus a website link field), with a prefilled subject/body mentioning 'I found you via Nordshuffle' (translated per language). A short note that organizers deal directly with the band. A sticky mobile contact button is nice.
4. About: 'About Kjell / Nordshuffle' with placeholder text (who Kjell is: Norwegian living in Gąbin, Poland, loves blues, scouts opportunities and connects bands with organizers; why Nordshuffle). NO photo of him for now - use a tasteful placeholder graphic/initials block.
5. Join / Contact: a page for bands who want to join Nordshuffle (short form: band name, contact person, email, link to YouTube/website, short message) plus a newsletter / 'new bands' signup with name + email ONLY. For this first draft do NOT set up a database or any backend, and do not enable paid features: make the forms front-end only with client-side validation, a friendly success message and a clearly marked TODO in the code (and a short visible-in-code note) that submission storage/email is to be connected later. 

IMPORTANT RESTRICTIONS
- NO prices, fees or rates anywhere on the public site.
- No Spotify anywhere.
- Do not add analytics, cookies banners requiring services, auth, payments or external paid services.
- Add a simple footer with language links, contact link and a short line that Nordshuffle connects bands and organizers and does not act as a booking agent.
- Do not publish the site or configure any custom domain; this is a draft in preview only.
- Keep performance in mind: lazy-load images and embeds, minimal JS.

When finished, briefly summarize what you built and list any open items or assumptions.

## Development

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev        # local dev server
bun run build      # production build
bun run test       # unit tests
```

## Deployment

The site runs on Cloudflare Workers (`wrangler.jsonc`). Pushes to `main` deploy automatically via Cloudflare Workers Builds. To deploy manually:

```sh
bun run deploy     # vite build && wrangler deploy
bun run cf-typegen # regenerate Worker types
```

## Admin (`/admin`)

A hidden admin for outreach to organizers. It is not linked from the site, not in any sitemap, and is served with `noindex`. Code: `src/admin/`, tests: `src/test/admin/`.

- **Database:** Cloudflare D1, binding `DB`, name `nordshuffle-db` (`wrangler.jsonc`). Wrangler creates it on deploy when it does not exist. Tables (`migrations/0001_init.sql`) and the 53 seeded organizers (`seed/seed.sql`, built from `seed/organizers.csv` by `node scripts/build-seed.mjs`) are applied automatically on the first request to `/admin`.
  - Manual fallback: in the Cloudflare dashboard, go to Storage & Databases → D1 → Create, and enter the name `nordshuffle-db`.
- **Contact list:** `/admin/kontakter` is the internal overview of pure concert organizers (clubs and festivals that book and run concerts), grouped as Poland, Baltics, DACH and Czechia/Slovakia, with email, alternative email, website and Facebook. The list itself is `seed/contact-list.csv`; «Vis hele registeret» shows every organizer, and the «Med i kontaktlisten» checkbox on an organizer adds or removes it. Older imports live in `seed/verified-contacts.csv` and `seed/cz-sk-contacts.csv`. Run `node scripts/build-seed.mjs` after editing any of them.
  - After editing that file, run `node scripts/build-seed.mjs` to regenerate `seed/contacts.sql`.
  - `seed/contacts.sql` is applied once by schema version 2. It updates contact details and adds missing organizers, and never touches status, history or comments.
- **Login:** one admin user, no registration. Set two secrets in Cloudflare (Workers & Pages → nordshuffle → Settings → Variables and Secrets → Add → Type *Secret*), then press Deploy:
  - `ADMIN_EMAIL`: the admin email address.
  - `ADMIN_PASSWORD`: the admin password.
  - Log in at `/admin/login`. The password is compared by SHA-256 hashes in constant time and is never stored in D1, cookies or logs. Changing `ADMIN_PASSWORD` logs out every session.
  - Optional secret: `SESSION_SECRET`.
- **Email:** copy mode by default (preview, then copy or open in a mail client; nothing is sent by the server).
  - Add one secret to send from the server instead: `RESEND_API_KEY` (Resend) or `SMTP_PASSWORD` (Migadu SMTP, with `SMTP_USER` defaulting to the sender address).
  - Set the sender in Innstillinger.
- **Rules (enforced server-side and tested):**
  - The first contact is always a permission request.
  - At most 15 emails per day.
  - A 30-day pause per organizer and per email address.
  - At most one follow-up, sent after 10 days or more.
  - Unsubscribed or "no" organizers are never contacted, even after they are deleted and re-imported.
