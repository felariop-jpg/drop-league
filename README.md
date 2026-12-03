# Drop League

Automatic eBay listing scoreboard for Owen (kestrelsupplyco) vs Tate. Season 1: Dec 2, 2026 to Jan 24, 2027. Stakes: loser pays the tab on a night out.

Live site: https://felariop-jpg.github.io/drop-league/

- `index.html`: the scoreboard and per-player Playbook (static page, no build step).
- `data.json`: players, season settings and one snapshot per store per day (`total` live listings, `sold` items sold). A scheduled task adds yesterday's snapshot every day at 10:30 AM US Eastern, with a 7 PM retry; the page computes all scores from it.
- Character art: drop `owen.png` / `tate.png` in the repo root and set `art` on the player in `data.json`.
