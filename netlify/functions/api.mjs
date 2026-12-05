// Drop League backend: one Netlify Function, data kept in Netlify Blobs.
// Routes (all under /api/):
//   GET  data              everything the scoreboard needs
//   POST whoami   {key}    which player a private key belongs to
//   POST report   {key, store, rows:[{date,revenue,costs,fees,refunds,sales,listings}]}
//        or text/csv body with ?key=&store=  (for bots)
//   POST store    {key, player, name, username, start}
// Keys are never stored: data.json holds only their SHA-256 hashes.
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const COLS = ["date", "revenue", "costs", "fees", "refunds", "sales", "listings"];
const MONEY = ["revenue", "costs", "fees", "refunds"];
const MAX_ROWS = 400;

class Bad extends Error {}
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const todayET = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function loadBase(url, db) {
  const base = await (await fetch(new URL("/data.json", url), { headers: { "cache-control": "no-cache" } })).json();
  const extra = (await db.get("stores", { type: "json" })) || {};
  for (const [pid, list] of Object.entries(extra)) {
    const p = base.players[pid];
    if (!p) continue;
    p.stores = p.stores || [];
    for (const s of list) if (!p.stores.some((x) => x.username === s.username)) p.stores.push(s);
  }
  return { base, extra };
}

function who(base, key) {
  if (!key || String(key).length < 16) return null;
  const h = sha(key);
  for (const [pid, p] of Object.entries(base.players)) if (p.keyHash && p.keyHash === h) return pid;
  return null;
}
const isAdmin = (base, pid) => pid && base.settings.admin === pid;
function ownerOf(base, username) {
  for (const [pid, p] of Object.entries(base.players)) for (const s of p.stores || []) if (s.username === username) return { pid, p, s };
  return null;
}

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
    for (const c of ["sales", "listings"]) {
      const x = num(r[c], c, line);
      if (!Number.isInteger(x)) throw new Bad(`Line ${line}: ${c} must be a whole number.`);
      o[c] = x;
    }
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

async function report(db, base, key, body) {
  const pid = who(base, key);
  if (!pid) throw new Bad("That private link isn't valid. Ask Owen for yours.");
  const username = String(body.store || "").toLowerCase();
  const own = ownerOf(base, username);
  if (!own) throw new Bad(`"${username}" isn't a store in the league.`);
  if (own.pid !== pid && !isAdmin(base, pid)) throw new Bad(`${own.s.name} belongs to ${own.p.name}. You can only report for your own stores.`);
  const floor = own.s.start > base.settings.start ? own.s.start : base.settings.start;
  const rows = cleanRows(body.rows, floor);
  const k = "entries/" + username;
  const have = (await db.get(k, { type: "json" })) || [];
  const map = Object.fromEntries(have.map((r) => [r.date, r]));
  const replaced = rows.filter((r) => map[r.date]).length;
  for (const r of rows) map[r.date] = r;
  await db.setJSON(k, Object.values(map).sort((a, b) => (a.date < b.date ? -1 : 1)));
  const profit = rows.reduce((a, r) => a + r.revenue - r.costs - r.fees - r.refunds, 0);
  const days = rows.map((r) => r.date).sort();
  const log = (await db.get("log", { type: "json" })) || [];
  log.unshift({ store: username, by: base.players[pid].name, from: days[0], to: days[days.length - 1], days: rows.length,
    profit: Math.round(profit * 100) / 100, replaced, at: new Date().toISOString().slice(0, 19) + "Z" });
  await db.setJSON("log", log.slice(0, 300));
  return { ok: true, store: own.s.name, days: rows.length, replaced, profit: Math.round(profit * 100) / 100 };
}

async function addStore(db, base, extra, key, body) {
  const pid = who(base, key);
  if (!pid) throw new Bad("That private link isn't valid. Ask Owen for yours.");
  const target = String(body.player || pid);
  if (!base.players[target]) throw new Bad("That player isn't in the league.");
  if (target !== pid && !isAdmin(base, pid)) throw new Bad("You can only add stores for yourself.");
  const name = String(body.name || "").trim(), username = String(body.username || "").trim().toLowerCase().replace(/^@/, ""), start = String(body.start || "");
  if (!name || name.length > 60) throw new Bad("Store name is missing or longer than 60 characters.");
  if (!/^[a-z0-9][a-z0-9._-]{1,63}$/.test(username)) throw new Bad("eBay username: letters, numbers, dots, dashes or underscores.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > addDays(todayET(), 1)) throw new Bad("Start date must be a real date that isn't in the future.");
  if (ownerOf(base, username)) throw new Bad(`"${username}" is already in the league.`);
  (extra[target] = extra[target] || []).push({ name, username, start });
  await db.setJSON("stores", extra);
  return { ok: true, player: base.players[target].name, name, username, start, count: (base.players[target].stores || []).length + 1 };
}

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const db = getStore({ name: "league", consistency: "strong" });
  try {
    const { base, extra } = await loadBase(url, db);
    if (req.method === "GET" && route === "data") {
      const entries = {};
      await Promise.all(Object.values(base.players).flatMap((p) => p.stores || []).map(async (s) => {
        entries[s.username] = (await db.get("entries/" + s.username, { type: "json" })) || [];
      }));
      const log = (await db.get("log", { type: "json" })) || [];
      for (const p of Object.values(base.players)) delete p.keyHash;
      return json({ ...base, entries, log });
    }
    if (req.method === "GET" && route === "ping") {
      const t = new Date().toISOString();
      await db.setJSON("ping", { t });
      const back = await db.get("ping", { type: "json" });
      return json({ ok: back && back.t === t, t });
    }
    if (req.method !== "POST") return json({ error: "Not found" }, 404);
    const csv = (req.headers.get("content-type") || "").includes("text/csv");
    const body = csv
      ? { key: url.searchParams.get("key"), store: url.searchParams.get("store"), rows: parseCSV(await req.text()) }
      : await req.json().catch(() => { throw new Bad("Couldn't read that request."); });
    const key = body.key || url.searchParams.get("key");
    if (route === "whoami") {
      const pid = who(base, key);
      return pid ? json({ ok: true, player: pid, name: base.players[pid].name, admin: isAdmin(base, pid) }) : json({ ok: false, error: "That private link isn't valid." }, 401);
    }
    if (route === "report") return json(await report(db, base, key, body));
    if (route === "store") return json(await addStore(db, base, extra, key, body));
    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof Bad) return json({ ok: false, error: e.message }, 400);
    console.error(e);
    return json({ ok: false, error: "Something went wrong on the server. Try again in a minute." }, 500);
  }
};

export const config = { path: "/api/*" };
