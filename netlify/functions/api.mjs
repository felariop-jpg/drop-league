// Drop League backend: one Netlify Function, everything kept in Netlify Blobs (store "league").
//
// Accounts
//   POST claim     {key, username, password}  first login for an existing player, using their one-time setup link
//   POST login     {username, password}       -> {token}
//   POST signup    {username, password, name, ebay, day1, contact}  -> waits for the admin to approve
//   GET  me        (auth)                     -> own account
//   POST profile   (auth) {name, bio, trash, photo (data URL) | removePhoto}
//   POST password  (auth) {old, new}
//   POST aikey     (auth) {revoke?}        -> a personal key that can only send reports (for AI agents)
//   GET  photo/<player>                       -> profile photo
// Admin (settings.admin): approve sign-ups and reset passwords only; nobody can report or add stores for another player
//   GET  admin/pending                        -> signups waiting
//   POST admin/approve {username} | admin/decline {username}
//   POST admin/reset {player}                 -> new one-time setup link (forgotten password)
// Chat
//   GET  chat?since=<ms>                      league chat messages (newest 200)
//   POST react    (auth) {id, emoji}         toggle your reaction (🔥 💀 😂 🧢 👀) on a chat message
//   POST chat     (auth) {text, reply?}      post a message (reply = id of the message it answers; @name tags a player)
// League
//   GET  data                                 everything the scoreboard needs (no secrets)
//   GET  keycheck?key=dl_…                    confirms an AI key works (saves nothing)
//   POST report   (auth) {store, rows}        or text/csv body with ?store=
//   GET  report?key=dl_…&store=&date=&revenue=&costs=&fees=&refunds=&sales=&listings=   one day, for agents that can only open links
//   GET  report?key=dl_…&store=&days=DATE,rev,costs,fees,refunds,sales,listings;DATE,…    several days in one link
//   POST store    (auth) {player, name, username, start}
//
// Passwords are stored as scrypt hashes; sessions are HMAC-signed tokens. Setup keys are only stored as SHA-256 hashes.
import { getStore } from "@netlify/blobs";
import LEAGUE from "../../data.json"; // bundled in by esbuild, so the site never has to serve data.json publicly
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const COLS = ["date", "revenue", "costs", "fees", "refunds", "sales", "listings"];
const MONEY = ["revenue", "costs", "fees", "refunds"];
const MAX_ROWS = 400, SESSION_DAYS = 120;

class Bad extends Error { constructor(m, s = 400) { super(m); this.status = s; } }
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const b64u = (b) => Buffer.from(b).toString("base64url");
const todayET = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;

/* ---------- storage helpers ---------- */
const db = () => getStore({ name: "league", consistency: "strong" });
const getJ = (s, k, d = null) => s.get(k, { type: "json" }).then((v) => (v == null ? d : v));
// Private data lives under a new prefix. Old Netlify deploys (still reachable at their own deploy URLs)
// read the old keys without any login check, so the old keys are moved here and deleted.
const K = { entries: "p1/entries/", log: "p1/log", chat: "p1/chat" };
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
  if (!v) { v = randomBytes(32).toString("hex"); await s.set("secret", v); }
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
  return { base, extraStores, extraPlayers };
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
  if (!t && cookieOk) t = decodeURIComponent(((req.headers.get("cookie") || "").match(/(?:^|;\s*)dl_s=([^;]+)/) || [])[1] || "");
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", await secret(s)).update(body).digest("base64url");
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  let d; try { d = JSON.parse(Buffer.from(body, "base64url").toString()); } catch { return null; }
  if (!d.e || d.e < Date.now()) return null;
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

async function throttle(s, username, failed) {
  const k = "fails/" + username, f = await getJ(s, k, { n: 0, until: 0 });
  if (f.until > Date.now()) throw new Bad("Too many tries. Wait 15 minutes and try again.", 429);
  if (failed) { f.n += 1; if (f.n >= 8) { f.n = 0; f.until = Date.now() + 15 * 60e3; } await s.setJSON(k, f); }
  else if (f.n) await s.setJSON(k, { n: 0, until: 0 });
}

/* ---------- profiles ---------- */
async function publicProfile(s, pid) {
  const pr = await getJ(s, "profiles/" + pid, {});
  return { username: pr.username || null, displayName: pr.name || null, bio: pr.bio || "", trash: pr.trash || "", photo: pr.photo ? "/api/photo/" + pid + "?v=" + pr.photo : null, joined: pr.joined || null };
}
async function createAccount(s, pid, username, pw) {
  const pr = await getJ(s, "profiles/" + pid, {});
  if (pr.username && pr.username !== username) await s.delete("users/" + pr.username);
  await s.setJSON("users/" + username, { username, pid, ...hashPw(pw), created: new Date().toISOString(), since: Date.now() });
  await s.setJSON("profiles/" + pid, { ...pr, username, joined: pr.joined || todayET() });
}

/* ---------- rows ---------- */
function num(v, col, line) {
  const t = String(v ?? "").trim().replace(/[$,]/g, "");
  if (t === "") return 0;
  const x = Number(t);
  if (!Number.isFinite(x)) throw new Bad(`Line ${line}: ${col} must be a number, got "${t}".`);
  if (x < 0) throw new Bad(`Line ${line}: ${col} can't be negative.`);
  return x;
}
function cleanRows(raw, floor) {
  if (!Array.isArray(raw) || !raw.length) throw new Bad("No rows to save.");
  if (raw.length > MAX_ROWS) throw new Bad(`That's ${raw.length} rows; the limit is ${MAX_ROWS}.`);
  const out = {}, max = addDays(todayET(), 1);
  raw.forEach((r, i) => {
    const line = i + 1, d = String(r.date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) throw new Bad(`Line ${line}: date must look like 2026-12-05.`);
    if (d > max) throw new Bad(`Line ${line}: ${d} is in the future.`);
    if (d < floor) throw new Bad(`Line ${line}: ${d} is before this store's race start (${floor}).`);
    const o = { date: d };
    for (const c of MONEY) o[c] = Math.round(num(r[c], c, line) * 100) / 100;
    for (const c of ["sales", "listings"]) { const x = num(r[c], c, line); if (!Number.isInteger(x)) throw new Bad(`Line ${line}: ${c} must be a whole number.`); o[c] = x; }
    out[d] = o;
  });
  return Object.values(out);
}
function parseCSV(text) {
  const lines = String(text).replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const hi = lines.findIndex((l) => l.toLowerCase().replace(/\s/g, "").startsWith("date,"));
  if (hi < 0) throw new Bad("The first line must be the header: " + COLS.join(","));
  const head = lines[hi].split(",").map((h) => h.trim().toLowerCase());
  const miss = COLS.filter((c) => !head.includes(c));
  if (miss.length) throw new Bad("CSV is missing column(s): " + miss.join(", "));
  return lines.slice(hi + 1).map((l) => { const v = l.split(","), r = {}; head.forEach((h, j) => (r[h] = (v[j] || "").trim())); return r; });
}

/* ---------- routes ---------- */
// Logged-out visitors get names, photos and bios only: no stores, numbers, reports or listings.
async function lockedData(s, base) {
  const players = {};
  await Promise.all(Object.entries(base.players).map(async ([pid, p]) => {
    players[pid] = { name: p.name, art: p.art, profile: await publicProfile(s, pid), stores: [{ name: "Store", username: "hidden-" + pid, start: base.settings.start }] };
  }));
  const { admin, ...settings } = base.settings;
  return json({ settings, players, entries: {}, log: [], locked: true });
}
async function routeData(s, base, a) {
  if (!a) return await lockedData(s, base);
  const entries = {}, profiles = {};
  await Promise.all([
    ...Object.values(base.players).flatMap((p) => p.stores || []).map(async (st) => { entries[st.username] = await getJ(s, K.entries + st.username, []); }),
    ...Object.keys(base.players).map(async (pid) => { profiles[pid] = await publicProfile(s, pid); }),
  ]);
  for (const [pid, p] of Object.entries(base.players)) { delete p.keyHash; p.profile = profiles[pid]; }
  return json({ ...base, entries, log: await getJ(s, K.log, []) });
}

// Full daily history for one store, as CSV. Private like /api/data: logged-out visitors get a note instead.
async function entriesCSV(s, base, file, a) {
  const text = (body, status = 200, extra = {}) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...extra } });
  const username = decodeURIComponent(file).toLowerCase().replace(/\.csv$/, "");
  if (!a) return text("Drop League is private. Log in at https://drop-league.netlify.app/ in this browser, then open this link again.\n", 401);
  const own = ownerOf(base, username);
  if (!own) return text(`"${username}" isn't a store in the league.\n`, 404);
  const rows = await getJ(s, K.entries + username, []);
  const r2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
  const lines = [[...COLS, "profit"].join(","), ...rows.map((r) => [r.date, r2(r.revenue), r2(r.costs), r2(r.fees), r2(r.refunds), r.sales, r.listings, r2(r.revenue - r.costs - r.fees - r.refunds)].join(","))];
  // Shown as text in the browser tab; "Save as" keeps the .csv name.
  return text(lines.join("\n") + "\n", 200, { "content-disposition": `inline; filename="${username}.csv"` });
}

async function claim(s, base, b) {
  const key = String(b.key || "");
  if (key.length < 16) throw new Bad("That setup link isn't valid.");
  const h = sha(key);
  if (await getJ(s, "usedkeys/" + h)) throw new Bad("That setup link was already used. Log in instead, or ask Owen for a new one.");
  const resets = await getJ(s, "resets", {});
  let pid = Object.keys(base.players).find((id) => base.players[id].keyHash === h);
  const reset = !pid && Object.keys(resets).find((id) => resets[id] === h);
  pid = pid || reset;
  if (!pid) throw new Bad("That setup link isn't valid.");
  const pr = await getJ(s, "profiles/" + pid, {});
  if (!reset && pr.username) throw new Bad("This player already has a login. Log in instead.");
  const username = String(b.username || "").trim().toLowerCase();
  validUser(username); validPw(b.password);
  const taken = await getJ(s, "users/" + username);
  if (taken && taken.pid !== pid) throw new Bad("That username is taken.");
  if ((await getJ(s, "pending", [])).some((p) => p.username === username)) throw new Bad("That username is taken.");
  await createAccount(s, pid, username, b.password);
  await s.setJSON("usedkeys/" + h, true);
  if (reset) { delete resets[pid]; await s.setJSON("resets", resets); }
  return json({ ok: true, token: await makeToken(s, pid, username), player: pid, name: base.players[pid].name, admin: isAdmin(base, pid) });
}

async function login(s, base, b) {
  const username = String(b.username || "").trim().toLowerCase();
  if (!username || !b.password) throw new Bad("Enter your username and password.");
  await throttle(s, username, false);
  const rec = await getJ(s, "users/" + username);
  if (!rec || !checkPw(String(b.password), rec)) {
    await throttle(s, username, true);
    if (!rec && (await getJ(s, "pending", [])).some((p) => p.username === username)) throw new Bad("Your sign-up is waiting for Owen to approve it.", 401);
    throw new Bad("Wrong username or password.", 401);
  }
  return json({ ok: true, token: await makeToken(s, rec.pid, username), player: rec.pid, name: base.players[rec.pid]?.name, admin: isAdmin(base, rec.pid) });
}

async function signup(s, base, b) {
  const username = String(b.username || "").trim().toLowerCase();
  validUser(username); validPw(b.password);
  const name = clean(b.name, 30);
  if (!name) throw new Bad("Add your name.");
  const pending = await getJ(s, "pending", []);
  if ((await getJ(s, "users/" + username)) || pending.some((p) => p.username === username)) throw new Bad("That username is taken.");
  if (pending.length > 50) throw new Bad("Sign-ups are full right now. Text Owen.");
  const ebay = clean(b.ebay, 64).toLowerCase().replace(/^@/, "");
  if (ebay && !/^[a-z0-9][a-z0-9._-]{1,63}$/.test(ebay)) throw new Bad("eBay username: letters, numbers, dots, dashes or underscores.");
  if (ebay && ownerOf(base, ebay)) throw new Bad("That eBay store is already in the league.");
  const day1 = /^\d{4}-\d{2}-\d{2}$/.test(b.day1 || "") ? b.day1 : "";
  pending.push({ username, name, ebay, day1, contact: clean(b.contact, 80), ...hashPw(b.password), at: new Date().toISOString() });
  await s.setJSON("pending", pending);
  return json({ ok: true });
}

async function me(s, base, a) {
  const p = base.players[a.pid];
  return json({ ok: true, player: a.pid, username: a.username, name: p?.name, admin: isAdmin(base, a.pid), profile: await publicProfile(s, a.pid),
    aiKey: a.user.aiKey ? { hint: a.user.aiKeyHint, made: a.user.aiKeyMade } : null,
    setup: (await getJ(s, "profiles/" + a.pid, {})).setup || null });
}
async function aikey(s, a, b) {
  if (a.user.aiKey) await s.delete("aikeys/" + a.user.aiKey);
  if (b.revoke) {
    const { aiKey, aiKeyHint, aiKeyMade, ...rest } = a.user;
    await s.setJSON("users/" + a.username, rest);
    return json({ ok: true, revoked: true });
  }
  const key = "dl_" + randomBytes(18).toString("base64url");
  await s.setJSON("aikeys/" + sha(key), { username: a.username, pid: a.pid });
  await s.setJSON("users/" + a.username, { ...a.user, aiKey: sha(key), aiKeyHint: key.slice(-4), aiKeyMade: todayET() });
  return json({ ok: true, key, hint: key.slice(-4) });
}

async function profile(s, a, b) {
  const k = "profiles/" + a.pid, pr = await getJ(s, k, {});
  if ("name" in b) pr.name = clean(b.name, 30) || null;
  if ("bio" in b) pr.bio = clean(b.bio, 280);
  if ("trash" in b) pr.trash = clean(b.trash, 80);
  if (b.setup && typeof b.setup === "object") {
    // Private: how this player sends numbers (shown only to them, used to build their AI prompts).
    const s0 = b.setup, pick = (v, ok) => (ok.includes(v) ? v : null);
    pr.setup = {
      ai: pick(s0.ai, ["claude-chrome", "claude", "grok", "chatgpt", "other", "manual"]),
      profile: pick(s0.profile, ["yes", "no", "unsure"]),
      ext: pick(s0.ext, ["yes", "no", "unsure"]),
      email: clean(s0.email, 120),
      mailConnected: pick(s0.mailConnected, ["yes", "no", "unsure"]),
      handFulfill: pick(s0.handFulfill, ["amazon", "other", "rarely"]),
      time: /^\d{2}:\d{2}$/.test(s0.time || "") ? s0.time : "09:00",
      done: todayET(),
    };
  }
  if (b.removePhoto) { pr.photo = null; await s.delete("photos/" + a.pid); }
  if (b.photo) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo));
    if (!m) throw new Bad("Photo must be a JPG, PNG or WebP image.");
    if (m[2].length > 700000) throw new Bad("That photo is too big. Try a smaller one.");
    await s.setJSON("photos/" + a.pid, { type: m[1], data: m[2] });
    pr.photo = Date.now();
  }
  await s.setJSON(k, pr);
  return json({ ok: true, profile: await publicProfile(s, a.pid) });
}

async function changePw(s, a, b) {
  if (!checkPw(String(b.old || ""), a.user)) throw new Bad("Your current password is wrong.");
  validPw(b.new);
  const since = Date.now();
  await s.setJSON("users/" + a.username, { ...a.user, ...hashPw(b.new), since });
  return json({ ok: true, token: await makeToken(s, a.pid, a.username) });
}

async function photo(s, pid) {
  const p = await getJ(s, "photos/" + pid);
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(p.data, "base64"), { headers: { "content-type": p.type, "cache-control": "public, max-age=31536000, immutable" } });
}

async function admin(s, base, a, route, b) {
  if (!isAdmin(base, a.pid)) throw new Bad("Only the league admin can do that.", 403);
  const pending = await getJ(s, "pending", []);
  if (route === "admin/pending") return json({ ok: true, pending: pending.map(({ salt, hash, ...rest }) => rest) });
  if (route === "admin/decline") {
    await s.setJSON("pending", pending.filter((p) => p.username !== b.username));
    return json({ ok: true });
  }
  if (route === "admin/approve") {
    const p = pending.find((x) => x.username === b.username);
    if (!p) throw new Bad("That request is gone.");
    if (await getJ(s, "users/" + p.username)) throw new Bad("That username is taken now.");
    if (b.player) {
      // Link the sign-up to an existing player who has no login yet (keeps their stores, art and history).
      const pid0 = String(b.player);
      if (!base.players[pid0]) throw new Bad("No such player.");
      const pr0 = await getJ(s, "profiles/" + pid0, {});
      if (pr0.username) throw new Bad(base.players[pid0].name + " already has a login.");
      await s.setJSON("users/" + p.username, { username: p.username, pid: pid0, salt: p.salt, hash: p.hash, created: new Date().toISOString(), since: Date.now() });
      await s.setJSON("profiles/" + pid0, { ...pr0, username: p.username, joined: pr0.joined || todayET() });
      await s.setJSON("pending", pending.filter((x) => x.username !== p.username));
      return json({ ok: true, player: pid0, name: base.players[pid0].name, linked: true });
    }
    let pid = p.username.replace(/[^a-z0-9]/g, "").slice(0, 16) || "player";
    while (base.players[pid]) pid += Math.floor(Math.random() * 10);
    const extra = await getJ(s, "players-extra", {});
    const start = p.day1 && p.day1 <= todayET() ? p.day1 : todayET();
    extra[pid] = { name: p.name, stores: p.ebay && !ownerOf(base, p.ebay) ? [{ name: p.ebay, username: p.ebay, start }] : [] };
    await s.setJSON("players-extra", extra);
    await s.setJSON("users/" + p.username, { username: p.username, pid, salt: p.salt, hash: p.hash, created: new Date().toISOString(), since: Date.now() });
    await s.setJSON("profiles/" + pid, { username: p.username, joined: todayET() });
    await s.setJSON("pending", pending.filter((x) => x.username !== p.username));
    return json({ ok: true, player: pid, name: p.name });
  }
  if (route === "admin/reset") {
    const pid = String(b.player || "");
    if (!base.players[pid]) throw new Bad("No such player.");
    const key = randomBytes(18).toString("base64url");
    const resets = await getJ(s, "resets", {});
    resets[pid] = sha(key);
    await s.setJSON("resets", resets);
    return json({ ok: true, link: "/?setup=" + key });
  }
  throw new Bad("Not found", 404);
}

async function chatPost(s, base, entry) {
  const chat = await getJ(s, K.chat, []);
  chat.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ...entry });
  await s.setJSON(K.chat, chat.slice(-500));
}
const REACTIONS = ["🔥", "💀", "😂", "🧢", "👀"];
async function react(s, a, b) {
  // Toggle the player's reaction on a message (player message or unlock).
  const emoji = String(b.emoji || "");
  if (!REACTIONS.includes(emoji)) throw new Bad("That reaction isn't available.");
  const log = await getJ(s, K.chat, []);
  const m = log.find((x) => x.id === String(b.id || ""));
  if (!m) throw new Bad("That message is gone.");
  const rx = m.reactions || {};
  const who = new Set(rx[emoji] || []);
  if (who.has(a.pid)) who.delete(a.pid); else who.add(a.pid);
  if (who.size) rx[emoji] = [...who]; else delete rx[emoji];
  m.reactions = rx; m.up = Date.now();
  await s.setJSON(K.chat, log);
  return json({ ok: true, reactions: rx });
}
const CARD_TYPES = ["day", "race", "taunt", "week", "player", "milestone", "badge", "projection", "record", "wrapped"];
function cleanCard(c) {
  if (c == null) return null;
  if (typeof c !== "object" || Array.isArray(c) || !CARD_TYPES.includes(c.type)) throw new Bad("That card type isn't supported.");
  const raw = JSON.stringify(c);
  if (raw.length > 6000) throw new Bad("That card is too big.");
  return JSON.parse(raw);
}
async function chat(s, base, a, b) {
  const text = clean(b.text, 500), card = cleanCard(b.card);
  if (!text && !card) throw new Bad("Type a message first.");
  if (b.key) {
    // Automatic posts (badges, milestones, weekly wraps): any player's browser may notice one first, so post each only once.
    const key = String(b.key).slice(0, 100);
    const seen = await getJ(s, "p1/announced", []);
    if (seen.includes(key)) return json({ ok: true, dup: true });
    await s.setJSON("p1/announced", [...seen, key].slice(-2000));
    const about = card && base.players[card.pid] ? card.pid : a.pid;
    await chatPost(s, base, { pid: about, system: true, auto: true, text, card });
    return json({ ok: true });
  }
  const chatLog = await getJ(s, K.chat, []);
  const mine = chatLog.filter((m) => m.pid === a.pid);
  if (mine.length && Date.now() - mine[mine.length - 1].at < 600) throw new Bad("Slow down a sec.", 429);
  // Replies point at an earlier message (player message or unlock) by id.
  const reply = b.reply ? String(b.reply).slice(0, 40) : null;
  if (reply && !chatLog.some((m) => m.id === reply)) throw new Bad("That message is gone, so you can't reply to it.");
  // @mentions: players tagged in the text (matched by name or login), so their badge can flag it.
  const handles = Object.entries(base.players).map(([pid, p]) => [pid, [pid, String(p.name || "").replace(/\s+/g, "")].map((h) => h.toLowerCase())]);
  const tagged = [...new Set([...(text || "").matchAll(/@([A-Za-z0-9_.]+)/g)].map((m) => m[1].toLowerCase().replace(/\.+$/, "")))];
  const users = await Promise.all(tagged.map((t) => getJ(s, "users/" + t)));
  const mentions = [...new Set(tagged.flatMap((t, i) => [...handles.filter(([, hs]) => hs.includes(t)).map(([pid]) => pid), ...(users[i]?.pid ? [users[i].pid] : [])]))];
  await chatPost(s, base, { pid: a.pid, text, card, ...(reply ? { reply } : {}), ...(mentions.length ? { mentions } : {}) });
  return json({ ok: true });
}

async function report(s, base, a, body) {
  const username = String(body.store || "").toLowerCase();
  const own = ownerOf(base, username);
  if (!own) throw new Bad(`"${username}" isn't a store in the league.`);
  // The league admin can report for any store; everyone else only for their own.
  if (own.pid !== a.pid && !isAdmin(base, a.pid)) throw new Bad(`${own.s.name} belongs to ${own.p.name}. You can only report for your own stores.`, 403);
  const floor = own.s.start > base.settings.start ? own.s.start : base.settings.start;
  const rows = cleanRows(body.rows, floor);
  const k = K.entries + username;
  const map = Object.fromEntries((await getJ(s, k, [])).map((r) => [r.date, r]));
  const replaced = rows.filter((r) => map[r.date]).length;
  for (const r of rows) map[r.date] = r;
  const all = Object.values(map).sort((x, y) => (x.date < y.date ? -1 : 1));
  await s.setJSON(k, all);
  const profit = rows.reduce((t, r) => t + r.revenue - r.costs - r.fees - r.refunds, 0);
  const days = rows.map((r) => r.date).sort();
  const log = await getJ(s, K.log, []);
  log.unshift({ store: username, by: base.players[a.pid].name, byId: a.pid, from: days[0], to: days[days.length - 1], days: rows.length,
    profit: Math.round(profit * 100) / 100, replaced, at: new Date().toISOString().slice(0, 19) + "Z" });
  await s.setJSON(K.log, log.slice(0, 300));
  const p2 = Math.round(profit * 100) / 100, who2 = own.p.name;
  const r2 = (x) => Math.round(x * 100) / 100;
  const card = { type: "day", pid: own.pid, name: who2, store: own.s.name, from: days[0], to: days[days.length - 1], days: rows.length, profit: p2,
    sales: rows.reduce((t, r) => t + r.sales, 0), revenue: r2(rows.reduce((t, r) => t + r.revenue, 0)),
    trend: all.filter((r) => r.date <= days[days.length - 1]).slice(-7).map((r) => [r.date, r2(r.revenue - r.costs - r.fees - r.refunds)]) };
  const byAdmin = own.pid !== a.pid ? ` (saved by ${base.players[a.pid].name})` : "";
  await chatPost(s, base, { pid: own.pid, system: true, card,
    text: `${who2} logged ${rows.length === 1 ? days[0] : rows.length + " days (" + days[0] + " to " + days[days.length - 1] + ")"} for ${own.s.name}: ${p2 < 0 ? "-" : "+"}$${Math.abs(p2).toFixed(2)}${replaced ? " (correction)" : ""}${byAdmin}` });
  return json({ ok: true, store: own.s.name, days: rows.length, replaced, profit: p2 });
}

async function addStore(s, base, extraStores, a, b) {
  const target = String(b.player || a.pid);
  if (!base.players[target]) throw new Bad("That player isn't in the league.");
  if (target !== a.pid) throw new Bad("You can only add stores for yourself.", 403);
  const name = clean(b.name, 60), username = String(b.username || "").trim().toLowerCase().replace(/^@/, ""), start = String(b.start || "");
  if (!name) throw new Bad("Store name is missing.");
  if (!/^[a-z0-9][a-z0-9._-]{1,63}$/.test(username)) throw new Bad("eBay username: letters, numbers, dots, dashes or underscores.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > addDays(todayET(), 1)) throw new Bad("Start date must be a real date that isn't in the future.");
  if (ownerOf(base, username)) throw new Bad(`"${username}" is already in the league.`);
  (extraStores[target] = extraStores[target] || []).push({ name, username, start });
  await s.setJSON("stores", extraStores);
  return json({ ok: true, player: base.players[target].name, name, username, start, count: (base.players[target].stores || []).length + 1 });
}

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const s = db();
  try {
    if (req.method === "GET" && route.startsWith("photo/")) return await photo(s, route.slice(6).replace(/[^a-z0-9]/g, ""));
    if (req.method === "GET" && route === "ping") {
      const t = new Date().toISOString(); await s.setJSON("ping", { t });
      return json({ ok: (await getJ(s, "ping"))?.t === t, t });
    }
    if (req.method === "GET" && route === "chat" && (await getJ(s, "p1/migrated"))) {
      // Chat is checked often, so answer it before loading the rest of the league.
      if (!(await auth(req, s, true))) return json({ ok: true, locked: true, messages: [], now: Date.now() });
      const since = Number(url.searchParams.get("since") || 0);
      const all = await getJ(s, K.chat, []);
      // m.up = last time reactions changed, so pollers pick up new reactions on old messages too.
      return json({ ok: true, messages: (since ? all.filter((m) => (m.up || m.at) > since) : all).slice(-200), now: Date.now() });
    }
    const { base, extraStores } = await loadLeague(url, s);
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
        rows = q.get("days").split(";").map((x) => x.trim()).filter(Boolean).map((x) => {
          const v = x.split(","), r = {};
          COLS.forEach((c, i) => (r[c] = (v[i] ?? "").trim()));
          return r;
        });
      } else {
        const row = { date: q.get("date") };
        for (const c of COLS.slice(1)) row[c] = q.get(c) ?? "";
        rows = [row];
      }
      const out = await report(s, base, await reportAuth(req, s, url, null), { store: q.get("store"), rows });
      const body = await out.json();
      const span = rows.length === 1 ? rows[0].date : `${rows.length} days`;
      return json({ ...body, message: `Saved ${body.store}, ${span}: net profit $${body.profit.toFixed(2)}.` });
    }
    if (req.method === "GET" && route === "admin/pending") return await admin(s, base, await needAuth(req, s), route, {});
    if (req.method !== "POST") return json({ error: "Not found" }, 404);
    if (Number(req.headers.get("content-length") || 0) > 1_000_000) throw new Bad("That's too much data in one go.");
    const csv = (req.headers.get("content-type") || "").includes("text/csv");
    const b = csv ? { store: url.searchParams.get("store"), rows: parseCSV(await req.text()) }
      : await req.json().catch(() => { throw new Bad("Couldn't read that request."); });
    switch (route) {
      case "claim": return await claim(s, base, b);
      case "login": return await login(s, base, b);
      case "signup": return await signup(s, base, b);
      case "profile": return await profile(s, await needAuth(req, s), b);
      case "password": return await changePw(s, await needAuth(req, s), b);
      case "report": return await report(s, base, await reportAuth(req, s, url, b), b);
      case "chat": return await chat(s, base, await needAuth(req, s), b);
      case "react": return await react(s, await needAuth(req, s), b);
      case "aikey": return await aikey(s, await needAuth(req, s), b);
      case "store": return await addStore(s, base, extraStores, await needAuth(req, s), b);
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
