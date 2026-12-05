# Drop League

Profit race between Dropanion eBay sellers. First player to **$10,000 total net profit** wins. No end date: the season runs until someone gets there. Milestones on the way go to whoever reaches them first. Stakes: loser pays the tab on a night out.

Live site: https://felariop-jpg.github.io/drop-league/

Net profit per day = revenue (incl. shipping charged) − source costs (Amazon item + tax + shipping) − eBay and ad fees − refunds.

## Files
- `data.json`: race settings and players. Each player has any number of `stores` (`name`, eBay `username`, `start`) and a `github` username that's allowed to report for them.
- `entries/<username>.csv`: one row per day per store, columns `date,revenue,costs,fees,refunds,sales,listings`. Same date twice = the newer row replaces the older.
- `index.html` + `app.js`: the scoreboard (static, no build step). It computes everything from the files above.
- `reports.json`: public log of every report the Action logged (issue, sender, days, profit), shown as Recent reports.

## Submitting
- **Site forms** (Submit numbers tab) open a pre-filled GitHub issue titled `Report: …` or `New store: …`.
- `.github/workflows/ingest.yml` runs `.github/scripts/ingest.py` on those issues: it checks the author is the store's player (or the repo owner), validates the rows, merges them into the CSV, commits, comments and closes the issue. Errors are commented and the issue stays open; editing it re-runs the check.
- **Bots** can commit rows straight to `entries/<username>.csv`, or open a `Report: <username> <date>` issue with a ```csv block and a `Store: <username>` line.
