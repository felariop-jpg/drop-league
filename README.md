# Drop League

Profit race between Dropanion eBay sellers. First player to **$1,000 total net profit** wins. No end date. Milestones and fun badges along the way. Loser pays the tab.

Hosted on Netlify (deploys from this repo on every push). The old GitHub Pages address forwards there.

Net profit per day = revenue (incl. shipping charged) − source costs (Amazon item + tax + shipping) − eBay and ad fees − refunds.

## Brand
Logo mark `mark.svg` (box mid-drop on a Night tile), Rubik Mono One + Archivo, Night/Panel/Coral/Teal/Gold palette. Full guide at `/brand.html`.

## Christmas look
Looks only: nothing here touches numbers, scoring, the API or what bots read. Runs by itself through January 5, 2027 (US Eastern), then the site goes back to normal without a deploy.
- `xmas.css`, `xmas.js`, `xmas/` (hats on the player art, reindeer bikes, logo). The on/off check and the end date are in the small script at the end of `<head>` in `index.html`.
- Hooks in the normal code, all harmless when it's off: `XMAS.art()` and `XMAS.after()` in `app.js`, `XMAS.on` in `rides.js`, `XMAS.card()` in `cards.js`.
- Players can switch it off per device from the profile menu or the footer. Opened boxes and snowball hits are kept in that browser only.
- To remove it for good: delete those files, the `<head>` block, the `xmas.js` script tag and the hooks above.

## How it works
- `index.html` + `app.js`: the site (static, no build step).
- `data.json`: race settings and starting players (bundled into the API, never served). `keyHash` is the SHA-256 of a player's one-time setup link; the link itself is never stored.
- `wrapped.js`: Season Wrapped (story slides at `/#wrapped` + share card; auto-posts to chat when someone hits the goal).
- `netlify/functions/api.mjs`: the backend. Data lives in Netlify Blobs (store `league`): `p1/entries/<store>` (daily rows), `p1/log` (last 5,000 reports), `p1/chat` (last 500 messages), `p1/chat-old` (message counts of older ones), `p1/announced` (automatic posts already made), `stores` and `players-extra` (added from the site), `users/`, `profiles/`, `photos/`, `aikeys/`, `pending` (sign-ups), `resets` and `usedkeys/` (one-time links), `fails/` (login limits).
  - Every change goes through `update()`: read, change, save only if nobody else saved in between, otherwise try again. After a deploy, `GET /api/ping` should say `"conditional": true`; it touches no league data.
  - `GET /api/data`, accounts (`claim`, `login`, `signup`, `me`, `profile`, `password`, `aikey`), `GET /api/entries/<store>.csv`, `POST /api/report`, `POST /api/store`, `GET/POST /api/chat` (league chat; saved reports post automatically, shown in chat as one line unless it is a big moment, and hidden at $0 or a loss; replies + @tags), `POST /api/react` (emoji reactions).
  - Bots: `POST /api/report?store=<username>&key=<key>` with a `text/csv` body (`date,revenue,costs,fees,refunds,sales,listings`). All link formats are in `llms.txt`.
  - Report rules: finished days only (through yesterday, US Eastern), each date once, exactly 7 values a day, everything but listings required. Listings blank or 0 keeps the count already saved. Money over $100,000, or revenue with 0 sales, is refused as a likely typo.
- Players log in with a username and password. The first login uses a one-time setup link (`/?setup=…`). The admin makes a new link for a forgotten password; it lasts 24 hours. 8 wrong passwords lock that person out for 15 minutes on that network.
- Logged-out visitors see names, photos and bios only. AI keys (`dl_…`) can read all league data except chat, and save only to their owner's stores, even the admin's key. The admin (`settings.admin`), logged in on the site, can report for anyone.
- New players sign up on the site and wait for the admin's approval; a copy goes to a Netlify Form named `join` (email notification set up in Netlify).
