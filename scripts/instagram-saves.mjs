#!/usr/bin/env node
// The weekly reader of the Instagram videos the owner saved (the owner,
// 2026-12-27: "Build export version"). The plan and its limits are in
// scripts/lib/instagramSaves.mjs. A weekly run on the owner's Mac calls these
// commands one after another; the reading of the pictures, the dictionary
// check and the writing of each card are the run's own work, between them.
//
//   node scripts/instagram-saves.mjs ingest <file | folder | .zip> ...
//       Reads Instagram's export of the Saved list (saved_posts.json and
//       saved_collections.json, in either of the ways Instagram writes them)
//       and remembers every post not seen before. Nothing else of an export
//       is unpacked or read.
//   node scripts/instagram-saves.mjs next
//       Read only. The videos to read this run: those opened earlier and not
//       judged yet, then new ones, likeliest French first, as many as today
//       still has room for (10 a day).
//   node scripts/instagram-saves.mjs frames <code>
//       Opens that one post with no account signed in and saves pictures of
//       its video. Refuses past 10 a day, waits 8 seconds after the one
//       before, and after a block, a robot check or two failures in a row
//       opens nothing more that day.
//   node scripts/instagram-saves.mjs lookup <word> ... [--cnrtl] [--wiktionnaire]
//       Read only. What Larousse and Le Robert say of each word, with the
//       page's address. "pétard::en pétard" reads the entry of "pétard" and
//       shows its lines about "en pétard".
//   node scripts/instagram-saves.mjs mark <code> not-french|no-text [--note "..."]
//       The run's judgment of a video with no cards to propose.
//   node scripts/instagram-saves.mjs creator <username> french
//       Someone whose videos teach French: theirs are read first.
//   node scripts/instagram-saves.mjs propose <code> <cards.json>
//       The cards the run proposes from that video ({ cards: [...],
//       leftOut: [...] }; the shape is tidyCards' in instagramSaves.mjs).
//       Reads the owner's deck, read only, to say which they already have.
//   node scripts/instagram-saves.mjs note <id> "<text>"   |   note <id> --clear
//       Something the owner should see once, such as no export in Drive.
//   node scripts/instagram-saves.mjs proposals
//       Read only. What waits for the owner, for the page that asks them.
//   node scripts/instagram-saves.mjs add <code> [--only 1,3] [--back 2="..."] [--dry-run]
//       The owner approved: adds that video's waiting cards to their French
//       deck (all of them, or only the numbers given; --back changes a card's
//       English first). A card they have is left as it is.
//   node scripts/instagram-saves.mjs decline <code>
//       The owner wanted none of that video's cards.
//   node scripts/instagram-saves.mjs status
//       Read only. Counts.
//
// What it remembers is kept outside git, in the main checkout's
// .claude/instagram-saves/ (or INSTAGRAM_SAVES_DIR). Deck commands take
// --email <the owner's address> when ADMIN_EMAIL isn't set. One command that
// changes anything runs at a time; a second waits for the first.
//
// Exit codes: 0 done; 1 a mistake in the call; 2 cards wait; 3 Instagram
// stopped the reader; 4 today's limit is reached.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  MAX_A_DAY, parseExport, mergeSaves, withShape, pickNext, canOpen, noteOpen, noteResult, tidyCards, proposalsOf, countsOf,
  isCode, postOf, offered, chooseCards, settleCards, readArgs, numbersOf, backsOf,
} from "./lib/instagramSaves.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAIN = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(ROOT) ? path.resolve(ROOT, "..", "..", "..") : ROOT;
const DIR = process.env.INSTAGRAM_SAVES_DIR || path.join(MAIN, ".claude", "instagram-saves");
const STATE = path.join(DIR, "state.json");
const LOCK = path.join(DIR, "lock");
// Pictures older than this are cleared when the next video is read, unless
// their video still waits to be judged.
const PICTURES_KEPT_DAYS = 21;

const [command, ...rest] = process.argv.slice(2);

const say = (x) => console.log(typeof x === "string" ? x : JSON.stringify(x, null, 2));
const stop = (message, code = 1) => { console.error(message); process.exit(code); };
const pad = (n) => String(n).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = (spec) => { try { return readArgs(rest, spec); } catch (e) { return stop(e.message); } };

function load() {
  if (!fs.existsSync(STATE)) return withShape(null);
  return withShape(JSON.parse(fs.readFileSync(STATE, "utf8")));
}
function save(state) {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${STATE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
  fs.renameSync(tmp, STATE);
}
function known(state, code) {
  if (!isCode(code)) stop(`"${code}" isn't a post's code (the part after /reel/ or /p/ in its link).`);
  const s = state.saves[code];
  if (!s) stop(`No saved post ${code} is known. Read the export first with "ingest".`);
  return s;
}

// One command that changes anything at a time: each reads what is remembered,
// works, and writes it back whole, so two at once would lose one's work (a
// counted video, a block, the owner's choice). The second waits. A lock left
// by a command that died is taken over.
let holding = false;
process.on("exit", () => { if (holding) try { fs.rmSync(LOCK, { force: true }); } catch { /* gone already */ } });
async function alone(work) {
  fs.mkdirSync(DIR, { recursive: true });
  const giveUp = Date.now() + 12 * 60 * 1000;
  for (;;) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: "wx" }); holding = true; break; } catch (e) {
      if (e.code !== "EEXIST") throw e;
      let dead = false;
      try { process.kill(Number(fs.readFileSync(LOCK, "utf8")) || -1, 0); } catch (k) { dead = k.code !== "EPERM"; }
      let old = false;
      try { old = Date.now() - fs.statSync(LOCK).mtimeMs > 20 * 60 * 1000; } catch { dead = true; }
      if (dead || old) { fs.rmSync(LOCK, { force: true }); continue; }
      if (Date.now() > giveUp) stop("Another command of the reader is still running.");
      await sleep(400);
    }
  }
  try { return await work(); } finally { fs.rmSync(LOCK, { force: true }); holding = false; }
}

// ── ingest ──────────────────────────────────────────────────────────────

const SAVED_FILE = /saved_(posts|collections)[^\\/]*\.(json|html)$/i;

function filesIn(target) {
  const stat = fs.statSync(target);
  if (stat.isFile() && /\.zip$/i.test(target)) {
    const out = path.join(DIR, "inbox", path.basename(target).replace(/\.zip$/i, ""));
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    // Only the Saved list's own two files are taken out of the archive: an
    // export can also hold messages, which this never unpacks.
    try {
      execFileSync("unzip", ["-o", "-q", target, "*saved_posts*", "*saved_collections*", "-d", out], { stdio: "pipe" });
    } catch (e) {
      // unzip answers 11 when nothing in the archive matches.
      if (e.status !== 11) throw e;
    }
    return filesIn(out);
  }
  if (stat.isFile()) return [target];
  const found = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (SAVED_FILE.test(p)) found.push(p);
    }
  };
  walk(target);
  return found.sort();
}

function ingest() {
  const { plain } = args({ plain: 20 });
  if (!plain.length) stop("Which file? Give the export's saved_posts.json, its folder, or its .zip.");
  const state = load();
  const nowIso = new Date().toISOString();
  const report = [];
  for (const target of plain) {
    if (!fs.existsSync(target)) stop(`There is no ${target}.`);
    const files = filesIn(target);
    if (!files.length) report.push({ file: target, posts: 0, new: 0, note: "No Saved list was found in it." });
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      let data = text;
      if (/\.json$/i.test(file) || /^\s*[[{]/.test(text)) {
        try { data = JSON.parse(text); } catch { data = text; }
      }
      const items = parseExport(data);
      const added = mergeSaves(state, items, nowIso);
      report.push({ file, posts: items.length, new: added });
      state.exports = [...state.exports, { file: path.basename(file), at: nowIso, posts: items.length, new: added }].slice(-40);
    }
  }
  // An export was read: a note that none was found no longer holds.
  if (report.some((r) => r.posts > 0)) for (const id of Object.keys(state.notes)) if (id.startsWith("no-export")) delete state.notes[id];
  save(state);
  say({ read: report, ...countsOf(state) });
}

// ── frames ──────────────────────────────────────────────────────────────

const picturesOf = (code) => path.join(DIR, "pictures", code);
const hasPictures = (s) => (s.sheets || []).length > 0 && s.sheets.every((f) => fs.existsSync(f));

function clearOldPictures(state) {
  const root = path.join(DIR, "pictures");
  if (!fs.existsSync(root)) return;
  const cutoff = Date.now() - PICTURES_KEPT_DAYS * 24 * 3600 * 1000;
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const p = path.join(root, e.name);
    if (!e.isDirectory() || state.saves[e.name]?.status === "read") continue;
    if (fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p, { recursive: true, force: true });
  }
}

async function frames() {
  const { plain } = args({ plain: 1 });
  const code = plain[0];
  if (!isCode(code)) stop("Which video? Give the code from its link.");
  // The tests put a stand-in here for the browser. The limits are kept by
  // this command either way.
  const reader = process.env.INSTAGRAM_SAVES_READER
    ? await import(pathToFileURL(path.resolve(process.env.INSTAGRAM_SAVES_READER)).href)
    : await import("./lib/instagramReader.mjs");
  const refuse = (may) => {
    say({ code, opened: false, why: may.why, says: may.says });
    process.exit(may.why === "blocked" ? 3 : may.why === "limit" ? 4 : 1);
  };

  const state = load();
  // A post named by hand, for a trial: remembered like one from the export.
  if (!state.saves[code]) mergeSaves(state, [{ ...postOf(`instagram.com/reel/${code}/`) }], new Date().toISOString());
  const s = state.saves[code];
  // Only a post not dealt with yet is opened: a new one, or one whose
  // pictures are gone before the run judged it.
  if (!(s.status === "new" || (s.status === "read" && !hasPictures(s)))) {
    refuse({ why: "dealt-with", says: `That video was already dealt with (${s.status}).` });
  }
  const missing = reader.missingTool ? reader.missingTool() : null;
  if (missing) stop(`Nothing was opened: ${missing}`);

  let may = canOpen(state, code, { today: localDay(), now: Date.now() });
  if (!may.ok) refuse(may);
  if (may.waitMs) await sleep(may.waitMs);
  // The day is read again after the wait, in case midnight passed.
  const today = localDay();
  may = canOpen(state, code, { today, now: Date.now() });
  if (!may.ok) refuse(may);
  noteOpen(state, code, { today, now: Date.now() });
  save(state);
  clearOldPictures(state);

  const dir = picturesOf(code);
  fs.rmSync(dir, { recursive: true, force: true });
  let got;
  try {
    got = await reader.readPost(code, { dir, kind: s.kind });
  } catch (e) {
    got = { status: "failed", why: String(e?.message || e).split("\n")[0].slice(0, 200), sheets: [] };
  }
  noteResult(state, code, got, { today, nowIso: new Date().toISOString(), now: Date.now() });
  save(state);
  const day = state.days[today];
  say({
    code, url: s.url, ...got, openedToday: day.opened.length,
    leftToday: day.blocked ? 0 : Math.max(0, MAX_A_DAY - day.opened.length),
    ...(day.blocked ? { stoppedForToday: day.blocked.why } : null),
  });
  if (day.blocked) process.exit(3);
}

// ── the run's judgments ─────────────────────────────────────────────────

function mark() {
  const a = args({ values: ["--note"], plain: 2 });
  const [code, status] = a.plain;
  if (!["not-french", "no-text"].includes(status)) stop('Mark it "not-french" or "no-text".');
  const state = load();
  const s = known(state, code);
  if (!["new", "read"].includes(s.status)) stop(`${code} was already dealt with (${s.status}); it isn't marked again.`);
  s.status = status;
  s.note = a.value("--note") || null;
  s.judgedAt = new Date().toISOString();
  save(state);
  say({ code, status });
}

function creator() {
  const [name, what] = args({ plain: 2 }).plain;
  if (!name || what !== "french") stop('Say who, then "french".');
  const state = load();
  state.creators[name.replace(/^@/, "")] = "french";
  save(state);
  say({ creators: Object.keys(state.creators).sort() });
}

function note() {
  const a = args({ flags: ["--clear"], plain: 2 });
  const [id, text] = a.plain;
  if (!id || !/^[a-z0-9:._-]{3,60}$/i.test(id)) stop("Give the note a short id, such as no-export:2026-12-27.");
  const state = load();
  if (a.has("--clear")) delete state.notes[id];
  else if (!String(text || "").trim()) stop("What does the note say?");
  else state.notes[id] = { text: String(text).replace(/\s+/g, " ").trim().slice(0, 500), at: new Date().toISOString() };
  save(state);
  say({ notes: Object.keys(state.notes) });
}

async function lookup() {
  const a = args({ flags: ["--cnrtl", "--wiktionnaire"], plain: 30 });
  if (!a.plain.length) stop('Which words? For a phrase inside a word\'s entry: "pétard::en pétard".');
  const { lookUp, DEFAULT_SITES } = await import("./lib/dictionaryLookup.mjs");
  const sites = [...DEFAULT_SITES, ...(a.has("--cnrtl") ? ["cnrtl"] : []), ...(a.has("--wiktionnaire") ? ["wiktionnaire"] : [])];
  say(await lookUp(a.plain, { sites }));
}

// ── the deck ────────────────────────────────────────────────────────────

async function ownerAndDb(given) {
  const { loadEnv } = await import("./lib/loadEnv.mjs");
  loadEnv(ROOT);
  const email = String(given || process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!email) stop("Whose deck? Pass --email with the owner's address, or set ADMIN_EMAIL.");
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) stop("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY aren't set (.env.local).");
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  let userId = null;
  for (let page = 1; page <= 20 && !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) stop(`Couldn't look up the owner's account: ${error.message}`);
    userId = (data?.users || []).find((u) => String(u.email || "").toLowerCase() === email)?.id || null;
    if ((data?.users || []).length < 200) break;
  }
  if (!userId) stop("No account has that address.");
  return { db, userId };
}

async function propose() {
  const a = args({ values: ["--email"], plain: 2 });
  const [code, file] = a.plain;
  const state = load();
  const s = known(state, code);
  // Cards that wait are never replaced: the owner may be answering them by
  // their numbers.
  if (!["new", "read"].includes(s.status)) stop(`${code} was already dealt with (${s.status}); nothing new is proposed for it.`);
  if (!file || !fs.existsSync(file)) stop("Give the file with the cards.");
  const given = JSON.parse(fs.readFileSync(file, "utf8"));
  const { cards, problems } = tidyCards(given.cards);
  if (problems.length) stop(`Nothing was recorded:\n- ${problems.join("\n- ")}`);
  if (!cards.length) stop('No cards. A video with nothing to propose is marked "not-french" or "no-text".');
  const { checkAgainstDeck } = await import("./lib/instagramDeck.mjs");
  const { db, userId } = await ownerAndDb(a.value("--email"));
  const beside = await checkAgainstDeck({ db, userId, cards, code });
  s.cards = cards.map((c, i) => ({ ...c, have: beside[i].have, ...(beside[i].like ? { like: beside[i].like } : null) }));
  s.leftOut = (Array.isArray(given.leftOut) ? given.leftOut : [])
    .map((x) => ({ text: String(x?.text || "").trim(), why: String(x?.why || "").trim() })).filter((x) => x.text);
  // With nothing to ask the owner about, the video is done.
  s.status = s.cards.some(offered) ? "proposed" : "in-deck";
  s.proposedAt = new Date().toISOString();
  if (s.owner) state.creators[s.owner] = "french";
  save(state);
  say({
    code, status: s.status, proposed: s.cards.filter(offered).length,
    alreadyInDeck: s.cards.filter((c) => c.have === "have").map((c) => c.front),
    removedEarlierByOwner: s.cards.filter((c) => c.have === "removed").map((c) => c.front), leftOut: s.leftOut.length,
  });
}

async function add() {
  const a = args({ flags: ["--dry-run"], values: ["--only", "--email"], many: ["--back"], plain: 1 });
  const state = load();
  const s = known(state, a.plain[0]);
  const code = s.code;
  if (s.status !== "proposed") stop(`${code} has no cards waiting (${s.status}).`);
  let only = null, backs = {};
  try {
    if (a.has("--only")) only = numbersOf(a.value("--only"));
    backs = backsOf(a.all("--back"));
  } catch (e) { stop(e.message); }
  const { chosen, error } = chooseCards(s, { only, backs });
  if (error) stop(error);
  if (!chosen.length) stop(`${code} has no cards waiting.`);
  for (const [n, english] of Object.entries(backs)) { s.cards[n - 1].back = english; s.cards[n - 1].backEditedByOwner = true; }
  if (a.has("--dry-run")) return say({ code, wouldAdd: chosen.map(({ card, n }) => ({ n, front: card.front, back: card.back, category: card.category })) });

  const { addApproved } = await import("./lib/instagramDeck.mjs");
  const { db, userId } = await ownerAndDb(a.value("--email"));
  // Claude's same-card question, with the server's own key, as the app asks
  // it for the owner. Without the key a near look-alike waits.
  const ask = async (pairs) => {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("no ANTHROPIC_API_KEY to ask the same-card question with");
    const { askSameCard } = await import("../api/_lib/sameCardQuestion.js");
    return askSameCard({ apiKey: process.env.ANTHROPIC_API_KEY, pairs, language: "fr" });
  };
  const { results, askError } = await addApproved({ db, userId, cards: chosen.map(({ card }) => card), code, ask });
  const waiting = settleCards(s, chosen, results, { only, nowIso: new Date().toISOString() });
  save(state);
  const of = (what) => results.filter((r) => r.result === what);
  say({
    code,
    added: of("added").map((r) => r.as || r.front),
    alreadyInDeck: of("have").map((r) => r.front),
    removedEarlierByOwner: of("removed").map((r) => r.front),
    leftOutByOwner: s.cards.filter((c) => c.result === "not-chosen").map((c) => c.front),
    waiting, ...(waiting.length ? { why: askError || "the same-card question had no clear answer", says: `Run "add ${code}" again, with no --only, to settle the cards that wait.` } : null),
  });
  if (waiting.length) process.exit(2);
}

function decline() {
  const state = load();
  const s = known(state, args({ plain: 1 }).plain[0]);
  if (s.status !== "proposed") stop(`${s.code} has no cards waiting (${s.status}).`);
  s.status = "declined";
  s.decidedAt = new Date().toISOString();
  save(state);
  say({ code: s.code, status: "declined" });
}

// ── run ─────────────────────────────────────────────────────────────────

const changes = { ingest, frames, mark, creator, note, propose, add, decline };
const reads = {
  lookup,
  next: () => { args({}); say(pickNext(load(), { today: localDay() })); },
  proposals: () => { args({ flags: ["--json"] }); say(proposalsOf(load())); },
  status: () => {
    args({});
    const state = load();
    say({ kept: DIR, ...countsOf(state), today: state.days[localDay()] || { opened: [] }, creators: Object.keys(state.creators).sort(), notes: Object.keys(state.notes) });
  },
};

if (!changes[command] && !reads[command]) {
  stop("Commands: ingest, next, frames, lookup, mark, creator, propose, note, proposals, add, decline, status. See the top of this file.");
}
Promise.resolve(changes[command] ? alone(changes[command]) : reads[command]()).catch((e) => stop(String(e?.stack || e)));
