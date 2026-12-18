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

There's also a "saltar el test" path that skips straight to signup, and a banner that tells Instagram/TikTok in-app browser users to open the page in Safari/Chrome.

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
- `joinUrl`: where "crear mi perfil gratis" sends people (Stripe link, Typeform, Calendly, app signup…). Email, name, type and city are passed along as query params.
- Add your Meta Pixel / TikTok pixel / GTM snippet to `<head>`. The app already fires `Lead`, `CompleteRegistration` and custom `socio_*` events (start, q1…q15, city, share).
- Fill in `privacidad.html` / `terminos.html`. They're templates and need your company details and a legal check (RGPD/LOPDGDD).

## Data

- Leads are saved to `data/leads.jsonl`. Export them as CSV with `ADMIN_KEY=secret node server.js`, then open `/api/leads.csv?key=secret`.
- Every counter in the app ("X personas ya lo han hecho", "% of founders are…", city counts) comes **only** from real data and stays hidden until there's enough of it (20 starts, 25 members, 50 completed quizzes). Nothing is faked.
- With `api: ""` the app runs as static files (Netlify/Vercel/GitHub Pages) and keeps leads only in the visitor's browser. Use the server, or swap in your own endpoint, for real use.

## Adding a country (LatAm)

Copy `locales/es.js` to `locales/mx.js` (or `ar`, `co`, `cl`…), then change:
- `country`, `countryName`, `currency`, `tagline`
- the city list, aliases and the `map` outline/bounds for that country
- vocabulary: *ustedes* instead of *vosotros*, MXN/ARS/COP revenue bands, local slang (*chamba*, *lana*, *guita*…), and "hostelería" to "restaurantes"

Then open `/?pais=mx`. Stats are split by country automatically.
