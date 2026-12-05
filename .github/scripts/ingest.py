"""Turn a Drop League issue into data.

Handles two issue titles, both opened pre-filled by the site's forms:
  "Report: <username> ..."   one or more daily rows for one store
  "New store: <player> ..."  adds a store to a player in data.json

The issue body is untrusted text, so it is only ever read from the event file
and parsed here; nothing from it reaches a shell. Writes the reply comment to
/tmp/reply.md and sets ok=true|false in $GITHUB_OUTPUT.
"""
import csv, io, json, os, re, sys
from datetime import date, datetime, timedelta, timezone

COLS = ["date", "revenue", "costs", "fees", "refunds", "sales", "listings"]
MONEY = ["revenue", "costs", "fees", "refunds"]
ROOT = os.getcwd()
MAX_ROWS = 400


class Bad(Exception):
    pass


def load_data():
    with open(os.path.join(ROOT, "data.json")) as f:
        return json.load(f)


def save_data(d):
    with open(os.path.join(ROOT, "data.json"), "w") as f:
        json.dump(d, f, indent=1)
        f.write("\n")


def field(body, label):
    m = re.search(r"^\s*\**" + re.escape(label) + r"\**\s*:\s*(.+?)\s*$", body, re.I | re.M)
    return m.group(1).strip().strip("`") if m else ""


def owner_of(data, username):
    for pid, p in data["players"].items():
        for s in p.get("stores", []):
            if s["username"] == username:
                return pid, p
    return None, None


def allowed(author, player, repo_owner):
    a = author.lower()
    return a == repo_owner.lower() or (player.get("github") or "").lower() == a


def today_et():
    # League days run on US Eastern time. Allow one day of slack for other zones.
    return (datetime.now(timezone.utc) - timedelta(hours=5)).date()


def num(v, col, line):
    v = (v or "").strip().replace("$", "").replace(",", "")
    if v == "":
        return 0.0
    try:
        x = float(v)
    except ValueError:
        raise Bad(f"Line {line}: `{col}` must be a number, got `{v}`.")
    if x < 0:
        raise Bad(f"Line {line}: `{col}` can't be negative.")
    return x


def parse_rows(text, start, season_start):
    block = re.search(r"```(?:csv)?\s*\n(.*?)```", text, re.S)
    text = block.group(1) if block else text
    lines = [l for l in text.strip().splitlines() if l.strip()]
    hi = next((i for i, l in enumerate(lines) if l.lower().replace(" ", "").startswith("date,")), None)
    if hi is None:
        raise Bad("Couldn't find the CSV header. The first line must be `" + ",".join(COLS) + "`.")
    reader = csv.DictReader(io.StringIO("\n".join(lines[hi:])))
    head = [h.strip().lower() for h in reader.fieldnames or []]
    missing = [c for c in COLS if c not in head]
    if missing:
        raise Bad("CSV is missing column(s): " + ", ".join(f"`{c}`" for c in missing) + ".")
    floor = max(start, season_start)
    rows = {}
    for n, raw in enumerate(reader, start=2):
        r = {k.strip().lower(): (v or "") for k, v in raw.items() if k}
        try:
            d = date.fromisoformat(r["date"].strip())
        except ValueError:
            raise Bad(f"Line {n}: date must look like 2026-12-05, got `{r['date']}`.")
        if d > today_et() + timedelta(days=1):
            raise Bad(f"Line {n}: {d} is in the future.")
        if d < floor:
            raise Bad(f"Line {n}: {d} is before this store's race start ({floor}).")
        out = {"date": d.isoformat()}
        for c in MONEY:
            out[c] = round(num(r[c], c, n), 2)
        for c in ("sales", "listings"):
            x = num(r[c], c, n)
            if x != int(x):
                raise Bad(f"Line {n}: `{c}` must be a whole number.")
            out[c] = int(x)
        rows[out["date"]] = out
    if not rows:
        raise Bad("No data rows found under the header.")
    if len(rows) > MAX_ROWS:
        raise Bad(f"That's {len(rows)} rows; the limit per issue is {MAX_ROWS}.")
    return rows


def fmt(x):
    return f"{x:.2f}".rstrip("0").rstrip(".") if isinstance(x, float) else str(x)


def merge(username, rows):
    path = os.path.join(ROOT, "entries", f"{username}.csv")
    have = {}
    if os.path.exists(path):
        with open(path) as f:
            for r in csv.DictReader(f):
                have[r["date"]] = r
    replaced = sum(1 for d in rows if d in have)
    have.update(rows)
    with open(path, "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(COLS)
        for d in sorted(have):
            w.writerow([fmt(have[d][c]) if not isinstance(have[d][c], str) else have[d][c] for c in COLS])
    return replaced


def log_report(username, author, days, profit, n, replaced):
    """Public log so every player can check what was sent, by whom, and when."""
    path = os.path.join(ROOT, "reports.json")
    try:
        with open(path) as f:
            log = json.load(f)
    except (FileNotFoundError, ValueError):
        log = []
    log.insert(0, {
        "issue": int(os.environ.get("ISSUE_NUMBER", "0") or 0),
        "store": username, "by": author, "from": days[0], "to": days[-1], "days": n,
        "profit": round(profit, 2), "replaced": replaced,
        "at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
    with open(path, "w") as f:
        json.dump(log[:200], f, indent=1)
        f.write("\n")


def do_report(data, title, body, author, repo_owner):
    username = (field(body, "Store") or title.split(":", 1)[1].split()[0]).lower()
    pid, player = owner_of(data, username)
    if not player:
        raise Bad(f"`{username}` isn't a store in the league. Add it first with the New store form.")
    if not allowed(author, player, repo_owner):
        raise Bad(f"@{author} can't report for `{username}`; it belongs to {player['name']}. "
                  f"If this is {player['name']}, ask Owen to add your GitHub username to the league.")
    store = next(s for s in player["stores"] if s["username"] == username)
    rows = parse_rows(body, date.fromisoformat(store["start"]), date.fromisoformat(data["settings"]["start"]))
    replaced = merge(username, rows)
    profit = sum(r["revenue"] - r["costs"] - r["fees"] - r["refunds"] for r in rows.values())
    days = sorted(rows)
    log_report(username, author, days, profit, len(rows), replaced)
    span = days[0] if len(days) == 1 else f"{days[0]} to {days[-1]}"
    note = f" ({replaced} existing day(s) replaced)" if replaced else ""
    return (f"Logged {len(rows)} day(s) for **{store['name']}** ({span}){note}. "
            f"Net profit in this report: **${profit:,.2f}**. The scoreboard updates in a minute or two.")


def do_store(data, title, body, author, repo_owner):
    pid = (field(body, "Player") or title.split(":", 1)[1].split("|")[0]).strip().lower()
    player = data["players"].get(pid)
    if not player:
        raise Bad(f"Player `{pid}` isn't in the league.")
    if not allowed(author, player, repo_owner):
        raise Bad(f"@{author} can't add stores for {player['name']}.")
    name = field(body, "Store name")
    username = field(body, "eBay username").lower().lstrip("@")
    start = field(body, "Start date")
    if not name or len(name) > 60:
        raise Bad("Store name is missing or longer than 60 characters.")
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]{1,63}", username):
        raise Bad("eBay username should be letters, numbers, dots, dashes or underscores.")
    try:
        d = date.fromisoformat(start)
    except ValueError:
        raise Bad("Start date must look like 2026-12-05.")
    if d > today_et() + timedelta(days=1):
        raise Bad("Start date is in the future.")
    if owner_of(data, username)[0]:
        raise Bad(f"`{username}` is already in the league.")
    player.setdefault("stores", []).append({"name": name, "username": username, "start": d.isoformat()})
    save_data(data)
    path = os.path.join(ROOT, "entries", f"{username}.csv")
    if not os.path.exists(path):
        with open(path, "w") as f:
            f.write(",".join(COLS) + "\n")
    n = len(player["stores"])
    return (f"Added **{name}** (`{username}`) to {player['name']}'s stores, starting {d}. "
            f"{player['name']} now has {n} store{'s' if n != 1 else ''} counting toward the race.")


def main():
    with open(os.environ["GITHUB_EVENT_PATH"]) as f:
        ev = json.load(f)
    issue = ev["issue"]
    title, body = issue.get("title") or "", issue.get("body") or ""
    author = issue["user"]["login"]
    repo_owner = os.environ["GITHUB_REPOSITORY"].split("/")[0]
    data = load_data()
    ok = True
    try:
        if title.lower().startswith("report:"):
            msg = do_report(data, title, body, author, repo_owner)
        elif title.lower().startswith("new store:"):
            msg = do_store(data, title, body, author, repo_owner)
        else:
            raise Bad("Unknown submission type.")
    except Bad as e:
        ok, msg = False, f"Not logged: {e}\n\nEdit this issue to fix it and it will be checked again."
    with open("/tmp/reply.md", "w") as f:
        f.write(msg + "\n")
    with open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a") as f:
        f.write(f"ok={'true' if ok else 'false'}\n")
    print(msg)


if __name__ == "__main__":
    main()
