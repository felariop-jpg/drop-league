# Drop League

Profit race between Dropanion eBay sellers. First player to **$10,000 total net profit** wins. No end date. Milestones and fun badges along the way. Loser pays the tab.

Hosted on Netlify (deploys from this repo on every push). The old GitHub Pages address forwards there.

Net profit per day = revenue (incl. shipping charged) − source costs (Amazon item + tax + shipping) − eBay and ad fees − refunds.

## Brand
Logo mark `mark.svg` (box mid-drop on a Night tile), Rubik Mono One + Archivo, Night/Panel/Coral/Teal/Gold palette. Full guide at `/brand.html`.

## How it works
- `index.html` + `app.js`: the site (static, no build step).
- `data.json`: race settings and players. Each player has a `keyHash` (SHA-256 of their private key; the key itself is never stored) and starting `stores`.
- `wrapped.js`: Season Wrapped (story slides at `/#wrapped` + share card; auto-posts to chat when someone hits the goal).
- `netlify/functions/api.mjs`: the backend. Data lives in Netlify Blobs (store `league`): `entries/<username>` (daily rows), `log` (report history), `stores` (stores added from the site).
  - `GET /api/data`, accounts (`claim`, `login`, `signup`, `me`, `profile`, `password`, `aikey`), `POST /api/report`, `POST /api/store`, `GET/POST /api/chat` (league chat; saved reports post automatically; replies + @tags), `POST /api/react` (emoji reactions).
  - Bots: `POST /api/report?store=<username>&key=<key>` with a `text/csv` body (`date,revenue,costs,fees,refunds,sales,listings`).
- Players sign in by opening their private link once (`/?key=…`); it's remembered on that device. Each key can only report for its own player's stores; the admin (`settings.admin`) can report for anyone.
- Join requests use a Netlify Form named `join` (email notification set up in Netlify).
