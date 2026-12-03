#!/usr/bin/env node
// The owner's decided answers, for every student (migration_039,
// src/lib/answerDecisions.js). The owner, 2026-11-29: "it's an objective
// question, not subjective per student."
//
// Every command takes --email <the owner's address> when ADMIN_EMAIL isn't set.
//
//   node scripts/answer-decisions.mjs
//       Read only. Counts the owner's earlier calls that would become
//       decisions for every student, and other students' answers waiting on
//       the owner.
//   node scripts/answer-decisions.mjs --unsettled --json
//       Read only. The answers waiting on the owner, one per answer, for the
//       Daily Review page's Decide cards: a student's answer Claude was
//       unsure about, or one a student pressed Accept anyway on after Claude
//       said no. Each has the `id` that --decide takes.
//   node scripts/answer-decisions.mjs --apply [--skip <table>:<id> ...]
//       Writes the owner's earlier calls as decisions for every student: their
//       marks in the Status window, and their own presses as the marking test
//       reads them (ownerCall). Run once, after the owner has seen the counts.
//   node scripts/answer-decisions.mjs --decide <id> accept|reject
//       The owner's answer on a Daily Review card: kept on that verdict as
//       the owner's call (so the marking test uses it) and written as the
//       decision for every student.
//
// Nothing already marked is marked again, and no card schedule changes.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { ownerCall } from "../api/_lib/answerChecks.js";
import { answerKey, decisionRow, identityOf } from "../src/lib/answerDecisions.js";
import { loadEnv } from "./lib/loadEnv.mjs";

const CARD_TABLES = { answer_reviews: "fr", es_answer_reviews: "es" };
const EXERCISE_TABLES = { exercise_disputes: "fr", es_exercise_disputes: "es" };

// ── What the rows say ───────────────────────────────────────────────────

const cardIdentity = (table, r) => decisionRow({ course: CARD_TABLES[table], kind: "card", item: r.card_id, back: r.back, direction: r.direction, answer: r.typed, says: "accept" });
const exerciseIdentity = (table, r) => decisionRow({ course: EXERCISE_TABLES[table], kind: "exercise", item: r.item_key, answer: r.typed, says: "accept" });
const newestFirst = (rows) => [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

// The owner's calls, as decisions: { [identity]: row }. A mark the owner made
// wins over what their own presses imply, and the newest of each wins.
//   cards:     { table: rows } from answer_reviews and es_answer_reviews
//   exercises: { table: rows } from exercise_disputes and es_exercise_disputes
//   ownerId:   the owner's account, for the exercises (which keep no email)
export function ownerDecisions({ cards = {}, exercises = {}, adminEmail, ownerId }) {
  const marked = new Map(), implied = new Map();
  for (const [table, rows] of Object.entries(cards)) {
    for (const r of newestFirst(rows)) {
      if (!r.back && r.back !== "") continue;
      const call = ownerCall(r, adminEmail);
      if (!call) continue;
      const d = { ...cardIdentity(table, r), says: call.says, from_table: table, from_id: r.id };
      const into = call.from === "marked" ? marked : implied;
      if (!into.has(identityOf(d))) into.set(identityOf(d), d);
    }
  }
  for (const [table, rows] of Object.entries(exercises)) {
    for (const r of newestFirst(rows)) {
      const base = { ...exerciseIdentity(table, r), from_table: table, from_id: r.id };
      if (r.owner_says === "accept" || r.owner_says === "reject") {
        if (!marked.has(identityOf(base))) marked.set(identityOf(base), { ...base, says: r.owner_says });
      } else if (ownerId && r.user_id === ownerId) {
        if (!implied.has(identityOf(base))) implied.set(identityOf(base), { ...base, says: r.accepted || r.forced ? "accept" : "reject" });
      }
    }
  }
  const out = new Map(implied);
  for (const [k, d] of marked) out.set(k, d);
  return out;
}

// Other students' answers waiting on the owner, one per answer (several
// students with the same answer are one), newest first. `decided` is a Set of
// identities already decided.
export function unsettled({ cards = {}, exercises = {}, adminEmail, ownerId, decided = new Set() }) {
  const out = new Map();
  const add = (d, item) => {
    const k = identityOf(d);
    if (decided.has(k)) return;
    const had = out.get(k);
    if (had) { had.students.add(item.user); return; }
    out.set(k, { ...item, students: new Set([item.user]) });
  };
  for (const [table, rows] of Object.entries(cards)) {
    for (const r of newestFirst(rows)) {
      if (r.source === "script" || r.owner_says) continue;
      if (adminEmail && String(r.user_email || "").toLowerCase() === adminEmail) continue;
      const waiting = r.verdict === "uncertain" || (r.overridden && r.verdict !== "accept");
      if (!waiting) continue;
      add(cardIdentity(table, r), {
        id: `${table}:${r.id}`, course: CARD_TABLES[table], kind: "card", user: r.user_id,
        front: r.front, back: r.back, direction: r.direction, typed: r.typed,
        claude: r.verdict, reasoning: r.reasoning || "", acceptAnyway: !!r.overridden, when: r.created_at,
      });
    }
  }
  for (const [table, rows] of Object.entries(exercises)) {
    const sorted = newestFirst(rows);
    for (const r of sorted) {
      if (r.owner_says || (ownerId && r.user_id === ownerId)) continue;
      if (!(r.review === "uncertain" || r.forced)) continue;
      // Accept anyway asks nobody: Claude's verdict is on the press before it.
      const asked = r.forced
        ? sorted.find((o) => o.user_id === r.user_id && o.item_key === r.item_key && answerKey(o.typed) === answerKey(r.typed) && !o.forced && o.review)
        : r;
      add(exerciseIdentity(table, r), {
        id: `${table}:${r.id}`, course: EXERCISE_TABLES[table], kind: "exercise", user: r.user_id,
        item: r.item_key, prompt: r.prompt, typed: r.typed, marked: r.marked,
        claude: asked?.review || null, reasoning: asked?.reasoning || "", acceptAnyway: !!r.forced, when: r.created_at,
      });
    }
  }
  return [...out.values()].map(({ user: _u, students, ...item }) => ({ ...item, students: students.size }));
}

// ── The database ────────────────────────────────────────────────────────

function database() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Put them in .env.local.");
    process.exit(1);
  }
  const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" };
  const call = async (p, init = {}) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(`${SUPABASE_URL}${p}`, { ...init, headers: { ...headers, ...init.headers } });
        const text = await res.text();
        const body = text ? JSON.parse(text) : null;
        return { ok: res.ok, status: res.status, body };
      } catch (e) {
        if (attempt >= 3) throw new Error(`${p.split("?")[0]}: ${e.cause?.message || e.message}`);
      }
    }
  };
  // Every row of a table, or null when the table isn't there.
  // `order`: the table's date column (answer_decisions has decided_at).
  const all = async (table, order = "created_at") => {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const r = await call(`/rest/v1/${table}?select=*&order=${order}.desc&limit=1000&offset=${offset}`);
      if (!r.ok) {
        if (r.status === 404 || /PGRST205|42P01/.test(JSON.stringify(r.body))) return null;
        throw new Error(`${table}: ${JSON.stringify(r.body)}`);
      }
      rows.push(...r.body);
      if (r.body.length < 1000) return rows;
    }
  };
  return { call, all };
}

async function ownerIdOf(db, adminEmail) {
  const r = await db.call(`/auth/v1/admin/users?per_page=1000`);
  return (r.body?.users || []).find((u) => String(u.email || "").toLowerCase() === adminEmail)?.id || null;
}

async function readAll(db) {
  const cards = {}, exercises = {};
  for (const t of Object.keys(CARD_TABLES)) cards[t] = (await db.all(t)) || [];
  for (const t of Object.keys(EXERCISE_TABLES)) exercises[t] = (await db.all(t)) || [];
  const decisions = await db.all("answer_decisions", "decided_at");
  return { cards, exercises, decisions };
}

async function saveDecisions(db, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((d) => ({ ...d, decided_at: new Date().toISOString() }));
    const r = await db.call(`/rest/v1/answer_decisions?on_conflict=course,kind,item,back,direction,answer_key`, {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(chunk),
    });
    if (!r.ok) throw new Error(`answer_decisions: ${JSON.stringify(r.body)}`);
  }
}

const tally = (list) => {
  const t = {};
  for (const d of list) {
    const k = `${d.course === "es" ? "Spanish" : "French"} ${d.kind === "card" ? "flashcards" : "Exercises and Dialogues"}`;
    t[k] ||= { right: 0, wrong: 0 };
    t[k][d.says === "accept" ? "right" : "wrong"]++;
  }
  return t;
};

async function main(argv) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  loadEnv(ROOT);
  const given = argv.includes("--email") ? argv[argv.indexOf("--email") + 1] : "";
  const adminEmail = String(given || process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!adminEmail) { console.error("Whose decisions? Pass --email with the owner's address, or set ADMIN_EMAIL."); process.exit(1); }
  const db = database();

  if (argv.includes("--decide")) {
    const [id, says] = argv.slice(argv.indexOf("--decide") + 1);
    const [table, rowId] = String(id || "").split(":");
    if (!(table in CARD_TABLES || table in EXERCISE_TABLES) || !rowId || !["accept", "reject"].includes(says)) {
      console.error("Usage: --decide <table>:<id> accept|reject"); process.exit(1);
    }
    const got = await db.call(`/rest/v1/${table}?id=eq.${encodeURIComponent(rowId)}&select=*`);
    const row = got.body?.[0];
    if (!row) { console.error(`No ${table} row ${rowId}.`); process.exit(1); }
    const d = table in CARD_TABLES ? cardIdentity(table, row) : exerciseIdentity(table, row);
    await saveDecisions(db, [{ ...d, says, from_table: table, from_id: row.id }]);
    const marked = await db.call(`/rest/v1/${table}?id=eq.${encodeURIComponent(rowId)}`, {
      method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ owner_says: says, marked_at: new Date().toISOString() }),
    });
    if (!marked.ok) throw new Error(`${table}: ${JSON.stringify(marked.body)}`);
    console.log(`${says === "accept" ? "Right" : "Wrong"} for every student: "${row.typed}" (${table} ${rowId}).`);
    return;
  }

  const { cards, exercises, decisions } = await readAll(db);
  const ownerId = await ownerIdOf(db, adminEmail);
  const existing = new Map((decisions || []).map((d) => [identityOf(d), d]));
  const mine = ownerDecisions({ cards, exercises, adminEmail, ownerId });
  // --skip <table>:<id> (any number): an earlier call the owner chose to keep
  // for themselves only (2026-11-29: two Accept anyway answers left out).
  const skip = new Set(argv.flatMap((a, i) => (a === "--skip" ? [argv[i + 1]] : [])));
  const skipped = [...mine.values()].filter((d) => skip.has(`${d.from_table}:${d.from_id}`));
  // Only an answer with no decision yet. One already in the shared list stands:
  // it may be newer than the earlier call found here (made on the Daily Review
  // page, say), and writing the call again put the older one back (code
  // review, 2026-12-03).
  const toWrite = [...mine.values()].filter((d) => !skip.has(`${d.from_table}:${d.from_id}`) && !existing.has(identityOf(d)));
  const decided = new Set([...existing.keys(), ...mine.keys()]);
  const waiting = unsettled({ cards, exercises, adminEmail, ownerId, decided });

  if (argv.includes("--unsettled")) {
    if (argv.includes("--json")) console.log(JSON.stringify(waiting, null, 2));
    else for (const w of waiting) console.log(`${w.id}  "${w.typed}"  (${w.kind === "card" ? `${w.front} = ${w.back}` : w.prompt}; Claude: ${w.claude || "not asked"}${w.acceptAnyway ? ", Accept anyway" : ""}; ${w.students} student${w.students === 1 ? "" : "s"})`);
    return;
  }

  if (argv.includes("--apply")) {
    if (decisions === null) { console.error("Waiting for the database update (migration_039)."); process.exit(1); }
    await saveDecisions(db, toWrite);
    console.log(`Written: ${toWrite.length} decisions for every student.${skipped.length ? ` Left out: ${skipped.map((d) => `"${d.answer}"`).join(", ")}.` : ""}`);
    console.log(JSON.stringify(tally(toWrite), null, 2));
    return;
  }

  console.log(decisions === null ? "The shared list isn't in the database yet (migration_039 not run)." : `Decisions already in the shared list: ${existing.size}.`);
  console.log(`Your earlier calls to bring in: ${toWrite.length}.${skipped.length ? ` Left out with --skip: ${skipped.map((d) => `"${d.answer}"`).join(", ")}.` : ""}`);
  console.log(JSON.stringify(tally(toWrite), null, 2));
  const byKind = {};
  for (const w of waiting) byKind[`${w.course === "es" ? "Spanish" : "French"} ${w.kind === "card" ? "flashcards" : "Exercises and Dialogues"}`] = (byKind[`${w.course === "es" ? "Spanish" : "French"} ${w.kind === "card" ? "flashcards" : "Exercises and Dialogues"}`] || 0) + 1;
  console.log(`Other students' answers waiting on you: ${waiting.length}.`);
  console.log(JSON.stringify(byKind, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message || e); process.exit(1); });
}
