// Which cards make a block, and the order new cards arrive in.
//
// Every check is a rule from the serving strategy agreed with the owner on
// 2026-09-12 (context doc, History), stated as the case that shows it. No
// browser: buildSession and orderNewCards are pure.
//
// Pinned to a timezone for the same reason as `dates`: "due today" and
// "recent classes" are the student's own day, and a suite run in UTC would
// wave through a UTC bug.
process.env.TZ = "America/New_York";

import { buildSession, practiceSession, orderNewCards, classNewPlaces, classDaysOf, addedByStudent, placeRetry, withdrawRetry, applyAnswer, countsAnswer } from "../../src/lib/sessionQueue.js";
import { scheduleAnswer } from "../../src/lib/spacedRepetition.js";
import { packSet, unpackEntries } from "../../src/lib/studyPlace.js";
import { SIDE_FIELDS, sideOf, itemKey, withLocalAnswers } from "../../src/lib/directions.js";
import { localISODate, localISODateDaysAgo } from "../../src/lib/studyDay.js";
import { lessonRank, LESSONS } from "../../src/data/lessons/index.js";
import LESSON from "../../src/data/lessons/imperatif.js";
import { lessonCardKey } from "../../src/lib/lessonSource.js";
import { checker } from "../check.mjs";

const ck = checker();
const DAY = 86400000;

// Saturday 12 September 2026, 10am in New York.
const NOW = new Date("2026-09-12T14:00:00Z").getTime();
ck("the timezone actually applied", new Date(NOW).getHours() === 10, `hour ${new Date(NOW).getHours()}`);

// A seeded generator, so a failure reproduces. Ties are meant to be random;
// the checks below never depend on how a tie falls.
function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

let nextId = 1;
const newCard = (extra = {}) => ({
  row_id: nextId, id: `card-${nextId++}`, f: `mot ${nextId}`, b: "word",
  fsrs_state: 0, dates: [], source: "cahier-upload", ...extra,
});
const reviewCard = (dueInMs, extra = {}) => ({
  row_id: nextId, id: `card-${nextId++}`, f: `mot ${nextId}`, b: "word",
  fsrs_state: 2, stability: 5, difficulty: 5, reps: 3,
  next_due_at: new Date(NOW + dueInMs).toISOString(),
  last_review: new Date(NOW - 5 * DAY).toISOString(),
  last_answer_correct: true, dates: ["2026-01-10"], source: "cahier-upload", ...extra,
});
const knownCard = (extra = {}) =>
  reviewCard(40 * DAY, { stability: 90, ...extra });
const many = (n, make) => Array.from({ length: n }, () => make());
const build = (cards, opts = {}) => buildSession(cards, { now: NOW, rng: rng(), ...opts });
const ids = (cards) => new Set(cards.map((c) => c.id));

// ── A block is 50 cards ─────────────────────────────────────────────────
console.log("\n  a block is at most 50 cards");
{
  const { queue } = build([...many(80, () => reviewCard(-DAY)), ...many(80, () => newCard())]);
  ck("a big deck deals exactly 50", queue.length === 50, `${queue.length}`);
  const small = build([...many(6, () => reviewCard(-DAY)), ...many(3, () => newCard())]);
  ck("a deck with less to do deals less, rather than padding", small.queue.length === 9, `${small.queue.length}`);
}

// ── Due means due any time today ────────────────────────────────────────
// The student's day runs from 4am to 4am (lib/studyDay.js), so 1am tonight
// is still today and 5am is tomorrow.
console.log("\n  due means due any time today, on the student's clock");
{
  const tonight = reviewCard(11 * 3600000); // 9pm today in New York
  const afterMidnight = reviewCard(15 * 3600000); // 1am, still today's day
  const tomorrow = reviewCard(19 * 3600000); // 5am tomorrow
  const { queue } = build([tonight, afterMidnight, tomorrow]);
  ck("a card due at 9pm is in a 10am block", ids(queue).has(tonight.id));
  ck("so is one due at 1am tonight: the day ends at 4am", ids(queue).has(afterMidnight.id));
  ck("a card due at 5am tomorrow is not", !ids(queue).has(tomorrow.id));
}

// ── Due before new ──────────────────────────────────────────────────────
console.log("\n  due cards first, new cards only once they run out");
{
  const due = many(200, () => reviewCard(-DAY));
  const fresh = many(40, () => newCard({ dates: [localISODateDaysAgo(1, new Date(NOW))] }));
  const { queue, counts, dueRemaining } = build([...due, ...fresh]);
  ck("200 cards due: no new cards at all", counts.new === 0, JSON.stringify(counts));
  ck("the block is all due work", counts.review === 50, JSON.stringify(counts));
  ck("and it reports what's left beyond the block", dueRemaining === 150, `${dueRemaining}`);
}
{
  const due = many(30, () => reviewCard(-DAY));
  const fresh = many(100, () => newCard());
  const { counts } = build([...due, ...fresh]);
  ck("30 due: all 30 are in, and new cards fill the other 20", counts.review === 30 && counts.new === 20, JSON.stringify(counts));
}
{
  const { counts } = build(many(120, () => newCard()));
  ck("a brand-new student gets a block of new cards", counts.new === 50, JSON.stringify(counts));
}
{
  const missed = many(5, () => reviewCard(-DAY, { last_answer_correct: false }));
  const overdue = reviewCard(-30 * DAY);
  const rest = many(80, () => reviewCard(-DAY));
  const { queue } = build([...rest, overdue, ...missed]);
  const got = ids(queue);
  ck("every card missed last time makes the cut", missed.every((c) => got.has(c.id)));
  ck("the most overdue review makes the cut", got.has(overdue.id));
}

// ── No spot checks ─────────────────────────────────────────────────────
// Two well-known cards used to ride along in every block, whatever their
// date. In the six-month simulation (2026-09-25) they were right 97% of the
// time and cost about 3% of study time for nothing; they were dropped.
console.log("\n  a card that isn't due is never dealt, however well known");
{
  const known = many(10, () => knownCard());
  const { queue, counts } = build([...many(10, () => reviewCard(-DAY)), ...known]);
  ck("well-known cards not yet due stay out of the block", !known.some((c) => ids(queue).has(c.id)), JSON.stringify(counts));
  ck("and the block is only the due work", queue.length === 10 && counts.lapse + counts.review + counts.new === 10, JSON.stringify(counts));
  const caughtUp = build(known);
  ck("with nothing due and nothing new, there is no block", caughtUp.queue.length === 0, `${caughtUp.queue.length}`);
}

// ── The order new cards come in, from notes ─────────────────────────────
console.log("\n  new cards from notes: recent classes first, newest first");
const daysAgo = (n) => localISODateDaysAgo(n, new Date(NOW));
{
  const thisWeek = newCard({ dates: [daysAgo(3)] });
  const yearOldButFrequent = newCard({ dates: ["2025-09-01", "2025-10-01", "2025-11-01", "2025-12-01", "2026-01-01", "2026-02-01"] });
  const lastWeek = newCard({ dates: [daysAgo(9)] });
  const order = orderNewCards([yearOldButFrequent, lastWeek, thisWeek], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("this week's word comes before a year-old word from six classes",
     order.indexOf(thisWeek.id) < order.indexOf(yearOldButFrequent.id), order.join(" "));
  ck("the newest class comes first among recent ones",
     order.indexOf(thisWeek.id) < order.indexOf(lastWeek.id), order.join(" "));
  const taughtAgain = newCard({ dates: ["2025-10-01", daysAgo(2)] });
  const o2 = orderNewCards([yearOldButFrequent, taughtAgain], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("an old word that came up again this week counts as recent",
     o2[0] === taughtAgain.id, o2.join(" "));
  const edge = newCard({ dates: [daysAgo(14)] });
  const past = newCard({ dates: [daysAgo(15)] });
  const o3 = orderNewCards([past, edge, yearOldButFrequent], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("14 days ago is still recent, 15 is not",
     o3[0] === edge.id && o3.indexOf(yearOldButFrequent.id) < o3.indexOf(past.id), o3.join(" "));
}

console.log("\n  then earlier notes: most classes first, older class on a tie");
{
  const once = newCard({ dates: ["2026-03-01"] });
  const fourTimes = newCard({ dates: ["2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01"] });
  const twiceLater = newCard({ dates: ["2026-04-01", "2026-05-01"] });
  const twiceEarlier = newCard({ dates: ["2026-01-01", "2026-05-01"] });
  const undated = newCard({ dates: [] });
  const order = orderNewCards([undated, once, twiceLater, fourTimes, twiceEarlier], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("a word from four classes comes first", order[0] === fourTimes.id, order.join(" "));
  ck("two words from two classes: the one first taught earlier goes first",
     order.indexOf(twiceEarlier.id) < order.indexOf(twiceLater.id), order.join(" "));
  ck("a word from one class comes after both", order.indexOf(once.id) > order.indexOf(twiceLater.id), order.join(" "));
  ck("a card with no class date comes last", order[order.length - 1] === undated.id, order.join(" "));
}

console.log("\n  tutor chat cards are dated by the day they were added");
{
  const addedYesterday = newCard({ source: "tutor-chat", dates: [], created_at: new Date(NOW - DAY).toISOString() });
  const addedLastMonth = newCard({ source: "tutor-chat", dates: [], created_at: new Date(NOW - 30 * DAY).toISOString() });
  ck("its class day is the local day it was added",
     classDaysOf(addedYesterday)[0] === localISODate(new Date(NOW - DAY)), JSON.stringify(classDaysOf(addedYesterday)));
  const twoClassesOld = newCard({ dates: ["2026-02-01", "2026-03-01"] });
  const oneClassOld = newCard({ dates: ["2026-01-01"] });
  const order = orderNewCards([twoClassesOld, addedLastMonth, oneClassOld, addedYesterday], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("added yesterday: it is a recent card and comes first", order[0] === addedYesterday.id, order.join(" "));
  ck("added a month ago: a word seen once, after the two-class word",
     order.indexOf(twoClassesOld.id) < order.indexOf(addedLastMonth.id), order.join(" "));
}

// "Add to my cards" under a podcast passage (2026-10-09) makes a card with no
// class, like the tutor's: it is dated by the day it was added, the same way.
console.log("\n  cards added from a podcast passage are dated the same way");
{
  const source = "podcast:3f2a9c4e-0000-4000-8000-000000000001";
  const podcastYesterday = newCard({ source, dates: [], created_at: new Date(NOW - DAY).toISOString() });
  const tutorYesterday = newCard({ source: "tutor-chat", dates: [], created_at: new Date(NOW - DAY).toISOString() });
  const podcastLastMonth = newCard({ source, dates: [], created_at: new Date(NOW - 30 * DAY).toISOString() });
  ck("a podcast card counts as added by the student, as a tutor card does, and a notes card doesn't",
     addedByStudent(podcastYesterday) && addedByStudent(tutorYesterday) && !addedByStudent(newCard({ source: "cahier-upload" })) &&
     !addedByStudent(newCard({ source: "lesson:imperatif#k" })) && !addedByStudent(newCard({ source: "archived:podcast:x" })) &&
     !addedByStudent(null));
  ck("a card approved from a saved Instagram video counts as added by the student too, and is dated by the day it was added",
     addedByStudent(newCard({ source: "instagram:Dx1yZ_abc" })) && !addedByStudent(newCard({ source: "archived:instagram:Dx1yZ_abc" })) &&
     classDaysOf(newCard({ source: "instagram:Dx1yZ_abc", dates: [], created_at: new Date(NOW - DAY).toISOString() }))[0] === localISODate(new Date(NOW - DAY)));
  ck("its class day is the local day it was added, the same as a tutor card's",
     classDaysOf(podcastYesterday)[0] === localISODate(new Date(NOW - DAY)) &&
     JSON.stringify(classDaysOf(podcastYesterday)) === JSON.stringify(classDaysOf(tutorYesterday)),
     JSON.stringify(classDaysOf(podcastYesterday)));
  const twoClassesOld = newCard({ dates: ["2026-02-01", "2026-03-01"] });
  const undated = newCard({ dates: [] });
  const order = orderNewCards([undated, twoClassesOld, podcastLastMonth, podcastYesterday], { now: NOW, rng: rng() }).map((c) => c.id);
  ck("added yesterday: a recent card, first", order[0] === podcastYesterday.id, order.join(" "));
  ck("added a month ago: a word seen once, after the two-class word and before a card with no date",
     order.indexOf(twoClassesOld.id) < order.indexOf(podcastLastMonth.id) && order.indexOf(podcastLastMonth.id) < order.indexOf(undated.id),
     order.join(" "));
}

// ── Lessons ─────────────────────────────────────────────────────────────
const lessonCards = LESSON.cards.map(([front, back, category, section]) =>
  newCard({ f: front, b: back, cat: category, section, source: `lesson:${LESSON.id}#${lessonCardKey(front)}` })
);
const sectionIndex = (c) => LESSON.teachingOrder.indexOf(c.section);

console.log("\n  inside a lesson, new cards follow the lesson's teaching order");
{
  // Presented backwards, so the result can't be the input order by accident.
  const order = orderNewCards([...lessonCards].reverse(), { now: NOW, lessonMode: true, lessonRank, rng: rng() });
  ck("every lesson card has a place in the order", lessonCards.every((c) => lessonRank(c) !== null));
  ck("the first new card is from the first section taught",
     order[0].section === LESSON.teachingOrder[0], order[0].section);
  const seq = order.map(sectionIndex);
  const outOfOrder = seq.findIndex((v, i) => i > 0 && v < seq[i - 1]);
  ck("sections never go backwards", outOfOrder === -1,
     outOfOrder === -1 ? "" : `${order[outOfOrder - 1].section} then ${order[outOfOrder].section}`);
  ck("each exercise follows its own rule, not every rule",
     order.findIndex((c) => c.section === "advicephrases") < order.findIndex((c) => c.section === "pronounphrases"));
  ck("within a section, the lesson's own card order is kept",
     order.filter((c) => c.section === "forms").map((c) => c.f).join("|") ===
       lessonCards.filter((c) => c.section === "forms").map((c) => c.f).join("|"));
  const unkeyed = newCard({ f: LESSON.cards[0][0], source: `lesson:${LESSON.id}` });
  ck("a row written before lesson keys existed is still placed, by its front", lessonRank(unkeyed) === lessonRank(lessonCards[0]));
  const { counts, queue } = build(lessonCards, { lessonMode: true, lessonRank });
  ck("a first block in a lesson is its first 50 cards in order, shuffled for presentation",
     counts.new === 50 && queue.every((c) => sectionIndex(c) <= sectionIndex(order[49])), JSON.stringify(counts));
}

console.log("\n  outside a lesson, unseen lesson cards wait behind the notes");
{
  const notes = many(10, () => newCard({ dates: ["2026-01-01"] }));
  const order = orderNewCards([...lessonCards.slice(0, 5), ...notes], { now: NOW, lessonRank, rng: rng() });
  ck("notes cards come first", order.slice(0, 10).every((c) => c.source === "cahier-upload"));
  const first50 = new Set(orderNewCards(lessonCards, { now: NOW, lessonMode: true, lessonRank, rng: rng() }).slice(0, 50).map((c) => c.id));
  const onlyLesson = build(lessonCards, { lessonRank });
  ck("a student with no notes yet still gets the lesson, not an empty screen, in lesson order",
     onlyLesson.counts.new === 50 && onlyLesson.queue.every((c) => first50.has(c.id)), JSON.stringify(onlyLesson.counts));
}

console.log("\n  the basic lessons are met from Leçon 1");
{
  // Leçon 1 was added after Leçons 2 to 5; it still comes first (owner, 2026-10-06).
  const basic = ["lecon5", "lecon4", "lecon3", "lecon2", "lecon1"];
  const cardsOf = (id) => LESSONS.find((l) => l.id === id).cards.map(([front, back, category]) =>
    newCard({ f: front, b: back, cat: category, source: `lesson:${id}#${lessonCardKey(front)}` }));
  const order = orderNewCards(basic.flatMap(cardsOf), { now: NOW, lessonRank, rng: rng() })
    .map((c) => c.source.slice(7, 13));
  const seen = order.filter((id, i) => id !== order[i - 1]);
  ck("a new student meets Leçon 1's cards first, then 2, 3, 4 and 5",
     seen.join(" ") === "lecon1 lecon2 lecon3 lecon4 lecon5", seen.join(" "));
}


// ── Each way round is its own schedule ─────────────────────────────────
//
// Agreed with the owner, 2026-09-14: a word or phrase card is asked both ways,
// "la pomme → ?" and "apple → ?", each scheduled by FSRS from its own answers.
// Since 2026-10-14 (the owner) a word is asked one way a day: once one way has
// been answered today, the other waits for tomorrow, and a block never deals
// both ways of one card. Grammar and pronunciation cards are only
// ever asked as written. The direction setting chooses which ways of words and
// phrases are dealt; grammar comes up in every setting.
const en = (side) => Object.fromEntries(Object.entries(side).map(([k, v]) => [`en_${k}`, v]));
const DUE = { fsrs_state: 2, stability: 5, difficulty: 5, reps: 3, lapses: 0,
  next_due_at: new Date(NOW - DAY).toISOString(), last_review: new Date(NOW - 6 * DAY).toISOString(), last_answer_correct: true };
const LATER = { ...DUE, next_due_at: new Date(NOW + 10 * DAY).toISOString() };
const word = (fr, enSide, extra = {}) => ({
  row_id: nextId, id: `card-${nextId++}`, f: `mot ${nextId}`, b: "word", cat: "vocab",
  dates: ["2026-01-10"], source: "cahier-upload", fsrs_state: 0, ...fr, ...(enSide ? en(enSide) : {}), ...extra,
});
const rule = (fr = {}) => ({ ...word(fr), cat: "gram" });
const ways = (queue, card) => queue.filter((e) => e.row_id === card.row_id).map((e) => e.shownDir).sort().join("+");

console.log("\n  a word is asked both ways, each on its own schedule");
{
  const both = word(DUE, DUE);
  const { queue } = build([both]);
  ck("due both ways: one way today, not both", ways(queue, both) === "fr" || ways(queue, both) === "en", ways(queue, both));
  const frOnly = word(DUE, LATER);
  const enOnly = word(LATER, DUE);
  const q2 = build([frOnly, enOnly]).queue;
  ck("due only in French: only the French way is dealt", ways(q2, frOnly) === "fr", ways(q2, frOnly));
  ck("due only in English: only the English way is dealt", ways(q2, enOnly) === "en", ways(q2, enOnly));
  const g = rule(DUE);
  ck("a grammar card is dealt once, as written", ways(build([g]).queue, g) === "fr");
  const missedEn = word(LATER, { ...DUE, last_answer_correct: false });
  const q3 = build([missedEn, ...many(3, () => word(DUE))]);
  ck("missed last time in English is relearning in English only",
     q3.queue.find((e) => e.row_id === missedEn.row_id)?._bucket === "lapse" && ways(q3.queue, missedEn) === "en",
     JSON.stringify(q3.queue.filter((e) => e.row_id === missedEn.row_id).map((e) => [e.shownDir, e._bucket])));
}

console.log("\n  a word is asked one way a day");
{
  const seenInFrench = word(DUE);
  const { queue } = build([seenInFrench]);
  ck("a word due in French and never asked in English: the review today, the new way another day",
     ways(queue, seenInFrench) === "fr", ways(queue, seenInFrench));
  const seenInEnglish = word({}, DUE);
  ck("and the same the other way round", ways(build([seenInEnglish]).queue, seenInEnglish) === "en");
  const frOlder = word({ ...DUE, next_due_at: new Date(NOW - 3 * DAY).toISOString() }, DUE);
  ck("due both ways: the more overdue way is dealt", ways(build([frOlder]).queue, frOlder) === "fr");
  const enMissed = word(DUE, { ...DUE, last_answer_correct: false });
  ck("due both ways, one missed last time: the missed way is dealt", ways(build([enMissed]).queue, enMissed) === "en");
  const frToday = word({ ...LATER, last_review: new Date(NOW - 3600000).toISOString() }, DUE);
  ck("answered in French this morning: English, though due, waits for tomorrow", ways(build([frToday]).queue, frToday) === "");
  ck("  and comes tomorrow", ways(build([frToday], { now: NOW + DAY }).queue, frToday) === "en", ways(build([frToday], { now: NOW + DAY }).queue, frToday));
  const both = build([word(DUE, DUE), word(DUE, DUE), word(DUE, DUE)]);
  ck("the other way, waiting for tomorrow, isn't counted as work left today", both.dueRemaining === 0, `${both.dueRemaining}`);
  const brandNew = many(40, () => word({}));
  const firsts = build(brandNew).queue;
  const dirs = new Set(firsts.map((e) => e.shownDir));
  ck("brand-new words are met either way first, not always the same way", dirs.has("fr") && dirs.has("en"), [...dirs].join(","));
}

console.log("\n  a word's two first meetings are kept apart");
{
  const brandNew = word({});
  const { queue } = build([brandNew]);
  ck("a brand-new word is dealt one way only in a block", queue.length === 1, ways(queue, brandNew));
  const metToday = word({ ...LATER, reps: 1, last_review: new Date(NOW - 3600000).toISOString() });
  ck("met for the first time this morning in French: not asked in English until tomorrow",
     ways(build([metToday]).queue, metToday) === "", ways(build([metToday]).queue, metToday));
  const metYesterday = word({ ...LATER, reps: 1, last_review: new Date(NOW - DAY).toISOString() });
  ck("met for the first time yesterday: asked in English today", ways(build([metYesterday]).queue, metYesterday) === "en");
  const knownAnsweredToday = word({ ...LATER, reps: 4, last_review: new Date(NOW - 3600000).toISOString() });
  ck("a word known for a while, answered in French today, is met in English another day too",
     ways(build([knownAnsweredToday]).queue, knownAnsweredToday) === "");
  const enToday = word({}, { ...LATER, reps: 1, last_review: new Date(NOW - 3600000).toISOString() });
  ck("and met first in English this morning: French waits too", ways(build([enToday]).queue, enToday) === "");
  const twoDue = word({ ...DUE, reps: 1 }, { ...DUE, reps: 1 });
  ck("two due reviews of one word don't share a block either", ways(build([twoDue]).queue, twoDue).split("+").length === 1, ways(build([twoDue]).queue, twoDue));
}

console.log("\n  the direction setting");
{
  const w = word(DUE, DUE);
  const g = rule(DUE);
  const inSetting = (direction) => build([w, g], { direction }).queue;
  ck("FR→EN: words are asked in French", ways(inSetting("fr"), w) === "fr");
  ck("EN→FR: words are asked in English", ways(inSetting("en"), w) === "en");
  ck("Mixed: one way a day", ["en", "fr"].includes(ways(inSetting("mix"), w)), ways(inSetting("mix"), w));
  ck("grammar is asked in every setting, as written",
     ["fr", "en", "mix"].every((d) => ways(inSetting(d), g) === "fr"),
     ["fr", "en", "mix"].map((d) => ways(inSetting(d), g)).join(" | "));
  const freshWord = word({});
  ck("EN→FR: a brand-new word is met in English", ways(build([freshWord], { direction: "en" }).queue, freshWord) === "en");
}

console.log("\n  one answer a day, per way round");
{
  const knownBoth = word({ ...DUE, stability: 90, next_due_at: new Date(NOW + 40 * DAY).toISOString(), last_review: new Date(NOW - 3600000).toISOString() },
    { ...DUE, stability: 90, next_due_at: new Date(NOW + 40 * DAY).toISOString() });
  const { queue } = build([...many(10, () => word(DUE)), knownBoth], { direction: "mix" });
  ck("a word answered today and not due either way is not dealt either way",
     !queue.some((e) => e.row_id === knownBoth.row_id), queue.filter((e) => e.row_id === knownBoth.row_id).map((e) => e.shownDir).join(","));
}

console.log("\n  older notes come most said first (2026-10-14)");
{
  // Today's order for older notes: most classes first, the older class first
  // on a tie: a, c, b, d, e. Counted: a, c and e; b isn't, d is said too rarely.
  const old = (f, dates, said) => word({}, null, { f, dates, said });
  const a = old("a", ["2026-01-05", "2026-01-06", "2026-01-07"], 5);
  const c = old("c", ["2026-01-04", "2026-01-06"], 900);
  const b = old("b", ["2026-01-05", "2026-01-06"], null);
  const d = old("d", ["2026-01-05"], 0);
  const e = old("e", ["2026-01-08"], 300);
  const recent = old("r", ["2026-09-10"], 1);
  const lesson = { ...old("l", [], 2000), source: "lesson:imperatif#x" };
  const order = orderNewCards([a, b, c, d, e, recent, lesson], { now: NOW, rng: rng() }).map((x) => x.f);
  ck("this week's class still first, the lesson's cards still last", order[0] === "r" && order.at(-1) === "l", order.join(" "));
  ck("the counted cards take the counted places, most said first: c, e, then a", order.slice(1, 6).join(" ") === "c e b d a", order.join(" "));
  ck("and a card that couldn't be counted keeps its place: b third, d fourth, as before", order[3] === "b" && order[4] === "d", order.join(" "));
  const none = orderNewCards([a, b, c, d, e].map((x) => ({ ...x, said: null })), { now: NOW, rng: rng() }).map((x) => x.f);
  ck("with nothing counted, the order is today's", none.join(" ") === "a c b d e", none.join(" "));
}

console.log("\n  the repeat after a miss counts (2026-10-14)");
{
  const morning = new Date(NOW - 3600000).toISOString();
  ck("a way's first answer of the day counts", countsAnswer({ ...DUE }, {}, NOW));
  ck("the retry after a miss this morning counts", countsAnswer({ ...DUE, last_review: morning, last_answer_correct: false }, { retry: true }, NOW));
  ck("a card answered right this morning, shown again, is practice", !countsAnswer({ ...DUE, last_review: morning, last_answer_correct: true }, { retry: true }, NOW));
  ck("and so is one shown again that isn't the retry", !countsAnswer({ ...DUE, last_review: morning, last_answer_correct: false }, {}, NOW));
  // A word known for ten days, missed this morning, and its repeat.
  const known = { fsrs_state: 2, stability: 10, difficulty: 5, reps: 4, lapses: 0, last_review: new Date(NOW - 10 * DAY).toISOString(), next_due_at: new Date(NOW).toISOString() };
  const miss = scheduleAnswer(known, false, NOW - 3600000);
  const right = scheduleAnswer(miss, true, NOW);
  const wrong = scheduleAnswer(miss, false, NOW);
  ck("the repeat is scheduled by FSRS's same-day rule: right keeps or raises the estimate", right.stability >= miss.stability, `${miss.stability} -> ${right.stability}`);
  ck("  missed lowers it, and makes the word harder", wrong.stability < miss.stability && wrong.difficulty > miss.difficulty, `${miss.stability} -> ${wrong.stability}`);
  ck("  either way the word comes back tomorrow at the earliest", [right, wrong].every((x) => Date.parse(x.next_due_at) >= NOW + 12 * 3600000));
  ck("  and a word missed twice comes back no later than one missed once and then got right", Date.parse(wrong.next_due_at) <= Date.parse(right.next_due_at));
}

console.log("\n  re-dealing the rest of a block keeps what is already in it");
{
  const a = word(DUE, DUE);
  const b = word({});
  const staying = [{ ...a, shownDir: "fr", flippable: true, _bucket: "review" }, { ...b, shownDir: "en", flippable: true, _bucket: "new" }];
  const { queue } = build([a, b], { inBlock: staying });
  const keys = queue.map(itemKey);
  ck("an entry already in the block is not dealt again", !keys.includes(itemKey(staying[0])), keys.join(" "));
  ck("a word whose first meeting is in the block gets no second one", !queue.some((e) => e.row_id === b.row_id), keys.join(" "));
  ck("the other way of a word already in the block waits for tomorrow", !keys.includes(`${a.row_id}:en`), keys.join(" "));
}

// ── The write: an answer lands on the way round it was asked ────────────
//
// The check that matters most. A write to the other way's columns would
// silently corrupt a schedule nothing on screen shows.
console.log("\n  an answer is recorded to the way round it was shown, and only that way");
{
  const card = word({ ...DUE, stability: 7 }, { ...DUE, stability: 30, reps: 9 });
  const enCols = SIDE_FIELDS.map((f) => `en_${f}`);
  const frWrite = applyAnswer({ ...card, shownDir: "fr" }, true, NOW);
  ck("shown in French: every field written is a French-side column",
     Object.keys(frWrite).length === SIDE_FIELDS.length && Object.keys(frWrite).every((k) => SIDE_FIELDS.includes(k)),
     Object.keys(frWrite).join(","));
  const enWrite = applyAnswer({ ...card, shownDir: "en" }, false, NOW);
  ck("shown in English: every field written is an English-side column",
     Object.keys(enWrite).length === enCols.length && Object.keys(enWrite).every((k) => enCols.includes(k)),
     Object.keys(enWrite).join(","));
  ck("each is computed from its own side's state: English reps 9 → 10, French 3 → 4",
     enWrite.en_reps === 10 && frWrite.reps === 4, `en ${enWrite.en_reps}, fr ${frWrite.reps}`);
  ck("a miss in English counts against English only", enWrite.en_lapses === 1 && enWrite.en_last_answer_correct === false);
  const after = { ...card, ...enWrite };
  ck("and leaves the French side exactly as it was",
     JSON.stringify(sideOf(after, "fr")) === JSON.stringify(sideOf(card, "fr")));
  ck("an explicit direction wins over the entry's own",
     Object.keys(applyAnswer({ ...card, shownDir: "fr" }, true, NOW, "en")).every((k) => k.startsWith("en_")));
  const g = applyAnswer({ ...rule(DUE) }, true, NOW);
  ck("a grammar card, shown as written, writes the French-side columns",
     Object.keys(g).every((k) => SIDE_FIELDS.includes(k)));
}

// ── The gap after an answer ─────────────────────────────────────────────
// Right or wrong, the card comes back on the day its chance of being
// remembered falls to the target (90%). ts-fsrs keeps four buttons' gaps in
// order — Good at least a day past Hard, two past Again — so every right
// answer used to wait at least three days, however shaky the card. Short gaps
// have no fuzz, so the day is exact to within rounding.
console.log("\n  the gap after an answer comes from the card's own estimate");
{
  const shaky = word({ ...DUE, stability: 0.3, difficulty: 8, reps: 4, lapses: 2,
    last_review: new Date(NOW - DAY).toISOString(), next_due_at: new Date(NOW).toISOString() });
  const right = applyAnswer({ ...shaky, shownDir: "fr" }, true, NOW);
  const gap = Math.round((new Date(right.next_due_at) - NOW) / DAY);
  ck("a shaky card answered right can come back within two days, not three", gap >= 1 && gap <= 2, `${gap} days`);
  const recallOn = (days) => Math.pow(1 + (Math.pow(0.9, -1 / 0.1542) - 1) * days / right.stability, -0.1542);
  ck("the day it comes back is the day its chance of being remembered reaches 90%",
     recallOn(gap - 1) >= 0.9 && recallOn(gap + 1) <= 0.9,
     `stability ${right.stability.toFixed(2)}: day ${gap - 1} ${recallOn(gap - 1).toFixed(3)}, day ${gap + 1} ${recallOn(gap + 1).toFixed(3)}`);
  const wrong = applyAnswer({ ...shaky, shownDir: "fr" }, false, NOW);
  ck("a miss comes back the next day", Math.round((new Date(wrong.next_due_at) - NOW) / DAY) === 1, wrong.next_due_at);
}

// ── Retries stay inside the block ───────────────────────────────────────
console.log("\n  a missed card is retried inside the block, never after it");
{
  const block = (n) => Array.from({ length: n }, (_, i) => ({ id: `b${i}` }));
  const at = (deck, id) => deck.findIndex((c) => c.id === id && c._retry);

  const d1 = placeRetry(block(50), 5, { id: "b5" }, 20);
  ck("the block stays 50 long", d1.length === 50, `${d1.length}`);
  ck("the retry comes 20 cards later", at(d1, "b5") === 26, `${at(d1, "b5")}`);
  ck("and the block's last unseen card makes way, for the next block", !d1.some((c) => c.id === "b49"));

  const d2 = placeRetry(block(50), 40, { id: "b40" }, 20);
  ck("a miss at card 41 is retried at the end, not past it", d2.length === 50 && at(d2, "b40") === 49, `${at(d2, "b40")}`);

  // 21 misses in a 50-card block, the case that ran to 71 cards: every
  // card missed, retries included, until 21 retries have been placed.
  let d = block(50), placed = 0;
  for (let i = 0; i < 50 && placed < 21; i++) {
    const before = d;
    d = placeRetry(d, i, d[i], 20);
    if (d !== before) placed++;
  }
  ck("21 misses placed, still 50 answers to the checkpoint", placed === 21 && d.length === 50, `${placed} placed, ${d.length} long`);

  ck("a miss on the last card has no room, and the block does not grow",
     placeRetry(block(50), 49, { id: "b49" }, 20).length === 50 && at(placeRetry(block(50), 49, { id: "b49" }, 20), "b49") === -1);
  ck("nor on the second-to-last: a retry straight after the miss proves nothing",
     at(placeRetry(block(50), 48, { id: "b48" }, 20), "b48") === -1);
  const allRetries = [...block(10), { id: "x", _retry: true }, { id: "y", _retry: true }];
  ck("a retry never displaces another retry",
     placeRetry(allRetries, 9, { id: "b9" }, 20) === allRetries);

  // A block shorter than the set size: the owner's Lesson 8 had 52 cards to
  // give in a set of 100, and every miss pushed one of them out (2026-10-27).
  const r1 = placeRetry(block(52), 5, { id: "b5" }, 20, 100);
  ck("with room, the retry is added and the block grows by one", r1.length === 53 && at(r1, "b5") === 26, `${r1.length} long, retry at ${at(r1, "b5")}`);
  ck("and no card makes way for it", block(52).every((c) => r1.some((x) => x.id === c.id && !x._retry)));
  let g = block(52), added = 0;
  for (let i = 0; i < g.length && added < 60; i++) {
    const before = g;
    g = placeRetry(g, i, g[i], 20, 100);
    if (g !== before) added++;
  }
  ck("it grows only to the set size, then retries push cards out as before", g.length === 100 && added > 48, `${g.length} long, ${added} retries`);
  ck("a miss on the last card still gets no retry", placeRetry(block(52), 51, { id: "b51" }, 20, 100).length === 52);
  ck("a miss on the second-to-last comes back after the last card",
     at(placeRetry(block(52), 50, { id: "b50" }, 20, 100), "b50") === 52);
  ck("changing that miss to right takes the retry out, and the block is as it was",
     JSON.stringify(withdrawRetry(r1, 5, itemKey({ id: "b5" }))) === JSON.stringify(block(52)));
}

// ── A miss changed to right takes its retry back out ──────────────────────
// Changing a miss to right with Previous card left its retry in the block: the
// card came back although its answer was now right, and "retries to come"
// never went down (2026-09-27).
console.log("\n  a miss changed to right takes its retry back out");
{
  const block = (n) => Array.from({ length: n }, (_, i) => ({ id: `b${i}` }));
  const missed = placeRetry(block(50), 5, { id: "b5" }, 20);
  const back = withdrawRetry(missed, 5, itemKey({ id: "b5" }));
  ck("the retry is gone", !back.some((c) => c._retry), JSON.stringify(back.filter((c) => c._retry)));
  ck("the card it pushed out is back, at the end, and the block is still 50",
     back.length === 50 && back[49].id === "b49" && !back[49]._retry, `${back.length} long, last ${back[49]?.id}`);
  ck("the rest of the block is as it was", back.slice(0, 49).every((c, i) => c.id === `b${i}`));
  ck("only a retry still to come is taken out", withdrawRetry(missed, 30, itemKey({ id: "b5" })) === missed);
  ck("another card's retry is left alone", withdrawRetry(missed, 5, itemKey({ id: "b6" })) === missed);
  const unrecorded = missed.map((c) => (c._retry ? { ...c, _displaced: undefined } : c));
  ck("a retry with no record of what it pushed out stays, rather than the block coming up short",
     withdrawRetry(unrecorded, 5, itemKey({ id: "b5" })) === unrecorded);

  // Kept in the browser across a reload or an update, a retry still knows
  // what it pushed out; a set kept before retries recorded it still loads.
  const rows = Array.from({ length: 6 }, (_, i) => ({ row_id: i + 1, front: `w${i}`, back: `x${i}`, category: "V" }));
  const dealt = rows.map((r) => ({ ...r, shownDir: "fr", flippable: true, _bucket: "review" }));
  const kept = JSON.parse(JSON.stringify(packSet({
    deck: placeRetry(dealt, 0, { ...dealt[0], _rid: "r1" }, 20), idx: 1, stats: {}, done: false,
    answers: new Map(), day: "2026-09-27", dir: "mix",
  })));
  const { entries } = unpackEntries(kept, rows);
  const retry = entries.find((c) => c._retry);
  ck("a kept set's retry comes back knowing the card it pushed out",
     retry?._displaced?.row_id === 6 && retry._displaced.shownDir === "fr" && !retry._displaced._retry, JSON.stringify(retry?._displaced));
  ck("so changing the miss after a reload still puts that card back",
     withdrawRetry(entries, 0, itemKey(entries[0])).at(-1)?.row_id === 6);
  const older = { ...kept, entries: kept.entries.map(({ x, ...e }) => e) };
  ck("a set kept before this still loads, whole", unpackEntries(older, rows).entries.length === 6);
  const grown = JSON.parse(JSON.stringify(packSet({
    deck: placeRetry(dealt, 0, { ...dealt[0], _rid: "r2" }, 20, 50), idx: 1, stats: {}, done: false,
    answers: new Map(), day: "2026-10-27", dir: "mix",
  })));
  const back2 = unpackEntries(grown, rows).entries;
  ck("a retry added to a set with room is kept as added, across a reload",
     back2.length === 7 && back2.find((c) => c._retry)?._added === true);
  ck("so changing the miss after a reload takes it out, and nothing else",
     withdrawRetry(back2, 0, itemKey(back2[0])).length === 6);
}

// ── A lesson with nothing left in it can be gone through again ──────────
// The owner, 2026-10-27: "should be able to reset after getting through all
// cards". Every card of the lesson, one way each, whatever its due date, as
// practice; a lesson bigger than the set a set at a time.
console.log("\n  going through a lesson again");
{
  const iso = (ms) => new Date(ms).toISOString();
  // Answered today one way or the other, and not due again for days.
  const studied = Array.from({ length: 30 }, (_, i) => reviewCard(4 * DAY, {
    row_id: 900 + i, id: `p${i}`, cat: "vocab",
    last_review: iso(NOW - (i % 2 ? 0 : DAY)),
    en_fsrs_state: 2, en_stability: 3, en_next_due_at: iso(NOW + 3 * DAY),
    en_last_review: iso(NOW - (i % 2 ? DAY : 0)),
  }));
  ck("nothing in the lesson is dealt the usual way", build(studied).queue.length === 0);
  const again = practiceSession(studied, { target: 50, rng: rng() });
  ck("every card of it is dealt", again.queue.length === 30 && new Set(again.queue.map((c) => c.row_id)).size === 30, `${again.queue.length}`);
  ck("all of them as practice", again.queue.every((c) => c._bucket === "practice"));
  ck("each the way round it was answered last, under Mixed",
     again.queue.every((c) => c.shownDir === (Number(c.id.slice(1)) % 2 ? "fr" : "en")));
  ck("the direction setting is kept to", practiceSession(studied, { target: 50, direction: "en", rng: rng() }).queue.every((c) => c.shownDir === "en"));
  const first = practiceSession(studied, { target: 20, rng: rng() });
  ck("a set takes no more than its size", first.queue.length === 20);
  const done = new Set(first.queue.map((c) => c.row_id));
  const rest = practiceSession(studied, { target: 20, done, rng: rng() });
  ck("the next set takes the cards not yet gone through", rest.queue.length === 10 && rest.queue.every((c) => !done.has(c.row_id)), `${rest.queue.length}`);
  const last = again.queue[0].row_id;
  ck("the card answered last never starts the set", practiceSession(studied, { target: 50, avoid: last, rng: rng() }).queue[0].row_id !== last);
  const grammar = rule(LATER);
  ck("a card asked one way only is asked that way", practiceSession([grammar], { direction: "en", rng: rng() }).queue[0]?.shownDir === "fr");

  // A miss there comes back later in the set, still as practice, and stays
  // practice across a reload.
  const missed = placeRetry(again.queue, 0, { ...again.queue[0], _rid: "p1" }, 20, 50);
  const retry = missed.find((c) => c._retry);
  ck("its retry is practice too", retry?._bucket === "practice" && missed.length === 31);
  const kept = JSON.parse(JSON.stringify(packSet({ deck: missed, idx: 1, stats: {}, done: false, answers: new Map(), day: "2026-10-27", dir: "mix" })));
  const { entries } = unpackEntries(kept, studied);
  ck("a kept set comes back as practice, its retry with it",
     entries.length === 31 && entries.every((c) => c._bucket === "practice") && entries.some((c) => c._retry));
}

// ── A fetch never undoes an answer this page has given ─────────────────────
// A fetch can read a row before its answer's save lands. The card came back
// with its old state, looked due again, and was asked and counted twice. An
// answer given since on another device is newer, and is the one kept.
{
  const iso = (ms) => new Date(ms).toISOString();
  const fetchedRow = { row_id: 1, f: "la moitié", fsrs_state: 2, stability: 2, last_review: iso(NOW - 4 * DAY), next_due_at: iso(NOW - DAY), last_answer_correct: false,
                       en_fsrs_state: 0, en_last_review: null };
  const answered = { fsrs_state: 2, stability: 5, last_review: iso(NOW), next_due_at: iso(NOW + 5 * DAY), last_answer_correct: true };
  const [kept] = withLocalAnswers([fetchedRow], new Map([[1, answered]]));
  ck("an answer the fetch hasn't caught up with is kept", kept.last_review === answered.last_review && kept.next_due_at === answered.next_due_at && kept.stability === 5);
  ck("and the other way round is left as fetched", kept.en_fsrs_state === 0 && kept.en_last_review === null);

  const elsewhere = { ...fetchedRow, last_review: iso(NOW + 60000), next_due_at: iso(NOW + 9 * DAY), stability: 9 };
  const [theirs] = withLocalAnswers([elsewhere], new Map([[1, answered]]));
  ck("a later answer from another device wins", theirs.stability === 9 && theirs.next_due_at === elsewhere.next_due_at);

  const enAnswer = { en_fsrs_state: 2, en_stability: 3, en_last_review: iso(NOW), en_next_due_at: iso(NOW + 3 * DAY), en_last_answer_correct: true };
  const [en] = withLocalAnswers([fetchedRow], new Map([[1, enAnswer]]));
  ck("an answer asked in English is kept on the English side only",
     en.en_stability === 3 && en.en_next_due_at === enAnswer.en_next_due_at && en.stability === 2 && en.last_review === fetchedRow.last_review);

  const untouched = [fetchedRow];
  ck("no answers given: the fetch as it is", withLocalAnswers(untouched, new Map()) === untouched);
}

// ── Places kept for new cards from recent classes (2026-12-08) ─────────────
// The owner: 10 of a set of 50, Spanish first. With more due cards than a set
// holds, a new card from this week's class never got a place.
console.log("\n  places kept for new cards from recent classes");
{
  const recentDay = localISODateDaysAgo(3, new Date(NOW));
  const oldDay = localISODateDaysAgo(40, new Date(NOW));
  const due = many(80, () => reviewCard(-DAY));
  const recent = many(30, () => newCard({ dates: [recentDay] }));
  const older = many(30, () => newCard({ dates: [oldDay] }));
  const lessonNew = many(5, () => newCard({ source: `lesson:${LESSON.id}`, dates: [recentDay] }));
  const deck = [...due, ...recent, ...older, ...lessonNew];
  const recentIds = ids(recent);

  ck("the share of each set size", [20, 30, 50, 100].map(classNewPlaces).join() === "4,6,10,20" && classNewPlaces(0) === 0, [20, 30, 50, 100].map(classNewPlaces).join());

  const off = build(deck);
  ck("without the option, a full set of due cards takes no new card", off.queue.length === 50 && off.counts.new === 0, `${off.counts.new}`);

  const on = build(deck, { classNew: classNewPlaces(50) });
  const kept = on.queue.filter((c) => c._classNew);
  ck("a set of 50 keeps 10 places, and stays 50", on.queue.length === 50 && kept.length === 10 && on.counts.new === 10, `${on.queue.length} / ${kept.length}`);
  ck("every one is a never-asked card from a recent class", kept.every((c) => recentIds.has(c.id) && c._bucket === "new"));
  ck("the other 40 are due cards, and the 40 left over are still counted", on.counts.review === 40 && on.dueRemaining === 40, `${on.counts.review} / ${on.dueRemaining}`);
  ck("a set of 20 keeps 4", build(deck, { target: 20, classNew: classNewPlaces(20) }).queue.filter((c) => c._classNew).length === 4);

  const few = build([...due, ...recent.slice(0, 3), ...older], { classNew: 10 });
  ck("with 3 such cards, 3 places are kept and due cards fill the rest", few.queue.filter((c) => c._classNew).length === 3 && few.counts.review === 47, `${few.counts.review}`);
  const none = build([...due, ...older, ...lessonNew], { classNew: 10 });
  ck("older classes and lesson cards take no kept place", none.counts.new === 0 && none.counts.review === 50, `${none.counts.new}`);

  const inLesson = build(deck, { classNew: 10, lessonMode: true, lessonRank: () => 1 });
  ck("inside a lesson no place is kept", inLesson.queue.every((c) => !c._classNew) && inLesson.counts.new === 0);

  // A word with one way due and the other never asked keeps its due place.
  const twoWay = { ...newCard({ dates: [recentDay] }), fsrs_state: 2, stability: 5, difficulty: 5, reps: 2,
    next_due_at: new Date(NOW - DAY).toISOString(), last_review: new Date(NOW - 6 * DAY).toISOString(), last_answer_correct: true, en_fsrs_state: 0 };
  const mixed = build([twoWay, ...many(60, () => reviewCard(-2 * DAY))], { classNew: 10 });
  ck("a card with a way due today gives no kept place to its other way", mixed.queue.every((c) => !c._classNew));

  // The rest of a set dealt again keeps no more than the set's share.
  const head = on.queue.slice(0, 20);
  const already = head.filter((c) => c._classNew).length;
  const rest = build(deck, { target: 30, classNew: 10, inBlock: head });
  ck("re-dealing the rest keeps the set at 10 places in all", already + rest.queue.filter((c) => c._classNew).length === 10 && rest.queue.length === 30,
     `${already} + ${rest.queue.filter((c) => c._classNew).length}`);

  // The mark survives a reload.
  const saved = packSet({ sig: "s", deck: on.queue, idx: 0, stats: {}, answers: [] });
  const back = unpackEntries(saved, deck);
  ck("a reload keeps which cards hold a kept place", back.entries.filter((c) => c._classNew).length === 10, `${back.entries.filter((c) => c._classNew).length}`);
}

ck.done();
