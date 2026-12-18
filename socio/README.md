# socio. — "¿qué tipo de emprendedor eres?"

A quiz funnel for Spanish entrepreneurs, built from the same funnel mechanics as the Ascent quiz, with its own brand, copy, types and design. Spain is first, and Spanish-speaking countries are added by dropping in one file each.

## Run it

```bash
cd socio
node server.js        # http://localhost:3000   (Node 18+, no npm install needed)
```

## Deploy on Netlify (the launch setup)

The full app runs on Netlify without a server. `netlify/functions/api.mjs` answers `/api/*` and `/foto/*`, and Netlify Blobs stores members, sessions, invitations and photos. A sign-up that cannot be saved is kept as a backup and listed as "pendiente" in `leads.csv`; it is deleted when the person signs up again successfully or deletes their account. Data survives every deploy. Step by step instructions, environment variables, credit estimates and the domain setup are in **[DESPLIEGUE-NETLIFY.md](DESPLIEGUE-NETLIFY.md)**:

```bash
npm install
npx netlify-cli link --id <site id>
npx netlify-cli deploy --build --prod
```

The routes live in `lib/app.js`, which `server.js` (local, JSON file) and the Netlify function share, so both behave the same. `npm test` runs the Netlify version locally: the bundled function, Netlify's local Blobs server and a stubbed Resend. It covers sign-up, the emailed login link, la mesa, invitations, the tarjetero, blocking, `leads.csv` and account deletion, including that no trace of a deleted person is left in Blobs.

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

## The network: la mesa, invitaciones, tarjetero

The idea: every morning you get a seat at a table with a few entrepreneurs picked for you. People are business cards, not swipes. You don't "like" anyone; you invite them to a coffee, a 20-minute call or lunch. Their contact details are printed on the back of their card, and you only see the back once they say yes.

1. "crear mi perfil gratis" emails a **login link** (no passwords). Opening it verifies the email and signs the person in for 60 days.
2. **Mi tarjeta**: you design your own card, with a live preview on top. It has a photo (or your type's dot emblem), "lo que estoy construyendo", up to 3 answers ("un café conmigo merece la pena si…"), what you're looking for (co-founder, clients, investment, a mentor…) and *el dorso*: the private contacts (WhatsApp, Instagram, LinkedIn).
3. **La mesa**: a round table drawn with the day's date and up to 6 seats, refreshed every morning (Madrid time). Tap a seat to open that person's card, plus a place card, *por qué os sentamos juntos*. Then choose "invitar" or "otro día" (skipped people come back after 30 days). Seats are picked by fit score, and real members are always seated before example profiles:
   - compatible type (e.g. pionero + arquitecto) or same type
   - same city, or within 80 km
   - same industry
   - similar stage (revenue band and years building)
   - goals that fit together (investment ↔ investing, mentor ↔ mentoring, co-founder ↔ co-founder…)
4. **Invitar**: choose a format (un café, una llamada de 20 min, comer juntos) and add an optional note. Max 5 invitations per day.
5. **Invitaciones**: received invitations show up as tickets, with a stub in the sender's colour that shows the format. Ticket options are "ver tarjeta", "ahora no" and "aceptar". If two people invite each other, they connect automatically.
6. **Tarjetero**: the card holder. It stacks the cards of everyone you've connected with. Open one and it flips over to show the back: email, WhatsApp, Instagram, LinkedIn. Members can block people, hide their card or delete their account (photos are deleted too).

Matching rules live in `lib/match.js`, data in `data/db.json` and photos in `data/photos/` (set `SOCIO_DATA=/path` to keep them elsewhere, e.g. a mounted disk) (a JSON file; move to Postgres/Supabase once you're past a few thousand members).

### Email
Set `RESEND_API_KEY` (resend.com, free tier is fine) and `MAIL_FROM` (a sender on a domain verified in Resend), plus `BASE_URL=https://yourdomain`. Without them nothing is emailed and the page says "no se pudo enviar el email". If sending fails, the page says so too. The login link is shown on screen **only** for local testing: `server.js` without `BASE_URL`, opened as localhost from the same machine. On Netlify it is never returned, because anyone could otherwise log into someone else's account.

### Testing with example members
```bash
node seed.js              # adds 40 example members (labelled "ejemplo")
DEMO=1 node server.js     # example members only show up with DEMO=1
node seed.js --borrar     # removes them
```
Don't launch with example members visible: people would be requesting intros to profiles that don't exist.

## Demo without a server

`node demo/build.js` builds a static demo into `demo/dist/`. It uses the same pages, but `demo/demo.js` replaces `/api/*` with a fake server that runs in the browser. It has 40 example profiles (tagged "ejemplo"), two of them invite you when you join, and anyone you invite accepts after a few seconds. No emails are sent and nothing leaves the browser. Upload `demo/dist/` to any static host to show the idea before you launch.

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

- Locally, every quiz result is appended to `data/leads.jsonl` and creates a member in `data/db.json`. On Netlify it goes to Blobs (see DESPLIEGUE-NETLIFY.md). Export members as CSV by setting `ADMIN_KEY`, then opening `/api/leads.csv?key=...`.
- Every counter in the app ("X personas ya lo han hecho", "% of founders are…", city counts) comes **only** from real data and stays hidden until there's enough of it (20 starts, 25 members, 50 completed quizzes). Nothing is faked.
- With `api: ""` the app runs as static files (Netlify/Vercel/GitHub Pages) and keeps leads only in the visitor's browser. Use the server, or swap in your own endpoint, for real use.

## Adding a country (LatAm)

Copy `locales/es.js` to `locales/mx.js` (or `ar`, `co`, `cl`…), then change:
- `country`, `countryName`, `currency`, `tagline`
- the city list, aliases and the `map` outline/bounds for that country
- vocabulary: *ustedes* instead of *vosotros*, MXN/ARS/COP revenue bands, local slang (*chamba*, *lana*, *guita*…), and "hostelería" to "restaurantes"

Then open `/?pais=mx`. Stats are split by country automatically.
