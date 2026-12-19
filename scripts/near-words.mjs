// Writes src/data/lessons/es/nearWords.js and src/data/exercises/fr/nearWords.js:
// for every word of the answers in Exercises and Dialogues, the other words of
// the course one letter away from it ("bien" and "buen", "perro" and "pero").
//
// The answer key calls a word off by a letter a slip, so Almost, which counts
// as right. But a letter off that makes another real word may be the wrong
// word, not a slip, and Claude's own instructions say so (api/_lib/exercises.js:
// "A word off by one letter is no typo when the word it makes is another real
// word that says something else"). So a word on these lists goes to Claude
// instead (audit of 2026-12-17, finding 2).
//
// The course's words are those of its lesson cards, its Exercises answers and
// its Dialogues. Verb forms have lists of their own (verb-forms.mjs,
// fr-verb-forms.mjs).
//
//   node scripts/near-words.mjs          writes both files
//
// Run it again when the lessons, the exercises or the dialogues change;
// tests/suites/near-words.mjs fails until then.

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { bare, answersOf } from "../src/lib/exerciseMarking.js";
import { catalogueFor } from "../src/data/lessons/byCourse.js";
import { EXERCISES_BY_ID as ES_EXERCISES } from "../src/data/exercises/es/index.js";
import { DIALOGUES_BY_ID as ES_DIALOGUES } from "../src/data/exercises/es/dialogues.js";
import { EXERCISES_BY_ID as FR_EXERCISES } from "../src/data/exercises/fr/index.js";
import { DIALOGUES_BY_ID as FR_DIALOGUES } from "../src/data/exercises/fr/dialogues.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHEETS = { es: [ES_EXERCISES, ES_DIALOGUES], fr: [FR_EXERCISES, FR_DIALOGUES] };
export const FILES = { es: "src/data/lessons/es/nearWords.js", fr: "src/data/exercises/fr/nearWords.js" };

// The key compares only words of four letters or more this way.
const wordsOf = (s) => bare(s).split(/[\s'’]+/).filter((w) => w.length >= 4 && !/\d/.test(w));

// The front of every lesson card: an entry is [front, back, ...].
function cardFronts(node, out = [], seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) return out;
  seen.add(node);
  if (Array.isArray(node) && node.length >= 2 && typeof node[0] === "string" && typeof node[1] === "string") { out.push(node[0]); return out; }
  for (const v of Object.values(node)) cardFronts(v, out, seen);
  return out;
}

export function nearWords(course) {
  const answers = new Set();
  for (const byId of SHEETS[course]) for (const sheet of Object.values(byId)) {
    for (const ex of sheet.exercises || []) for (const item of ex.items || []) {
      for (const s of [...(Array.isArray(item.gaps) ? item.gaps.flat() : []), ...answersOf(item)]) for (const w of wordsOf(s)) answers.add(w);
    }
  }
  const all = new Set(answers);
  for (const front of cardFronts(catalogueFor(course))) for (const w of wordsOf(front)) all.add(w);

  // Two words are one letter apart when they share a pattern with one letter
  // left out of one or of both, or are the same but for two swapped neighbours.
  const byPattern = new Map();
  const put = (k, w) => { if (!byPattern.has(k)) byPattern.set(k, new Set()); byPattern.get(k).add(w); };
  for (const w of all) for (let i = 0; i < w.length; i++) put(`${w.slice(0, i)}_${w.slice(i + 1)}`, w);
  const out = {};
  for (const w of [...answers].sort()) {
    const near = new Set();
    for (let i = 0; i < w.length; i++) {
      for (const o of byPattern.get(`${w.slice(0, i)}_${w.slice(i + 1)}`) || []) near.add(o);
      const shorter = w.slice(0, i) + w.slice(i + 1);
      if (all.has(shorter)) near.add(shorter);
      const swapped = i + 1 < w.length ? w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2) : "";
      if (all.has(swapped)) near.add(swapped);
    }
    for (let i = 0; i <= w.length; i++) for (const o of byPattern.get(`${w.slice(0, i)}_${w.slice(i)}`) || []) near.add(o);
    near.delete(w);
    if (near.size) out[w] = [...near].sort();
  }
  return out;
}

export const fileText = (course) => {
  const body = Object.entries(nearWords(course)).map(([w, near]) => `  ${JSON.stringify(w)}: ${JSON.stringify(near)},`).join("\n");
  return `// For every word of the ${course === "es" ? "Spanish" : "French"} exercises' and dialogues' answers, the course's
// other words one letter away from it, accents set aside. One of them typed in
// its place may be the wrong word and not a slip ("${course === "es" ? "buen" : "cher"}" for "${course === "es" ? "bien" : "chez"}"), so the
// answer key leaves it to Claude.
//
// Made by scripts/near-words.mjs. Run it again when the lessons, the exercises
// or the dialogues change.

export const NEAR_WORDS = {
${body}
};
`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const course of ["es", "fr"]) {
    writeFileSync(join(ROOT, FILES[course]), fileText(course));
    console.log(`${FILES[course]}: ${Object.keys(nearWords(course)).length} words with another word one letter away`);
  }
}
