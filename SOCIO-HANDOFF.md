# socio. — handoff

## What it is
socio. is a quiz funnel plus a networking app for entrepreneurs in Spain, written in Spanish. Spanish-speaking countries come later.
1. **Quiz**: answer 10 questions ("¿qué tipo de emprendedor eres?"). You get 1 of 6 types (el sigiloso, el anfitrión, el arquitecto, el pionero, el imparable, el excepción), a shareable 1080×1920 story card, and a sign-up.
2. **Network ("la mesa")**: every day you get a round table with up to 6 entrepreneurs picked for you by fit score. Fit counts compatible type, city or distance, industry, stage and goals. People appear as business cards. You invite someone to a café, a 20-minute call or lunch. Accepted contacts go into your "tarjetero" (card holder), and their contact details (email, WhatsApp, Instagram, LinkedIn) are on the back of the card.

## The files
- **socio-website.zip** is the ready-to-host DEMO: plain HTML, CSS and JS with no build step, no server and no dependencies. Unzip it and upload the contents to any static host. It runs with 40 example profiles, and nothing leaves the browser.
- **socio-source.zip** is the full app. It needs Node 18+, has no npm dependencies, and the server is `server.js`. It handles real sign-ups with email login links and stores data in a JSON file.
- Code: github.com/pablocasare/vidscri-yds, branch `claude/fervent-heisenberg-ahpwx7`, folder `socio/`. The built demo is also in `docs/`.

## Deploy the demo (pick one, all free)
- **Netlify Drop**: go to app.netlify.com/drop, then drag the unzipped folder in.
- **Cloudflare Pages**: Create, then Pages, then Upload assets, then upload the unzipped folder.
- **Vercel**: `npx vercel deploy` inside the unzipped folder.
- **GitHub Pages**: repo Settings, then Pages, then Deploy from a branch: `claude/fervent-heisenberg-ahpwx7`, folder `/docs`. Then open https://pablocasare.github.io/vidscri-yds/

The entry page is `index.html` (the quiz). The network page is `red.html`.

## Deploy the real app (sign-ups that persist)
1. Host `socio/` on any Node host (Render, Railway or Fly.io). Start command: `node server.js`. Set the `PORT` env if the host needs it.
2. Environment variables:
   - `BASE_URL`: the public URL, e.g. https://socio.club
   - `RESEND_API_KEY` and `MAIL_FROM`: from resend.com, to send the login emails. Without them, the login link appears on screen (dev mode).
   - `ADMIN_KEY`: lets you download leads at `/api/leads.csv?key=...`
   - `SOCIO_DATA`: the folder for the database and photos. It must be a **persistent disk**, because free tiers that wipe their disk lose all members.
3. Before launch, edit `window.SOCIO_CONFIG` in `index.html`: `siteUrl`, `handle` (Instagram) and `joinUrl`.
4. Never run with `DEMO=1` in production. It shows example profiles.

## Rules to keep
- Never show fake member counts or fake testimonials. Counters stay hidden until real numbers exist.
- Example profiles must stay tagged "ejemplo".
- The privacy and terms pages (`privacidad.html`, `terminos.html`) are templates. Fill in the company details before launch (GDPR).

## Adding a country
Copy `socio/locales/es.js` to e.g. `locales/mx.js`, then translate it and change the cities, map outline and currency. Load it with `?pais=mx`. See README.md.
