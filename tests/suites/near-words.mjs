// The near-words lists (scripts/near-words.mjs): words one slip apart from
// another word Laura's material uses, which the app must not mark Almost by
// itself. Written by the script from the lessons and sheets, so a lesson added
// or changed without running it would leave a word out. No browser, no network.
import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";
import { FILES, fileText, nearWords } from "../../scripts/near-words.mjs";

const ck = checker();
for (const course of ["es", "fr"]) {
  const kept = readFileSync(new URL(`../../${FILES[course]}`, import.meta.url), "utf8");
  ck(`${FILES[course]} is what the lessons give today (if not: node scripts/near-words.mjs)`, kept === fileText(course));
  ck("  and it isn't empty", Object.keys(nearWords(course)).length > 0 || [...nearWords(course)].length > 0);
}
ck.done();
