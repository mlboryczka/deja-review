#!/usr/bin/env node
// Merge cards in one deck that are the same card written two ways.
//
//   node scripts/merge-duplicates.mjs <verdicts.json> <email>            # show the plan, write nothing
//   node scripts/merge-duplicates.mjs <verdicts.json> <email> --apply    # back up, then merge
//
// <verdicts.json> is a list of groups, each with "merge": sets of user_cards
// ids judged to be one card ("gratuit" and "gratuit (adj)", "le cas" and "un
// cas"). A set is a list of ids, or { ids, keep, back, front } where the
// judging named the card to keep — "une virgule" over "un virgule", a gender
// slip — and, optionally, the fuller answer it should take from the others,
// or a cleaner front ("une voie" for "une voie (a lane, a way, a path)"). A
// front is only rewritten on a card never answered: the answer record and the
// tallies know a card by it. A set of one id with a back or front is a
// correction to that card alone ("l'état" that is really "l'État"). Judging is done beforehand, card by card, not here: look-alikes that
// are different cards — "la poste" and "le poste", "planter" and "planter
// (fam)", meanings split on purpose — must never be merged, and no string rule
// tells them apart reliably.
//
// For each set, one card stays:
//   1. the card the student has answered, either way round; if several have
//      been, the one answered most;
//   2. otherwise the one from the most classes, then the fuller answer, then
//      the oldest.
// It takes every class date the set's cards had. The others are taken out of
// study — archived, not deleted (src/lib/archive.js) — so their rows, and any
// answers recorded against them, stay in the database and can be put back:
//
//   update user_cards set source = substr(source, 10), archived_reason = null,
//     archived_at = null, merged_into = null where id in (...);
//
// A set is skipped if any of its cards is missing, not in this deck, already
// archived, or a lesson card. --apply writes every row it will change, in full,
// to backups/ first.
//
// Environment (a .env.local in the repo root is read automatically):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { archivedSource, isArchived } from "../src/lib/archive.js";
import { loadEnv } from "./lib/loadEnv.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [verdictsFile, email] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
// --es: the Spanish deck (es_user_cards). It used to be the French deck only,
// with nothing to say so (code review, 2026-12-03).
const CARDS = process.argv.includes("--es") ? "es_user_cards" : "user_cards";
const APPLY = process.argv.includes("--apply");
if (!verdictsFile || !email) {
  console.error("Usage: node scripts/merge-duplicates.mjs <verdicts.json> <email> [--apply]");
  process.exit(1);
}

loadEnv(ROOT);
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const base = SUPABASE_URL.replace(/\/$/, "");
const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" };
const call = async (url, init = {}) => {
  const res = await fetch(url, { ...init, headers: { ...headers, Prefer: "return=representation", ...(init.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || "GET"} ${url.split("?")[0]}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
};

// The deck's owner.
let userId = null;
for (let page = 1; !userId; page++) {
  const r = await call(`${base}/auth/v1/admin/users?page=${page}&per_page=200`);
  const users = r.users || r;
  userId = users.find((u) => (u.email || "").toLowerCase() === email.toLowerCase())?.id || null;
  if (users.length < 200) break;
}
if (!userId) { console.error(`No account for ${email}.`); process.exit(1); }

const verdicts = JSON.parse(fs.readFileSync(verdictsFile, "utf8"));
const sets = verdicts.flatMap((g) => (g.merge || []).map((s) =>
  Array.isArray(s) ? { group: g.group, ids: s } : { group: g.group, ids: s.ids, keep: s.keep, back: s.back, front: s.front }));
const ids = [...new Set(sets.flatMap((s) => s.ids))];
const rows = new Map();
for (let i = 0; i < ids.length; i += 150) {
  const chunk = ids.slice(i, i + 150);
  for (const r of await call(`${base}/rest/v1/${CARDS}?select=*&id=in.(${chunk.join(",")})`)) rows.set(String(r.id), r);
}

const answered = (r) => (r.fsrs_state ?? 0) !== 0 || (r.en_fsrs_state ?? 0) !== 0;
const answers = (r) => (r.reps ?? 0) + (r.en_reps ?? 0);
const classes = (r) => (Array.isArray(r.dates) ? r.dates.length : 0);
function keeperOf(members) {
  return [...members].sort((a, b) =>
    Number(answered(b)) - Number(answered(a)) ||
    answers(b) - answers(a) ||
    classes(b) - classes(a) ||
    String(b.back).length - String(a.back).length ||
    a.id - b.id
  )[0];
}

const plan = [];
const skipped = [];
// A card named in two sets: the second set is left alone. Its plan would be
// made from the card as it was read, before the first set changed it.
const taken = new Set();
for (const set of sets) {
  const twice = set.ids.find((id) => taken.has(String(id)));
  if (twice != null) { skipped.push({ ...set, why: `row ${twice} is already in another set` }); continue; }
  for (const id of set.ids) taken.add(String(id));
  const members = set.ids.map((id) => rows.get(String(id)));
  const badAt = members.findIndex((r) => !r || r.user_id !== userId || isArchived(r) || String(r.source || "").startsWith("lesson:"));
  const bad = badAt === -1 ? undefined : members[badAt];
  const correction = members.length === 1 && (set.back || set.front);
  if (badAt !== -1 || (members.length < 2 && !correction)) { skipped.push({ ...set, why: badAt !== -1 ? `row ${bad?.id ?? set.ids[badAt]} not mergeable` : "fewer than two" }); continue; }
  const named = set.keep != null ? members.find((r) => r.id === set.keep) : null;
  // A named keeper gives way only to a card the student has answered when it
  // hasn't been: their progress is never the thing traded for a better label.
  const keep = named && (answered(named) || !members.some(answered)) ? named : keeperOf(members);
  const drop = members.filter((r) => r.id !== keep.id);
  const dates = [...new Set(members.flatMap((r) => (Array.isArray(r.dates) ? r.dates : [])))].sort();
  plan.push({
    group: set.group, keep, drop, dates,
    back: set.back && set.back !== keep.back ? set.back : null,
    front: set.front && set.front !== keep.front && !answered(keep) ? set.front : null,
    alsoAnswered: drop.filter(answered).map((r) => r.front),
  });
}

for (const p of plan) {
  const mark = (r) => `"${r.front}"${answered(r) ? " (answered)" : ""}`;
  console.log(`keep ${mark(p.keep)}  ←  ${p.drop.map(mark).join(", ") || "(correction only)"}${p.dates.length !== classes(p.keep) ? `  [classes ${classes(p.keep)} → ${p.dates.length}]` : ""}${p.front ? `  [front → "${p.front}"]` : ""}${p.back ? `  [answer → "${p.back}"]` : ""}`);
}
const dropped = plan.reduce((n, p) => n + p.drop.length, 0);
console.log(`\n${plan.length} set(s): ${dropped} card(s) taken out of study, ${plan.length} kept.`);
const doubleAnswered = plan.filter((p) => p.alsoAnswered.length);
if (doubleAnswered.length) console.log(`${doubleAnswered.length} set(s) had more than one answered card; the others' answers stay on record with the archived row.`);
if (skipped.length) console.log(`${skipped.length} set(s) skipped:`, skipped.map((s) => `group ${s.group}: ${s.why}`).join("; "));

if (!APPLY) { console.log("\nDry run: nothing written. Run again with --apply to back up and merge."); process.exit(0); }
if (!plan.length) { console.log("Nothing to do."); process.exit(0); }

fs.mkdirSync(path.join(ROOT, "backups"), { recursive: true });
const backup = path.join(ROOT, "backups", `merge-duplicates-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
fs.writeFileSync(backup, JSON.stringify({ userId, rows: plan.flatMap((p) => [p.keep, ...p.drop]) }, null, 2));
console.log(`\nBacked up ${plan.reduce((n, p) => n + 1 + p.drop.length, 0)} row(s) to ${path.relative(ROOT, backup)}`);

let done = 0;
for (const p of plan) {
  const change = {
    ...(p.dates.length !== classes(p.keep) ? { dates: p.dates } : null),
    ...(p.back ? { back: p.back } : null),
    ...(p.front ? { front: p.front } : null),
  };
  if (Object.keys(change).length) {
    await call(`${base}/rest/v1/${CARDS}?id=eq.${p.keep.id}&user_id=eq.${userId}`, { method: "PATCH", body: JSON.stringify(change) });
  }
  for (const r of p.drop) {
    // Why, when and into which card, as the flashcards check's own put-away
    // records it (migration_016); the source alone if the columns are missing.
    const url = `${base}/rest/v1/${CARDS}?id=eq.${r.id}&user_id=eq.${userId}`;
    const put = { source: archivedSource(r.source) };
    try {
      await call(url, { method: "PATCH", body: JSON.stringify({ ...put, archived_reason: "duplicate", merged_into: p.keep.id, archived_at: new Date().toISOString() }) });
    } catch {
      await call(url, { method: "PATCH", body: JSON.stringify(put) });
    }
  }
  done++;
}
console.log(`Merged ${done} set(s).`);
