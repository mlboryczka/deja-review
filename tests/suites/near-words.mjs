// The lists of real words a letter away from an answer's words
// (scripts/near-words.mjs), which the app must not call misspellings by itself.
// The script makes them from the lessons and sheets with the Mac's dictionary,
// which GitHub's machines don't have, so this checks that each list was made
// from today's words: a lesson added or changed without running the script would
// leave a word out. No browser, no network.
import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";
import { FILES, CARD_FILES, answerWords, cardWords, madeFrom } from "../../scripts/near-words.mjs";

const ck = checker();
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
const lists = {};
for (const lang of ["es", "fr", "en"]) {
  lists[lang] = (await import(`../../${CARD_FILES[lang]}`)).CARD_WORDS;
  ck(`${CARD_FILES[lang]} is made from today's lessons (if not: node scripts/near-words.mjs, on a Mac)`,
     read(CARD_FILES[lang]).includes(`Made from: ${madeFrom(cardWords(lang))}\n`));
  ck("  and it has every word of them, and no other", JSON.stringify(Object.keys(lists[lang]).sort()) === JSON.stringify(cardWords(lang)));
}
for (const course of ["es", "fr"]) {
  const { NEAR_WORDS } = await import(`../../${FILES[course]}`);
  ck(`${FILES[course]} is made from today's exercises and dialogues`, read(FILES[course]).includes(`Made from: ${madeFrom(answerWords(course))}\n`));
  ck("  and says of each word what the full list says",
     answerWords(course).every((w) => (NEAR_WORDS[w] || []).join(" ") === lists[course][w]) && Object.keys(NEAR_WORDS).length > 0);
}
const near = (lang, w) => (lists[lang][w] || "").split(" ");
ck("another real word is on the list: hombre for hambre, cher for chez", near("es", "hambre").includes("hombre") && near("fr", "chez").includes("cher"));
ck("a form nobody writes is not: caminaro for caminaron", !near("es", "caminaron").includes("caminaro"));
ck("a real word with an ñ keeps it: teñir isn't tenir, a misspelt tener", near("es", "tener").includes("teñir") && !near("es", "tener").includes("tenir"));
ck.done();
