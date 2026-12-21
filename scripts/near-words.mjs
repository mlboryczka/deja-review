// Writes the lists of real words one letter away from a right answer's words
// ("hombre" for "hambre", "buen" for "bien"), so that the answer key never calls
// another word a misspelling:
//
//   src/data/lessons/es/nearWords.js, src/data/exercises/fr/nearWords.js
//       for the words of the Exercises and Dialogues answers. The page has them.
//   src/data/lessons/cardWords/{es,fr,en}.js
//       for the words of the lesson cards, both sides, and of the answers above,
//       a word with nothing near it included, so the key knows which words it
//       has been told about. Only the server reads these: they are large.
//
// The answer key calls a word off by a letter a slip, so Almost, which counts
// as right. But a letter off that makes another real word may be the wrong
// word, not a slip (src/lib/markingRules.js, "another_word"), so a word on these
// lists goes to Claude instead (audit of 2026-12-17, finding 2).
//
// Until 2026-12-21 "a real word" was a word of the course, so "tengo hombre" for
// "tengo hambre" was Almost. Now it is any word the Mac's own spelling
// dictionary has (Spanish, French and English), with or without accents, or a
// word of the course (owner, 2026-12-21).
//
//   node scripts/near-words.mjs          writes them all; macOS only
//
// Run it again when the lessons, the exercises or the dialogues change;
// tests/suites/near-words.mjs fails until then. That test runs on Linux too,
// where there is no dictionary: it checks that the files were made from today's
// words (madeFrom).

import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { tmpdir } from "node:os";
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
const CARD_DIR = "src/data/lessons/cardWords";
export const CARD_FILES = { es: `${CARD_DIR}/es.js`, fr: `${CARD_DIR}/fr.js`, en: `${CARD_DIR}/en.js` };
export const FILES = { es: "src/data/lessons/es/nearWords.js", fr: "src/data/exercises/fr/nearWords.js" };

// The key compares only words of four letters or more this way.
const wordsOf = (s) => bare(s).split(/[\s'’]+/).filter((w) => w.length >= 4 && !/\d/.test(w));

// Every lesson card: an entry is [front, back, ...].
function cardsOf(node, out = [], seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) return out;
  seen.add(node);
  if (Array.isArray(node) && node.length >= 2 && typeof node[0] === "string" && typeof node[1] === "string") { out.push(node); return out; }
  for (const v of Object.values(node)) cardsOf(v, out, seen);
  return out;
}

// The words of a course's Exercises and Dialogues answers, sorted.
export function answerWords(course) {
  const answers = new Set();
  for (const byId of SHEETS[course]) for (const sheet of Object.values(byId)) {
    for (const ex of sheet.exercises || []) for (const item of ex.items || []) {
      for (const s of [...(Array.isArray(item.gaps) ? item.gaps.flat() : []), ...answersOf(item)]) for (const w of wordsOf(s)) answers.add(w);
    }
  }
  return [...answers].sort();
}

// The words a card's answer can have, in one language: "es" and "fr", the
// fronts of that course's cards and its sheets' answers; "en", the backs of both.
export function cardWords(lang) {
  const words = new Set(lang === "en" ? [] : answerWords(lang));
  for (const course of lang === "en" ? ["es", "fr"] : [lang]) {
    for (const card of cardsOf(catalogueFor(course))) for (const w of wordsOf(card[lang === "en" ? 1 : 0])) words.add(w);
  }
  return [...words].sort();
}

// Says which words a file was made from: the test compares it with today's.
export const madeFrom = (words) => `${words.length} words, ${createHash("sha1").update(words.join(" ")).digest("hex").slice(0, 10)}`;

// Every string one letter away from a word: one wrong, missing or extra letter,
// or two neighbours swapped (oneLetterOff in src/lib/exerciseMarking.js).
const LETTERS = "abcdefghijklmnopqrstuvwxyz";
function oneAway(w) {
  const out = new Set();
  for (let i = 0; i <= w.length; i++) {
    for (const c of LETTERS) {
      out.add(w.slice(0, i) + c + w.slice(i));
      if (i < w.length) out.add(w.slice(0, i) + c + w.slice(i + 1));
    }
    if (i < w.length) out.add(w.slice(0, i) + w.slice(i + 1));
    if (i + 1 < w.length) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
  }
  out.delete(w);
  return [...out];
}

// The ways to write a bare word with its accents, as the dictionary has them:
// one accent anywhere (and a ñ) in Spanish; one, or two with an é, in French.
const ACCENTED = {
  es: { a: "á", e: "é", i: "í", o: "ó", u: "úü", n: "ñ" },
  fr: { a: "àâ", e: "éèêë", i: "îï", o: "ô", u: "ùûü", c: "ç" },
  en: {},
};
function spellings(w, lang) {
  const out = [w];
  const at = (s, i, c) => s.slice(0, i) + c + s.slice(i + 1);
  for (let i = 0; i < w.length; i++) for (const c of ACCENTED[lang][w[i]] || "") {
    out.push(at(w, i, c));
    for (let j = i + 1; j < w.length; j++) {
      if (lang === "fr" && c === "é" && w[j] === "e") for (const d of "éè") out.push(at(at(w, i, c), j, d));
      if (lang === "es" && c === "ñ") for (const d of ACCENTED.es[w[j]] || "") out.push(at(at(w, i, c), j, d));
    }
  }
  return out;
}

// { word: [real words one letter away, bare] }, asking the Mac's dictionary. A
// word that is only one with its ñ keeps it ("teñir"), so that "tenir" typed for
// "tener" can still be told from it.
async function nearIn(lang, words, tool) {
  const wanted = new Set();
  for (const w of words) for (const n of oneAway(w)) wanted.add(n);
  const asked = [...wanted].flatMap((n) => spellings(n, lang));
  const PARTS = 6;
  const size = Math.ceil(asked.length / PARTS);
  const real = (await Promise.all(Array.from({ length: PARTS }, (_, k) => new Promise((done, fail) => {
    const p = spawn(tool, [lang]);
    let out = "";
    p.stdout.setEncoding("utf8").on("data", (d) => { out += d; });
    p.on("error", fail).on("close", (code) => (code ? fail(new Error(`real-words ${lang} ended with ${code}`)) : done(out.split("\n").filter(Boolean))));
    p.stdin.end(asked.slice(k * size, (k + 1) * size).join("\n") + "\n");
  })))).flat();
  const written = new Map();
  for (const r of real) {
    const b = bare(r), n = r.includes("ñ") ? [...r].map((c) => (c === "ñ" ? c : bare(c))).join("") : b;
    if (!written.has(b) || n === b) written.set(b, n);
  }
  for (const w of words) written.set(w, w);
  return Object.fromEntries(words.map((w) => [w, oneAway(w).filter((n) => written.has(n)).map((n) => written.get(n)).sort()]));
}

const answersFile = (course, near) => `// For every word of the ${course === "es" ? "Spanish" : "French"} exercises' and dialogues' answers, the other
// real words one letter away from it, accents set aside. One of them typed in
// its place may be the wrong word and not a slip ("${course === "es" ? "hombre" : "cher"}" for "${course === "es" ? "hambre" : "chez"}"), so
// the answer key leaves it to Claude.
//
// Made by scripts/near-words.mjs. Run it again when the lessons, the exercises
// or the dialogues change.
// Made from: ${madeFrom(answerWords(course))}

export const NEAR_WORDS = {
${answerWords(course).filter((w) => near[w].length).map((w) => `  ${JSON.stringify(w)}: ${JSON.stringify(near[w])},`).join("\n")}
};
`;
const cardsFile = (lang, near) => `// For every ${{ es: "Spanish", fr: "French", en: "English" }[lang]} word of the lesson cards${lang === "en" ? "" : " and the exercises"}, the other real words one
// letter away from it, accents set aside, with a space between them; "" for none.
// Read on the server only (api/_lib/cardMark.js), when a flashcard answer is a
// letter off.
//
// Made by scripts/near-words.mjs. Run it again when the lessons, the exercises
// or the dialogues change.
// Made from: ${madeFrom(cardWords(lang))}

export const CARD_WORDS = {
${cardWords(lang).map((w) => `  ${JSON.stringify(w)}: ${JSON.stringify(near[w].join(" "))},`).join("\n")}
};
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = mkdtempSync(join(tmpdir(), "near-words-"));
  const tool = join(dir, "real-words");
  execFileSync("swiftc", ["-O", join(ROOT, "scripts/real-words.swift"), "-o", tool], { stdio: "inherit" });
  mkdirSync(join(ROOT, CARD_DIR), { recursive: true });
  for (const lang of process.argv[2] ? process.argv[2].split(",") : ["es", "fr", "en"]) {
    const near = await nearIn(lang, cardWords(lang), tool);
    writeFileSync(join(ROOT, CARD_FILES[lang]), cardsFile(lang, near));
    if (FILES[lang]) writeFileSync(join(ROOT, FILES[lang]), answersFile(lang, near));
    console.log(`${lang}: ${cardWords(lang).length} words, ${Object.values(near).flat().length} real words near them`);
  }
  rmSync(dir, { recursive: true });
}
