// The status check (src/lib/statusChecks.js): on a simulated student's record
// (tests/simulate/student.mjs, the app's own rules dealing and scheduling)
// every check passes; and each fault it exists to catch, put into that record
// by hand, makes its check fail — the stale set of 2026-09-23 among them. Also
// the records the app writes for it: an answer's settings, and each set dealt.
// And the two checks of the deck (2026-10-06): a card in study twice, by the
// rule or by Claude's verdict, and a card the student deleted, removed or
// corrected back; before migration_016 they wait. No browser, nothing leaves
// the machine.
process.env.TZ = "America/New_York";

import { checker } from "../check.mjs";
import { simulate, TIME_ZONE, lessonRank, detourRepeats, standInVerdicts } from "../simulate/student.mjs";
import { runStatusChecks, statusText, raisedProblems, CHECKS_START, lookalikes, judgingText } from "../../src/lib/statusChecks.js";
import { reviewRow, withoutExtras, REVIEW_EXTRAS, missingColumn } from "../../src/lib/reviewLog.js";
import { dealRow, missingTable } from "../../src/lib/dealLog.js";
import { buildSession } from "../../src/lib/sessionQueue.js";
import { studyDayNumber } from "../../src/lib/fsrsHistory.js";
import { settingsInUse, makeScheduler, State } from "../../src/lib/spacedRepetition.js";
import { STARTING_WEIGHTS } from "../../src/lib/fsrsSettings.js";

const ck = checker();
const DAY = 86400000;
const clone = (x) => JSON.parse(JSON.stringify(x));

const base = simulate({ days: 40, seed: 7, cards: 260, student: "typical" });
const endOf = (rec) => Date.parse(rec.answers.at(-1).answered_at) + 3600000;
// Two corrections of the owner's, made the day after the deck was, neither
// back: a deleted card, and a typo fixed on a card the deck doesn't have.
const madeAt = Date.parse(base.cards[0].created_at);
const CORRECTIONS = [
  { id: "c1", action: "delete", card_id: 999001, original_front: "Naza", original_back: "Naza (a name)", created_at: new Date(madeAt + DAY).toISOString() },
  { id: "c2", action: "edit", card_id: 999002, original_front: "une propositiond", original_back: "a proposal", corrected_front: "une proposition", corrected_back: "a proposal", created_at: new Date(madeAt + DAY).toISOString() },
];
// The record as the server reads it: Claude's verdicts on look-alike cards
// as the flashcards check keeps them (a stand-in calling every pair different),
// and the owner's corrections.
const check = (rec, extra = {}) => runStatusChecks({
  answers: rec.answers, deals: rec.deals, cards: rec.cards, settings: rec.settings,
  pairs: rec.pairs ?? standInVerdicts(rec.cards), corrections: rec.corrections ?? CORRECTIONS,
  timeZone: TIME_ZONE, lessonRank, now: endOf(rec),
  // The simulated student follows today's rules from its first day.
  rulesFrom: { repeatsCount: CHECKS_START, oneWayADay: CHECKS_START, recentPlaces: CHECKS_START }, ...extra,
});
const result = (report, id) => report.results.find((r) => r.id === id);
const failsOnly = (report, id, label) => {
  const r = result(report, id);
  ck(label, r.status === "fail", `${r.status}: ${r.summary}`);
  return r;
};

// ── A correct record passes ────────────────────────────────────────────
// Every check but one: the simulated student's memory is deliberately not
// FSRS (tests/simulate/student.mjs), so whether "FSRS's predictions match
// your results" passes on its record is the luck of the seed. On seeds 1 to
// 10 it fails on five for this student and on eight for the messy one below,
// and every other check passes on all ten (2026-10-07). It has tests of its
// own (FSRS's predictions against results, below), so here it is left out,
// and a change to how the simulated deck is built can't turn the suite red
// by reshuffling the luck.
// "A new word's first gap suits how you remember" is the same question asked
// of a word's second answer only, so it is luck here too, with tests below.
const LUCK = new Set(["predictions", "first-gaps"]);
console.log("\n  a simulated student studying by the app's rules");
{
  const report = check(base);
  const targets = new Set(base.metrics.targets);
  ck("the automatic target moved during the run, so settings changed under the answers", targets.size > 1, [...targets].join(", "));
  ck("the run met lessons and direction settings other than mixed",
     base.deals.some((d) => d.scope !== "all|all") && base.deals.some((d) => d.direction !== "mix"));
  for (const r of report.results) {
    if (LUCK.has(r.id)) continue;
    ck(`${r.title}: passes`, r.status === "pass", `${r.status}: ${r.summary}${r.details.length ? " — " + r.details[0] : ""}`);
  }
  ck("every answer recalculated to the day, not just within FSRS's spread", /All \d+ answers match\.$/.test(result(report, "fsrs").summary), result(report, "fsrs").summary);
  ck("the report says it is fine", report.results.every((r) => LUCK.has(r.id) || r.status !== "fail"));
}

// ── A messy student passes too ─────────────────────────────────────────
// The habits the owner's real record showed (2026-09-30 to 10-01) and a tidy
// student never has: an old copy of the deck dealing a set on opening,
// replaced seconds later; a class's notes arriving partway through a set; a
// reload; a detour into a lesson and back. Against the checks as they were
// before 2026-10-04 this record fails three of them, as the owner's did.
console.log("\n  a messy student: old copies, class notes mid-set, reloads, detours into a lesson");
{
  // The seed is the student's luck. "FSRS's predictions match your results"
  // is left out (see above): seed 7 stopped passing it on 2026-10-07, when
  // the deck came to hold "une infirmière" inside "un infirmier, une
  // infirmière", one card fewer, which changed every later card's luck.
  const rec = simulate({ days: 40, seed: 7, cards: 260, student: "typical", messy: 0.35 });
  const h = rec.metrics.messy;
  ck("(the run met every habit, more than once)", h.oldCopy > 1 && h.notes > 1 && h.reload > 1 && h.detour > 1, JSON.stringify(h));
  ck("(and sets were replaced before anything in them was answered)",
     rec.deals.some((d, i) => i + 1 < rec.deals.length && rec.deals[i + 1].scope === d.scope &&
       !rec.answers.some((r) => r.answered_at >= d.dealt_at && r.answered_at < rec.deals[i + 1].dealt_at)));
  const report = check(rec);
  for (const r of report.results) {
    if (r.id === "dealt" || LUCK.has(r.id)) continue;
    ck(`${r.title}: passes`, r.status === "pass", `${r.status}: ${r.summary}${r.details.length ? " — " + r.details[0] : ""}`);
  }
  const known = detourRepeats(rec, report);
  ck("every card asked came from a set; any asked twice running came back from a detour into a lesson (known, not yet fixed)",
     known.onlyThese, `${result(report, "dealt").summary} ${result(report, "dealt").details[0] || ""}`);
}

// ── Following FSRS ─────────────────────────────────────────────────────
console.log("\n  following FSRS");
{
  const rec = clone(base);
  const row = rec.answers.find((r) => r.counted && r.state_before === State.Review && r.correct);
  row.due_after = new Date(Date.parse(row.due_after) + 9 * DAY).toISOString();
  const r = failsOnly(check(rec), "fsrs", "an answer whose due date is nine days off FSRS's fails");
  ck("and the report names the card and both gaps", /comes back in \d+ days, where FSRS says \d+ day/.test(r.details.join(" ")), r.details[0]);
}
{
  const rec = clone(base);
  const row = rec.answers.find((r) => r.counted && r.state_before === State.Review);
  row.stability_after *= 1.5;
  failsOnly(check(rec), "fsrs", "a memory estimate FSRS wouldn't give fails");
}
{
  // Scheduled with the wrong target: 95% recorded, 85% used.
  const rec = clone(base);
  const row = rec.answers.find((r) => r.counted && r.state_before === State.Review && r.correct && Date.parse(r.due_after) - Date.parse(r.answered_at) > 12 * DAY);
  row.target = 0.95;
  failsOnly(check(rec), "fsrs", "an answer scheduled with a different target than it records fails");
}
{
  // Before migration_013: no settings on record. Answers from before the
  // target last moved can't be worked out again, and aren't failed for it.
  const rec = clone(base);
  for (const r of rec.answers) for (const k of REVIEW_EXTRAS) r[k] = null;
  const r = result(check(rec), "fsrs");
  ck("with no settings on record, answers from before the last change aren't failed", r.status !== "fail", `${r.status}: ${r.summary}`);
}
{
  const rec = clone(base);
  // A right answer: a second one after a miss is the repeat, which counts.
  const row = rec.answers.find((r) => r.counted && r.correct && Date.parse(r.answered_at) > Date.parse(`${CHECKS_START}T12:00:00`) + 5 * DAY);
  rec.answers.push({ ...row, id: "dup-1", answered_at: new Date(Date.parse(row.answered_at) + 60000).toISOString() });
  failsOnly(check(rec), "one-a-day", "a second answer counted on the same day fails");
}
{
  const rec = clone(base);
  const row = [...rec.answers].reverse().find((r) => r.counted);
  const card = rec.cards.find((c) => c.id === row.card_id);
  const col = row.direction === "en" ? "en_next_due_at" : "next_due_at";
  card[col] = new Date(Date.parse(card[col]) + 3 * DAY).toISOString();
  const r = failsOnly(check(rec), "kept", "a card whose schedule isn't its last answer's fails");
  ck("and the report says which card", r.details.length === 1, r.details.join(" | "));
}
{
  // Reset all progress: every answered card back to new, answers kept.
  const rec = clone(base);
  for (const c of rec.cards) Object.assign(c, { fsrs_state: 0, en_fsrs_state: 0, next_due_at: c.created_at, en_next_due_at: null, last_review: null, en_last_review: null });
  const r = result(check(rec), "kept");
  ck("Reset all progress is reported as that, not as lost cards", r.status === "pass" && /Reset all progress/.test(r.summary), `${r.status}: ${r.summary}`);
  const few = clone(base);
  const lastIds = [...new Set([...few.answers].reverse().filter((x) => x.counted).map((x) => x.card_id))].slice(0, 2);
  for (const c of few.cards) if (lastIds.includes(c.id)) Object.assign(c, { fsrs_state: 0, en_fsrs_state: 0, last_review: null, en_last_review: null });
  failsOnly(check(few), "kept", "but two cards alone put back to new fail");
}
{
  // The server works estimates out again when the settings change; the card
  // then carries that estimate, and that's not a loss.
  const rec = clone(base);
  const { buildHistories, replayHistory } = await import("../../src/lib/fsrsHistory.js");
  const sched = makeScheduler({ weights: [...STARTING_WEIGHTS].map((w, i) => (i === 8 ? w * 1.2 : w)) });
  rec.settings = { ...rec.settings, weights: sched.parameters.w.slice(), fitted_at: new Date(endOf(rec) - DAY).toISOString() };
  for (const h of buildHistories(rec.answers)) {
    const card = rec.cards.find((c) => c.id === h.cardId);
    const est = replayHistory(h, { sched, timeZone: TIME_ZONE });
    const p = h.dir === "en" ? "en_" : "";
    card[`${p}stability`] = Math.fround(est.stability);
    card[`${p}difficulty`] = Math.fround(est.difficulty);
  }
  const r = result(check(rec), "kept");
  ck("estimates worked out again after a fit are not a loss", r.status === "pass", `${r.status}: ${r.summary} ${r.details[0] || ""}`);
}

// ── Following the app's rules ──────────────────────────────────────────
console.log("\n  following the app's rules");
{
  // An answer to a card that wasn't due: its previous answer set a later day.
  const rec = clone(base);
  const list = rec.answers.filter((r) => r.counted);
  const byItem = new Map();
  let target = null;
  for (const r of list) {
    const k = `${r.card_id}:${r.direction}`;
    if (byItem.has(k) && r.state_before === State.Review && Date.parse(r.answered_at) > Date.parse(`${CHECKS_START}T12:00`)) { target = byItem.get(k); break; }
    byItem.set(k, r);
  }
  target.due_after = new Date(Date.parse(target.due_after) + 20 * DAY).toISOString();
  failsOnly(check(rec), "not-early", "a card answered before the day its last answer set fails");
}
{
  // The stale set of 2026-09-23: dealt from an old copy of the deck, it held
  // cards that weren't due, as due, and left out cards that were.
  const rec = clone(base);
  const stale = rec.deals.find((d, i) => i > 8 && d.items.some((x) => x.b === "review") && d.items.some((x) => x.b === "new"));
  const at = Date.parse(stale.dealt_at);
  // A card answered before, and not due again until days after, dealt as due.
  const lastBefore = new Map();
  for (const r of rec.answers) if (r.counted && Date.parse(r.answered_at) < at) lastBefore.set(`${r.card_id}:${r.direction}`, r);
  const notDue = [...lastBefore.values()].find((r) => Date.parse(r.due_after) > at + 2 * DAY);
  ck("(a card not due when the set was dealt)", !!notDue);
  stale.items.push({ c: notDue.card_id, d: notDue.direction, b: "review", due: null, st: 2, miss: false });
  const report = check(rec);
  failsOnly(report, "not-early", "a set dealing as due a card that wasn't (the stale set) fails");
  // And one that left out a due card while taking new ones.
  const rec2 = clone(base);
  const set2 = rec2.deals.find((d, i) => i > 8 && d.items.some((x) => x.b === "review") && d.items.some((x) => x.b === "new" && !x.rec));
  const dropped = set2.items.findIndex((x) => x.b === "review");
  set2.items.splice(dropped, 1);
  failsOnly(check(rec2), "due-first", "a set taking new cards while a due one is left out fails");
  // The places Spanish sets kept for new cards from recent classes, 2026-12-08
  // to 2026-12-30 (`cls`): those new cards come before due cards by design, up
  // to 20% of the set. Judged by the rules of then, one set on its own.
  {
    const rec3 = clone(base);
    for (const d of rec3.deals) for (const x of [...d.items, ...(d.kept || [])]) delete x.rec;
    const then = { rulesFrom: { repeatsCount: CHECKS_START, oneWayADay: CHECKS_START, recentPlaces: "2999-01-01" } };
    const set3 = rec3.deals.find((d, i) => i > 8 && d.items.some((x) => x.b === "review") && d.items.filter((x) => x.b === "new").length >= 2 && d.items.filter((x) => x.b !== "new").length >= 9);
    // The due card left out is the least overdue of the set's reviews, as
    // the app leaves out when places are kept.
    const reviews3 = set3.items.filter((x) => x.b === "review" && x.due).sort((x, y) => Date.parse(y.due) - Date.parse(x.due));
    set3.items.splice(set3.items.indexOf(reviews3[0]), 1);
    // Two new cards stay, in kept places; the set's other new cards wait.
    let marked = 0;
    set3.items = set3.items.filter((x) => x.b !== "new" || marked++ < 2).map((x) => (x.b === "new" ? { ...x, cls: true } : x));
    // The first set on record starts the count, and isn't judged itself.
    rec3.deals = [rec3.deals[0], set3];
    const size = set3.items.length + (set3.kept || []).length;
    ck("(the set's share covers the two places)", Math.round(size * 0.2) >= 2 && set3.items.filter((x) => x.cls).length === 2, `${size}`);
    const kept = result(check(rec3, then), "due-first");
    ck("new cards in the places kept for recent classes, with a due card left out: passes", kept.status === "pass", `${kept.status}: ${kept.details[0] || kept.summary}`);
    const rec4 = clone(rec3);
    const set4 = rec4.deals.find((d) => d.id === set3.id);
    set4.items = set4.items.map((x) => ({ ...x, b: "new", cls: true }));
    const tooMany = result(check(rec4, then), "due-first");
    ck("more places kept than the set's share: fails", tooMany.status === "fail" && tooMany.details.some((t) => /kept \d+ places for new cards from recent classes/.test(t)), tooMany.details[0] || tooMany.summary);
  }
  // The same stale set replaced before anything in it was answered, dealt
  // again twelve seconds later (2026-10-04): nothing in it was asked, so it
  // isn't faulted.
  const rec3 = clone(base);
  const i = rec3.deals.findIndex((d) => d.id === stale.id);
  const early = { ...clone(rec3.deals[i]), id: "replaced", dealt_at: new Date(at - 12000).toISOString() };
  early.items.push({ c: notDue.card_id, d: notDue.direction, b: "review", due: null, st: 2, miss: false });
  early.items.splice(early.items.findIndex((x) => x.b === "review"), 1);
  ck("(nothing answered in the twelve seconds between)",
     !rec3.answers.some((r) => Date.parse(r.answered_at) >= at - 12000 && Date.parse(r.answered_at) < at));
  rec3.deals.splice(i, 0, early);
  const r3 = check(rec3);
  for (const id of ["not-early", "due-first"]) {
    ck(`a set replaced before any answer isn't judged: "${result(r3, id).title}" passes`, result(r3, id).status === "pass", result(r3, id).summary);
  }
  // A lesson's test opened in those twelve seconds, and one of its cards
  // answered (the owner's Spanish deck, 2026-11-28): the test's set is dealt
  // somewhere else and the answer is to its card, so still nothing in the
  // stale set was asked. An answer to a card no other set dealt is one to
  // the stale set, which is then judged.
  const rec4 = clone(rec3);
  const tested = rec4.cards.find((c) => !early.items.some((x) => x.c === c.id) && !rec4.deals[i + 1].items.some((x) => x.c === c.id));
  const testSet = dealRow({ id: "a-test", userId: "u", kind: "new", scope: "all|lesson|test:1", direction: "mix", slots: 20,
    dealt: { queue: [{ ...tested, shownDir: "fr", _bucket: "practice" }], dueRemaining: 0, newAvailable: 0 }, at: at - 8000, timeZone: TIME_ZONE });
  const testAnswer = reviewRow({ id: "a-test-answer", userId: "u", cardId: tested.id, dir: "fr", got: true, before: null, after: null, at: at - 4000 });
  rec4.deals.splice(i + 1, 0, testSet);
  rec4.answers.push(testAnswer);
  rec4.answers.sort((a, b) => Date.parse(a.answered_at) - Date.parse(b.answered_at));
  const r4 = check(rec4);
  for (const id of ["not-early", "due-first"]) {
    ck(`a set replaced after a lesson's test opened isn't judged: "${result(r4, id).title}" passes`, result(r4, id).status === "pass", result(r4, id).summary);
  }
  const rec5 = clone(rec4);
  rec5.deals = rec5.deals.filter((d) => d.id !== "a-test");
  ck("the same answer with no test's set dealing its card: the stale set is judged, and fails", result(check(rec5), "not-early").status === "fail", result(check(rec5), "not-early").summary);
}
{
  // A class's notes arriving after a set was dealt (2026-10-04): the set
  // isn't faulted for not putting that class first. Once they had arrived, a
  // set passing over them is.
  const lastAt = Math.max(...base.deals.map((d) => Date.parse(d.dealt_at)));
  const dayOf = (t) => {
    const d = new Date(t - 4 * 3600000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  // A set taking new cards while one of the student's notes cards waits;
  // that card gets the class of the set's own day, whose notes (a card made
  // by the upload) arrive at `notesAt`.
  const withClass = (notesAt) => {
    const rec = clone(base);
    for (const set of rec.deals.filter((d) => d.scope === "all|all" && d.items.some((x) => x.b === "new")).reverse()) {
      const at = Date.parse(set.dealt_at);
      const met = new Set(rec.answers.filter((r) => Date.parse(r.answered_at) < at).map((r) => r.card_id));
      const inSet = new Set([...set.items, ...(set.kept || [])].map((x) => x.c));
      const waits = rec.cards.find((c) => c.source === "cahier-upload" && !met.has(c.id) && !inSet.has(c.id));
      if (!waits) continue;
      const day = dayOf(at);
      waits.dates = [...waits.dates, day];
      rec.cards.push({ ...clone(waits), id: -1, front: "une nouvelle", source: "archived:cahier-upload", dates: [day], created_at: new Date(notesAt(at)).toISOString() });
      return rec;
    }
    return null;
  };
  const after = withClass(() => lastAt + 3600000);
  ck("(a set took new cards while a notes card waited)", !!after);
  if (after) {
    const r = result(check(after), "new-order");
    ck("a class whose notes arrived after the set doesn't fault it", r.status === "pass", `${r.status}: ${r.summary} ${r.details[0] || ""}`);
    const beforeSet = withClass((at) => at - 60000);
    failsOnly(check(beforeSet), "new-order", "but one whose notes had arrived does");
  }
  // The same, but the waiting card got that class's date from a repeat put
  // away into it (the 2026-10-06 clean-up moved dates so, and four of the
  // owner's sets were faulted over "lourd (adj)"): the repeat, "word.", was
  // made from the class before the set; when was the date moved?
  const withMovedClass = (movedAt, named = true) => {
    const rec = clone(base);
    for (const set of rec.deals.filter((d) => d.scope === "all|all" && d.items.some((x) => x.b === "new")).reverse()) {
      const at = Date.parse(set.dealt_at);
      const met = new Set(rec.answers.filter((r) => Date.parse(r.answered_at) < at).map((r) => r.card_id));
      const inSet = new Set([...set.items, ...(set.kept || [])].map((x) => x.c));
      const waits = rec.cards.find((c) => c.source === "cahier-upload" && !met.has(c.id) && !inSet.has(c.id) && !/[.!?…]$/.test(c.front));
      if (!waits) continue;
      const day = dayOf(at);
      waits.dates = [...waits.dates, day];
      const when = new Date(movedAt(at)).toISOString();
      rec.cards.push({
        ...clone(waits), id: -2, front: `${waits.front}.`, source: "archived:cahier-upload", dates: [day], created_at: new Date(at - 60000).toISOString(),
        ...(named ? { archived_reason: "duplicate", merged_into: waits.id, archived_at: when } : { updated_at: when }),
      });
      return rec;
    }
    return null;
  };
  const movedLater = withMovedClass(() => lastAt + 3600000);
  ck("(a set took new cards while a card waited that gained a class from a repeat)", !!movedLater);
  if (movedLater) {
    const r = result(check(movedLater), "new-order");
    ck("a class date moved onto a card from a repeat put away after the set doesn't fault the set", r.status === "pass", `${r.status}: ${r.summary} ${r.details[0] || ""}`);
    failsOnly(check(withMovedClass((at) => at - 30000)), "new-order", "  but moved before the set, it does: the card had the date then");
    const before016 = result(check(withMovedClass(() => lastAt + 3600000, false)), "new-order");
    ck("  before migration_016 the repeat is the look-alike out of study, and its last change when it was put away",
       before016.status === "pass", `${before016.status}: ${before016.summary} ${before016.details[0] || ""}`);
  }
}
{
  // Missed cards first: a full set of due cards that took a review and left
  // out a card missed last time.
  const rec = simulate({ days: 30, seed: 11, cards: 500, student: "weak", study: 0.55 });
  const full = rec.deals.find((d) => d.due_left > 0 && d.items.some((x) => x.b === "lapse") && d.items.some((x) => x.b === "review"));
  ck("(a weak student who skips days fills sets with due cards)", !!full);
  if (full) {
    const r = check(rec);
    ck("  and those sets pass as dealt", result(r, "due-first").status === "pass", result(r, "due-first").summary);
    const i = full.items.findIndex((x) => x.b === "lapse");
    full.items[i] = { ...full.items[i], b: "review" };
    // The lapse moves out, a review never dealt moves in.
    const lapse = full.items.splice(i, 1)[0];
    full.items.push({ ...lapse, c: -1 });
    failsOnly(check(rec), "due-first", "a full set leaving out a card missed last time fails");
  }
  // The places for recent cards (2026-12-30): a set of 50 dealt with 30 of
  // them, 10 never asked, while more recent and older cards waited.
  const clean = simulate({ days: 30, seed: 11, cards: 500, student: "weak", study: 0.55 });
  const count = (d, f) => d.items.filter(f).length;
  const at = clean.deals.findIndex((d, i) => i > 3 && d.kind === "new" && d.scope === "all|all" && d.due_left > 0 && d.items.length === 50 &&
    count(d, (x) => x.rec) === 30 && count(d, (x) => x.rec && x.b === "new") === 10 && count(d, (x) => x.rec && x.b === "review") >= 6);
  ck("(a set with 30 recent cards, 10 never asked, and due cards left over)", at > -1);
  if (at > -1) {
    // `change` alters that set's items; the check should fail and say `says`.
    const faulted = (label, says, change) => {
      const rec = clone(clean);
      rec.deals[at].items = change(rec.deals[at].items);
      const r = result(check(rec), "due-first");
      ck(label, r.status === "fail" && r.details.some((t) => says.test(t)), r.details.find((t) => says.test(t)) || `${r.status}: ${r.details[0] || r.summary}`);
    };
    const some = (items, n, f, to) => { let left = n; return items.map((x) => (f(x) && left-- > 0 ? to(x) : x)); };
    const other = (x, i = 1) => ({ ...x, c: -1000 * i - x.c });
    const isNew = (x) => x.rec && x.b === "new", isDue = (x) => x.rec && x.b === "review", older = (x) => !x.rec && x.b === "review";
    faulted("a set giving recent cards more places than its share fails", /gave 32 places to recent cards, where a set of 50 keeps 30/,
      (items) => some(items, 2, older, (x) => ({ ...x, rec: true })));
    faulted("a set giving older cards the places of recent ones that waited fails", /gave 26 places to recent cards, where a set of 50 keeps 30, while \d+ recent cards? waited/,
      (items) => some(items, 4, isDue, ({ rec, ...x }) => other(x)));
    faulted("a set giving never-asked cards more than their places while recent due cards waited fails", /gave 13 places to recent cards never asked while \d+ recent cards? due/,
      (items) => some(items, 3, isDue, (x) => ({ ...other(x), b: "new", due: null })));
    faulted("a set giving never-asked cards fewer than their places while some waited fails", /gave 7 places to recent cards never asked, where a set of 50 keeps 10, while .+ waited/,
      (items) => some(items, 3, isNew, (x) => ({ ...other(x), b: "review" })));
    faulted("a set taking a new card outside the places while due cards waited fails", /took 1 new card while/,
      (items) => some(items, 1, older, (x) => ({ ...other(x), b: "new", due: null })));
  }
}
{
  // The same student from the day the places began, a month on and messy: a
  // recent card asked once keeps its place until it is Mastered, past the
  // month, and that isn't faulted.
  const rec = simulate({ days: 60, seed: 5, cards: 400, student: "typical", messy: 0.3, start: Date.parse("2026-12-30T00:00:00") });
  const byId = new Map(rec.cards.map((c) => [c.id, c]));
  const old = rec.deals.flatMap((d) => d.items.filter((x) => x.rec).map((x) => [d, byId.get(x.c)]))
    .filter(([d, c]) => c.dates.length && c.dates.every((iso) => Date.parse(d.dealt_at) - Date.parse(`${iso}T12:00:00`) > 32 * DAY));
  ck("(recent cards kept their places past the month)", old.length > 20, `${old.length}`);
  const report = check(rec, { rulesFrom: { repeatsCount: "2026-12-30", oneWayADay: "2026-12-30" } });
  for (const id of ["not-early", "due-first", "new-order", "one-way-a-day"]) {
    const r = result(report, id);
    ck(`from 2026-12-30: "${r.title}" passes`, r.status === "pass", `${r.status}: ${r.summary} ${r.details.slice(0, 2).join(" ")}`);
  }
}
{
  // New cards out of order: outside a lesson, a lesson's card comes after
  // every card from the student's notes; one dealt while notes cards wait.
  const rec = clone(base);
  const set = rec.deals.find((d, i) => i > 2 && d.scope === "all|all" && d.items.filter((x) => x.b === "new").length >= 3);
  const answered = new Set(rec.answers.filter((r) => Date.parse(r.answered_at) < Date.parse(set.dealt_at)).map((r) => r.card_id));
  const lessonCard = rec.cards.find((c) => String(c.source).startsWith("lesson:") && !answered.has(c.id));
  ck("(a lesson card is waiting to be met)", !!lessonCard);
  const i = set.items.findIndex((x) => x.b === "new");
  set.items[i] = { ...set.items[i], c: lessonCard.id, d: "fr" };
  const r = failsOnly(check(rec), "new-order", "a set taking a lesson card ahead of the student's own notes fails");
  ck("  and says which card it passed over", /ahead of/.test(r.details[0] || ""), r.details[0]);
  // The lessons no longer having that card changes nothing here: a notes
  // card comes before any lesson card.
  const dropped = (card) => (card.row_id === lessonCard.id ? null : lessonRank(card));
  failsOnly(check(rec, { lessonRank: dropped }), "new-order", "  and still does once the lessons no longer have that card");
}
{
  // A lesson card the lessons have since taken out (2026-10-25: two of the
  // owner's sets were faulted for giving Spanish Lesson 1 drills, taken out
  // that day, ahead of Lesson 2 cards). Where it stood when the set was
  // dealt can't be read now. Inside a lesson, a set that took the lesson's
  // last card ahead of earlier ones fails; it passes once the lessons no
  // longer have the card it took, and once the deck has put that card away
  // with its answers, or deleted it unanswered.
  const rankOf = (row) => lessonRank({ f: row.front, source: row.source });
  let found = null;
  for (const set of base.deals.filter((d) => d.scope !== "all|all" && d.items.some((x) => x.b === "new"))) {
    const lesson = set.scope.split("|")[1];
    const at = Date.parse(set.dealt_at);
    const met = new Set(base.answers.filter((r) => Date.parse(r.answered_at) < at).map((r) => r.card_id));
    const inSet = new Set([...set.items, ...(set.kept || [])].map((x) => x.c));
    const unmet = base.cards.filter((c) => String(c.source).startsWith(`lesson:${lesson}#`) && !met.has(c.id) && !inSet.has(c.id));
    if (!unmet.length) continue;
    const latest = unmet.reduce((a, b) => (rankOf(b) > rankOf(a) ? b : a));
    // The latest of the new cards it took gives way to the lesson's last.
    const dealtNew = set.items.filter((x) => x.b === "new");
    const top = dealtNew.reduce((a, b) => (rankOf(base.cards.find((c) => c.id === b.c)) > rankOf(base.cards.find((c) => c.id === a.c)) ? b : a));
    if (!(rankOf(latest) > rankOf(base.cards.find((c) => c.id === top.c)))) continue;
    const rec = clone(base);
    const into = rec.deals.find((d) => d.id === set.id);
    const i = into.items.findIndex((x) => x.b === "new" && x.c === top.c && x.d === top.d);
    into.items[i] = { ...into.items[i], c: latest.id, d: "fr" };
    found = { rec, card: latest };
    break;
  }
  ck("(a set inside a lesson took new cards while later ones of the lesson waited)", !!found);
  if (found) {
    failsOnly(check(found.rec), "new-order", "a set inside a lesson taking its last card ahead of earlier ones fails");
    const dropped = (card) => (card.row_id === found.card.id ? null : lessonRank(card));
    const r = result(check(found.rec, { lessonRank: dropped }), "new-order");
    ck("  but not once the lessons no longer have the card it took", r.status === "pass", `${r.status}: ${r.summary} ${r.details[0] || ""}`);
    const away = clone(found.rec);
    const row = away.cards.find((c) => c.id === found.card.id);
    row.source = `archived:${row.source}`;
    const gone = clone(found.rec);
    gone.cards = gone.cards.filter((c) => c.id !== found.card.id);
    const ra = result(check(away, { lessonRank: dropped }), "new-order");
    const rg = result(check(gone, { lessonRank: dropped }), "new-order");
    ck("  nor once the deck has put that card away, or deleted it unanswered", ra.status === "pass" && rg.status === "pass",
       `${ra.status}/${rg.status}: ${ra.details[0] || rg.details[0] || ""}`);
  }
}
{
  // A card the student added themselves is dated by the day they added it,
  // and that day is never an uncertain class date: the tutor's cards, and
  // since 2026-10-09 "Add to my cards" under a podcast passage. One added an
  // hour before a set and never met is that day's word, so a set that took
  // a notes card from an older class instead broke the agreed order, and a
  // podcast card is judged exactly as a tutor card is.
  const dayOf = (t) => {
    const d = new Date(t - 4 * 3600000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const withAdded = (source) => {
    const rec = clone(base);
    for (const set of rec.deals.filter((d) => d.scope === "all|all" && d.items.some((x) => x.b === "new"))) {
      const at = Date.parse(set.dealt_at);
      const twoDaysBefore = dayOf(at - 2 * DAY);
      const older = set.items.find((x) => {
        const c = x.b === "new" && rec.cards.find((card) => card.id === x.c);
        return c && c.source === "cahier-upload" && c.dates.length && c.dates.every((d) => d <= twoDaysBefore);
      });
      if (!older) continue;
      rec.cards.push({
        ...clone(rec.cards.find((c) => c.id === older.c)), id: -3, front: "un cortège", back: "a protest march", dates: [], source,
        created_at: new Date(at - 3600000).toISOString(), next_due_at: null, en_next_due_at: null, stability: null, en_stability: null,
        difficulty: null, en_difficulty: null, fsrs_state: 0, en_fsrs_state: 0, reps: 0, en_reps: 0, lapses: 0, en_lapses: 0,
        last_review: null, en_last_review: null, last_answer_correct: null, en_last_answer_correct: null,
      });
      return rec;
    }
    return null;
  };
  const tutor = withAdded("tutor-chat");
  const podcast = withAdded("podcast:3f2a9c4e-0000-4000-8000-000000000001");
  ck("(a set took a new notes card from a class at least two days old)", !!tutor && !!podcast);
  if (tutor && podcast) {
    const rt = result(check(tutor), "new-order");
    const rp = result(check(podcast), "new-order");
    ck("a set passing over a tutor card added that day fails", rt.status === "fail", `${rt.status}: ${rt.summary}`);
    ck("  and one passing over a card added from a podcast passage that day fails the same way",
       rp.status === "fail" && /cortège|protest march/.test(rp.details.join(" ")) && rp.summary === rt.summary && rp.details.length === rt.details.length,
       `${rp.status}: ${rp.summary} ${rp.details[0] || ""}`);
  }
}
{
  const rec = clone(base);
  const set = rec.deals.find((d, i) => i > 2 && d.items.some((x) => x.b === "new"));
  const n = set.items.find((x) => x.b === "new");
  const card = rec.cards.find((c) => c.id === n.c);
  ck("(the new card is a word, asked both ways)", ["V", "E"].includes(card.category));
  set.items.push({ ...n, d: n.d === "en" ? "fr" : "en" });
  failsOnly(check(rec), "first-meetings", "a set taking both first meetings of one word fails");
}
{
  const rec = clone(base);
  const last = rec.answers.at(-1);
  rec.answers.push({ ...last, id: "again-1", counted: false, rating: null, answered_at: new Date(Date.parse(last.answered_at) + 5000).toISOString() });
  const r = failsOnly(check(rec), "dealt", "the same card asked twice running fails");
  ck("and says so", /twice in a row/.test(r.details.join(" ")), r.details[0]);
  const rec2 = clone(base);
  const dealt = new Set(rec2.deals.flatMap((d) => d.items.map((x) => x.c)));
  const never = rec2.cards.find((c) => !dealt.has(c.id));
  rec2.answers.push({ ...last, id: "stray-1", card_id: never.id, direction: "fr", counted: false, rating: null, answered_at: new Date(Date.parse(last.answered_at) + 9000).toISOString() });
  failsOnly(check(rec2), "dealt", "a card asked that no set dealt fails");

  // A window left open overnight (2026-10-30, the owner): its set from the
  // night before is still on screen after another window or device has dealt
  // that morning's set, so a card from the last set of the day before passes.
  // One from an older set still fails.
  const studyDay = (iso) => studyDayNumber(Date.parse(iso), TIME_ZONE);
  const lastDay = studyDay(last.answered_at);
  const todays = rec2.deals.filter((d) => studyDay(d.dealt_at) === lastDay);
  const keysOf = (sets) => new Set(sets.flatMap((d) => [...d.items, ...(d.kept || [])].map((x) => `${x.c}:${x.d}`)));
  const today = keysOf(todays);
  const before = rec2.deals.filter((d) => studyDay(d.dealt_at) < lastDay);
  const lastNight = before.at(-1);
  const older = keysOf(before.slice(0, -1));
  const notToday = (x) => !today.has(`${x.c}:${x.d}`) && `${x.c}:${x.d}` !== `${last.card_id}:${last.direction}`;
  ck("(the last day has sets of its own, dealt before its first answer)", todays.length > 0);
  const fromLastNight = lastNight.items.find(notToday);
  const lastNightKeys = keysOf([lastNight]);
  const fromOlder = before.slice(0, -1).flatMap((d) => d.items).find((x) => notToday(x) && !lastNightKeys.has(`${x.c}:${x.d}`));
  ck("(a card from last night's set and one from an older set, in no set of the day)", !!fromLastNight && !!fromOlder && older.size > 0);
  const strayAt = (x, id) => ({ ...last, id, card_id: x.c, direction: x.d, counted: false, rating: null, answered_at: new Date(Date.parse(last.answered_at) + 9000).toISOString() });
  const open = clone(base);
  open.answers.push(strayAt(fromLastNight, "open-window-1"));
  const r3 = result(check(open), "dealt");
  ck("a card from the last set of the day before, after the day's own sets, passes", r3.status === "pass", `${r3.status}: ${r3.summary} ${r3.details[0] || ""}`);
  const old = clone(base);
  old.answers.push(strayAt(fromOlder, "old-set-1"));
  failsOnly(check(old), "dealt", "a card from an older set than that fails");
}
{
  const r = check(base, { dealsTable: false, deals: [] });
  for (const id of ["due-first", "new-order"]) {
    ck(`before the database update, "${result(r, id).title}" waits rather than fails`, result(r, id).status === "wait" && /database update/.test(result(r, id).summary), result(r, id).summary);
  }
  ck("  and nothing is failed for it", r.results.every((x) => LUCK.has(x.id) || x.status !== "fail"), r.results.filter((x) => x.status === "fail").map((x) => x.id).join(", "));
}
{
  // A lesson gone through again once nothing in it was left (2026-10-27, the
  // owner; lib/sessionQueue.js practiceSession): cards dealt whatever their due
  // date, each answer recorded and never counted. The set's record says they
  // were dealt for practice, and no check faults them.
  const rec = clone(base);
  const last = rec.answers.at(-1);
  const at = Date.parse(last.answered_at) + 10 * 60000;
  const dayOf = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
  const answeredThatDay = new Set(rec.answers.filter((r) => dayOf(Date.parse(r.answered_at)) === dayOf(at)).map((r) => r.card_id));
  const lastCounted = new Map();
  for (const r of rec.answers) if (r.counted) lastCounted.set(`${r.card_id}:${r.direction}`, r);
  const picks = [];
  for (const r of lastCounted.values()) {
    if (picks.length === 5) break;
    if (answeredThatDay.has(r.card_id) || picks.some((p) => p.card_id === r.card_id) || Date.parse(r.due_after) < at + 2 * DAY) continue;
    picks.push(r);
  }
  ck("(cards not due, and not answered that day)", picks.length === 5, `${picks.length}`);
  const queue = picks.map((r) => ({ ...rec.cards.find((c) => c.id === r.card_id), shownDir: r.direction === "en" ? "en" : "fr", _bucket: "practice" }));
  rec.deals.push(dealRow({ id: "practice-1", userId: "u", kind: "new", scope: last.scope || "all|all", direction: "mix", slots: 50, dealt: { queue, dueRemaining: 0, newAvailable: 0 }, at, timeZone: TIME_ZONE }));
  rec.answers.push(...picks.map((r, i) => reviewRow({ id: `practice-a${i}`, userId: "u", cardId: r.card_id, dir: r.direction, got: i % 2 === 0, before: null, after: null, at: at + (i + 1) * 60000 })));
  const report = check(rec);
  for (const r of report.results) {
    if (LUCK.has(r.id)) continue;
    ck(`gone through again: "${r.title}" passes`, r.status === "pass", `${r.status}: ${r.summary}${r.details.length ? " — " + r.details[0] : ""}`);
  }
  const bare = clone(rec);
  bare.deals = bare.deals.filter((d) => d.id !== "practice-1");
  failsOnly(check(bare), "one-a-day", "the same answers with no set on record dealing them for practice fail, as before");

  // A card answered for practice (or in a lesson's test) and then, the same
  // day, in the daily cards: the practice answer isn't the day's first, so
  // the daily answer counts and is no fault (the owner's Spanish deck,
  // 2026-11-27 and 28). Counted a second time that day, it still is one.
  const oneADay = (r) => r.results.find((x) => x.id === "one-a-day");
  const again = clone(rec);
  const p0 = picks[0];
  const daily = (id, mins) => ({ ...clone(p0), id, answered_at: new Date(at + mins * 60000).toISOString(), correct: true, counted: true });
  again.answers.push(daily("after-practice-1", 30));
  ck("practised, then answered in the daily cards and counted: no fault", oneADay(check(again)).status === "pass", oneADay(check(again)).details[0] || "");
  again.answers.push(daily("after-practice-2", 40));
  ck("counted a second time that day after a right answer: still a fault", oneADay(check(again)).status === "fail", oneADay(check(again)).summary);
}

// ── How well it's working ──────────────────────────────────────────────
console.log("\n  FSRS's predictions against results");
{
  // 400 reviews FSRS was sure of, half of them missed.
  const t0 = Date.parse(`${CHECKS_START}T10:00:00`) + 3 * DAY;
  const answers = Array.from({ length: 400 }, (_, i) => ({
    id: `p${i}`, card_id: i + 1, direction: "fr", answered_at: new Date(t0 + i * 60000).toISOString(),
    correct: i % 2 === 0, counted: true, rating: i % 2 === 0 ? 3 : 1, state_before: State.Review,
    stability_before: 40, difficulty_before: 5, last_review_before: new Date(t0 - 2 * DAY).toISOString(),
    stability_after: null, difficulty_after: null, due_after: null,
  }));
  const r = runStatusChecks({ answers, cards: [], timeZone: TIME_ZONE, now: t0 + DAY });
  const p = result(r, "predictions");
  ck("reviews FSRS gave 98% and got half right: fails", p.status === "fail", `${p.status}: ${p.summary}`);
  ck("  naming the overall gap", /expected 9\d% right and you got 50%/.test(p.details[0]), p.details[0]);
  const few = runStatusChecks({ answers: answers.slice(0, 60), cards: [], timeZone: TIME_ZONE, now: t0 + DAY });
  ck("but 60 such reviews are too few to judge, and wait", result(few, "predictions").status === "wait", result(few, "predictions").summary);

  // Only the group that fails is a problem, known by its name, not its
  // counts (2026-11-13). Before, every line was raised, passing ones too,
  // each keyed with its counts, so a group that kept failing was new daily.
  // 180 reviews FSRS was sure of (half missed) and 100 it gave about 73%
  // (75% right), so the high band fails and the 70%–80% one doesn't. Under
  // 300 in all, so there is no overall line.
  const mixed = (n) => [
    ...answers.slice(0, n),
    ...Array.from({ length: 100 }, (_, i) => ({ ...answers[0], id: `m${i}`, card_id: 1000 + i,
      answered_at: new Date(t0 + (500 + i) * 60000).toISOString(), correct: i % 4 < 3, stability_before: 0.3,
      last_review_before: new Date(t0 - 2 * DAY).toISOString() })),
  ];
  const day1 = result(runStatusChecks({ answers: mixed(180), cards: [], timeZone: TIME_ZONE, now: t0 + DAY }), "predictions");
  const day2 = result(runStatusChecks({ answers: mixed(196), cards: [], timeZone: TIME_ZONE, now: t0 + DAY }), "predictions");
  const lines1 = raisedProblems("me@example.com", day1).map((x) => x.line);
  const lines2 = raisedProblems("me@example.com", day2).map((x) => x.line);
  ck("a failing band is the only problem raised; the band that matches is a note beneath",
     day1.status === "fail" && day1.details.length === 1 && /^Cards FSRS gave 9/.test(day1.details[0]) &&
       day1.notes.some((n) => /^Cards FSRS gave 70%–80%: expected 7\d%/.test(n)) && lines1.length === 1,
     JSON.stringify({ details: day1.details, notes: day1.notes, lines1 }));
  ck("  known by its check and band, without counts, so the next day it is the same problem",
     lines1.length === 1 && lines1[0] === lines2[0] && !/\d+ answers/.test(lines1[0]) &&
       /^me@example\.com: FSRS's predictions match your results: Cards FSRS gave 9\d%–100%$/.test(lines1[0]),
     JSON.stringify([lines1, lines2]));
  ck("  with its figures beneath", /you got 50% right \(180 answers\)/.test(raisedProblems("x", day1)[0].detail), raisedProblems("x", day1)[0].detail);
  ck("  and the Status text still shows the matching band", /Cards FSRS gave 70%–80%: expected 7\d%/.test(statusText({ checkedAt: new Date(t0).toISOString(), from: CHECKS_START, results: [day1] })));
}

// ── A word's first gap, and the student's own settings (2026-10-14) ────
console.log("\n  a new word's first gap");
{
  // n words met on day 0, answered again `gap` days later; `right` of the
  // second answers right. The first answer right or wrong as `first`.
  const t0 = Date.parse(`${CHECKS_START}T10:00:00`) + 3 * DAY;
  const words = ({ n, first, gap, right, from = 0 }) => Array.from({ length: n }, (_, i) => [
    { id: `f${from + i}`, card_id: from + i + 1, direction: "fr", answered_at: new Date(t0 + i * 60000).toISOString(),
      correct: first, counted: true, state_before: State.New, due_after: new Date(t0 + gap * DAY + i * 60000).toISOString() },
    { id: `s${from + i}`, card_id: from + i + 1, direction: "fr", answered_at: new Date(t0 + gap * DAY + i * 60000).toISOString(),
      correct: i < right, counted: true, state_before: State.Review },
  ]).flat();
  const judge = (answers, settings = null) => result(runStatusChecks({ answers, cards: [], settings, timeZone: TIME_ZONE, now: t0 + 12 * DAY }), "first-gaps");

  // As on the owner's record: right the first time and every one right ten
  // days on, where the starting settings expect about 82%.
  const knew = words({ n: 120, first: true, gap: 10, right: 120 });
  const r1 = judge(knew);
  ck("words right first time, all right again where 82% was expected: fails", r1.status === "fail", `${r1.status}: ${r1.summary}`);
  ck("  saying they come back sooner than they need to", /got right the first time: expected 8\d% .* you got 100% \(120 words\)\. They come back sooner than they need to\./.test(r1.details[0]), r1.details[0]);
  ck("  and which settings judged it", /Judged with the starting settings\./.test(r1.summary), r1.summary);
  const missed = words({ n: 120, first: false, gap: 1, right: 36, from: 500 });
  const r2 = judge(missed);
  ck("words missed first, 30% right the next day where 78% was expected: fails, waiting too long", r2.status === "fail" && /They wait longer than they should\./.test(r2.details[0]), r2.details[0]);
  const both = judge([...knew, ...words({ n: 30, first: false, gap: 1, right: 20, from: 900 })]);
  ck("  only the failing group is raised, by its name; the one too few to judge is a note",
     JSON.stringify(raisedProblems("me", both).map((x) => x.line)) === JSON.stringify(["me: A new word's first gap suits how you remember: Words you got right the first time"]) &&
       both.details.length === 1 && both.notes.length === 1 && /Too few/.test(both.notes[0]),
     JSON.stringify({ raised: raisedProblems("me", both), notes: both.notes }));
  const fitted = { weights: STARTING_WEIGHTS.map((x, i) => (i === 2 ? 40 : x)), fitted_at: new Date(t0).toISOString(), fit_result: { inUse: "first-gaps" } };
  const r3 = judge(knew, fitted);
  ck("with first gaps fitted to that student, the same answers pass", r3.status === "pass", `${r3.status}: ${r3.summary} ${r3.details[0]}`);
  ck("  judged with the starting settings and their own first gaps", /Judged with the starting settings with your own first gaps since /.test(r3.summary), r3.summary);
  const r4 = judge(knew.slice(0, 120));
  ck("60 words are too few to judge, and wait", r4.status === "wait" && /Too few/.test(r4.details[0]), `${r4.status}: ${r4.details[0]}`);
  ck("a second answer counted on the day of the first isn't one", judge(words({ n: 120, first: true, gap: 0, right: 0 })).status === "wait");
}

console.log("\n  your own settings, tried when due");
{
  // 200 words answered twice: 400 answers that count, then a study day.
  const t0 = Date.parse(`${CHECKS_START}T10:00:00`) + 3 * DAY;
  const rows = [];
  for (let i = 0; i < 200; i++) {
    rows.push({ id: `a${i}`, card_id: i + 1, direction: "fr", answered_at: new Date(t0 + i * 60000).toISOString(), correct: true, counted: true, state_before: State.New, due_after: new Date(t0 + 4 * DAY).toISOString() });
    rows.push({ id: `b${i}`, card_id: i + 1, direction: "fr", answered_at: new Date(t0 + 4 * DAY + i * 60000).toISOString(), correct: true, counted: true, state_before: State.Review, due_after: new Date(t0 + 9 * DAY).toISOString() });
  }
  const lastDay = t0 + 9 * DAY;
  rows.push({ id: "c", card_id: 1, direction: "fr", answered_at: new Date(lastDay).toISOString(), correct: true, counted: true, state_before: State.Review });
  const judge = (settings) => result(runStatusChecks({ answers: rows, cards: [], settings, timeZone: TIME_ZONE, now: lastDay + 3600000 }), "own-settings");
  const never = judge({ weights: null, target: 0.9 });
  ck("400 answers that count and never tried: fails, naming the day", never.status === "fail" && /due a try when you studied on \w{3} \d+/.test(never.summary), never.summary);
  const [p] = raisedProblems("me", never);
  ck("  raised by the check alone, the day beneath, so it stays one problem from day to day",
     p.line === "me: Your own settings were tried when due" && p.detail === never.summary, JSON.stringify(p));
  const today = judge({ weights: null, target: 0.9, fit_checked_at: new Date(lastDay - 600000).toISOString(), fit_checked_answers: 400, fit_result: { adopted: false, inUse: "start" } });
  ck("tried that day: passes, saying it kept what was in use", today.status === "pass" && /kept what was in use/.test(today.summary), today.summary);
  const recent = judge({ weights: null, target: 0.9, fit_checked_at: new Date(lastDay - 3 * DAY).toISOString(), fit_checked_answers: 380 });
  ck("tried three days before: not due yet, passes", recent.status === "pass" && /Not due/.test(recent.summary), recent.summary);
  const old = judge({ weights: null, target: 0.9, fit_checked_at: new Date(lastDay - 8 * DAY).toISOString(), fit_checked_answers: 100 });
  ck("tried eight days before on 100 answers: due again, and missed, fails", old.status === "fail", old.summary);
  const switched = judge({ weights: STARTING_WEIGHTS.map((x, i) => (i === 2 ? 8 : x)), fitted_at: new Date(lastDay - 600000).toISOString(), target: 0.9,
    fit_checked_at: new Date(lastDay - 600000).toISOString(), fit_checked_answers: 400, fit_result: { adopted: true, kind: "first-gaps", inUse: "first-gaps" } });
  ck("a try that switched says to what", switched.status === "pass" && /switched to your own first gaps/.test(switched.summary) && /Now on the starting settings with your own first gaps/.test(switched.summary), switched.summary);
  const few = result(runStatusChecks({ answers: rows.slice(0, 100), cards: [], settings: { weights: null }, timeZone: TIME_ZONE, now: lastDay }), "own-settings");
  ck("50 words answered twice are too few: waits, saying how many count", few.status === "wait" && /first tried at 350 answers that count; you have 100/.test(few.summary), few.summary);
  ck("no settings on record: waits", judge(null).status === "wait");
  // Spanish settings of their own (migration_041, 2026-12-01): judged from
  // Spanish answers the same way.
  const es = (settings) => result(runStatusChecks({ answers: rows, cards: [], settings, settingsFrom: "own", course: "es", timeZone: TIME_ZONE, now: lastDay + 3600000 }), "own-settings");
  ck("a Spanish deck with settings of its own, never tried: fails, as French does", es({ weights: null, target: 0.9 }).status === "fail");
  ck("and tried that day: passes", es({ weights: null, target: 0.9, fit_checked_at: new Date(lastDay - 600000).toISOString(), fit_checked_answers: 400, fit_result: { adopted: false, inUse: "start" } }).status === "pass");
}

// ── The records the app writes ─────────────────────────────────────────
console.log("\n  the repeat after a miss counts, from the day it began to");
{
  const t = Date.parse("2026-10-16T10:00:00");
  const ans = (id, minutes, correct, counted, card = 1, direction = "fr") => ({
    id, card_id: card, direction, answered_at: new Date(t + minutes * 60000).toISOString(), correct, counted,
    state_before: 2, stability_before: 5, difficulty_before: 5, last_review_before: new Date(t - 5 * DAY).toISOString(),
    due_after: new Date(t + 2 * DAY).toISOString(),
  });
  const judge = (answers, id = "one-a-day") => result(runStatusChecks({ answers, cards: [], timeZone: TIME_ZONE, now: t + DAY }), id);
  const ok = judge([ans("a", 0, false, true), ans("b", 20, true, true)]);
  ck("a miss and its repeat, both counted: passes", ok.status === "pass", `${ok.status}: ${ok.details[0] || ok.summary}`);
  const reAsked = judge([ans("a", 0, false, true), ans("b", 10, false, false), ans("c", 20, true, true)]);
  ck("a miss, the card asked again after a detour (not counted), then its retry counted: passes",
     reAsked.status === "pass", `${reAsked.status}: ${reAsked.details[0] || reAsked.summary}`);
  const afterRight = judge([ans("a", 0, true, true), ans("b", 20, true, true)]);
  ck("a later answer counted after a right one: fails", afterRight.status === "fail" && /the last one counted before it was right/.test(afterRight.details[0]), afterRight.details[0]);
  const firstNot = judge([ans("a", 0, false, false), ans("b", 20, true, true)]);
  ck("a day's first answer not counted: fails", firstNot.status === "fail" && /its first answer on Oct 16 wasn't counted/.test(firstNot.details.join(" ")), firstNot.details.join(" | "));
  const early = judge([ans("a", 0, false, true), ans("b", 20, true, true)], "not-early");
  ck("and the repeat, the same day as the miss, isn't a card asked before it was due", early.status !== "fail", `${early.status}: ${early.details[0] || early.summary}`);
  const before = result(runStatusChecks({ answers: [ans("a", -3 * 1440, false, true), ans("b", -3 * 1440 + 20, true, false)], cards: [], timeZone: TIME_ZONE, now: t + DAY }), "one-a-day");
  ck("before Oct 15 the repeat wasn't counted yet, and that passes", before.status === "pass", `${before.status}: ${before.details[0] || before.summary}`);
}

console.log("\n  a word asked one way a day");
{
  const t = Date.parse("2026-10-16T10:00:00");
  const ans = (id, day, minutes, direction, card = 1) => ({
    id, card_id: card, direction, answered_at: new Date(t + day * DAY + minutes * 60000).toISOString(), correct: true, counted: true,
    state_before: 2, stability_before: 5, difficulty_before: 5, last_review_before: new Date(t - 5 * DAY).toISOString(),
    due_after: new Date(t + 9 * DAY).toISOString(),
  });
  const judge = (answers) => result(runStatusChecks({ answers, cards: [], timeZone: TIME_ZONE, now: t + 3 * DAY }), "one-way-a-day");
  const apart = judge([ans("a", 0, 0, "fr"), ans("b", 1, 0, "en")]);
  ck("a word's two ways on different days: passes", apart.status === "pass", `${apart.status}: ${apart.summary}`);
  const both = judge([ans("a", 0, 0, "fr"), ans("b", 0, 30, "en")]);
  ck("both ways the same day: fails, naming the day", both.status === "fail" && /both ways round on Oct 16/.test(both.details[0]), both.details[0]);
  const old = judge([ans("a", -3, 0, "fr"), ans("b", -3, 30, "en")]);
  ck("before Oct 15, when both ways could share a day, nothing is judged", old.status === "wait", `${old.status}: ${old.summary}`);
}

console.log("\n  older notes, most said first (2026-10-14)");
{
  // Two cards from a class in September, both unseen; a set on Oct 20 takes
  // x. The set records x's count as the app read it.
  const COUNTED = "2026-10-15T09:00:00Z";
  const card = (id, front, said, countedAt = COUNTED) => ({
    id, front, back: front, category: "V", dates: ["2026-09-01"], source: "cahier-upload", created_at: "2026-09-01T12:00:00Z",
    fsrs_state: 0, en_fsrs_state: 0, said_per_million: said, said_counted_at: said == null ? null : countedAt,
  });
  const set = (id, iso, items) => ({ id, dealt_at: new Date(iso).toISOString(), scope: "all|all", direction: "fr", kind: "block", items, kept: [], time_zone: TIME_ZONE });
  const answer = (id, cardId, iso) => ({ id, card_id: cardId, direction: "fr", answered_at: new Date(iso).toISOString(), correct: true, counted: true, state_before: 0, time_zone: TIME_ZONE });
  // `dealtX` is x's entry in the Oct 20 set; `wCountedAt` when w was counted.
  const judge = (xSaid, wSaid, { dealtX = { c: 1, d: "fr", b: "new", said: xSaid }, wCountedAt = COUNTED } = {}) => result(runStatusChecks({
    cards: [card(1, "x", xSaid), card(2, "w", wSaid, wCountedAt), card(3, "q", null)],
    deals: [set("s1", "2026-10-19T10:00:00", [{ c: 3, d: "fr", b: "new", said: null }]), set("s2", "2026-10-20T10:00:00", [dealtX])],
    answers: [answer("a1", 3, "2026-10-19T10:01:00"), answer("a2", 1, "2026-10-20T10:01:00")],
    timeZone: TIME_ZONE, now: Date.parse("2026-10-21T10:00:00"),
  }), "new-order");
  const show = (r) => `${r.status}: ${r.details[0] || r.summary}`;
  const lessSaid = judge(1, 500);
  ck("a set taking a card said less often while one said more often waits: fails", lessSaid.status === "fail" && /took “x” ahead of “w”/.test(lessSaid.details[0]), show(lessSaid));
  const moreSaid = judge(900, 500);
  ck("the card said more often first: passes", moreSaid.status === "pass", show(moreSaid));
  const uncounted = judge(1, null);
  ck("a counted card against one that couldn't be counted isn't judged", uncounted.status === "pass", show(uncounted));
  const oldSet = judge(1, 500, { dealtX: { c: 1, d: "fr", b: "new" } });
  ck("a set dealt before the order went by counts is judged by the old order, and passes", oldSet.status === "pass", show(oldSet));
  const olderDeck = judge(1, 500, { dealtX: { c: 1, d: "fr", b: "new", said: null } });
  ck("a set dealt from a deck loaded before the count isn't judged by it", olderDeck.status === "pass", show(olderDeck));
  const countedLater = judge(1, 500, { wCountedAt: "2026-10-21T01:00:00Z" });
  ck("a card counted after the set was dealt isn't judged by its count", countedLater.status === "pass", show(countedLater));
}

console.log("\n  what the app records");
{
  const card = { row_id: 5, f: "la pomme", b: "apple", cat: "vocab", fsrs_state: 2, stability: 4.2, difficulty: 5.1, reps: 3, lapses: 1, last_review: "2026-09-20T15:00:00.000Z", next_due_at: "2026-09-24T15:00:00.000Z" };
  const before = { stability: 4.2, difficulty: 5.1, fsrs_state: 2, reps: 3, lapses: 1, last_review: card.last_review, next_due_at: card.next_due_at };
  const after = { stability: 9.9, difficulty: 5.0, fsrs_state: 2, reps: 4, lapses: 1, last_review: "2026-09-27T15:00:00.000Z", next_due_at: "2026-10-06T15:00:00.000Z" };
  const settings = settingsInUse(makeScheduler({ retention: 0.88 }));
  const row = reviewRow({ id: "x", userId: "u", cardId: 5, dir: "fr", got: true, before, after, at: after.last_review, settings, timeZone: TIME_ZONE });
  ck("a counted answer records its target, weights, time zone and counts before",
     row.target === 0.88 && row.weights.length === 21 && row.time_zone === TIME_ZONE && row.reps_before === 3 && row.lapses_before === 1,
     JSON.stringify({ target: row.target, w: row.weights?.length, tz: row.time_zone, reps: row.reps_before }));
  const retry = reviewRow({ id: "y", userId: "u", cardId: 5, dir: "fr", got: false, before: null, after: null, settings, timeZone: TIME_ZONE });
  ck("an answer FSRS didn't count records none of them", REVIEW_EXTRAS.every((k) => retry[k] === null));
  const bare = withoutExtras(row);
  ck("without them, the row is the one a database before migration_013 accepts", REVIEW_EXTRAS.every((k) => !(k in bare)) && bare.stability_after === 9.9);
  ck("PostgREST's missing-column error is recognised", missingColumn({ code: "PGRST204" }) && missingColumn({ code: "42703" }) && !missingColumn({ code: "23505" }));
  ck("and its missing-table error", missingTable({ code: "PGRST205" }) && missingTable({ code: "42P01" }) && !missingTable(null));
}
{
  const deck = base.cards.slice(0, 40).map((row) => ({
    f: row.front, b: row.back, cat: { V: "vocab", E: "expr", G: "gram", P: "pron" }[row.category], dates: row.dates, row_id: row.id,
    fsrs_state: 0, en_fsrs_state: 0,
  }));
  const dealt = buildSession(deck, { direction: "mix" });
  const kept = [{ ...deck[0], shownDir: "fr", _bucket: "review" }, { ...deck[0], shownDir: "fr", _retry: true }];
  const row = dealRow({ id: "d", userId: "u", kind: "rest", scope: "all|all", direction: "mix", slots: 12, dealt, kept, at: "2026-09-27T15:00:00Z", timeZone: TIME_ZONE });
  ck("a set dealt records every card with its way round and why it was dealt",
     row.items.length === dealt.queue.length && row.items.every((x) => x.c && (x.d === "fr" || x.d === "en") && x.b === "new"),
     JSON.stringify(row.items[0]));
  ck("the cards kept in the set once each, retries left out", row.kept.length === 1 && row.kept[0].c === deck[0].row_id && row.kept[0].b === "review", JSON.stringify(row.kept));
  // How often a new card is said, as the app read it (2026-10-14).
  const counted = dealRow({ id: "d2", userId: "u", kind: "new", scope: "all|all", direction: "fr", slots: 2, at: "2026-10-20T15:00:00Z", timeZone: TIME_ZONE,
    dealt: { queue: [{ ...deck[1], said: 412.5, shownDir: "fr", _bucket: "new" }, { ...deck[2], shownDir: "fr", _bucket: "new" }, { ...deck[3], said: 9, shownDir: "fr", _bucket: "review" }] } });
  ck("a new card's entry says how often it's said as the app read it, null when not counted; a due card's says nothing",
     counted.items[0].said === 412.5 && counted.items[1].said === null && !("said" in counted.items[2]), JSON.stringify(counted.items));
  ck("and what was left over", row.due_left === dealt.dueRemaining && row.new_available === dealt.newAvailable && row.slots === 12);
}
{
  const text = statusText(check(base));
  ck("the details to paste to Claude name every check", text.split("\n").filter((l) => /^\[(PASS|FAIL|WAIT)\]/.test(l)).length === 14, text.slice(0, 200));
}

// ── The deck: no card twice, nothing back ──────────────────────────────
// Judged with the card-writers' own rule (src/lib/sameCard.js) and Claude's
// verdicts (card_pairs), so the check means by "the same card" what the
// upload and the sync mean.
console.log("\n  no card in the deck twice");
const later = (days) => new Date(endOf(base) - days * DAY).toISOString();
let nextId = 900000;
const addCard = (rec, row) => { const card = { user_id: rec.cards[0].user_id, category: "V", dates: [], source: "cahier-upload", created_at: later(3), fsrs_state: 0, en_fsrs_state: 0, ...row, id: row.id ?? nextId++ }; rec.cards.push(card); return card; };
const own = base.cards.find((c) => c.source === "cahier-upload" && !c.front.includes("→") && !/[.!?…)]$/.test(c.front) && c.back.split(" ").length >= 2);
const lessonCard = base.cards.find((c) => String(c.source).startsWith("lesson:") && !c.front.includes("→") && !/[.!?…)]$/.test(c.front));
{
  const r = result(check(base), "repeats");
  ck("(the simulated deck has look-alikes, and Claude's stand-in verdicts on all of them)", /Claude judged all \d+ look-alike pairs different/.test(r.summary), r.summary);
}
{
  const rec = clone(base);
  addCard(rec, { front: `${own.front}.`, back: own.back });
  const r = failsOnly(check(rec), "repeats", "a card made again with a full stop, its English the same, fails");
  ck("  naming both cards", r.details.length === 1 && r.details[0].includes(`“${own.front}”`) && r.details[0].includes(`“${own.front}.”`) && /one card twice/.test(r.details[0]), r.details[0]);
  ck("  and the report fails as a whole", !check(rec).ok);
}
{
  const rec = clone(base);
  addCard(rec, { front: lessonCard.front.toLowerCase() === lessonCard.front ? lessonCard.front.toUpperCase() : lessonCard.front.toLowerCase(), back: lessonCard.back });
  const r = failsOnly(check(rec), "repeats", "a notes card beside the lesson card it repeats fails: lesson cards count");
  ck("  and says which one is the lesson's", /\(from a lesson\)/.test(r.details[0] || ""), r.details[0]);
}
{
  // A card that is one item of another card's list is that card (the owner,
  // 2026-10-07): the owner's "à l'heure" beside "à temps / à l'heure", here
  // demarajackson's "épais" beside "épais, épaisse".
  const rec = clone(base);
  addCard(rec, { front: "épais, épaisse", back: "thick", created_at: later(9) });
  addCard(rec, { front: "épais", back: "thick", created_at: later(2) });
  const r = failsOnly(check(rec), "repeats", "a card beside the list card it is an item of fails, with no verdict needed");
  ck("  naming both, and why", /“épais, épaisse” and “épais” are one card twice: a list card and an item on it, with English that agrees\./.test(r.details[0] || ""), r.details[0]);
  // What a list only seems to hold is never failed by the rule: it waits for
  // Claude, like any look-alike.
  const rec2 = clone(base);
  // Housework and demain matin: none of them is a lesson card. Amener, la
  // semaine prochaine, se lever and acheter are (Leçons 10, 6 and 11).
  addCard(rec2, { front: "repasser, plier, balayer", back: "to iron, to fold, to sweep", created_at: later(9) });
  addCard(rec2, { front: "balayer", back: "to sweep (the floor)", created_at: later(2) });
  addCard(rec2, { front: "Demain matin, il va faire froid", back: "Tomorrow morning, it's going to be cold", created_at: later(9) });
  addCard(rec2, { front: "demain matin", back: "tomorrow morning", created_at: later(2) });
  const w = result(check(rec2, { pairs: standInVerdicts(base.cards) }), "repeats");
  ck("  but different words grouped on one card, or a word inside a sentence, only wait for Claude", w.status === "wait" && /2 look-alike pairs are still to be put to Claude/.test(w.summary), w.summary);
}
{
  const rec = clone(base);
  addCard(rec, { front: `${own.front}.`, back: own.back, source: "archived:cahier-upload", archived_reason: "duplicate", merged_into: own.id });
  const r = result(check(rec), "repeats");
  ck("a repeat put away (out of study) is not a card in the deck twice", r.status === "pass", `${r.status}: ${r.summary}`);
}
{
  // "le cas" (the case) and "un cas" (an instance): the rule can't say,
  // because the English differs; the near search puts them to Claude.
  const rec = clone(base);
  const a = addCard(rec, { front: "un cas", back: "an instance", created_at: later(9) });
  const b = addCard(rec, { front: "le cas", back: "the case", created_at: later(2) });
  const pending = result(check(rec, { pairs: standInVerdicts(base.cards) }), "repeats");
  ck("two cards Claude hasn't been asked about yet: waits, and says how many pairs", pending.status === "wait" && /1 look-alike pair is still to be put to Claude/.test(pending.summary), pending.summary);
  const rows = (verdict, at, x = a, y = b) => ({ card_a: x.id, card_b: y.id, a_front: x.front, a_back: x.back, b_front: y.front, b_back: y.back, verdict, asked_at: at });
  rec.pairs = [...standInVerdicts(base.cards), rows("same", later(1))];
  const r = failsOnly(check(rec), "repeats", "two cards Claude judged the same card, both in study, fail");
  ck("  naming them and Claude's verdict", /“un cas” and “le cas” are one card twice: Claude judged them the same card to learn on/.test(r.details[0] || ""), r.details[0]);
  rec.pairs = [...standInVerdicts(base.cards), rows("same", later(2), b, a), rows("different", later(1))];
  ck("  the latest verdict on a pair is the one that counts", result(check(rec), "repeats").status === "pass", result(check(rec), "repeats").summary);
  rec.pairs = [...standInVerdicts(base.cards), rows("same", later(1))];
  b.back = "the case (a legal case)";
  const edited = result(check(rec), "repeats");
  ck("  a card edited since Claude judged it is a new question: the old verdict no longer counts", edited.status === "wait" && /still to be put to Claude/.test(edited.summary), edited.summary);
  const rep = lookalikes({ cards: rec.cards, pairs: rec.pairs });
  ck("  and it is the pair the flashcards check asks about next, newest first", rep.unjudged.length >= 1 && rep.unjudged[0].b === b, JSON.stringify(rep.unjudged[0] && [rep.unjudged[0].a.front, rep.unjudged[0].b.front]));
}
{
  const rec = clone(base);
  addCard(rec, { front: `${own.front}.`, back: own.back });
  const r = check(rec, { pairs: null, pairsTable: false });
  ck("before migration_016, a card twice by the rule still fails: the cards are all it needs", result(r, "repeats").status === "fail", result(r, "repeats").summary);
  const clean = result(check(base, { pairs: null, pairsTable: false }), "repeats");
  ck("but a deck with none waits for Claude's verdicts rather than passing or failing", clean.status === "wait" && /database update \(migration_016\)/.test(clean.summary), clean.summary);
}

console.log("\n  nothing deleted, removed or corrected back");
{
  const r = result(check(base), "nothing-back");
  ck("two corrections, neither back: passes", r.status === "pass" && /None of the 2 cards you deleted or corrected is back/.test(r.summary), `${r.status}: ${r.summary}`);
}
{
  // A card the student removed (migration_016), and the same word made again
  // a week later.
  const rec = clone(base);
  const gone = addCard(rec, { front: "Naza", back: "Naza (a name)", source: "archived:cahier-upload", archived_reason: "removed", archived_at: later(12), created_at: later(30) });
  addCard(rec, { front: "naza", back: "Naza (a brand name)", created_at: later(5) });
  const r = failsOnly(check(rec, { corrections: [] }), "nothing-back", "a card the student removed, made again since, fails");
  ck("  naming it and when it was removed", /“naza” is back in study: you removed “Naza” on \w+ \d+, and this was made again on \w+ \d+/.test(r.details[0] || ""), r.details[0]);
  const kept = clone(base);
  addCard(kept, { front: "Naza", back: "Naza (a name)", source: "archived:cahier-upload", archived_reason: "removed", archived_at: later(12), created_at: later(30) });
  addCard(kept, { front: "naza", back: "Naza (a brand name)", created_at: later(20) });
  const k = result(check(kept, { corrections: [] }), "nothing-back");
  ck("  but the card a repeat was removed beside, there before the removal, is not back", k.status === "pass", `${k.status}: ${k.summary}`);
}
{
  // Deleted before Remove kept the row: only parse_corrections remembers.
  const rec = clone(base);
  addCard(rec, { front: "Naza", back: "Naza (proper noun/brand name)", created_at: later(4) });
  const r = failsOnly(check(rec), "nothing-back", "a card the owner deleted, made again by a later upload, fails");
  ck("  naming it", /“Naza” is back in study: you deleted it on \w+ \d+, and it was made again on/.test(r.details[0] || ""), r.details[0]);
}
{
  // The owner deleted "pas mal = beaucoup" (not bad = a lot), a gloss written
  // as a card, on 29 April; "pas mal" came from their notes on 4 September.
  // That is one item of the deleted card's list, not the deleted card back
  // (2026-10-07).
  const rec = clone(base);
  rec.corrections = [...CORRECTIONS, { id: "c3", action: "delete", card_id: 999003, original_front: "pas mal = beaucoup", original_back: "not bad = a lot; quite a lot", created_at: new Date(madeAt + DAY).toISOString() }];
  addCard(rec, { front: "pas mal", back: "not bad / pretty good / quite a lot / quite a bit", created_at: later(4) });
  const r = result(check(rec), "nothing-back");
  ck("an item of a list card the owner deleted is not that card back", r.status === "pass", `${r.status}: ${r.summary}`);
  addCard(rec, { front: "pas mal = beaucoup.", back: "not bad = a lot; quite a lot", created_at: later(3) });
  failsOnly(check(rec), "nothing-back", "  but the deleted card itself, made again, still fails");
}
{
  // The owner's "Je parle jamais de Pierre" (2026-04-30): the full stop taken
  // off, then the 4 September upload made the card again with it.
  const rec = clone(base);
  const fixed = addCard(rec, { front: "Je parle jamais de Pierre", back: "I never talk about Pierre", created_at: base.cards[0].created_at });
  const fix = { id: "c3", action: "edit", card_id: fixed.id, original_front: "Je parle jamais de Pierre.", original_back: "I never talk about Pierre.", corrected_front: "Je parle jamais de Pierre", corrected_back: "I never talk about Pierre", created_at: new Date(madeAt + 2 * DAY).toISOString() };
  rec.corrections = [...CORRECTIONS, fix];
  ck("the corrected card itself is not the wrong form back, though the rule can't tell the two apart", result(check(rec), "nothing-back").status === "pass", result(check(rec), "nothing-back").summary);
  addCard(rec, { front: "Je parle jamais de Pierre.", back: "I never talk about Pierre", created_at: later(4) });
  const r = failsOnly(check(rec), "nothing-back", "the form the owner corrected, made again since, fails");
  ck("  naming it and what it was corrected to", /“Je parle jamais de Pierre\.” is back in study as it was before you corrected it to “Je parle jamais de Pierre” on/.test(r.details[0] || ""), r.details[0]);
  ck("  (and the first check fails too: it is one card twice)", result(check(rec), "repeats").status === "fail");
}
{
  // A typo the rule can tell apart: "une propositiond" made again fails; a
  // card of the corrected word ("la proposition") is not the typo back.
  const rec = clone(base);
  addCard(rec, { front: "une propositiond", back: "a proposal", created_at: later(4) });
  failsOnly(check(rec), "nothing-back", "a typo the owner fixed, made again since, fails");
  const ok = clone(base);
  addCard(ok, { front: "la proposition", back: "the proposal", created_at: later(4) });
  ck("  but the corrected word is not the typo back", result(check(ok), "nothing-back").status === "pass", result(check(ok), "nothing-back").summary);
}
{
  // English the owner corrected, written over again (the 4 September upload
  // did this to "les poils").
  const rec = clone(base);
  const card = addCard(rec, { front: "les poils", back: "hair; fur", created_at: base.cards[0].created_at });
  rec.corrections = [{ id: "c4", action: "edit", card_id: card.id, original_front: "les poils", original_back: "hair; fur", corrected_front: "les poils", corrected_back: "hair / hairs", created_at: new Date(madeAt + DAY).toISOString() }];
  const r = failsOnly(check(rec), "nothing-back", "English the owner corrected, back on the card, fails");
  ck("  saying so", /“les poils” has its English back as “hair; fur”, which you corrected to “hair \/ hairs”/.test(r.details[0] || ""), r.details[0]);
  card.back = "hair / hairs";
  ck("  and with the corrected English it passes", result(check(rec), "nothing-back").status === "pass");
  // Corrected, then put back by a later correction: wanted again.
  card.back = "hair; fur";
  rec.corrections.push({ id: "c5", action: "edit", card_id: card.id, original_front: "les poils", original_back: "hair / hairs", corrected_front: "les poils", corrected_back: "hair; fur", created_at: new Date(madeAt + 3 * DAY).toISOString() });
  ck("  a form a later correction put back is not watched", result(check(rec), "nothing-back").status === "pass", result(check(rec), "nothing-back").summary);
}
{
  const rec = clone(base);
  addCard(rec, { front: "Naza", back: "Naza (proper noun/brand name)", created_at: later(4) });
  const before = result(check(rec, { pairs: null, pairsTable: false }), "nothing-back");
  ck("before migration_016, a deleted card back still fails: the corrections are all it needs", before.status === "fail", before.summary);
  const clean = result(check(base, { pairs: null, pairsTable: false }), "nothing-back");
  ck("but with nothing back it waits for the record of cards removed", clean.status === "wait" && /database update \(migration_016\)/.test(clean.summary), clean.summary);
}
{
  const text = statusText({ ...check(base), judging: { asked: 200, answered: 180, same: 2, left: 475, error: "No answer about 20: a call failed or ran out of time" } });
  ck("the report says what the flashcards check asked Claude, and what is left for tomorrow",
     /200 pairs put to Claude this morning\. Claude judged 2 pairs the same card and 178 different\. No answer about 20: a call failed or ran out of time\. 475 pairs left for tomorrow\./.test(text), text.split("\n").at(-1));
  ck("  and when there was nothing to ask, says why", /none put to Claude this morning \(waiting for the database update/.test(judgingText({ asked: 0, left: 0, skipped: "waiting for the database update (migration_016)" })));
}

console.log("\n  code check 81, 82, 87, 91");
{
  const { classDaysOf } = await import("../../src/lib/sessionQueue.js");
  const card = { source: "tutor-chat", created_at: "2026-11-06T07:00:00Z", dates: [] };
  const paris = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(t);
  const la = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(t);
  ck("a tutor card is dated by the zone it is given, not the process's",
     classDaysOf(card, paris)[0] === "2026-11-06" && classDaysOf(card, la)[0] === "2026-11-05");
  const rec = simulate({ days: 40, seed: 7, cards: 260, student: "typical" });
  const bad = rec.answers.map((a, i) => (a.counted && a.state_before === 2 && i % 40 === 0 ? { ...a, difficulty_after: (a.difficulty_after ?? 5) + 2 } : a));
  const r = check({ ...rec, answers: bad }).results.find((x) => x.id === "scheduling" || /scheduled the way FSRS/.test(x.title));
  ck("an FSRS mismatch in difficulty names the difficulty, not the same stability twice",
     r.status === "fail" && r.details.some((d) => /its difficulty came out as/.test(d)) && !r.details.some((d) => /memory estimate came out as ([\d.]+) days, where FSRS gives \1 days/.test(d)), r.details?.[0]);
  const es = check(rec, { course: "es", settingsFrom: "shared" }).results.find((x) => x.id === "own-settings");
  ck("on the Spanish deck before migration_041, own settings aren't judged, and it says why", es.status === "wait" && /French/.test(es.summary), es.summary);
  const start = check(rec, { course: "es", settingsFrom: "start" }).results.find((x) => x.id === "own-settings");
  ck("on a Spanish deck whose own settings haven't been written yet: waits for the next time Spanish is opened",
     start.status === "wait" && /next time Spanish is opened/.test(start.summary), start.summary);
  const { latestZoneOf } = await import("../../api/_lib/statusDaily.js");
  ck("the latest zone is that of the answer answered last, whatever the id order",
     latestZoneOf([{ answered_at: "2026-11-02T10:00:00Z", time_zone: "Europe/Paris" }, { answered_at: "2026-11-01T10:00:00Z", time_zone: "America/Los_Angeles" }, { answered_at: "2026-11-03T10:00:00Z", time_zone: null }]) === "Europe/Paris");
}

ck.done();
