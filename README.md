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
5. Join / Contact: a page for bands who want to join Nordshuffle (short form: band name, contact person, email, link to YouTube/website, short message) plus a newsletter / 'new bands' signup with name + email ONLY. For this first draft do NOT set up a database, Lovable Cloud or any backend, and do not enable paid features: make the forms front-end only with client-side validation, a friendly success message and a clearly marked TODO in the code (and a short visible-in-code note) that submission storage/email is to be connected later. 

IMPORTANT RESTRICTIONS
- NO prices, fees or rates anywhere on the public site.
- No Spotify anywhere.
- Do not add analytics, cookies banners requiring services, auth, payments or external paid services.
- Add a simple footer with language links, contact link and a short line that Nordshuffle connects bands and organizers and does not act as a booking agent.
- Do not publish the site or configure any custom domain; this is a draft in preview only.
- Keep performance in mind: lazy-load images and embeds, minimal JS.

When finished, briefly summarize what you built and list any open items or assumptions.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nordshuffle.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/77446a83-1d0e-4e65-b13c-18b86bf94159).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
