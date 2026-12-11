// Checks every lesson's test sentences (src/data/exercises/es/pruebas.js,
// owner 2026-12-11) against its word cards: each item has an English prompt
// and a Spanish answer, its `words` are word cards of that lesson (Spanish
// fronts, exactly), every word card of the lesson is in at least MIN_USES
// items (so each test can pick a different 20 and still use every one), and
// no two items ask the same English. A word card is a lesson card that isn't
// a sentence card, as the test by kind tells them apart (lib/lessonTest.js
// isSentenceCard). Free; reads files only.
//   node scripts/check-test-banks.mjs        prints the problems, exit 1 if any
import { TEST_SHEETS } from "../src/data/exercises/es/pruebas.js";
import { isSentenceCard } from "../src/lib/lessonTest.js";

export const MIN_USES = 2;
export const BANK_SIZE = 40;

export async function bankProblems() {
  const problems = [];
  for (const sheet of TEST_SHEETS) {
    const { LESSON } = await import(`../src/data/lessons/es/${sheet.lesson}.js`);
    const section = new Map(LESSON.cards.map(([f, , , s]) => [f, s || ""]));
    const words = LESSON.cards.map(([f]) => ({ f })).filter((c) => !isSentenceCard(c, (x) => section.get(x.f)));
    const fronts = new Set(words.map((c) => c.f));
    const items = sheet.exercises.flatMap((ex) => ex.items);
    const uses = new Map(words.map((c) => [c.f, 0]));
    const seen = new Set();
    items.forEach((it, i) => {
      const at = `${sheet.id} item ${i + 1}`;
      if (!String(it.prompt || "").trim() || !String(it.answer || "").trim()) problems.push(`${at}: no prompt or answer`);
      if (!Array.isArray(it.words) || !it.words.length) problems.push(`${at}: no words`);
      for (const w of it.words || []) {
        if (!fronts.has(w)) problems.push(`${at}: "${w}" is not a word card of ${sheet.lesson}`);
        else uses.set(w, uses.get(w) + 1);
      }
      const en = String(it.prompt).toLowerCase().replace(/[^a-z ]/g, "").trim();
      if (seen.has(en)) problems.push(`${at}: the same English as an item before it`);
      seen.add(en);
    });
    if (items.length < BANK_SIZE) problems.push(`${sheet.id}: ${items.length} items, fewer than ${BANK_SIZE}`);
    for (const [f, n] of uses) if (n < MIN_USES) problems.push(`${sheet.id}: word card "${f}" is in ${n} item${n === 1 ? "" : "s"}, fewer than ${MIN_USES}`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = await bankProblems();
  for (const p of problems) console.log(p);
  console.log(problems.length ? `${problems.length} problem(s).` : `All ${TEST_SHEETS.length} banks pass.`);
  process.exit(problems.length ? 1 : 0);
}
