// The Spanish lesson test (2026-11-25): a sample of a lesson's cards, exercise
// items and dialogue sentences, passed at 80% in every part.
//
// What must hold, in plain words:
//   - up to 20 of each part are asked, a smaller part in full, and exercise
//     items come from every sheet;
//   - something answered in the last 7 days isn't asked and counts as it was,
//     a card never studied counts as not known;
//   - passing needs 16 of 20 in every part; one weak part fails the test;
//   - a card's first test answer counts, a correction replaces it;
//   - a passed lesson's cards got right are scheduled about 3.5 times later,
//     one got wrong exactly as before;
//   - the test's flashcards are dealt as a test's (until 2026-11-29 as
//     practice), and their answers can count (FlashcardApp testCards.record);
//   - no question repeats another in the same test, and Grammar takes only
//     the phrases of a word list, never its single words (2026-11-28).
//
// No browser and no network.

import { checker } from "../check.mjs";
import { allAsked, needsTheText, withoutTextItems, newTest, scoreTest, needed, spreadPick, spreadIndexes, withCardAnswer, toAsk, masteredOf, resultOf, endingLine, PER_PART, repeats, cardTexts, itemTexts, isWordList, isPhrase } from "../../src/lib/lessonTest.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";
import { DIALOGUE_OF, DIALOGUES_BY_ID } from "../../src/data/exercises/es/dialogues.js";
import { findItem } from "../../src/lib/exerciseMarking.js";
import { makeScheduler, withTarget, toFsrsTime } from "../../src/lib/spacedRepetition.js";
import { scheduleAnswer } from "../../src/lib/spacedRepetition.js";
import { testSession } from "../../src/lib/sessionQueue.js";
import { statsOverTime } from "../../src/lib/progressHistory.js";
import { answerDays } from "../../src/lib/lessonMastery.js";

const ck = checker();
const now = Date.parse("2026-12-01T15:00:00Z");
const rng = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const card = (id, extra = {}) => ({ id, row_id: id, f: `f${id}`, b: `b${id}`, fsrs_state: 2, last_review: "2026-10-01T10:00:00Z", last_answer_correct: true, next_due_at: "2026-12-01T00:00:00Z", stability: 20, difficulty: 5, reps: 3, lapses: 0, ...extra });

console.log("\nWhat is asked");
{
  const cards = Array.from({ length: 30 }, (_, i) => card(i + 1));
  const sheets = [EXERCISES_BY_ID.leccion11];
  const dialogue = DIALOGUE_OF.leccion11;
  const t = newTest({ lessonId: "leccion11", design: "source", cards, sectionOf: (c) => (c.id % 3 ? "a" : "b"), sheets, dialogue, now, rng });
  ck("20 cards of 30", t.cards.length === PER_PART);
  ck("20 exercise items", t.items.length === PER_PART);
  ck("20 dialogue sentences", t.sentences.length === PER_PART);
  const sheetsHit = new Set(t.items.map((e) => e.k.split("/").slice(0, 2).join("/")));
  ck("items come from every sheet of the lesson", sheetsHit.size === EXERCISES_BY_ID.leccion11.exercises.length);
  const idx = t.sentences.map((e) => Number(e.k.split("/")[2]));
  ck("dialogue sentences reach the start and the end", Math.min(...idx) <= 3 && Math.max(...idx) >= DIALOGUE_OF.leccion11.items.length - 3);
  const small = newTest({ lessonId: "leccion1", cards: cards.slice(0, 5), sheets: [], dialogue: null, now, rng });
  ck("a smaller part is asked in full", small.cards.length === 5 && small.items.length === 0 && small.sentences.length === 0);
  ck("spreadPick gives everything when there are fewer", spreadPick([[1, 2], [3]], 20).length === 3);
  ck("spreadIndexes of 14 asks all 14", spreadIndexes(14, 20).length === 14);
}

console.log("\nNothing that needs the lesson's text");
{
  const ex = (id) => EXERCISES_BY_ID[id].exercises;
  ck("Lesson 1's true-or-false about the dialogue needs the text", needsTheText(ex("leccion1").find((e) => e.title === "Comprensión escrita")));
  ck("Lesson 17's pronouns in the dialogue need the text", needsTheText(ex("leccion17")[0]));
  ck("Lesson 14's sentences to translate don't", !needsTheText(ex("leccion14")[0]));
  ck("nor a conjugation exercise", !needsTheText(ex("leccion1")[0]));
  let picked = 0;
  for (let i = 0; i < 30; i++) {
    const t = newTest({ lessonId: "leccion1", design: "source", cards: [], sheets: [EXERCISES_BY_ID.leccion1], now, rng });
    picked += t.items.filter((e) => needsTheText(EXERCISES_BY_ID.leccion1.exercises.find((x) => x.n === Number(e.k.split("/")[1])))).length;
    if (t.items.length !== 20) { picked = -1; break; }
  }
  ck("30 Lesson 1 tests ask 20 items each and none needing the text", picked === 0, String(picked));
  const textEx = EXERCISES_BY_ID.leccion1.exercises.find((e) => needsTheText(e));
  const old = { items: [{ k: `leccion1/${textEx.n}/1` }, { k: "leccion1/1/1" }] };
  ck("a test begun before drops those items", withoutTextItems(old, EXERCISES_BY_ID).items.map((e) => e.k).join() === "leccion1/1/1");
}

console.log("\nNo repeats, and Grammar's translations are phrases (owner, 2026-11-28)");
{
  const L1 = (await import("../../src/data/lessons/es/leccion1.js")).default;
  const real = L1.cards.map(([f, b, cat, section], i) => ({ ...card(i + 1), f, b, cat: cat === "V" ? "vocab" : "expr", section }));
  const byRow = new Map(real.map((c) => [String(c.row_id), c]));
  let single = 0, rep = 0, sizes = new Set(), example = "";
  for (let i = 0; i < 40; i++) {
    const t = newTest({ lessonId: "leccion1", design: "source", cards: real, sectionOf: (c) => c.section, sheets: [EXERCISES_BY_ID.leccion1], dialogue: DIALOGUE_OF.leccion1, now, rng });
    sizes.add(`${t.cards.length}/${t.items.length}/${t.sentences.length}`);
    // Cards are never repeats of each other (pickFresh's amongThemselves).
    const qs = [
      ...t.sentences.map((e) => ({ t: itemTexts(findItem(DIALOGUES_BY_ID, e.k).item) })),
      ...t.cards.map((e) => ({ card: true, t: cardTexts(byRow.get(e.k.split(":")[0])) })),
      ...t.items.map((e) => ({ t: itemTexts(findItem(EXERCISES_BY_ID, e.k).item) })),
    ];
    for (let a = 0; a < qs.length; a++) for (let b = a + 1; b < qs.length; b++) if (!(qs[a].card && qs[b].card) && repeats(qs[a].t, qs[b].t)) { rep++; example ||= `${qs[a].t[0]} ~ ${qs[b].t[0]}`; }
    for (const e of t.items) { const f = findItem(EXERCISES_BY_ID, e.k); if (isWordList(f.exercise) && !isPhrase(f.item)) single++; }
  }
  ck("40 Lesson 1 tests ask 20 cards, 20 items and all 14 sentences", sizes.size === 1 && sizes.has("20/20/14"), [...sizes].join());
  ck("none asks a single word from the word list (\"but\", pero) in Grammar", single === 0, String(single));
  // Lesson 1 by source is small: now and then Grammar runs out of questions
  // that repeat nothing, and a repeat makes up its 20 (pickFresh).
  ck("almost none asks the same thing twice (a repeat only when Grammar runs short)", rep <= 2, `${rep} in 40 tests ${example}`);
  ck("\"and you?\" and the card \"¿Y tú?\" repeat", repeats(itemTexts({ prompt: "and you?", answer: "¿Y tú?" }), cardTexts({ f: "¿Y tú?", b: "And you? / What about you? (tú)" })));
  ck("so do \"Mi esposa se llama Linda\" and \"… Jessica\"", repeats(cardTexts({ f: "Mi esposa se llama Linda", b: "x" }), itemTexts({ prompt: "y", answer: "Mi esposa se llama Jessica." })));
  ck("a gap sentence is read filled in", itemTexts({ prompt: "Ella ___ profesora.", gaps: [["es"]] })[0] === "ella es profesora");
  ck("\"me llamo\" in \"Me llamo James\" is a phrase put to use, not a repeat", !repeats(cardTexts({ f: "me llamo", b: "my name is" }), itemTexts({ prompt: "Hi", answer: "Hola, me llamo James." })));
  ck("nosotros and nosotras, told apart by their notes, are not a repeat", !repeats(cardTexts({ f: "nosotros", b: "we (men, or men and women)" }), cardTexts({ f: "nosotras", b: "we (women only)" })));
  const idOf = (f) => String(real.find((c) => c.f === f).row_id);
  let both = 0;
  for (let i = 0; i < 30; i++) {
    const asked = new Set(newTest({ lessonId: "leccion1", cards: real, sectionOf: (c) => c.section, now, rng }).cards.map((e) => e.k.split(":")[0]));
    if (asked.has(idOf("nosotros")) && asked.has(idOf("ellos"))) both++;
  }
  ck("cards are never repeats of each other: nosotros and ellos (\"we\" and \"they\", one word apart) can be asked together", both > 0, `${both} of 30 tests`);
  ck("\"I am (ser)\", soy, is a word; \"two months\", dos meses, a phrase", !isPhrase({ prompt: "I am (ser)", answer: "soy" }) && isPhrase({ prompt: "two months", answer: "dos meses" }));
  const l3 = newTest({ lessonId: "leccion3", design: "source", cards: [], dialogue: DIALOGUE_OF.leccion3, now, rng });
  const lines = l3.sentences.map((e) => findItem(DIALOGUES_BY_ID, e.k).item.answer);
  ck("a line the dialogue says twice is asked once", new Set(lines).size === lines.length && lines.length === DIALOGUE_OF.leccion3.items.length - 1, `${lines.length} of ${DIALOGUE_OF.leccion3.items.length}`);
}

console.log("\nLesson 1's test by kind: Vocab, Grammar, Sentences (owner, 2026-11-28)");
{
  const L1 = (await import("../../src/data/lessons/es/leccion1.js")).default;
  const real = L1.cards.map(([f, b, cat, section], i) => ({ ...card(i + 1), f, b, cat: cat === "V" ? "vocab" : "expr", section }));
  const byRow = new Map(real.map((c) => [String(c.row_id), c]));
  const exOf = (k) => EXERCISES_BY_ID.leccion1.exercises.find((x) => x.n === Number(k.split("/")[1]));
  let ok = { sizes: new Set(), phraseInVocab: 0, notRule: 0, notSentence: 0, cardWay: 0, design: 0 };
  for (let i = 0; i < 40; i++) {
    const t = newTest({ lessonId: "leccion1", cards: real, sectionOf: (c) => c.section, sheets: [EXERCISES_BY_ID.leccion1], dialogue: DIALOGUE_OF.leccion1, now, rng });
    if (t.design !== "kind") ok.design++;
    const sc = scoreTest(t).parts;
    ok.sizes.add(`${sc.words.total}/${sc.grammar.total}/${sc.text.total}`);
    ok.phraseInVocab += t.cards.filter((e) => !e.s && byRow.get(e.k.split(":")[0]).section === "phrases").length;
    ok.notRule += t.items.filter((e) => !e.s && exOf(e.k).title !== "Conjugación").length;
    ok.notSentence += t.items.filter((e) => e.s && exOf(e.k).n !== 4).length;
    ok.cardWay += t.cards.filter((e) => e.s && !e.k.endsWith(":en")).length;
  }
  ck("Lesson 1's test is by kind", ok.design === 0);
  ck("20 in Vocab, all 16 of ser's sentences in Grammar, 20 in Sentences", ok.sizes.size === 1 && ok.sizes.has("20/16/20"), [...ok.sizes].join());
  ck("no sentence card in Vocab", ok.phraseInVocab === 0, String(ok.phraseInVocab));
  ck("Grammar only from the rule exercise (ser), no translation", ok.notRule === 0, String(ok.notRule));
  ck("Sentences from the sheet only from its sentences to translate, not the word list", ok.notSentence === 0, String(ok.notSentence));
  ck("a sentence card is asked into Spanish", ok.cardWay === 0, String(ok.cardWay));
  const t = { design: "kind", cards: [{ k: "1:fr", r: true }, { k: "2:en", s: 1, r: false }], items: [{ k: "g" }, { k: "x", s: 1 }], sentences: [{ k: "d" }] };
  const sc = scoreTest(t, (k) => ({ verdict: "right" })).parts;
  ck("Sentences counts dialogue lines, sheet sentences and sentence cards together", sc.text.total === 3 && sc.text.right === 2 && sc.words.total === 1 && sc.grammar.total === 1, JSON.stringify(sc.text));
  ck("a sentence card's answer keeps it in Sentences", withCardAnswer(t, "2:en", true, { correction: true }).cards[1].s === 1);
}

console.log("\nThe cards are asked both ways round");
{
  const two = Array.from({ length: 20 }, (_, i) => card(100 + i, { cat: "vocab" }));
  const t = newTest({ lessonId: "x", cards: two, now, rng });
  const en = t.cards.filter((e) => e.k.endsWith(":en")).length;
  ck("of 20 two-way cards, 10 show the English and 10 the Spanish", en === 10 && t.cards.length === 20, String(en));
  const drill = newTest({ lessonId: "x", cards: [card(200, { cat: "grammar" })], now, rng }).cards[0];
  ck("a one-way card is asked its one way", drill.k === "200:fr", drill.k);
}

console.log("\nEvery question picked is asked");
{
  const cards = [card(1, { last_review: "2026-11-29T10:00:00Z", last_answer_correct: false }), card(2, { fsrs_state: 0, last_review: null }), card(3)];
  const t = newTest({ lessonId: "x", cards, now, rng });
  ck("a card answered 2 days ago is asked", t.cards.every((e) => e.r === undefined && !e.why), JSON.stringify(t.cards));
  ck("so is a card never studied, and all 3 are left to ask", toAsk(t.cards).length === 3);
  const leccion1 = newTest({ lessonId: "leccion1", design: "source", cards: Array.from({ length: 30 }, (_, i) => card(i + 1)), sheets: [EXERCISES_BY_ID.leccion1], dialogue: DIALOGUE_OF.leccion1, latest: () => ({ verdict: "right", answeredAt: new Date(now - 86400000).toISOString() }), now, rng });
  ck("items and sentences answered yesterday are asked too: 20, 20 and 14 to ask", toAsk(leccion1.cards).length === 20 && toAsk(leccion1.items).length === 20 && toAsk(leccion1.sentences).length === 14);
  const old = { cards: [{ k: "1:fr", r: true, why: "recent" }, { k: "2:fr", r: false, why: "unseen" }, { k: "3:fr", r: true }], items: [{ k: "a", r: true, why: "recent" }], sentences: [] };
  const fixed = allAsked(old);
  ck("a test begun before asks what it had counted without asking", toAsk(fixed.cards).map((e) => e.k).join() === "1:fr,2:fr" && toAsk(fixed.items).length === 1);
  ck("and keeps what was answered in it", fixed.cards[2].r === true);
  ck("answering such a card records its result", withCardAnswer(old, "1:fr", false).cards[0].r === false);
}

console.log("\nScoring");
{
  const mk = (n, right) => Array.from({ length: n }, (_, i) => ({ k: `c${i}:fr`, r: i < right }));
  const test = (w, g, s) => ({ cards: mk(20, w), items: Array.from({ length: 20 }, (_, i) => ({ k: `i${i}` })), sentences: Array.from({ length: 20 }, (_, i) => ({ k: `s${i}` })), _g: g, _s: s });
  const t = test(16, 16, 16);
  const answerOf = (right) => (k) => ({ verdict: Number(k.slice(1)) < right ? "right" : "wrong" });
  ck("16 of 20 needed", needed(20) === 16);
  const ok = scoreTest(t, (k) => answerOf(16)(k));
  ck("16/16/16 passes", ok.complete && ok.passed);
  const weak = scoreTest(t, (k) => answerOf(15)(k));
  ck("15 in grammar and text fails", weak.complete && !weak.passed);
  const almost = scoreTest(t, (k) => ({ verdict: "almost" }));
  ck("Almost counts as right", almost.passed);
  const hint = scoreTest(t, (k) => ({ verdict: "right", hints: 1 }));
  ck("an answer after a hint is not right", !hint.passed);
  const open = scoreTest(t, (k) => (k.startsWith("i") ? null : { verdict: "right" }));
  ck("unanswered items leave the test incomplete", !open.complete && !open.passed);
  const pend = scoreTest(t, (k) => ({ pending: true }));
  ck("answers still being marked aren't counted", pend.parts.grammar.pending === 20 && !pend.complete);
  // Owner, 2026-12-08: a test that can no longer be passed stops at once.
  const firstWrong = (n) => (k) => (k.startsWith("i") ? (Number(k.slice(1)) < n ? { verdict: "wrong" } : null) : null);
  const four = scoreTest(t, firstWrong(4));
  ck("4 wrong of 20 in a part can still pass, so the test goes on", !four.failed && !four.complete);
  const five = scoreTest(t, firstWrong(5));
  ck("5 wrong of 20 can't reach 16, so the test fails at once", five.failed && five.failedPart === "grammar" && !five.passed && !five.complete);
  const stoppedAt = resultOf(five, Date.parse("2026-12-08T10:00:00Z"), "kind");
  ck("its result is Not passed and says where it stopped", stoppedAt.passed === false && stoppedAt.stopped === "grammar" && stoppedAt.answered.grammar === 5);
  ck("a test answered in full keeps no stopping point", !("stopped" in resultOf(weak)));
  // Owner, 2026-12-11: the Test over card says why before the result shows.
  ck("the Test over card names the fifth wrong answer", endingLine(five, "source") === "That was your fifth wrong exercise item, so you can’t reach the 16 you need.", endingLine(five, "source"));
  const textFive = { failedPart: "text", parts: { text: { total: 20, answered: 16, right: 11 } } };
  ck("in a test by kind, a wrong sentence is a sentence", endingLine(textFive, "kind") === "That was your fifth wrong sentence, so you can’t reach the 16 you need.", endingLine(textFive, "kind"));
  ck("a small part names its own figure", endingLine({ failedPart: "words", parts: { words: { total: 5, answered: 1, right: 0 } } }, "kind") === "That was your first wrong card, so you can’t reach the 4 you need.");
  const marking = scoreTest(t, (k) => (k.startsWith("i") ? (Number(k.slice(1)) < 4 ? { verdict: "wrong" } : Number(k.slice(1)) < 8 ? { pending: true } : null) : null));
  ck("answers still being marked don't count as wrong", !marking.failed);
  const w = withCardAnswer({ cards: [{ k: "1:fr" }] }, "1:fr", true);
  ck("a card's first answer counts", w.cards[0].r === true);
  ck("a later answer doesn't replace it", withCardAnswer(w, "1:fr", false).cards[0].r === true);
  ck("a correction does", withCardAnswer(w, "1:fr", false, { correction: true }).cards[0].r === false);
  ck("only a passed result makes the lesson Mastered", masteredOf({ a: { result: { passed: true } }, b: { result: { passed: false } }, c: { test: {} } }).has("a") && masteredOf({ b: { result: { passed: false } } }).size === 0);
  ck("a failed retest removes it", masteredOf({ a: { result: resultOf({ passed: false, parts: { words: { total: 20, right: 3 } } }) } }).size === 0);
}

console.log("\nSchedule");
{
  const side = { stability: 20, difficulty: 5, fsrs_state: 2, reps: 3, lapses: 0, last_review: "2026-11-11T15:00:00Z", next_due_at: "2026-12-01T15:00:00Z" };
  const at = Date.parse("2026-12-01T15:00:00Z");
  const days = (r) => Math.round((Date.parse(r.next_due_at) - at) / 86400000);
  const base = scheduleAnswer(side, true, at);
  const low = scheduleAnswer(side, true, at, withTarget(0.8));
  ck("a right answer at 80% waits much longer than at 90%", days(low) > days(base) * 2.5 && days(low) < days(base) * 4.5);
  const wrongBase = scheduleAnswer(side, false, at);
  const wrongSame = scheduleAnswer(side, false, at, undefined);
  ck("a wrong answer is scheduled as always", days(wrongBase) === days(wrongSame));
  ck("withTarget keeps the student's weights", JSON.stringify(Array.from(withTarget(0.8).parameters.w)) === JSON.stringify(Array.from(makeScheduler().parameters.w)));
}

console.log("\nThe test's cards are practice");
{
  const cards = [card(1), card(2)];
  const s = testSession(cards, ["1:fr", "2:fr", "9:fr"]);
  ck("the cards asked are the ones named", s.queue.length === 2);
  // As a test's, not practice, since 2026-11-29: their answers can count.
  ck("they are dealt as a test's", s.queue.every((c) => c._bucket === "test"));
}

console.log("\nRight first time today counts a test's answers");
{
  const D = (t) => `2026-11-26T${t}`;
  const cards = [1, 2, 3].map((id) => ({ row_id: id, cat: "vocab", fsrs_state: 2, en_fsrs_state: 0 }));
  const prac = (id, card, t, correct) => ({ id, card_id: card, direction: "fr", answered_at: D(t), correct, counted: false, state_before: null });
  const rows = [prac(1, 1, "12:00:00", true), prac(2, 2, "12:01:00", true), prac(3, 3, "12:02:00", false), prac(4, 3, "12:03:00", true)];
  const day = statsOverTime({ cards, rows, now: Date.parse(D("18:00:00")) }).days.at(-1);
  ck("a card's first practice answer of the day is a first try", day.practice === 3, JSON.stringify(day));
  ck("its later answer that day is a retry", day.retries === 1);
  ck("and the right ones count as right first time", day.right === 2);
  const a = (key, verdict, t, hints = 0) => ({ key, verdict, answeredAt: D(t), hints });
  const days = answerDays([a("leccion1/1/1", "right", "12:00:00"), a("leccion1/1/1", "wrong", "12:05:00"), a("leccion1/1/2", "almost", "12:01:00"), a("leccion1/1/3", "right", "12:02:00", 1), a("dialogo-leccion1/1/1", "wrong", "12:03:00"), a("dialogo-leccion1/1/1", "right", "12:04:00")]);
  const d = Object.values(days)[0];
  ck("an item's first answer of the day counts, Almost as right, a hinted one not", d.itemsFirst === 3 && d.itemsRight === 2, JSON.stringify(d));
  ck("a sentence's second try doesn't", d.sentencesFirst === 1 && d.sentencesRight === 0);
  ck("every answer still counts in Today's totals", d.items === 4 && d.sentences === 2);
}

// Owner, 2026-11-29: a failed later test puts the lesson back into the daily
// cards, as a pass took it out.
console.log("\nA failed retest puts the lesson back into the daily cards");
{
  const { withFinish, dailySwitches } = await import("../../src/lib/lessonTest.js");
  const passScore = { complete: true, passed: true, parts: { words: { total: 20, right: 20 } } };
  const failScore = { complete: true, passed: false, parts: { words: { total: 20, right: 10 } } };
  const started = { test: { started: "2026-11-28T16:57:50Z" }, att: [[Date.parse("2026-11-28T16:57:50Z"), 0]] };
  const passed = withFinish(started, passScore, "kind", Date.parse("2026-11-28T17:02:14Z"));
  ck("a pass is kept, the test cleared, the attempt ended", passed.result.passed && passed.test === null && passed.att[0][1] === Date.parse("2026-11-28T17:02:14Z"));
  ck("a pass not yet acted on takes the lesson out", dailySwitches({ leccion1: passed }).off[0] === "leccion1");
  const off = { ...passed, result: { ...passed.result, dailyOff: true } };
  ck("and only once", dailySwitches({ leccion1: off }).off.length === 0);
  const failed = withFinish({ ...off, test: { started: "2026-12-01T10:00:00Z" } }, failScore, "kind", Date.parse("2026-12-01T10:10:00Z"));
  ck("a failed retest after that pass asks for the daily cards back", failed.result.dailyBack === false && dailySwitches({ leccion1: failed }).on[0] === "leccion1");
  ck("and only once", dailySwitches({ leccion1: { ...failed, result: { ...failed.result, dailyBack: true } } }).on.length === 0);
  const failedAgain = withFinish({ ...failed, result: { ...failed.result, dailyBack: true }, test: { started: "2026-12-02T10:00:00Z" } }, failScore, "kind");
  ck("a failed test after a failed test switches nothing", !("dailyBack" in failedAgain.result) && dailySwitches({ leccion1: failedAgain }).on.length === 0);
}

// Owner, 2026-11-29: test card answers count as normal reviews, scored from
// the card's last answer of any kind, practice included, so practising just
// before a test earns no extra credit. The replay of a card's answers (the
// flashcards check, a refit) must come to the same.
console.log("\nA test card's answer is scored from its last answer of any kind");
{
  const { buildHistories, replayHistory } = await import("../../src/lib/fsrsHistory.js");
  const t0 = Date.parse("2026-11-08T15:00:00Z"), practice = Date.parse("2026-11-28T15:00:00Z"), test = Date.parse("2026-11-28T15:05:00Z");
  const first = scheduleAnswer({ fsrs_state: 0 }, true, t0);
  const fromPractice = scheduleAnswer({ ...first, last_review: new Date(practice).toISOString() }, true, test);
  const fromCounted = scheduleAnswer(first, true, test);
  ck("a right answer 5 minutes after practice gains less than one 20 days after the last counted answer",
    fromPractice.stability < fromCounted.stability, `${fromPractice.stability.toFixed(1)} vs ${fromCounted.stability.toFixed(1)} days`);
  const rows = [
    { id: 1, card_id: 7, direction: "fr", answered_at: new Date(t0).toISOString(), correct: true, counted: true, state_before: 0, last_review_before: null },
    { id: 2, card_id: 7, direction: "fr", answered_at: new Date(test).toISOString(), correct: true, counted: true, state_before: first.fsrs_state, last_review_before: new Date(practice).toISOString() },
  ];
  const replayed = replayHistory(buildHistories(rows)[0]);
  ck("the replay of its answers gives the same estimate", Math.abs(replayed.stability - fromPractice.stability) < 1e-6, `${replayed.stability} vs ${fromPractice.stability}`);
  const plain = replayHistory(buildHistories([rows[0], { ...rows[1], last_review_before: new Date(t0).toISOString() }])[0]);
  ck("and an ordinary answer replays as before", Math.abs(plain.stability - fromCounted.stability) < 1e-6);
}

const n = ck.fails();
console.log(n ? `\n  FAILED: ${n}` : "\n  all checks passed");
process.exit(n ? 1 : 0);
