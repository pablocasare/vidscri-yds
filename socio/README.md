# socio. — "¿qué tipo de emprendedor eres?"

A quiz funnel for Spanish entrepreneurs, built from the same funnel mechanics as the Ascent quiz, with its own brand, copy, types and design. Spain is first, and Spanish-speaking countries are added by dropping in one file each.

## Run it

```bash
cd socio
node server.js        # http://localhost:3000   (Node 18+, no npm install needed)
```

## The funnel

1. **Intro**: a dot map of Spain (cities light up with real member counts once you have them), a hook headline and a "descubrir mi tipo" button.
2. **Part 1**: 10 questions with auto-advance and a progress bar. Questions 1 and 9 collect industry and monthly revenue, which are useful for qualifying leads.
3. **Bridge**: "¿quieres un match más afinado?" offers 5 optional deeper questions (gut/data, ideas/systems, steady/bold, depth/people).
4. **City** picker with autocomplete (Spanish cities plus aliases like *bcn*, *donosti*, *tenerife*).
5. **Email gate** with name, email and a GDPR consent checkbox, plus a honeypot field against bots.
6. **Story**: Instagram-style slides that auto-advance (your type, your city, people like you, then the CTA).
7. **Result page**: your type, your story, what you need, your blind spot, trait meters, your ideal partner type, "crear mi perfil gratis", and a share button that makes a 1080×1920 story PNG.

8. **The network (`/red.html`)**: this is the point of the whole thing. See below.

There's also a "saltar el test" path that skips straight to signup, and a banner that tells Instagram/TikTok in-app browser users to open the page in Safari/Chrome.

## The network: matches and intros (Hinge-style)

1. "crear mi perfil gratis" emails a **login link** (no passwords). Opening it verifies the email and signs the person in for 60 days.
2. **Profile**: up to 3 photos, "lo que estoy construyendo", up to 3 prompts ("mi mayor fracaso me enseñó…", "un café conmigo merece la pena si…"), what they're looking for (co-founder, clients, investment, a mentor…), and private contact details (WhatsApp, Instagram, LinkedIn). There's an edit/preview toggle like Hinge.
3. **Descubrir**: one profile at a time, with photos and prompt cards interleaved, a row of basics (type, city, industry, years), and a "por qué os encaja" card. Tap ♥ on a specific photo or answer to send a request with an optional comment, or ✕ to skip (skipped people come back after 30 days). The order is by fit score:
   - compatible type (e.g. pionero + arquitecto) or same type
   - same city, or within 80 km
   - same industry
   - similar stage (revenue band and years building)
   - goals that fit together (investment ↔ investing, mentor ↔ mentoring, co-founder ↔ co-founder…)
4. **Te quieren conocer**: a grid of people who sent you a request, showing what they liked and their comment. Open one to see their full profile, then ✕ or "conectar". If two people both send a request, they connect automatically. Max 5 requests per day.
5. **Conexiones**: once connected, both see each other's email, WhatsApp, Instagram and LinkedIn. New connections get a dot. Members can block people, hide their profile or delete their account (photos are deleted too).

Matching rules live in `lib/match.js`, data in `data/db.json` and photos in `data/photos/` (a JSON file; move to Postgres/Supabase once you're past a few thousand members).

### Email
Set `RESEND_API_KEY` (resend.com, free tier is fine) and `MAIL_FROM`, plus `BASE_URL=https://yourdomain`. Without a key the server runs in dev mode: nothing is emailed and the login link appears on screen instead, which is fine for testing but not for launch.

### Testing with example members
```bash
node seed.js              # adds 40 example members (labelled "ejemplo")
DEMO=1 node server.js     # example members only show up with DEMO=1
node seed.js --borrar     # removes them
```
Don't launch with example members visible: people would be requesting intros to profiles that don't exist.

## The 6 types

| key | name | pairs with |
|---|---|---|
| sigiloso | el sigiloso (quiet builder) | anfitrión |
| anfitrion | el anfitrión (connector, sobremesa deals) | sigiloso |
| arquitecto | el arquitecto (systems/operator) | pionero |
| pionero | el pionero (visionary) | arquitecto |
| imparable | el imparable (climber) | anfitrión |
| excepcion | la excepción (rare: very consistent and bold answers) | arquitecto |

The type with the most votes across the 8 personality questions wins. You get **la excepción** if 7 of the 8 answers point to the same type, or 6 of 8 plus "bold" answers in the deep section.

## Before launch: edit `index.html` → `SOCIO_CONFIG`

- `siteUrl`: your domain (it's printed on the share card)
- `handle`: your Instagram @
- `joinUrl`: leave empty to use the built-in network. Set it only if you'd rather send people somewhere else (Stripe link, Typeform…).
- Add your Meta Pixel / TikTok pixel / GTM snippet to `<head>`. The app already fires `Lead`, `CompleteRegistration` and custom `socio_*` events (start, q1…q15, city, share).
- Fill in `privacidad.html` / `terminos.html`. They're templates and need your company details and a legal check (RGPD/LOPDGDD).

## Data

- Every quiz result is appended to `data/leads.jsonl` and creates a member in `data/db.json`. Export members as CSV with `ADMIN_KEY=secret node server.js`, then open `/api/leads.csv?key=secret`.
- Every counter in the app ("X personas ya lo han hecho", "% of founders are…", city counts) comes **only** from real data and stays hidden until there's enough of it (20 starts, 25 members, 50 completed quizzes). Nothing is faked.
- With `api: ""` the app runs as static files (Netlify/Vercel/GitHub Pages) and keeps leads only in the visitor's browser. Use the server, or swap in your own endpoint, for real use.

## Adding a country (LatAm)

Copy `locales/es.js` to `locales/mx.js` (or `ar`, `co`, `cl`…), then change:
- `country`, `countryName`, `currency`, `tagline`
- the city list, aliases and the `map` outline/bounds for that country
- vocabulary: *ustedes* instead of *vosotros*, MXN/ARS/COP revenue bands, local slang (*chamba*, *lana*, *guita*…), and "hostelería" to "restaurantes"

Then open `/?pais=mx`. Stats are split by country automatically.
