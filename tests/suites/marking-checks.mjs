// The test of how the app marks the owner's Spanish answers, and since
// 2026-12-01 his French ones (api/_lib/markingChecks.js): what he counted,
// taken from what he already did;
// each answer re-marked the app's way, answer key first and Claude only when
// the key can't settle it, three times; the counts kept apart for Exercises,
// Dialogues and class sentences; the red dot only for a case that passed
// before a change to the marking; and nothing asked or kept before
// migration_037. Against an in-memory store and a stand-in for Claude. No
// browser, nothing leaves the machine.

import { checker } from "../check.mjs";
import {
  runMarksTest, disputeCases, classCases, disputeCall, remark, agrees, marksJudge, summarize, marksSlip,
  typedFromSpoken, cardCases, remarkCard, MARKS_KIND, MARKS_VERSION, MARKS_HELPERS, marksVersion, ASKS_PER_CASE, sourceOfKey,
} from "../../api/_lib/markingChecks.js";
import { MARK_SYSTEM, FR_MARK_SYSTEM, REVIEW_SYSTEM, EITHER_YOU_RULE } from "../../api/_lib/exercises.js";
import { supabaseMarksStore } from "../../api/_lib/markingChecks.js";
import { markByKey, plain, bare, kindOf, answersOf } from "../../src/lib/exerciseMarking.js";
import { FRENCH_MARKING } from "../../src/lib/frenchMarking.js";
import { regressions } from "../../api/_lib/evalRuns.js";
import { lookup } from "../../api/_lib/markingChecks.js";

const ck = checker();
const OWNER = "owner-id";

function memoryStore({ disputes = [], classes = [], migrated = true } = {}) {
  const saved = [];
  return {
    saved,
    ownerId: async () => ({ id: OWNER }),
    // Each language's own tables: a row without `course` is Spanish's.
    disputes: async (id, course = "es") => ({ rows: disputes.filter((r) => r.user_id === id && (r.course || "es") === course) }),
    classAnswers: async (id, course = "es") => ({ rows: classes.filter((r) => (r.course || "es") === course) }),
    runs: async () => ({ rows: saved }),
    canSave: async () => (migrated ? { ok: true } : { missing: true }),
    saveRun: async (row) => { if (!migrated) return { missing: true }; const r = { id: `run${saved.length + 1}`, ran_at: new Date().toISOString(), ...row }; saved.push(r); return { row: r }; },
  };
}

// The stand-in for Claude: `say` maps a prompt's answer line to its verdicts,
// call after call.
let calls = [];
const asker = (say) => async ({ prompt, system }) => {
  calls.push({ prompt, system });
  const line = prompt.split("<answer>\n")[1].split("\n</answer>")[0];
  const list = say[line] || ["wrong"];
  const n = calls.filter((c) => c.prompt === prompt).length - 1;
  const v = list[n % list.length];
  if (v === "throw") throw new Error("busy");
  return { verdict: v, note: "", correct: "" };
};

const dispute = (id, key, typed, extra = {}) => ({ id, user_id: OWNER, item_key: key, typed, marked: "wrong", review: "reject", accepted: false, forced: false, created_at: `2026-11-2${id.length}T10:00:00Z`, ...extra });
const classRow = (id, key, typed, verdict, owners = true) => ({ id, item_key: key, typed, verdict, marked_by: "class", note: owners ? "Class with Laura, 2026-11-17; the owner's call" : "Class with Laura, 2026-11-17", answered_at: "2026-11-17T17:00:00Z" });

console.log("\n  what the owner counted, from what he already did");
{
  ck("Accept anyway: right", disputeCall({ forced: true, accepted: true }).says === "right");
  ck("Claude accepting his dispute: right", JSON.stringify(disputeCall({ accepted: true })) === '{"says":"right","from":"asked"}');
  ck("a refusal he moved on from: wrong", JSON.stringify(disputeCall({ accepted: false })) === '{"says":"wrong","from":"left"}');
  const grouped = disputeCases([
    dispute("a", "leccion1/4/1", "Me llamo Nico"),
    dispute("bb", "leccion1/4/1", "me llamo nico", { forced: true, accepted: true }),
    dispute("ccc", "dialogo-leccion13/1/3", "Y quieres comprar"),
  ]);
  ck("a refused press on an Almost is no call: it went on counting as right (owner, 2026-12-21)",
     disputeCall({ accepted: false, marked: "almost" }) === null && disputeCall({ accepted: true, marked: "almost" }).says === "right" &&
     disputeCases([dispute("z", "leccion1/4/1", "Me lamo Nico", { marked: "almost" })]).length === 0);
  ck("the same answer disputed twice is one case, with its first press's id and the strongest call",
     grouped.length === 2 && grouped.find((c) => c.key === "leccion1/4/1").id === "a" && grouped.find((c) => c.key === "leccion1/4/1").says === "right",
     JSON.stringify(grouped));
  ck("an Exercises key and a Dialogues key are told apart",
     sourceOfKey("leccion1/4/1") === "exercises" && sourceOfKey("dialogo-leccion13/1/3") === "dialogues");
  const cls = classCases([classRow("x", "leccion13/9/8", "Hay mucha luz", "right"), classRow("y", "leccion13/9/8", "Hay luz", "wrong", false)]);
  ck("only class sentences he decided himself are cases; those Laura's reaction decided are not",
     cls.length === 1 && cls[0].id === "x" && cls[0].source === "class" && cls[0].spoken);
}

console.log("\n  re-marked the way the app marks");
{
  const byKey = remark({ key: "leccion13/9/8", typed: "Hay mucha luz, es muy bonito.", spoken: true });
  ck("an answer the key has is marked by the key, Right, with nothing for Claude", byKey.by === "key" && byKey.verdict === "right");
  const gap = remark({ key: "leccion1/1/1", typed: "Yo [soy] estadounidense, ¿y tú? ¿De dónde eres?", spoken: false });
  ck("a gap answer kept as a line is read back into its blanks", gap.by === "key" && gap.verdict === "right", JSON.stringify(gap));
  const spokenGap = typedFromSpoken(lookup("leccion1/1/1").item, "Yo soy estadounidense, y tú, de dónde eres");
  ck("a gap sentence said in class is lined up with its blanks", JSON.stringify(spokenGap) === '["soy"]', JSON.stringify(spokenGap));
  const tu = remark({ key: "dialogo-leccion13/1/3", typed: "Y quieres comprar… verdad.", spoken: true });
  ck("the tú form where the English says only 'you' goes to Claude, not Wrong by the key (owner, 2026-11-26)", tu.by === "claude");
  const form = remark({ key: "dialogo-leccion13/1/3", typed: "Y quieren comprar, verdad?", spoken: true });
  ck("another form of the verb is still Wrong by the key", form.by === "key" && form.verdict === "wrong");
  // The marking test of 2026-11-30: two of the owner's right answers the key
  // called Wrong, and one Claude did.
  const tienes = remark({ key: "dialogo-leccion3/1/3", typed: "tienes libros sobre la historia de mexico", spoken: false });
  ck("the tú form typed where the key has the ustedes form goes to Claude, not Wrong by the key", tienes.by === "claude", JSON.stringify(tienes).slice(0, 80));
  const la = remark({ key: "leccion1/4/9", typed: "soy mexicano, pero vivo en la", spoken: false });
  ck("'LA' for Los Ángeles is Right by the key (the owner's Accept anyway)", la.by === "key" && la.verdict === "right", JSON.stringify(la).slice(0, 80));
  const toClaude = remark({ key: "leccion1/4/1", typed: "Soy Nicolás.", spoken: false });
  ck("an answer the key doesn't have goes to Claude, with the app's own prompt",
     toClaude?.by === "claude" && toClaude.prompt.includes("<answer>\nSoy Nicolás.\n</answer>"), toClaude?.by);
  ck("an item no longer in the app can't be re-marked", remark({ key: "leccion99/1/1", typed: "x" }) === null);
}

console.log("\n  tú or usted where the English doesn't say which you");
{
  const item = (prompt) => ({ prompt, answer: "Quiere comprar la casa." });
  ck("'you' with no label: the tú form is Claude's to judge, either way round",
     markByKey(item("You want to buy the house."), "Quieres comprar la casa.") === null &&
     markByKey({ prompt: "You want to buy the house.", answer: "Quieres comprar la casa." }, "Quiere comprar la casa.") === null);
  ck("the key's own form is still Right", markByKey(item("You want to buy the house."), "Quiere comprar la casa.").verdict === "right");
  ck("'(usted)' or '(formal)' says which: the tú form stays Wrong",
     markByKey(item("You want to buy the house. (usted)"), "Quieres comprar la casa.")?.verdict === "wrong" &&
     markByKey(item("You want to buy the house (formal)."), "Quieres comprar la casa.")?.verdict === "wrong");
  ck("no 'you' at all: 'quieres' for 'he wants' stays Wrong", markByKey(item("He wants to buy the house."), "Quieres comprar la casa.")?.verdict === "wrong");
  ck("French is untouched: 'parles' for 'parle' is still Wrong",
     FRENCH_MARKING.markByKey({ prompt: "You speak French.", answer: "Il parle français." }, "Il parles français.")?.verdict === "wrong");
  ck("Claude is told both are right, when marking and when looking again",
     MARK_SYSTEM.includes(EITHER_YOU_RULE) && REVIEW_SYSTEM.includes(EITHER_YOU_RULE));
}

console.log("\n  agreeing with the owner");
{
  ck("Right and Almost agree with right, as both count as right; only Wrong agrees with wrong (owner, 2026-12-21)",
     agrees("right", "right") && agrees("right", "almost") && !agrees("right", "wrong") && !agrees("wrong", "almost") && agrees("wrong", "wrong") && !agrees("wrong", "right"));
  ck("a failed ask counts for nothing", marksJudge({ says: "right", got: ["right", "error", "right"] }) === "pass" && marksJudge({ says: "right", got: ["error"] }) === "untried");
  const s = summarize([
    { source: "exercises", says: "right", got: ["almost", "almost", "almost"] },
    { source: "dialogues", says: "wrong", got: ["right", "right", "wrong"] },
    { source: "class", says: "right", got: ["right"] },
    { source: "class", says: "wrong", got: ["right", "wrong", "wrong"] },
    { source: "cards", says: "right", got: ["wrong", "wrong", "wrong"] },
  ]);
  ck("counted apart for each of the four: right marked down, right marked Almost, and wrong marked Right",
     s.bySource.exercises.rightMarkedDown === 0 && s.bySource.exercises.rightMarkedAlmost === 1 && s.bySource.exercises.every === 1 &&
     s.bySource.dialogues.wrongMarkedRight === 1 && s.bySource.cards.rightMarkedDown === 1 &&
     s.bySource.class.every === 1 && s.bySource.class.sometimes === 1 && s.cases === 5, JSON.stringify(s.bySource));
}

console.log("\n  the test, as the server runs it");
{
  const store = memoryStore({
    disputes: [
      dispute("a", "leccion1/4/1", "Soy Nicolás.", { accepted: true, review: "accept" }), // Claude to judge; he counted it right
      dispute("bb", "dialogo-leccion13/1/3", "Y quiere comprar, verdad?"),               // the key's own answer; he left a refusal
      { ...dispute("ccc", "leccion1/4/1", "x"), user_id: "student" },                     // another student: not a case
    ],
    classes: [classRow("k", "leccion13/9/8", "Hay mucha luz, es muy bonito.", "right")],
  });
  calls = [];
  const done = await runMarksTest({ store, apiKey: "k", adminEmail: "o", ask: asker({ "Soy Nicolás.": ["right", "almost", "right"] }) });
  ck("only the owner's cases, Claude asked three times only where the key can't settle it",
     done.summary.cases === 3 && calls.length === ASKS_PER_CASE && calls.every((c) => c.system === MARK_SYSTEM), `${done.summary.cases} cases, ${calls.length} calls`);
  const run = store.saved[0];
  ck("the run is kept as kind marks, with its version, and each case says who marked it",
     run.kind === MARKS_KIND && run.version === MARKS_VERSION && run.results.find((c) => c.id === "a").by === "claude" &&
     run.results.find((c) => c.id === "bb").by === "key" && run.results.find((c) => c.id === "a").got.length === 3);
  ck("the key's own answer he left wrong is a disagreement: the key marks it Right",
     run.summary.bySource.dialogues.wrongMarkedRight === 1 && run.summary.bySource.exercises.every === 1 && run.summary.bySource.class.every === 1,
     JSON.stringify(run.summary.bySource));
}

console.log("\n  An edit to a function the marking calls starts a new run (2026-12-03)");
{
  ck("the version takes in the four functions the marking function calls from outside itself",
     [plain, bare, kindOf, answersOf].every((f) => MARKS_HELPERS.includes(f)) && marksVersion() === MARKS_VERSION, MARKS_VERSION);
  const changed = [plain, bare, kindOf, answersOf].map((f) => marksVersion(MARKS_HELPERS.map((h) => (h === f ? (s) => String(s) : h))));
  ck("a change to any one of the four gives another version, so the test is due",
     changed.every((v) => /^[0-9a-f]{7}$/.test(v) && v !== MARKS_VERSION), changed.join(" "));
}

console.log("\n  French answers, marked the French way (2026-12-01)");
{
  ck("a French item is found in the French exercises and dialogues",
     lookup("lecon1/3/1", "fr")?.item?.prompt === "American" && /Élise/.test(lookup("dialogo-lecon1/1/1", "fr")?.item?.prompt || ""));
  ck("a French key isn't looked for in the Spanish exercises", lookup("lecon1/3/1") === null);
  const byKey = remark({ key: "lecon1/3/1", typed: "américain", course: "fr" });
  ck("an answer the French key has is Right by the French key", byKey?.by === "key" && byKey.verdict === "right", JSON.stringify(byKey));
  const gap = remark({ key: "lecon1/1/1", typed: "Je [suis] américain, et toi, tu es d'où ?", course: "fr" });
  ck("a French gap answer kept as a line is read back into its blanks", gap?.by === "key" && gap.verdict === "right", JSON.stringify(gap));
  const toClaude = remark({ key: "lecon1/3/1", typed: "je suis américain", course: "fr" });
  ck("an answer the French key doesn't have goes to Claude with the French instructions and the French prompt",
     toClaude?.by === "claude" && toClaude.system === FR_MARK_SYSTEM && toClaude.prompt.includes("<answer>\nje suis américain\n</answer>"), toClaude?.by);
  ck("a Spanish answer still goes to Claude with the Spanish instructions",
     remark({ key: "leccion1/4/1", typed: "Soy Nicolás." }).system === MARK_SYSTEM);

  const store = memoryStore({
    disputes: [
      dispute("a", "leccion1/4/1", "Soy Nicolás.", { accepted: true, review: "accept" }),
      dispute("f1", "lecon1/3/1", "je suis américain", { course: "fr", accepted: true, review: "accept" }),
      dispute("f22", "dialogo-lecon1/1/1", "Bonjour, je m'appelle Élise, je suis ta professeure de français.", { course: "fr" }),
    ],
    classes: [{ ...classRow("fk", "lecon1/3/1", "américain", "right"), course: "fr" }],
  });
  calls = [];
  const done = await runMarksTest({ store, apiKey: "k", adminEmail: "o", ask: asker({ "Soy Nicolás.": ["right"], "je suis américain": ["right", "right", "wrong"] }) });
  const run = store.saved[0];
  const fr = run.results.filter((c) => c.course === "fr");
  ck("both languages' answers are cases in one run, each saying which language it is",
     done.summary.cases === 4 && fr.length === 3 && run.results.find((c) => c.id === "a").course === "es", JSON.stringify(run.results.map((c) => [c.id, c.course])));
  ck("each language's answers are put to Claude with that language's instructions",
     calls.filter((c) => c.system === FR_MARK_SYSTEM).length === ASKS_PER_CASE && calls.filter((c) => c.system === MARK_SYSTEM).length === ASKS_PER_CASE, `${calls.length} calls`);
  const f = run.summary.byCourse.fr;
  ck("each language is counted apart, and each of the three within it",
     run.summary.byCourse.es.cases === 1 && f.cases === 3 && f.bySource.exercises.sometimes === 1 && f.bySource.class.every === 1 && f.bySource.dialogues.cases === 1,
     JSON.stringify(run.summary.byCourse));
  const line = marksSlip({ course: "fr", source: "exercises", key: "lecon1/3/1", typed: "je suis américain", says: "right", got: ["wrong", "wrong", "wrong"] });
  ck("a French slip says it is French", /your French Exercises answer “je suis américain” \(lecon1\/3\/1\) Wrong/.test(line), line);
  ck("a case kept before French was tested, with no language, is Spanish",
     /your Spanish class sentence/.test(marksSlip({ source: "class", key: "k", typed: "t", says: "right", got: ["wrong"] })));
  // The store reads each language's own tables.
  const asked = [];
  const chain = (table) => { const q = { select: () => q, eq: () => q, order: () => q, limit: async () => ({ data: [], error: null }) }; asked.push(table); return q; };
  const db = { from: chain };
  const live = supabaseMarksStore(db);
  await live.disputes(OWNER, "fr"); await live.classAnswers(OWNER, "fr"); await live.disputes(OWNER, "es"); await live.classAnswers(OWNER, "es");
  ck("French answers are read from exercise_disputes and exercise_answers, Spanish ones from the es_ tables",
     JSON.stringify(asked) === JSON.stringify(["exercise_disputes", "exercise_answers", "es_exercise_disputes", "es_exercise_answers"]), JSON.stringify(asked));
}

console.log("\n  his flashcard answers (2026-12-21)");
{
  const review = (id, over) => ({ id, user_id: OWNER, user_email: "o@example.com", card_id: "c", direction: "fr", front: "un livre", back: "a book", expected: "a book", typed: "x", verdict: "reject", source: "asked", overridden: false, owner_says: null, created_at: "2026-12-01T10:00:00Z", ...over });
  const rows = [
    review("typo", { typed: "a bokk", verdict: "accept" }),
    review("far", { typed: "a novel", verdict: "accept" }),
    review("gender", { direction: "en", front: "la maison", back: "the house", expected: "la maison", typed: "le maison" }),
    review("near", { front: "il s'est énervé", back: "he got annoyed", expected: "he got annoyed", typed: "he was annoyed", overridden: true }),
  ];
  const cards = cardCases(rows.map((r) => ({ ...r, course: "fr" })), "O@example.com");
  ck("each is a case, with his call as the flashcard test reads it", cards.length === 4 && cards.find((c) => c.id === "gender").says === "wrong" && cards.find((c) => c.id === "near").says === "right");
  const by = (id) => remarkCard(rows.find((r) => r.id === id), "fr");
  ck("a typo is Almost and a wrong article Wrong, by the key", by("typo").verdict === "almost" && by("gender").verdict === "wrong", JSON.stringify([by("typo"), by("gender")]));
  ck("a near miss is put to Claude with the card's instructions", by("near").by === "claude" && /flashcard/.test(by("near").system) && by("near").prompt.includes("he was annoyed"));
  ck("an answer near none of the card's is the button's to settle, so no case here", by("far").by === "press");
  const store = { ...memoryStore(), cardReviews: async (id, course) => ({ rows: course === "fr" ? rows : [] }) };
  calls = [];
  const done = await runMarksTest({ store, apiKey: "k", adminEmail: "o@example.com", ask: asker({ "he was annoyed": ["right"] }) });
  ck("the run counts them apart, with nothing asked about the far one", done.summary.bySource.cards.cases === 3 && done.summary.bySource.cards.every === 3 && calls.length === ASKS_PER_CASE && done.summary.left_out === 0, JSON.stringify(done.summary.bySource.cards));
}

console.log("\n  before migration_037, and when Claude can't be asked");
{
  const store = memoryStore({ disputes: [dispute("a", "leccion1/4/1", "Soy Nicolás.", { accepted: true })], migrated: false });
  calls = [];
  const r = await runMarksTest({ store, apiKey: "k", adminEmail: "o", ask: asker({}) });
  ck("nothing is asked and nothing kept until the database takes the run", /migration_037/.test(r.skipped) && calls.length === 0 && !store.saved.length);
  const busy = memoryStore({ disputes: [dispute("a", "leccion1/4/1", "Soy Nicolás.", { accepted: true })] });
  const b = await runMarksTest({ store: busy, apiKey: "k", adminEmail: "o", ask: asker({ "Soy Nicolás.": ["throw"] }) });
  ck("no run is kept when every ask to Claude failed", /Claude couldn't be asked/.test(b.skipped) && !busy.saved.length);
  const empty = await runMarksTest({ store: memoryStore(), apiKey: "k", adminEmail: "o", ask: asker({}) });
  ck("with nothing to test, nothing runs", empty.skipped === "No answers to test yet.");
}

console.log("\n  the red dot: only what a change to the marking broke");
{
  // (The mark after the change is Wrong: an Almost agrees with right.)
  const results = (got) => [{ id: "a", source: "class", key: "leccion13/9/8", typed: "Hay luz", says: "right", got }];
  const before = { version: "v1", results: results(["right", "right", "right"]) };
  const sameVersion = { version: "v1", results: results(["wrong", "wrong", "almost"]) };
  const after = { version: "v2", results: results(["wrong", "wrong", "wrong"]) };
  ck("two runs of the same marking light nothing", regressions(sameVersion, before, marksJudge, (c) => c.says).length === 0);
  ck("a case right before a change and wrong after it is named",
     JSON.stringify(regressions(after, before, marksJudge, (c) => c.says)) === '["a"]');
  const line = marksSlip(after.results[0]);
  ck("named in plain words: what he said, the item, the app's mark and his",
     /class sentence “Hay luz” \(leccion13\/9\/8\) Wrong, where you counted it Right/.test(line), line);
}

ck.done();
