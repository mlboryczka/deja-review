// The owner's decided answers count for every student (owner, 2026-11-29:
// "it's an objective question, not subjective per student"; migration_039,
// src/lib/answerDecisions.js, scripts/answer-decisions.mjs). No browser, no
// database.
import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";
import { answerKey, decisionRow, decisionMaps, cardAlternates, itemAccepted, itemRejected, identityOf } from "../../src/lib/answerDecisions.js";
import { handleExerciseRequest } from "../../api/_lib/exercises.js";
import { itemKey, findItem, typedText } from "../../src/lib/exerciseMarking.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";
import { ownerDecisions, unsettled } from "../../scripts/answer-decisions.mjs";

const ck = checker();
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

// ── Comparing answers ───────────────────────────────────────────────────
ck("an answer is compared lowercased with its spaces collapsed", answerKey("  To  Fly ") === "to fly");
ck("accents stay, since one can change a Spanish verb's tense", answerKey("habló") !== answerKey("hablo"));

// ── Flashcards ──────────────────────────────────────────────────────────
const decisions = decisionMaps([
  decisionRow({ course: "fr", kind: "card", item: "voler", back: "to fly", direction: "fr", answer: "to soar", says: "accept" }),
  decisionRow({ course: "fr", kind: "card", item: "voler", back: "to fly", direction: "fr", answer: "to float", says: "reject" }),
]);
const fly = { id: "voler", shownDir: "fr", b: "to fly" };
const steal = { id: "voler", shownDir: "fr", b: "to steal" };
const flyAlts = cardAlternates(["to float", "to glide"], decisions.cards, fly);
ck("an answer the owner accepted is right for a student who never had it accepted", flyAlts.includes("to soar"));
ck("an answer the owner marked wrong is dropped from a student's own accepted answers", !flyAlts.includes("to float") && flyAlts.includes("to glide"));
ck("the same front with another back is another card: \"voler\" (to steal) takes none of \"voler\" (to fly)'s decisions",
   cardAlternates(["to float"], decisions.cards, steal).join() === "to float");
ck("the other way round is another card too", cardAlternates([], decisions.cards, { ...fly, shownDir: "en" }).length === 0);
ck("with no decisions (before migration_039) a student's own answers are as they were", cardAlternates(["a", "b"], {}, fly).join() === "a,b");

// ── Exercises ───────────────────────────────────────────────────────────
const key1 = itemKey("leccion1", 1, 0);
const first = findItem(EXERCISES_BY_ID, key1);
const wrongTyped = first.item.gaps.map(() => "zzz");
const otherTyped = first.item.gaps.map(() => "qqq");
const wrongLine = typedText(first.item, wrongTyped);
const otherLine = typedText(first.item, otherTyped);
const items = { [key1]: [{ key: answerKey(otherLine), answer: otherLine, says: "accept" }, { key: answerKey(wrongLine), answer: wrongLine, says: "reject" }] };
ck("an exercise line the owner accepted is right for every student", itemAccepted(new Set(), items, key1).has(otherLine));
ck("a line the owner marked wrong is out even if the student had it accepted", !itemAccepted(new Set([wrongLine]), items, key1).has(wrongLine) && itemRejected(items, key1, wrongLine));

const student = { id: "u-2", email: "student@example.com" };
const store = ({ own = [] } = {}) => {
  const s = { rows: [], disputes: [], decided: [] };
  return Object.assign(s, {
    async save(row) { s.rows.push(row); return { row: { answered_at: "2026-11-29T10:00:00Z" }, error: null }; },
    async accepted() { return { lines: own }; },
    async decisions(key) { return { list: items[key] || [] }; },
    async saveDispute(row) { s.disputes.push(row); return { error: null }; },
    async decide(row) { s.decided.push(row); return { ok: true }; },
  });
};
const asked = [];
const ask = (reply) => async (x) => { asked.push(x); return reply; };
{
  const s = store();
  asked.length = 0;
  const { json } = await handleExerciseRequest({ body: { action: "answer", key: key1, typed: otherTyped }, user: student, store: s, apiKey: () => ({ key: "k" }), ask: ask(null) });
  ck("a student's answer the owner accepted is marked right by the key, with Claude not asked", json.answer.verdict === "right" && json.answer.markedBy === "key" && asked.length === 0);
}
{
  const s = store({ own: [wrongLine] });
  asked.length = 0;
  const { json } = await handleExerciseRequest({ body: { action: "answer", key: key1, typed: wrongTyped }, user: student, store: s, apiKey: () => ({ key: "k" }), ask: ask({ verdict: "right", note: "", correct: "" }) });
  ck("a student's own accepted answer the owner marked wrong is now wrong, with Claude not asked", json.answer.verdict === "wrong" && asked.length === 0);
}
{
  const s = store();
  asked.length = 0;
  const r1 = await handleExerciseRequest({ body: { action: "dispute", key: key1, typed: wrongLine, verdict: "wrong" }, user: student, store: s, apiKey: () => ({ key: "k" }), review: ask({ verdict: "accept", reasoning: "" }) });
  const r2 = await handleExerciseRequest({ body: { action: "dispute", key: key1, typed: wrongLine, verdict: "wrong", force: true }, user: student, store: s, apiKey: () => ({ key: "k" }), review: ask(null) });
  ck("a student disputing an answer the owner marked wrong is told so, with nobody asked and nothing kept",
     r1.json.verdict === "reject" && r1.json.decided === true && asked.length === 0 && s.disputes.length === 0);
  ck("and can't accept it anyway", r2.status === 409 && s.disputes.length === 0);
}
{
  const s = store();
  const r = await handleExerciseRequest({ body: { action: "dispute", key: key1, typed: wrongLine, verdict: "wrong", force: true }, user: { id: "owner" }, store: s, apiKey: null, isOwner: true });
  ck("the owner can still accept an answer they marked wrong before, and it becomes right for every student",
     r.json.verdict === "accept" && s.decided.length === 1 && s.decided[0].says === "accept" && s.decided[0].kind === "exercise" && s.decided[0].item === key1);
}
{
  const s = store();
  await handleExerciseRequest({ body: { action: "dispute", key: key1, typed: "something new", verdict: "wrong" }, user: { id: "owner" }, store: s, apiKey: () => ({ key: "k" }), review: ask({ verdict: "reject", reasoning: "No." }), isOwner: true });
  ck("a refusal on the owner's own answer is kept as wrong for every student", s.decided.length === 1 && s.decided[0].says === "reject");
}

// ── Flashcards on the server ────────────────────────────────────────────
const route = read("api/review-answer.js");
ck("the card route looks up the owner's decision before Accept anyway and before asking Claude",
   route.indexOf("decisionFor(db, card)") > 0 && route.indexOf("decisionFor(db, card)") < route.indexOf("if (force === true) {\n    const kept"));
ck("a student's Accept anyway on an answer decided wrong is refused", /if \(force === true\) return res\.status\(409\)/.test(route));
ck("the owner's presses are kept as decisions: Accept anyway as right, Claude's verdict as it says",
   /ownerDecides\("accept"\)/.test(route) && /ownerDecides\(verdict === "accept" \? "accept" : "reject"\)/.test(route));
ck("the card page hides Accept anyway on an answer decided wrong", /!feedbackVerdict\.decided &&/.test(read("src/FlashcardApp.jsx")));

// ── Bringing in the owner's earlier calls, and what waits on them ──────
const owner = "owner@example.com";
const row = (over) => ({ id: over.id, user_id: "u", user_email: "s@example.com", card_id: "voler", front: "voler", back: "to fly", direction: "fr", typed: "to soar", verdict: "reject", source: "asked", overridden: false, owner_says: null, created_at: "2026-11-01T10:00:00Z", ...over });
const cards = {
  answer_reviews: [
    row({ id: "1", user_email: owner, typed: "to glide", overridden: true }),
    row({ id: "2", user_email: owner, typed: "to hover", created_at: "2026-11-02T10:00:00Z" }),
    row({ id: "3", typed: "to float", verdict: "uncertain" }),
    row({ id: "4", typed: "to drift", overridden: true }),
    row({ id: "5", user_id: "v", typed: "to drift", overridden: true }),
    row({ id: "6", typed: "to sail", verdict: "uncertain", owner_says: "reject" }),
    row({ id: "7", typed: "to fly away", verdict: "accept" }),
  ],
};
const mine = ownerDecisions({ cards, adminEmail: owner });
const says = (t) => [...mine.values()].find((d) => d.answer === t)?.says;
ck("the owner's Accept anyway is a right answer for everyone", says("to glide") === "accept");
ck("a refusal the owner moved on from is a wrong answer for everyone", says("to hover") === "reject");
ck("the owner's mark on another student's answer counts", says("to sail") === "reject");
ck("another student's unmarked answers are nobody's decision", !says("to float") && !says("to drift") && !says("to fly away"));
const waiting = unsettled({ cards, adminEmail: owner, decided: new Set(mine.keys()) });
ck("an answer Claude was unsure about waits on the owner", waiting.some((w) => w.typed === "to float" && w.claude === "uncertain"));
ck("an answer two students pressed Accept anyway on is one card, counting both", waiting.filter((w) => w.typed === "to drift").length === 1 && waiting.find((w) => w.typed === "to drift").students === 2);
ck("Claude's clear accept for another student doesn't wait on the owner", !waiting.some((w) => w.typed === "to fly away"));
ck("an answer the owner already marked doesn't wait", !waiting.some((w) => w.typed === "to sail"));
ck("the owner's own answers don't wait", !waiting.some((w) => w.typed === "to glide" || w.typed === "to hover"));
ck("each waiting answer names the row the review card applies to", waiting.every((w) => /^answer_reviews:\d$/.test(w.id)));
ck("identities match whether built from a row or a decision", identityOf(decisionRow({ course: "fr", kind: "card", item: "voler", back: "To fly", direction: "fr", answer: "TO GLIDE", says: "reject" })) === identityOf([...mine.values()].find((d) => d.answer === "to glide")));

// ── The database change ─────────────────────────────────────────────────
const mig = read("migrations/migration_039_answer_decisions.sql");
ck("the database change adds the shared list, which students can read and only the server writes",
   /create table if not exists public\.answer_decisions/.test(mig) && /for select to authenticated using \(true\)/.test(mig) && !/for (insert|update|delete|all) to authenticated/.test(mig));
ck("and touches no answers, schedules or accepted answers", !/delete\s+from|truncate|update\s+public\.(user_cards|card_reviews|card_alternates)/i.test(mig));

ck.done?.();
