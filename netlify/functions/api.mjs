// Drop League backend: one Netlify Function, everything kept in Netlify Blobs (store "league").
//
// Accounts
//   POST claim     {key, username, password}  first login for an existing player (one-time setup link), or a new login from a reset link
//   POST login     {username, password}       -> {token}
//   POST signup    {username, password, name, ebay, day1, contact}  -> waits for the admin to approve
//   GET  me        (auth)                     -> own account
//   POST profile   (auth) {name, bio, trash, photo (data URL) | removePhoto}
//   POST password  (auth) {old, new}         logs out other devices and cancels any open reset link; the AI key keeps working
//   POST aikey     (auth) {revoke?}        -> a personal key for AI agents: reads all league data (not chat), saves only to its owner's stores
//   GET  photo/<player>                       -> profile photo
// Admin (settings.admin): approves sign-ups, makes reset links and, logged in on the site, can report for any store.
// Nobody can add stores for another player, and an AI key (the admin's too) never reports for one.
//   GET  admin/pending                        -> signups waiting
//   POST admin/approve {username, player?} | admin/decline {username}     player = link to an existing player; may answer with a warning
//   POST admin/reset {player}                 -> new one-time link, good for 24 hours (forgotten password)
// Chat
//   GET  chat?since=<ms>                      league chat (newest 200) + counts, each player's own messages so far
//   POST react    (auth) {id, emoji}         toggle your reaction (🔥 💀 😂 🧢 👀) on a chat message
//   POST chat     (auth) {text, card?, reply?}  post a message (reply = id of the message it answers; @name tags a player)
//   POST chat     (auth) {key, card, text}   automatic post, once per key: ms:<amount>:<player>, bd:<badge>:<player>, wk:<Monday>, wr:s<season>:<player>
// League
//   GET  data                                 everything the scoreboard needs. Logged out: names, photos and bios only. log = newest 300 + what badges need
//   GET  entries/<store>.csv                  one store's full daily history (login or key)
//   GET  ping                                 storage check; conditional:true = two saves at once can't overwrite each other
//   GET  keycheck?key=dl_…                    confirms an AI key works (saves nothing)
//   POST report   (auth) {store, rows}        or text/csv body with ?store=
//   GET  report?key=dl_…&store=&date=&revenue=&costs=&fees=&refunds=&sales=&listings=   one day, for agents that can only open links
//   GET  report?key=dl_…&store=&days=DATE,rev,costs,fees,refunds,sales,listings;DATE,…    several days in one link, exactly 7 values a day
//   POST store    (auth) {name, username, start}
// Reports: finished days only (through yesterday, US Eastern), each date once, listings blank/0 keeps the count already saved.
// Saving the same numbers again answers unchanged:true and posts nothing.
//
// Passwords are stored as scrypt hashes; sessions are HMAC-signed tokens. Setup keys are only stored as SHA-256 hashes.
import { getStore } from "@netlify/blobs";
import LEAGUE from "../../data.json"; // bundled in by esbuild, so the site never has to serve data.json publicly
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const COLS = ["date", "revenue", "costs", "fees", "refunds", "sales", "listings"];
const MONEY = ["revenue", "costs", "fees", "refunds"];
const MAX_ROWS = 400, MAX_LOG = 5000, SESSION_DAYS = 120;

class Bad extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const b64u = (b) => Buffer.from(b).toString("base64url");
const todayET = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d + "T12:00:00Z")) && addDays(d, 0) === d; // real calendar dates only
const r2 = (x) => Math.round(x * 100) / 100;
const net = (r) => r2(r.revenue - r.costs - r.fees - r.refunds);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const USER_RE = /^(?!.*\.\.)[a-z0-9][a-z0-9._-]{2,23}$/;
const STORE_RE = /^(?!.*\.\.)[a-z0-9][a-z0-9._-]{1,63}$/;
const has = (base, pid) => Object.hasOwn(base.players, pid);

/* ---------- storage helpers ---------- */
// The Blobs client puts keys into a URL, so a name like "../users/x" would reach another key. Every key goes through
// this one check: a known folder, then one plain name (no slashes, "..", %, ? or #).
const KEY_RE = /^(?:p1\/entries\/|p1\/|entries\/|users\/|profiles\/|photos\/|aikeys\/|usedkeys\/|fails\/)?[A-Za-z0-9][\w.-]*$/;
const okKey = (k) => { if (!KEY_RE.test(k) || k.includes("..")) throw new Bad("That name isn't valid."); return k; };
const db = () => {
  const s = getStore({ name: "league", consistency: "strong" });
  return Object.fromEntries(["get", "getWithMetadata", "set", "setJSON", "delete"].map((m) => [m, async (k, ...rest) => s[m](okKey(k), ...rest)]));
};
const getJ = (s, k, d = null) => s.get(k, { type: "json" }).then((v) => (v == null ? d : v));
// Every change to saved data goes through here. It reads the latest copy, lets fn change it, and saves only if nobody else
// saved in between; otherwise it starts over on the newer copy. fn may run several times: it returns the new value,
// undefined to leave things as they are, or throws. If conditional saves don't work at all (no etag, or refused while
// nothing changed), the last try is a plain save, so saving never becomes impossible.
async function update(s, k, d, fn, info = {}) {
  const stop = Date.now() + 6000;
  let was, stuck = 0;
  for (let i = 1; ; i++) {
    const got = await s.getWithMetadata(k, { type: "json" }), tag = got ? String(got.etag || "").replace(/^W\//, "") : null;
    stuck = i > 1 && tag === was ? stuck + 1 : 0; was = tag;
    const next = await fn(got?.data ?? structuredClone(d));
    if (next === undefined) return undefined;
    if (tag === "" || stuck >= 3 || i >= 60 || Date.now() > stop) {
      console.warn("plain save", k); info.conditional = false;
      await s.setJSON(k, next); return next;
    }
    try {
      const done = await s.setJSON(k, next, got ? { onlyIfMatch: tag } : { onlyIfNew: true });
      info.conditional = done?.modified === true;
      if (!done || done.modified) return next; // no answer at all = a library without conditional saves, which just saved it
    } catch (e) { console.warn("conditional save failed", k, e?.message); }
    await new Promise((r) => setTimeout(r, Math.random() * Math.min(40 * i, 300)));
  }
}
// Private data lives under a new prefix. Old Netlify deploys (still reachable at their own deploy URLs)
// read the old keys without any login check, so the old keys are moved here and deleted.
const K = { entries: "p1/entries/", log: "p1/log", chat: "p1/chat", old: "p1/chat-old" };
async function migratePrivate(s, base) {
  if (await getJ(s, "p1/migrated")) return;
  const users = Object.values(base.players).flatMap((p) => p.stores || []).map((st) => st.username);
  const moves = [...users.map((u) => ["entries/" + u, K.entries + u]), ["log", K.log], ["chat", K.chat]];
  for (const [from, to] of moves) {
    const old = await getJ(s, from);
    if (old != null) { if ((await getJ(s, to)) == null) await s.setJSON(to, old); await s.delete(from); }
  }
  await s.setJSON("p1/migrated", { at: new Date().toISOString() });
}

async function secret(s) {
  let v = await s.get("secret");
  if (!v) { v = randomBytes(32).toString("hex"); 
    // Two first logins at once must end up with the same secret.
    const mine = await s.set("secret", v, { onlyIfNew: true }).catch(() => null), now = mine?.modified ? v : await s.get("secret");
    if (now) v = now; else await s.set("secret", v);
  }
  return v;
}
async function loadLeague(url, s) {
  const base = structuredClone(LEAGUE);
  const extraPlayers = await getJ(s, "players-extra", {});
  for (const [pid, p] of Object.entries(extraPlayers)) if (!base.players[pid]) base.players[pid] = { ...p, stores: [...(p.stores || [])] };
  const extraStores = await getJ(s, "stores", {});
  for (const [pid, list] of Object.entries(extraStores)) {
    const p = base.players[pid]; if (!p) continue;
    p.stores = p.stores || [];
    for (const st of list) if (!p.stores.some((x) => x.username === st.username)) p.stores.push(st);
  }
  return { base };
}
const isAdmin = (base, pid) => !!pid && base.settings.admin === pid;
function ownerOf(base, username) {
  for (const [pid, p] of Object.entries(base.players)) for (const st of p.stores || []) if (st.username === username) return { pid, p, s: st };
  return null;
}

/* ---------- passwords and sessions ---------- */
function hashPw(pw, salt = randomBytes(16).toString("hex")) { return { salt, hash: scryptSync(pw, salt, 64).toString("hex") }; }
function checkPw(pw, rec) {
  const a = Buffer.from(scryptSync(pw, rec.salt, 64).toString("hex")), b = Buffer.from(rec.hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
function validPw(pw) {
  if (typeof pw !== "string" || pw.length < 8) throw new Bad("Password needs at least 8 characters.");
  if (pw.length > 200) throw new Bad("That password is too long.");
}
function validUser(u) {
  if (!USER_RE.test(u)) throw new Bad("Username: 3–24 characters, lowercase letters, numbers, dots, dashes or underscores.");
}
async function makeToken(s, pid, username) {
  const body = b64u(JSON.stringify({ p: pid, u: username, i: Date.now(), e: Date.now() + SESSION_DAYS * 864e5 }));
  return body + "." + createHmac("sha256", await secret(s)).update(body).digest("base64url");
}
// cookieOk: read-only GETs also accept the dl_s cookie, so opening /api/data in a logged-in browser works.
async function auth(req, s, cookieOk) {
  let t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!t && cookieOk) try { t = decodeURIComponent(((req.headers.get("cookie") || "").match(/(?:^|;\s*)dl_s=([^;]+)/) || [])[1] || ""); } catch { return null; }
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", await secret(s)).update(body).digest("base64url");
  const x = Buffer.from(want), y = Buffer.from(sig);
  if (x.length !== y.length || !timingSafeEqual(x, y)) return null;
  let d; try { d = JSON.parse(Buffer.from(body, "base64url").toString()); } catch { return null; }
  if (!d?.e || d.e < Date.now()) return null;
  const user = await getJ(s, "users/" + d.u);
  // A password change or reset sets user.since, which logs out every older session.
  if (!user || user.pid !== d.p || (user.since && (d.i || 0) < user.since - 1000)) return null;
  return { pid: d.p, username: d.u, user };
}
async function keyAuth(req, s, url, b) {
  const hdr = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const key = [hdr, url.searchParams.get("key"), b && b.key].find((k) => typeof k === "string" && k.startsWith("dl_"));
  if (!key) return null;
  const ref = await getJ(s, "aikeys/" + sha(key));
  if (!ref) throw new Bad("That AI key isn't valid. Make a new one on the Submit numbers tab.", 401);
  const user = await getJ(s, "users/" + ref.username);
  if (!user || user.pid !== ref.pid || user.aiKey !== sha(key)) throw new Bad("That AI key was replaced. Use the newest one.", 401);
  return { pid: ref.pid, username: ref.username, user, viaKey: true };
}
async function reportAuth(req, s, url, b) { return (await keyAuth(req, s, url, b)) || (await needAuth(req, s)); }
async function needAuth(req, s) { const a = await auth(req, s); if (!a) throw new Bad("Please log in again.", 401); return a; }

// Login limits. A try is counted before the password is checked, so many guesses at once can't slip through.
// Per person and network: 8 wrong = 15 minutes. Per person overall: 60, high enough that a friend can't easily lock you out.
const LOCK = 15 * 60e3;
async function tryLogin(s, k, cap) {
  let locked;
  await update(s, k, { n: 0, until: 0 }, (f) => {
    const now = Date.now(), fresh = !(f.from && now - f.from < LOCK), n = (fresh ? 0 : f.n) + 1;
    if ((locked = f.until > now)) return;
    return { n, until: n >= cap ? now + LOCK : 0, from: fresh ? now : f.from };
  });
  if (locked) throw new Bad("Too many tries. Wait 15 minutes and try again.", 429);
}

/* ---------- profiles ---------- */
async function publicProfile(s, pid, locked) {
  const pr = await getJ(s, "profiles/" + pid, {});
  if (locked) return { username: null, displayName: pr.name || null, bio: pr.bio || "", trash: "", photo: pr.photo ? "/api/photo/" + pid + "?v=" + pr.photo : null, joined: null };
  return { username: pr.username || null, displayName: pr.name || null, bio: pr.bio || "", trash: pr.trash || "", photo: pr.photo ? "/api/photo/" + pid + "?v=" + pr.photo : null, joined: pr.joined || null };
}
// Gives a player their login. replace = a reset link: the player's AI key keeps working, also when the username changes.
const keyOf = (u) => (u?.aiKey ? { aiKey: u.aiKey, aiKeyHint: u.aiKeyHint, aiKeyMade: u.aiKeyMade } : {});
async function createAccount(s, pid, username, cred, replace) {
  const before = (await getJ(s, "profiles/" + pid, {})).username, now = new Date().toISOString();
  const oldUser = replace && before && before !== username ? await getJ(s, "users/" + before) : null;
  const kept = oldUser?.pid === pid ? keyOf(oldUser) : {};
  let made;
  await update(s, "users/" + username, null, (u) => {
    if (u && u.pid !== pid) throw new Bad("That username is taken.");
    made = !u;
    return { username, pid, salt: cred.salt, hash: cred.hash, created: now, since: Date.now(), ...kept, ...keyOf(u) };
  });
  let old;
  try {
    await update(s, "profiles/" + pid, {}, (pr) => {
      if (!replace && pr.username && pr.username !== username) throw new Bad("This player already has a login. Log in instead.");
      old = pr.username;
      return { ...pr, username, joined: pr.joined || todayET() };
    });
  } catch (e) { if (made) await s.delete("users/" + username); throw e; }
  if (old && old !== username) {
    if (kept.aiKey) await s.setJSON("aikeys/" + kept.aiKey, { username, pid });
    await s.delete("users/" + old);
  }
}
// Changes the logged-in player's own account record.
const updateUser = (s, a, fn) => update(s, "users/" + a.username, null, (u) => {
  if (!u || u.pid !== a.pid) throw new Bad("Please log in again.", 401);
  return fn(u);
});

/* ---------- rows ---------- */
const LINE = Symbol("line"); // the CSV file's own line number, for error messages
const DAY_FORMAT = COLS.join(",");
const TYPO = 100000;
function num(v, col, line) {
  if (typeof v === "object" && v !== null) throw new Bad(`Line ${line}: ${col} must be a number.`);
  const t = String(v ?? "").trim();
  if (t === "") {
    if (col === "listings") return 0;
    throw new Bad(`Line ${line}: ${col} is missing. Put 0 if there was none.`);
  }
  if (/^(-\s*\$?|\$\s*-)\s*[\d.]/.test(t) && !/^[-$\s]*[0.]+$/.test(t)) throw new Bad(`Line ${line}: ${col} can't be negative.`);
  // 1234.5, $1,234.50 and .5 are fine. Hex, exponents, 1.234,56 and 12,50 are not: guessing could save a wrong number.
  const x = typeof v === "number" ? Math.abs(v) : /^[-+]?\s*\$?\s*-?(\d+|\d{1,3}(,\d{3})+)?(\.\d*)?$/.test(t) && /\d/.test(t) ? Math.abs(Number(t.replace(/[$,\s]/g, ""))) : NaN;
  if (!Number.isFinite(x)) throw new Bad(`Line ${line}: ${col} must be a plain number like 1234.56, got "${t.slice(0, 40)}".`);
  if (!MONEY.includes(col) && !Number.isSafeInteger(x)) throw new Bad(`Line ${line}: ${col} must be a whole number.`);
  if (MONEY.includes(col) && x > TYPO) throw new Bad(`Line ${line}: ${col} is over $100,000, which looks like a typo. Check the number.`);
  return x;
}
function cleanRows(raw, floor) {
  if (!Array.isArray(raw) || !raw.length) throw new Bad("No rows to save.");
  if (raw.length > MAX_ROWS) throw new Bad(`That's ${raw.length} rows; the limit is ${MAX_ROWS}.`);
  const out = {}, max = addDays(todayET(), -1);
  raw.forEach((r, i) => {
    const line = r?.[LINE] || i + 1;
    if (!isObj(r)) throw new Bad(`Line ${line}: each row must have ${COLS.join(", ")}.`);
    const d = typeof r.date === "string" ? r.date.trim() : "";
    if (!isDate(d)) throw new Bad(`Line ${line}: date must be a real date like 2026-12-05.`);
    if (d > max) throw new Bad(`${d} isn't over yet. Save it once the day is done (US Eastern).`);
    if (d < floor) throw new Bad(`Line ${line}: ${d} is before this store's race start (${floor}).`);
    if (out[d]) throw new Bad(`Line ${line}: ${d} is in there twice. Send each day once.`);
    const o = { date: d };
    for (const c of COLS.slice(1)) o[c] = MONEY.includes(c) ? r2(num(r[c], c, line)) : num(r[c], c, line);
    if (o.revenue > 0 && !o.sales) throw new Bad(`Line ${line}: ${d} has revenue but 0 sales. Check the numbers.`);
    out[d] = o;
  });
  return Object.values(out);
}
// Splits CSV text into [line number, cells], with "quoted, cells".
function csvRecords(text, sep) {
  const out = [];
  let row = [], cell = "", quoted = false, inQ = false, line = 1, start = 1;
  const endCell = () => { row.push(quoted ? cell : cell.trim()); cell = ""; quoted = false; };
  const endRow = () => { endCell(); if (row.some((c) => c.trim())) out.push([start, row]); row = []; start = line; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (inQ) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else inQ = false; }
    else if (c === '"' && !quoted && !cell.trim()) { cell = ""; quoted = inQ = true; }
    else if (c === sep) endCell();
    else if (c === "\n") endRow();
    else if (!quoted || c.trim()) cell += c;
  }
  if (inQ) throw new Bad(`Line ${start}: a quote (") is opened but never closed.`);
  endRow();
  return out;
}
function parseCSV(text) {
  const src = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  // The separator (comma, semicolon or tab) is the one that finds the most known columns in the header line.
  let best = null, err = null;
  for (const sep of [",", ";", "\t"]) {
    let recs; try { recs = csvRecords(src, sep); } catch (e) { err = err || e; continue; }
    const hi = recs.findIndex(([, cells]) => cells.some((h) => h.trim().toLowerCase() === "date"));
    if (hi < 0) continue;
    const head = recs[hi][1].map((h) => h.trim().toLowerCase()), n = COLS.filter((c) => head.includes(c)).length;
    if (!best || n > best.n) best = { head, n, rows: recs.slice(hi + 1) };
  }
  if (!best) throw err || new Bad("The first line must be the header: " + DAY_FORMAT);
  const { head, rows } = best, miss = COLS.filter((c) => !head.includes(c)), twice = COLS.find((c) => head.indexOf(c) !== head.lastIndexOf(c));
  if (miss.length) throw new Bad("CSV is missing column(s): " + miss.join(", "));
  if (twice) throw new Bad(`CSV has the ${twice} column twice.`);
  return rows.map(([line, v]) => {
    if (v.length !== head.length) throw new Bad(`Line ${line}: expected ${head.length} values, got ${v.length}. Leave commas out of numbers (1234.56) or put quotes around them.`);
    return { ...Object.fromEntries(head.map((h, j) => [h, v[j]])), [LINE]: line };
  });
}
// The days= part of a link: DATE,revenue,costs,fees,refunds,sales,listings;DATE,…
function parseDays(text) {
  return text.split(";").map((x) => x.trim()).filter(Boolean).map((x, i) => {
    const v = x.split(",").map((y) => y.trim());
    if (v.length !== COLS.length) throw new Bad(`Day ${i + 1} (${v[0].slice(0, 20)}): expected 7 values (${DAY_FORMAT}), got ${v.length}. Write numbers without commas, like 1234.56. Nothing was saved.`);
    return Object.fromEntries(COLS.map((c, j) => [c, v[j]]));
  });
}

/* ---------- routes ---------- */
// Logged-out visitors get names, photos and bios only: no stores, numbers, reports or listings.
async function lockedData(s, base) {
  const players = {};
  await Promise.all(Object.entries(base.players).map(async ([pid, p]) => {
    players[pid] = { name: p.name, art: p.art, profile: await publicProfile(s, pid, true), stores: [{ name: "Store", username: "hidden-" + pid, start: base.settings.start }] };
  }));
  const { admin, ...settings } = base.settings;
  return json({ settings, players, entries: {}, log: [], locked: true });
}
// The saved log is long; the site gets the newest 300 plus the older entries its badges look for:
// each store's first night report, first early-morning report and first correction.
const hourET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });
function shortLog(log) {
  const first = new Map();
  log.slice(300).forEach((r) => {
    const h = +hourET.format(new Date(r.at));
    if (h < 5) first.set("night:" + r.store, r);
    else if (h < 7) first.set("early:" + r.store, r);
    if (r.replaced > 0) first.set("fix:" + r.store, r);
  });
  const keep = new Set(first.values());
  return log.filter((r, i) => i < 300 || keep.has(r)); // newest first, like the full log
}
async function routeData(s, base, a) {
  if (!a) return await lockedData(s, base);
  const entries = {}, profiles = {};
  await Promise.all([
    ...Object.values(base.players).flatMap((p) => p.stores || []).map(async (st) => { entries[st.username] = await getJ(s, K.entries + st.username, []); }),
    ...Object.keys(base.players).map(async (pid) => { profiles[pid] = await publicProfile(s, pid); }),
  ]);
  for (const [pid, p] of Object.entries(base.players)) { delete p.keyHash; p.profile = profiles[pid]; }
  return json({ ...base, entries, log: shortLog(await getJ(s, K.log, [])) });
}

// Full daily history for one store, as CSV. Private like /api/data: logged-out visitors get a note instead.
async function entriesCSV(s, base, file, a) {
  const text = (body, status = 200, extra = {}) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...extra } });
  let username; try { username = decodeURIComponent(file).toLowerCase().replace(/\.csv$/, ""); } catch { throw new Bad("That link isn't valid."); }
  if (!a) return text("Drop League is private. Log in at https://drop-league.netlify.app/ in this browser, then open this link again.\n", 401);
  const own = ownerOf(base, username);
  if (!own) return text(`"${username}" isn't a store in the league.\n`, 404);
  const rows = await getJ(s, K.entries + username, []);
  const m2 = (x) => r2(x).toFixed(2);
  const lines = [[...COLS, "profit"].join(","), ...rows.map((r) => [r.date, m2(r.revenue), m2(r.costs), m2(r.fees), m2(r.refunds), r.sales, r.listings, m2(net(r))].join(","))];
  // Shown as text in the browser tab; "Save as" keeps the .csv name.
  return text(lines.join("\n") + "\n", 200, { "content-disposition": `inline; filename="${username}.csv"` });
}

// Cancels a player's reset link (only link h, when given).
const dropReset = (s, pid, h) => update(s, "resets", {}, (r) => {
  if (!Object.hasOwn(r, pid) || (h && r[pid] !== h)) return;
  if (r._at) delete r._at[r[pid]];
  delete r[pid];
  return r;
});
async function claim(s, base, b) {
  const key = String(b.key || "");
  if (key.length < 16) throw new Bad("That setup link isn't valid.");
  const h = sha(key);
  if (await getJ(s, "usedkeys/" + h)) throw new Bad("That setup link was already used. Log in instead, or ask Owen for a new one.");
  const resets = await getJ(s, "resets", {});
  // resets = {player: link hash}, plus _at = {link hash: when it was made}. Links from before _at existed have no age and stay valid.
  let pid = Object.keys(base.players).find((id) => base.players[id].keyHash === h);
  const reset = !pid && Object.keys(resets).find((id) => resets[id] === h);
  pid = pid || reset;
  if (!pid || !has(base, pid)) throw new Bad("That setup link isn't valid.");
  if (reset && Date.now() - (resets._at?.[h] ?? Date.now()) > 24 * 3600e3) throw new Bad("That link has expired (they last 24 hours). Ask Owen for a new one.");
  const pr = await getJ(s, "profiles/" + pid, {});
  if (!reset && pr.username) throw new Bad("This player already has a login. Log in instead.");
  const username = String(b.username || "").trim().toLowerCase();
  validUser(username); validPw(b.password);
  const taken = await getJ(s, "users/" + username);
  if (taken && taken.pid !== pid) throw new Bad("That username is taken.");
  if ((await getJ(s, "pending", [])).some((p) => p.username === username)) throw new Bad("That username is taken.");
  const cred = hashPw(b.password);
  // Mark the link used first, so opening it twice at once can't make two logins.
  let mine; await update(s, "usedkeys/" + h, null, (u) => { mine = !u; return u ? undefined : true; });
  if (!mine) throw new Bad("That setup link was already used. Log in instead, or ask Owen for a new one.");
  try { await createAccount(s, pid, username, cred, !!reset); } catch (e) { await s.delete("usedkeys/" + h); throw e; }
  if (reset) await dropReset(s, pid, h);
  return json({ ok: true, token: await makeToken(s, pid, username), player: pid, name: base.players[pid].name, admin: isAdmin(base, pid) });
}

async function login(s, base, b, ip) {
  const username = String(b.username || "").trim().toLowerCase();
  if (!username || !b.password) throw new Bad("Enter your username and password.");
  if (!USER_RE.test(username)) throw new Bad("Wrong username or password.", 401);
  const byIp = "fails/ip-" + sha(username + "|" + ip).slice(0, 40), byUser = "fails/" + username;
  await tryLogin(s, byIp, 8); await tryLogin(s, byUser, 60);
  const rec = await getJ(s, "users/" + username);
  if (!rec || !checkPw(String(b.password), rec)) {
    if (!rec && (await getJ(s, "pending", [])).some((p) => p.username === username)) throw new Bad("Your sign-up is waiting for Owen to approve it.", 401);
    throw new Bad("Wrong username or password.", 401);
  }
  await Promise.all([s.delete(byIp), s.setJSON(byUser, { n: 0, until: 0 })]);
  return json({ ok: true, token: await makeToken(s, rec.pid, username), player: rec.pid, name: base.players[rec.pid]?.name, admin: isAdmin(base, rec.pid) });
}

async function signup(s, base, b) {
  const username = String(b.username || "").trim().toLowerCase();
  validUser(username); validPw(b.password);
  const name = clean(b.name, 30);
  if (!name) throw new Bad("Add your name.");
  if (await getJ(s, "users/" + username)) throw new Bad("That username is taken.");
  const ebay = clean(b.ebay, 64).toLowerCase().replace(/^@/, "");
  if (ebay && !STORE_RE.test(ebay)) throw new Bad("eBay username: letters, numbers, dots, dashes or underscores.");
  if (ebay && ownerOf(base, ebay)) throw new Bad("That eBay store is already in the league.");
  const day1 = clean(b.day1, 20);
  if (day1 && (!isDate(day1) || day1 > todayET())) throw new Bad("Day 1 must be a real date that isn't in the future.");
  const row = { username, name, ebay, day1, contact: clean(b.contact, 80), ...hashPw(b.password), at: new Date().toISOString() };
  await update(s, "pending", [], (pending) => {
    if (pending.some((p) => p.username === username)) throw new Bad("That username is taken.");
    if (ebay && pending.some((p) => p.ebay === ebay)) throw new Bad("Someone already signed up with that eBay store and is waiting for approval.");
    if (pending.length > 50) throw new Bad("Sign-ups are full right now. Text Owen.");
    return [...pending, row];
  });
  return json({ ok: true });
}

async function me(s, base, a) {
  const p = base.players[a.pid];
  return json({ ok: true, player: a.pid, username: a.username, name: p?.name, admin: isAdmin(base, a.pid), profile: await publicProfile(s, a.pid),
    aiKey: a.user.aiKey ? { hint: a.user.aiKeyHint, made: a.user.aiKeyMade } : null,
    setup: (await getJ(s, "profiles/" + a.pid, {})).setup || null });
}
async function aikey(s, a, b) {
  let old;
  if (b.revoke) {
    await updateUser(s, a, ({ aiKey, aiKeyHint, aiKeyMade, ...rest }) => { old = aiKey; return rest; });
    if (old) await s.delete("aikeys/" + old);
    return json({ ok: true, revoked: true });
  }
  const key = "dl_" + randomBytes(18).toString("base64url"), h = sha(key);
  await s.setJSON("aikeys/" + h, { username: a.username, pid: a.pid });
  await updateUser(s, a, (u) => { old = u.aiKey; return { ...u, aiKey: h, aiKeyHint: key.slice(-4), aiKeyMade: todayET() }; });
  if (old) await s.delete("aikeys/" + old);
  return json({ ok: true, key, hint: key.slice(-4) });
}

async function profile(s, a, b) {
  const pr = {}; // only what this save changes
  for (const f of ["name", "bio", "trash"]) if (b[f] != null && typeof b[f] !== "string") throw new Bad(`Your ${f === "trash" ? "trash talk" : f} must be text.`);
  if (b.setup != null && !isObj(b.setup)) throw new Bad("Those setup answers aren't valid.");
  if ("name" in b) pr.name = clean(b.name, 30) || null;
  if ("bio" in b) pr.bio = clean(b.bio, 280);
  if ("trash" in b) pr.trash = clean(b.trash, 80);
  if (b.setup) {
    // Private: how this player sends numbers (shown only to them, used to build their AI prompts).
    const s0 = b.setup, pick = (v, ok) => (ok.includes(v) ? v : null);
    pr.setup = {
      ai: pick(s0.ai, ["claude-chrome", "claude", "grok", "chatgpt", "other", "manual"]),
      profile: pick(s0.profile, ["yes", "no", "unsure"]),
      ext: pick(s0.ext, ["yes", "no", "unsure"]),
      email: typeof s0.email === "string" ? clean(s0.email, 120) : "",
      mailConnected: pick(s0.mailConnected, ["yes", "no", "unsure"]),
      handFulfill: pick(s0.handFulfill, ["amazon", "other", "rarely"]),
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(s0.time) && typeof s0.time === "string" ? s0.time : "09:00",
      done: todayET(),
    };
  }
  if (b.removePhoto) pr.photo = null;
  if (b.photo) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo));
    if (!m) throw new Bad("Photo must be a JPG, PNG or WebP image.");
    if (m[2].length > 700000) throw new Bad("That photo is too big. Try a smaller one.");
    await s.setJSON("photos/" + a.pid, { type: m[1], data: m[2] });
    pr.photo = Date.now();
  }
  await update(s, "profiles/" + a.pid, {}, (cur) => ({ ...cur, ...pr }));
  if (pr.photo === null) await s.delete("photos/" + a.pid);
  return json({ ok: true, profile: await publicProfile(s, a.pid) });
}

async function changePw(s, a, b) {
  const old = String(b.old || ""), cred = {};
  if (!checkPw(old, a.user)) throw new Bad("Your current password is wrong.");
  validPw(b.new); Object.assign(cred, hashPw(b.new));
  await updateUser(s, a, (u) => {
    if (u.hash !== a.user.hash && !checkPw(old, u)) throw new Bad("Your current password is wrong.");
    return { ...u, ...cred, since: Date.now() };
  });
  await dropReset(s, a.pid);
  return json({ ok: true, token: await makeToken(s, a.pid, a.username) });
}

async function photo(s, pid) {
  const p = await getJ(s, "photos/" + pid);
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(p.data, "base64"), { headers: { "content-type": p.type, "cache-control": "public, max-age=31536000, immutable" } });
}

async function admin(s, base, a, route, b) {
  if (!isAdmin(base, a.pid)) throw new Bad("Only the league admin can do that.", 403);
  if (route === "admin/pending") return json({ ok: true, pending: (await getJ(s, "pending", [])).map(({ salt, hash, ...rest }) => rest) });
  // Taking the request off the list comes first, so approving twice (or approve + decline) can only happen once.
  const take = async () => {
    let p;
    await update(s, "pending", [], (list) => { p = list.find((x) => x.username === b.username); return p && list.filter((x) => x !== p); });
    return p;
  };
  if (route === "admin/decline") { await take(); return json({ ok: true }); }
  if (route === "admin/approve") {
    const pid0 = b.player ? String(b.player) : null;
    if (pid0 && !has(base, pid0)) throw new Bad("No such player.");
    if (pid0 && (await getJ(s, "profiles/" + pid0, {})).username) throw new Bad(base.players[pid0].name + " already has a login.");
    const p = await take();
    if (!p) throw new Bad("That request is gone.");
    try {
      if (await getJ(s, "users/" + p.username)) throw new Bad("That username is taken now.");
      const start = isDate(p.day1) && p.day1 <= todayET() ? p.day1 : todayET(), store = { name: p.ebay, username: p.ebay, start };
      const owner = p.ebay && ownerOf(base, p.ebay);
      let warning = owner && owner.pid !== pid0 ? `Their eBay store "${p.ebay}" is already in the league under ${owner.p.name}, so it wasn't added.` : null;
      if (pid0) {
        // Link the sign-up to an existing player who has no login yet (keeps their stores, art and history).
        await createAccount(s, pid0, p.username, p);
        if (p.ebay && !owner) try { await putStore(s, base, pid0, store); } catch (e) { warning = `Their eBay store "${p.ebay}" couldn't be added: ${e instanceof Bad ? e.message : "try adding it from their account."}`; }
        return json({ ok: true, player: pid0, name: base.players[pid0].name, linked: true, ...(warning ? { warning } : {}) });
      }
      let pid = p.username.replace(/[^a-z0-9]/g, "").slice(0, 16) || "player";
      if (/^\d/.test(pid)) pid = "p" + pid; // JSON lists all-number names first, which would reorder the players
      await update(s, "players-extra", {}, (extra) => {
        while (pid in base.players || pid in extra) pid += Math.floor(Math.random() * 10);
        const dup = p.ebay && !owner && Object.values(extra).find((x) => (x.stores || []).some((st) => st.username === p.ebay));
        if (dup) warning = `Their eBay store "${p.ebay}" is already in the league under ${dup.name}, so it wasn't added.`;
        extra[pid] = { name: p.name, stores: p.ebay && !owner && !dup ? [store] : [] };
        return extra;
      });
      try { await createAccount(s, pid, p.username, p); }
      catch (e) { await update(s, "players-extra", {}, (extra) => { delete extra[pid]; return extra; }); throw e; }
      return json({ ok: true, player: pid, name: p.name, ...(warning ? { warning } : {}) });
    } catch (e) {
      await update(s, "pending", [], (list) => (list.some((x) => x.username === p.username) ? undefined : [...list, p]));
      throw e;
    }
  }
  if (route === "admin/reset") {
    const pid = String(b.player || "");
    if (!has(base, pid)) throw new Bad("No such player.");
    const key = randomBytes(18).toString("base64url"), h = sha(key);
    await update(s, "resets", {}, (r) => {
      const at = { ...r._at, [h]: Date.now() };
      delete at[r[pid]];
      return { ...r, [pid]: h, _at: at };
    });
    return json({ ok: true, link: "/?setup=" + key });
  }
  throw new Bad("Not found", 404);
}

// Pollers ask for "newer than X", so each change gets a time later than everything already in the chat.
const nextAt = (chat) => chat.reduce((t, m) => Math.max(t, (m.up || m.at) + 1), Date.now());
const tally = (list, c = {}) => { for (const m of list) if (!m.system) c[m.pid] = (c[m.pid] || 0) + 1; return c; };
async function chatPost(s, entry, check) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let gone = [];
  await update(s, K.chat, [], (chat) => {
    if (check) check(chat);
    chat.push({ id, at: nextAt(chat), ...entry });
    gone = chat.slice(0, -500);
    return chat.slice(-500);
  });
  // Messages that fall off the end still count for "Loudest in chat".
  if (gone.some((m) => !m.system)) await update(s, K.old, {}, (c) => tally(gone, c));
}
const REACTIONS = ["🔥", "💀", "😂", "🧢", "👀"];
async function react(s, a, b) {
  // Toggle the player's reaction on a message (player message or unlock).
  const emoji = String(b.emoji || "");
  if (!REACTIONS.includes(emoji)) throw new Bad("That reaction isn't available.");
  let rx;
  await update(s, K.chat, [], (log) => {
    const m = log.find((x) => x.id === String(b.id || ""));
    if (!m) throw new Bad("That message is gone.");
    rx = m.reactions || {};
    const who = new Set(rx[emoji] || []);
    if (who.has(a.pid)) who.delete(a.pid); else who.add(a.pid);
    if (who.size) rx[emoji] = [...who]; else delete rx[emoji];
    m.up = nextAt(log); m.reactions = rx;
    return log;
  });
  return json({ ok: true, reactions: rx });
}
const CARD_TYPES = ["day", "race", "taunt", "week", "player", "milestone", "badge", "projection", "record", "wrapped"];
// A shared "My day" card is rebuilt from the saved numbers, so nobody can make up a day.
async function dayCard(s, base, c) {
  const p = base.players[c.pid], days = {};
  for (const st of p.stores || []) for (const r of await getJ(s, K.entries + st.username, [])) {
    if (r.date < st.start || r.date < base.settings.start) continue;
    const o = (days[r.date] = days[r.date] || { profit: 0, sales: 0, revenue: 0 });
    o.profit = r2(o.profit + net(r)); o.sales += r.sales; o.revenue = r2(o.revenue + r.revenue);
  }
  const d = c.to, n = (p.stores || []).length;
  if (typeof d !== "string" || c.from !== d || !Object.hasOwn(days, d)) throw new Bad("That day has no saved numbers.");
  return { type: "day", pid: c.pid, name: typeof c.name === "string" && clean(c.name, 30) || p.name, from: d, to: d, days: 1, ...days[d], store: n === 1 ? p.stores[0].name : n + " stores",
    trend: Object.keys(days).sort().filter((x) => x <= d).slice(-7).map((x) => [x, days[x].profit]), ...(Number.isInteger(c.dayN) ? { dayN: c.dayN } : {}), ...(c.hide === true ? { hide: true } : {}) };
}
// Keys of automatic posts and the card each one carries (see autoPost in cards.js). Returns null for anything else.
function autoKey(base, key) {
  const [kind, x, pid, more] = key.split(":");
  if (more !== undefined || (pid !== undefined && !has(base, pid))) return null;
  if (kind === "ms") return pid && (base.settings.milestones || []).some((m) => String(m) === x) ? { type: "milestone", pid } : null;
  if (kind === "bd") return pid && x && x.length <= 40 ? { type: "badge", pid } : null;
  if (kind === "wk") return pid === undefined && isDate(x) ? { type: "week" } : null;
  if (kind === "wr") return x === "s" + base.settings.season ? { type: "wrapped" } : null; // wr:s1:<player>, or wr:s1 from an old tab
  return null;
}
function cleanCard(c, base) {
  if (c == null) return null;
  if (typeof c !== "object" || Array.isArray(c) || !CARD_TYPES.includes(c.type)) throw new Bad("That card type isn't supported.");
  const raw = JSON.stringify(c);
  if (raw.length > 6000) throw new Bad("That card is too big.");
  if ("pid" in c ? !(typeof c.pid === "string" && has(base, c.pid)) : c.type === "day") throw new Bad("That card names a player who isn't in the league.");
  return JSON.parse(raw);
}
async function chat(s, base, a, b) {
  const text = clean(b.text, 500), card = cleanCard(b.card, base);
  if (!text && !card) throw new Bad("Type a message first.");
  if (b.key) {
    // Automatic posts (badges, milestones, weekly wraps): any player's browser may notice one first, so post each only once.
    const key = String(b.key), want = autoKey(base, key);
    if (!want || card?.type !== want.type || (want.pid && card.pid !== want.pid)) throw new Bad("That automatic post isn't valid.");
    // Old news (say, from a tab left open) isn't posted. It answers like a repeat, so the browser stops asking.
    const when = card.type === "week" ? card.to : card.type === "wrapped" ? null : card.date;
    if (typeof when === "string" && when < addDays(todayET(), -7)) return json({ ok: true, dup: true, old: true });
    let fresh;
    await update(s, "p1/announced", [], (seen) => {
      fresh = !(seen.includes(key) || (key.startsWith("wr:") && !want.pid && key.split(":").length === 2 && seen.some((k) => k.startsWith(key + ":"))));
      return fresh ? [...seen, key].slice(-2000) : undefined;
    });
    if (!fresh) return json({ ok: true, dup: true });
    try {
      await chatPost(s, { pid: card.pid || a.pid, byId: a.pid, system: true, auto: true, text, card }, (log) => {
        if (log.filter((m) => m.auto && m.byId === a.pid && Date.now() - m.at < 10 * 60e3).length >= 60) throw new Bad("Too many automatic posts. Try again in a few minutes.", 429);
      });
    } catch (e) { await update(s, "p1/announced", [], (seen) => seen.filter((k) => k !== key)); throw e; }
    return json({ ok: true });
  }
  // Replies point at an earlier message (player message or unlock) by id.
  const reply = b.reply ? String(b.reply).slice(0, 40) : null;
  // @mentions: players tagged in the text (matched by name or login), so their badge can flag it.
  const handles = Object.entries(base.players).map(([pid, p]) => [pid, [pid, String(p.name || "").replace(/\s+/g, "")].map((h) => h.toLowerCase())]);
  const tagged = [...new Set([...(text || "").matchAll(/@([A-Za-z0-9_.]+)/g)].map((m) => m[1].toLowerCase().replace(/\.+$/, "")))].slice(0, 20);
  const users = await Promise.all(tagged.map((t) => (USER_RE.test(t) ? getJ(s, "users/" + t) : null)));
  const mentions = [...new Set(tagged.flatMap((t, i) => [...handles.filter(([, hs]) => hs.includes(t)).map(([pid]) => pid), ...(users[i]?.pid ? [users[i].pid] : [])]))];
  const shown = card?.type === "day" ? await dayCard(s, base, card) : card;
  await chatPost(s, { pid: a.pid, text, card: shown, ...(reply ? { reply } : {}), ...(mentions.length ? { mentions } : {}) }, (log) => {
    const last = log.findLast((m) => m.pid === a.pid && !m.system);
    if (last && Math.abs(Date.now() - last.at) < 600) throw new Bad("Slow down a sec.", 429);
    if (reply && !log.some((m) => m.id === reply)) throw new Bad("That message is gone, so you can't reply to it.");
  });
  return json({ ok: true });
}

async function report(s, base, a, body) {
  const username = String(body.store || "").toLowerCase();
  const own = ownerOf(base, username);
  if (!own) throw new Bad(`"${username}" isn't a store in the league.`);
  // The league admin, logged in on the site, can report for any store. AI keys (the admin's too) only for their owner's stores.
  if (own.pid !== a.pid && (a.viaKey || !isAdmin(base, a.pid))) throw new Bad(`${own.s.name} belongs to ${own.p.name}. You can only report for your own stores.`, 403);
  const floor = own.s.start > base.settings.start ? own.s.start : base.settings.start;
  const rows = cleanRows(body.rows, floor);
  const k = K.entries + username;
  let rows2, all, replaced;
  const saved = await update(s, k, [], (old) => {
    const map = Object.fromEntries(old.map((r) => [r.date, r]));
    // Listings 0 or blank means "unknown": keep the count already saved for that day.
    rows2 = rows.map((r) => (!r.listings && map[r.date]?.listings ? { ...r, listings: map[r.date].listings } : r));
    const changed = rows2.filter((r) => !map[r.date] || COLS.some((c) => c !== "date" && (Number(map[r.date][c]) || 0) !== r[c]));
    replaced = changed.filter((r) => map[r.date]).length;
    if (!changed.length) return;
    for (const r of rows2) map[r.date] = r;
    return (all = Object.values(map).sort((x, y) => (x.date < y.date ? -1 : 1)));
  });
  const p2 = rows2.reduce((t, r) => r2(t + net(r)), 0), who2 = own.p.name, days = rows2.map((r) => r.date).sort();
  if (!saved) return json({ ok: true, unchanged: true, store: own.s.name, days: rows2.length, replaced: 0, profit: p2 });
  const entry = { store: username, by: base.players[a.pid].name, byId: a.pid, from: days[0], to: days[days.length - 1], days: rows2.length,
    profit: p2, replaced, at: new Date().toISOString().slice(0, 19) + "Z" };
  await update(s, K.log, [], (log) => [entry, ...log].slice(0, MAX_LOG));
  const card = { type: "day", pid: own.pid, name: who2, store: own.s.name, from: days[0], to: days[days.length - 1], days: rows2.length, profit: p2,
    sales: rows2.reduce((t, r) => t + r.sales, 0), revenue: rows2.reduce((t, r) => r2(t + r.revenue), 0),
    trend: all.filter((r) => r.date <= days[days.length - 1]).slice(-7).map((r) => [r.date, net(r)]) };
  const byAdmin = own.pid !== a.pid ? ` (saved by ${base.players[a.pid].name})` : "";
  await chatPost(s, { pid: own.pid, system: true, card,
    text: `${who2} logged ${rows2.length === 1 ? days[0] : rows2.length + " days (" + days[0] + " to " + days[days.length - 1] + ")"} for ${own.s.name}: ${p2 < 0 ? "-" : "+"}$${Math.abs(p2).toFixed(2)}${replaced ? " (correction)" : ""}${byAdmin}` });
  return json({ ok: true, store: own.s.name, days: rows2.length, replaced, profit: p2 });
}

async function putStore(s, base, pid, store) {
  const taken = () => new Bad(`"${store.username}" is already in the league.`);
  if (ownerOf(base, store.username)) throw taken();
  await update(s, "stores", {}, (all) => {
    if (Object.values(all).some((list) => list.some((st) => st.username === store.username))) throw taken();
    all[pid] = [...(all[pid] || []), store];
    return all;
  });
}
async function addStore(s, base, a, b) {
  const target = String(b.player || a.pid);
  if (!has(base, target)) throw new Bad("That player isn't in the league.");
  if (target !== a.pid) throw new Bad("You can only add stores for yourself.", 403);
  const name = clean(b.name, 60), username = String(b.username || "").trim().toLowerCase().replace(/^@/, ""), start = String(b.start || "");
  if (!name) throw new Bad("Store name is missing.");
  if (!STORE_RE.test(username)) throw new Bad("eBay username: letters, numbers, dots, dashes or underscores.");
  if (!isDate(start) || start > todayET()) throw new Bad("Start date must be a real date that isn't in the future.");
  await putStore(s, base, target, { name, username, start });
  return json({ ok: true, player: base.players[target].name, name, username, start, count: (base.players[target].stores || []).length + 1 });
}

export default async (req, context) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const s = db();
  try {
    if (req.method === "GET" && route.startsWith("photo/")) return await photo(s, route.slice(6).replace(/[^a-z0-9]/g, ""));
    if (req.method === "GET" && route === "ping") {
      // Saves through update() like everything else, then checks that a stale copy is really refused.
      const t = new Date().toISOString(), info = {};
      for (const v of [{ t, first: true }, { t }]) await update(s, "ping", {}, () => v, info); // twice: the second one always has an etag to match
      const stale = await s.setJSON("ping", { t: "stale" }, { onlyIfMatch: '"00000000000000000000000000000000"' }).catch(() => ({ modified: false }));
      return json({ ok: !!(await getJ(s, "ping"))?.t, conditional: info.conditional === true && stale?.modified === false, t });
    }
    if (req.method === "GET" && route === "chat" && (await getJ(s, "p1/migrated"))) {
      // Chat is checked often, so answer it before loading the rest of the league.
      if (!(await auth(req, s, true))) return json({ ok: true, locked: true, messages: [], counts: {}, now: Date.now() });
      const since = Number(url.searchParams.get("since") || 0);
      const all = await getJ(s, K.chat, []);
      // m.up = last time reactions changed, so pollers pick up new reactions on old messages too.
      return json({ ok: true, messages: (since ? all.filter((m) => (m.up || m.at) > since) : all).slice(-200),
        counts: tally(all, all.length >= 500 ? await getJ(s, K.old, {}) : {}), now: Date.now() }); // each player's own messages, all time
    }
    const { base } = await loadLeague(url, s);
    await migratePrivate(s, base);
    if (req.method === "GET" && route === "data") return await routeData(s, base, (await auth(req, s, true)) || (await keyAuth(req, s, url, null)));
    if (req.method === "GET" && route.startsWith("entries/")) return await entriesCSV(s, base, route.slice(8), (await auth(req, s, true)) || (await keyAuth(req, s, url, null)));
    if (req.method === "GET" && route === "me") return await me(s, base, await needAuth(req, s));
    if (req.method === "GET" && route === "keycheck") {
      // Lets an AI confirm its key works before doing any work. Saves nothing.
      const k = await keyAuth(req, s, url, null);
      if (!k) throw new Bad("No AI key in the link. Make one on the Submit numbers tab.", 401);
      const p = base.players[k.pid];
      return json({ ok: true, player: p.name, stores: (p.stores || []).map((x) => ({ name: x.name, username: x.username, start: x.start > base.settings.start ? x.start : base.settings.start })), admin: isAdmin(base, k.pid) });
    }
    if (req.method === "GET" && route === "report") {
      // One day: &date=&revenue=… · Several days: &days=DATE,revenue,costs,fees,refunds,sales,listings;DATE,…
      const q = url.searchParams;
      let rows;
      if (q.get("days")) {
        rows = parseDays(q.get("days"));
      } else {
        const row = Object.fromEntries(COLS.map((c) => [c, q.get(c) ?? ""]));
        const miss = COLS.filter((c) => c !== "listings" && !row[c].trim());
        if (miss.length) throw new Bad(`The link is missing ${miss.join(", ")}. Put 0 if there was none. Nothing was saved.`);
        rows = [row];
      }
      const out = await report(s, base, await reportAuth(req, s, url, null), { store: q.get("store"), rows });
      const body = await out.json();
      const span = rows.length === 1 ? rows[0].date : `${rows.length} days`;
      return json({ ...body, message: body.unchanged ? `Already saved: ${body.store}, ${span}. Nothing changed.` : `Saved ${body.store}, ${span}: net profit $${body.profit.toFixed(2)}.` });
    }
    if (req.method === "GET" && route === "admin/pending") return await admin(s, base, await needAuth(req, s), route, {});
    if (req.method !== "POST") return json({ error: "Not found" }, 404);
    if (Number(req.headers.get("content-length") || 0) > 1_000_000) throw new Bad("That's too much data in one go.");
    const csv = (req.headers.get("content-type") || "").toLowerCase().includes("text/csv");
    const b = csv ? { store: url.searchParams.get("store"), rows: parseCSV(await req.text()) }
      : await req.json().catch(() => { throw new Bad("Couldn't read that request."); });
    if (!isObj(b) || Object.entries(b).some(([k, v]) => v && typeof v === "object" && !["rows", "card", "setup"].includes(k))) throw new Bad("Couldn't read that request.");
    switch (route) {
      case "claim": return await claim(s, base, b);
      case "login": return await login(s, base, b, context?.ip || req.headers.get("x-nf-client-connection-ip") || "");
      case "signup": return await signup(s, base, b);
      case "profile": return await profile(s, await needAuth(req, s), b);
      case "password": return await changePw(s, await needAuth(req, s), b);
      case "report": return await report(s, base, await reportAuth(req, s, url, b), b);
      case "chat": return await chat(s, base, await needAuth(req, s), b);
      case "react": return await react(s, await needAuth(req, s), b);
      case "aikey": return await aikey(s, await needAuth(req, s), b);
      case "store": return await addStore(s, base, await needAuth(req, s), b);
      default:
        if (route.startsWith("admin/")) return await admin(s, base, await needAuth(req, s), route, b);
        return json({ error: "Not found" }, 404);
    }
  } catch (e) {
    if (e instanceof Bad) return json({ ok: false, error: e.message }, e.status);
    console.error(e);
    return json({ ok: false, error: "Something went wrong on the server. Try again in a minute." }, 500);
  }
};

export const config = { path: "/api/*" };
