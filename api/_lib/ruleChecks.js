// Whether Claude follows the rules for writing a card (cardRules.js), judged
// by what the app then does with the cards: its own code decides whether
// "démarrer" is taken for "to start", so a case can't pass on wording that
// looks right and doesn't work.
//
// Pure: the reading is passed in. Used by the nightly test of reading notes
// (notesChecks.js) and by scripts/eval-card-rules.mjs, before a push.

import { sharedEnglish, namesAWord } from "../../src/lib/sharedEnglish.js";
import { meaningsOf } from "../../src/lib/cardText.js";
import { casesFor, CARD_RULES } from "./cardRules.js";

const tidy = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\([^()]*\)/g, "").replace(/[¿¡?!.]/g, "")
  .replace(/^(une?|les?|la|el|los|las|un[ao]s?)\s+|^l'/, "").replace(/\s+/g, " ").trim();
// The card that teaches `word`: its front is the word, or lists it.
const holds = (card, word) => String(card.front || "").replace(/\([^()]*\)/g, "").split(/[\/,]/).some((f) => tidy(f) === tidy(word));

// A class holding every case's lines, written as Laura writes one.
export function classOf(cases, language) {
  const lines = cases.flatMap((c) => c.lines);
  return language === "es" ? `Vocabulario\n${lines.join("\n")}` : `Vocabulaire Expressions\n${lines.join("\n")}`;
}

// One case against the cards one reading made ({ front, back, category }):
// null when the rule was followed, else what went wrong, in plain words.
export function ruleBroken(c, made) {
  const spanish = c.course === "es";
  const deck = [...(c.deck || []).map(([front, back]) => ({ front, back, category: "V" })), ...made]
    .map((x, i) => ({ ...x, row_id: i + 1, f: x.front, b: x.back, cat: x.category === "E" || x.category === "expr" ? "expr" : "vocab" }));
  const find = (word) => deck.find((x) => holds(x, word));
  const show = (x) => `“${x.front}” = “${x.back}”`;
  const words = [c.takes, c.same, c.apart].flatMap((p) => p || []).concat(c.meanings?.[0] || [], c.one || [], c.plain || [], c.names || []);
  const missing = words.find((w) => !find(w));
  if (missing) return `no card was made for “${missing}”`;
  const takes = ([a, b]) => {
    const card = find(a);
    return holds(card, b) || sharedEnglish(deck, { spanish }).othersFor(card).some((o) => holds(o, b));
  };
  if (c.takes && !takes(c.takes)) return `asked ${show(find(c.takes[0]))}, the app wouldn't take ${show(find(c.takes[1]))}`;
  const oneWay = c.same && [c.same, [...c.same].reverse()].find((pair) => !takes(pair));
  if (oneWay) return `asked ${show(find(oneWay[0]))}, the app wouldn't take ${show(find(oneWay[1]))}`;
  if (c.apart && (takes(c.apart) || takes([...c.apart].reverse()))) return `the app would take one for the other: ${show(find(c.apart[0]))} and ${show(find(c.apart[1]))}`;
  if (c.meanings) {
    const [word, wanted] = c.meanings;
    const has = meaningsOf(find(word).back).map((m) => m.toLowerCase());
    const at = wanted.map((any) => has.findIndex((m) => any.some((w) => m.includes(w))));
    if (has.length !== wanted.length || at.includes(-1) || new Set(at).size !== wanted.length) return `its meanings aren't each on a line of their own: ${show(find(word))}`;
  }
  if (c.one && meaningsOf(find(c.one).back).length > 1) return `one meaning was made into two: ${show(find(c.one))}`;
  if (c.plain && /\(/.test(find(c.plain).back)) return `a note nobody needs: ${show(find(c.plain))}`;
  if (c.names && namesAWord(find(c.names).back)) return `a note names another word: ${show(find(c.names))}`;
  return null;
}

// One run's results, a row a case, as the test of reading notes keeps them:
// `repeated` is whether the rule was broken, by reading, null for a reading
// that failed. `readings[i]` is the cards of one reading, or null.
export const ruleResults = (cases, readings) => cases.map((c) => {
  const broken = readings.map((cards) => (Array.isArray(cards) ? ruleBroken(c, cards) : undefined));
  return {
    id: c.id, course: c.course, rule: c.rule,
    repeated: broken.map((b) => (b === undefined ? null : b !== null)),
    made: broken.map(() => null),
    why: broken.find((b) => b) || null,
  };
});

// The class cases of both languages, read `runs` times each: the jobs to run,
// and how to turn their cards into results.
export function ruleJobs({ read, runs, only = null, languages = ["fr", "es"] }) {
  const sets = languages.map((language) => ({ language, cases: casesFor(language, "class", only) })).filter((s) => s.cases.length);
  const jobs = sets.flatMap((s) => Array.from({ length: runs }, () => () =>
    read({ date: "2026-12-16", text: classOf(s.cases, s.language) }, s.language)));
  const results = (reads) => sets.flatMap((s, i) => ruleResults(s.cases, reads.slice(i * runs, (i + 1) * runs)));
  return { jobs, results };
}

export const isRuleCase = (c) => String(c?.id || "").startsWith("rule:");
// A rule Claude isn't following, in plain words, for the flashcards check. The
// same words every morning while it lasts, so it is raised once: what the
// cards said (`why`) changes from run to run and stays in the saved run.
export function ruleSlip(c) {
  const rule = CARD_RULES.find((r) => r.id === c.rule);
  const lines = rule?.cases[c.course]?.find((x) => c.id.endsWith(`:${x.id}`))?.lines || [];
  return `Claude isn't following a rule for new ${c.course === "es" ? "Spanish" : "French"} cards: ${rule?.says || c.rule}. It was tested on “${lines.join("”, “")}”.`;
}
