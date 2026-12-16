// What the flashcards check needs from the tests of Claude's work
// (api/_lib/evalRuns.js): for each test, its last run and the cases a change
// to how Claude is asked made it get wrong, named in plain words. Read with the
// service role by the flashcards check (scripts/status-check.mjs --everyone).
//
//   answers  Claude's marking of typed answers
//   notes    Claude reading class notes into cards, French and (since
//            2026-12-01) Spanish, and (since 2026-12-16) whether it follows
//            the rules for writing a card (api/_lib/cardRules.js)
//   repeats  Claude judging whether two look-alike cards are the same card
//            (since 2026-10-06; api/_lib/repeatsChecks.js)
//   marks    the app's marking of the owner's Spanish exercises, dialogues
//            and class sentences (since 2026-11-26; api/_lib/markingChecks.js)

import { regressions } from "./evalRuns.js";
import { answerJudge, supabaseAnswerStore } from "./answerChecks.js";
import { notesJudge } from "./notesChecks.js";
import { isRuleCase, ruleSlip } from "./ruleChecks.js";
import { repeatsJudge, repeatsSlip } from "./repeatsChecks.js";
import { marksJudge, marksSlip } from "./markingChecks.js";
import { missingTable } from "../../src/lib/dealLog.js";

const COLUMNS = "id, kind, ran_at, version, model, cases, passed, summary, results";

async function lastTwo(db, kind) {
  const { data, error } = await db.from("eval_runs").select(COLUMNS).eq("kind", kind)
    .order("ran_at", { ascending: false }).limit(2);
  if (missingTable(error)) return { missing: true };
  if (error) return { error: error.message };
  return { latest: data?.[0] || null, previous: data?.[1] || null };
}

const brief = (run) => run && { ran_at: run.ran_at, version: run.version, cases: run.cases, passed: run.passed, summary: run.summary };

export async function evalStatus(db) {
  const out = {};

  const a = await lastTwo(db, "answers");
  if (a.missing || a.error) out.answers = { error: a.error || null, regressions: [] };
  else {
    const ids = regressions(a.latest, a.previous, answerJudge, (c) => c.says);
    let named = [];
    if (ids.length) {
      // Both languages' verdicts: a Spanish case is in es_answer_reviews.
      const got = await supabaseAnswerStore(db).get(ids);
      if (got.error) { out.answers = { error: `couldn't read the cases it got wrong: ${got.error}`, regressions: [] }; }
      else {
        const byId = new Map((got.rows || []).map((r) => [r.id, r]));
        named = ids.map((id) => {
          const r = byId.get(id);
          return r
            ? `Since the last change to how Claude is asked, it gets “${r.typed}” for “${r.expected}” wrong, which it got right before.`
            : `Since the last change to how Claude is asked, it gets a case wrong that it got right before (case ${id}, no longer on record).`;
        });
      }
    }
    if (!out.answers) out.answers = { latest: brief(a.latest), regressions: named };
  }

  // A case says which language it is (since 2026-12-01): a Spanish one is in
  // es_parse_corrections and was read from the caderno.
  const n = await lastTwo(db, "notes");
  if (n.missing || n.error) out.notes = { error: n.error || null, regressions: [] };
  else {
    const ids = regressions(n.latest, n.previous, notesJudge, (c) => c.date || "").filter((id) => !isRuleCase({ id }));
    // A rule is named whenever most readings break it, not only when it was
    // followed before: a new rule has no run before it, and one that never
    // worked is what the owner asked to hear about.
    const slips = (n.latest?.results || []).filter((c) => isRuleCase(c) && notesJudge(c) === "fail").map(ruleSlip);
    let named = [];
    if (ids.length) {
      const spanish = new Set((n.latest?.results || []).filter((c) => c.course === "es").map((c) => c.id));
      const cols = "id, action, original_front, corrected_front, original_back, corrected_back";
      const fr = ids.filter((id) => !spanish.has(id));
      const es = ids.filter((id) => spanish.has(id));
      const reads = await Promise.all([
        fr.length ? db.from("parse_corrections").select(cols).in("id", fr) : { data: [] },
        es.length ? db.from("es_parse_corrections").select(cols).in("id", es) : { data: [] },
      ]);
      const failed = reads.find((r) => r.error);
      if (failed) out.notes = { error: `couldn't read the corrections it got wrong: ${failed.error.message}`, regressions: [] };
      const line = (c, notebook) => (c.action === "delete"
        ? `Since the last change to how your ${notebook} is read, Claude is making “${c.original_front}” into a card again, which you deleted.`
        : c.original_front === c.corrected_front
          ? `Since the last change to how your ${notebook} is read, Claude is writing “${c.original_back}” on “${c.corrected_front}” again, which you corrected to “${c.corrected_back}”.`
          : `Since the last change to how your ${notebook} is read, Claude is making “${c.original_front}” again, which you corrected to “${c.corrected_front}”.`);
      named = [...(reads[0].data || []).map((c) => line(c, "cahier")), ...(reads[1].data || []).map((c) => line(c, "Spanish caderno"))];
    }
    if (!out.notes) out.notes = { latest: brief(n.latest), regressions: named.concat(slips) };
  }

  // Each case carries both cards' text, since half of them (the keep-apart
  // pairs) are no cards in anyone's deck.
  const r = await lastTwo(db, "repeats");
  if (r.missing || r.error) out.repeats = { error: r.error || null, regressions: [] };
  else {
    const ids = new Set(regressions(r.latest, r.previous, repeatsJudge, (c) => c.says));
    const named = (r.latest?.results || []).filter((c) => ids.has(c.id)).map(repeatsSlip);
    out.repeats = { latest: brief(r.latest), regressions: named };
  }

  // Each case carries what was typed or said and the item, so it is named
  // from the run itself.
  const m = await lastTwo(db, "marks");
  if (m.missing || m.error) out.marks = { error: m.error || null, regressions: [] };
  else {
    const ids = new Set(regressions(m.latest, m.previous, marksJudge, (c) => c.says));
    const named = (m.latest?.results || []).filter((c) => ids.has(c.id)).map(marksSlip);
    out.marks = { latest: brief(m.latest), regressions: named };
  }

  return out;
}
