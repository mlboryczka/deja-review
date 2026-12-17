// The rules for writing a card's English (api/_lib/cardRules.js), and what
// judges whether Claude follows them (ruleChecks.js). The owner, 2026-12-16:
// "we need to create an eval for new rules to make sure that they work".
//
// No call to Claude: whether it follows a rule is scripts/eval-card-rules.mjs,
// and after release the server's own weekly test. Here, in plain words:
//   - every rule is tested in both languages, on something it must do and on
//     something it must leave alone, with words that aren't its own examples;
//   - every place that writes cards is given every rule;
//   - the judge catches a card that breaks a rule, and passes one that doesn't;
//   - the server's test runs the cases, and names a rule that isn't followed.

import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";
import { CARD_RULES, cardRulesText, casesFor } from "../../api/_lib/cardRules.js";
import { classOf, ruleBroken, ruleJobs, ruleSlip, isRuleCase } from "../../api/_lib/ruleChecks.js";
import { EXTRACTION_PROMPT } from "../../api/parse-cahier.js";
import { CADERNO_PROMPT } from "../../api/_lib/caderno.js";
import { tutorFor } from "../../api/chat.js";
import { runNotesTest, summarize } from "../../api/_lib/notesChecks.js";
import { evalStatus } from "../../api/_lib/evalStatus.js";

const ck = checker();
const LANGS = ["fr", "es"];

console.log("\n  every rule");
for (const rule of CARD_RULES) {
  for (const lang of LANGS) {
    const cases = rule.cases[lang] || [];
    ck(`${rule.id} (${lang}) has its wording, a case it must act on, one it must leave alone, and one for the tutor`,
       !!rule.text[lang] && !!rule.says && cases.some((c) => !c.guard && c.lines) && cases.some((c) => c.guard) && (cases.some((c) => c.ask) ));
    // A front the rule quotes, as a whole: "casser" in quotes, not inside a word.
    const quoted = cases.flatMap((c) => c.lines || []).filter((l) => cardRulesText(lang).includes(`"${l.split(/ [(\-]/)[0]}"`));
    ck(`${rule.id} (${lang}) isn't tested on a word any rule gives as an example`, quoted.length === 0, quoted.join(", "));
  }
}
const ids = LANGS.flatMap((l) => ["class", "tutor"].flatMap((by) => casesFor(l, by).map((c) => c.id)));
ck("every case has an id of its own", new Set(ids).size === ids.length && ids.every((id) => isRuleCase({ id })));

console.log("\n  every place that writes cards");
const podcasts = readFileSync(new URL("../../api/_lib/podcastQuestions.js", import.meta.url), "utf8");
for (const rule of CARD_RULES) {
  ck(`${rule.id} reaches the notes and the tutor, in each language`,
     EXTRACTION_PROMPT.includes(rule.text.fr) && CADERNO_PROMPT.includes(rule.text.es) &&
     tutorFor({ course: "fr" }).system.includes(rule.text.fr) && tutorFor({ course: "es" }).system.includes(rule.text.es));
}
// The students' app has French podcasts only; the test app has Spanish ones too.
ck("and the podcasts' words, without the rule on two meanings", /cardRulesText\("fr", \{ meanings: false \}\)/.test(podcasts) &&
   !cardRulesText("fr", { meanings: false }).includes("un avocat") && cardRulesText("fr").includes("un avocat"));

console.log("\n  the judge");
const find = (id) => LANGS.flatMap((l) => ["class", "tutor"].flatMap((by) => casesFor(l, by))).find((c) => c.id === id);
const cards = (...pairs) => pairs.map(([front, back]) => ({ front, back, category: "V" }));
const good = (id, ...pairs) => { const w = ruleBroken(find(id), cards(...pairs)); ck(`${id}: followed by ${pairs.map((p) => p.join(" = ")).join("; ")}`, w === null, w); };
const bad = (id, why, ...pairs) => { const w = ruleBroken(find(id), cards(...pairs)); ck(`${id}: broken by ${pairs.map((p) => p.join(" = ")).join("; ") || "no card"}`, why.test(w || ""), w); };
good("rule:fr:same-english:commencer", ["démarrer", "to start"]);
bad("rule:fr:same-english:commencer", /wouldn't take/, ["démarrer", "to get going"]);
bad("rule:fr:same-english:commencer", /no card was made/);
good("rule:fr:same-english:casser", ["casser", "to break"], ["briser", "to break"]);
bad("rule:fr:same-english:casser", /wouldn't take/, ["casser", "to break (an object)"], ["briser", "to break (into pieces)"]);
bad("rule:es:same-english:terminar", /wouldn't take/, ["terminar", "to finish"], ["acabar", "to run out"]);
good("rule:fr:which-meaning:numero", ["un numéro", "a number (in a list)"], ["un nombre", "a number (a quantity)"]);
bad("rule:fr:which-meaning:numero", /one for the other/, ["un numéro", "a number"], ["un nombre", "a number"]);
bad("rule:fr:which-meaning:apporter", /names another word/, ["apporter", "to bring (not amener)"]);
good("rule:fr:which-meaning:apporter", ["apporter", "to bring (a thing)"]);
bad("rule:es:which-meaning:escoba", /nobody needs/, ["la escoba", "the broom (for sweeping)"]);
good("rule:es:two-meanings:banco", ["el banco", "the bank // the bench"]);
bad("rule:es:two-meanings:banco", /line of their own/, ["el banco", "the bank / the bench"]);
bad("rule:fr:two-meanings:rapide", /made into two/, ["rapide", "quick // fast"]);

console.log("\n  the server's test");
{
  // A stand-in Claude that writes good cards, but joins two meanings with " / ".
  const right = { fr: [["démarrer", "to start"], ["une bagnole (fam)", "a car (informal)"], ["casser", "to break"], ["briser", "to break"], ["finir", "to finish"], ["terminer", "to finish"],
      ["la rue", "the street"], ["la route", "the road"], ["un numéro", "a number (in a list)"], ["un nombre", "a number (a quantity)"], ["la fin", "the end (of a film)"], ["le bout", "the end (the tip)"],
      ["dépenser", "to spend (money)"], ["passer du temps", "to spend time"], ["quitter", "to leave (a place)"], ["apporter", "to bring"], ["meilleur (adj)", "better"], ["un tournevis", "a screwdriver"], ["mercredi", "Wednesday"],
      ["un bureau", "a desk / an office"], ["louer", "to rent // to praise"], ["rapide", "quick / fast"]],
    es: [["el auto", "the car"], ["responder", "to answer"], ["romper", "to break"], ["quebrar", "to break"], ["terminar", "to finish"], ["acabar", "to finish"], ["la calle", "the street"], ["la carretera", "the road"],
      ["el pez", "the fish (alive)"], ["el pescado", "the fish (to eat)"], ["la esquina", "the corner (outside)"], ["el rincón", "the corner (inside)"], ["gastar", "to spend (money)"], ["pasar tiempo", "to spend time"],
      ["dejar", "to leave (a thing)"], ["llevar", "to take"], ["pedir", "to ask for"], ["la escoba", "the broom"], ["miércoles", "Wednesday"], ["el banco", "the bank // the bench"], ["tocar", "to touch // to play"], ["rápido", "quick / fast"], ["Son estudiantes", "They are students / You are students (ustedes)"]] };
  const read = async (block, course) => cards(...right[course]);
  const store = { saved: [], async corrections() { return { rows: [] }; }, async cards() { return { rows: [] }; }, async link() { return {}; }, async runs() { return { rows: [] }; },
    async saveRun(row) { this.saved.push(row); return { row: { id: "r1", ...row } }; } };
  const env = { store, readDoc: async () => "", blocksOf: () => [], read };
  const without = await runNotesTest(env);
  ck("without the rules and without corrections there is nothing to test", !!without.skipped && store.saved.length === 0);
  const done = await runNotesTest({ ...env, rules: true });
  const all = LANGS.flatMap((l) => casesFor(l, "class"));
  const broken = store.saved[0]?.results.filter((r) => r.repeated.some(Boolean)).map((r) => r.id);
  ck("with the rules, every class case of both languages is read three times and kept",
     store.saved[0]?.results.length === all.length && store.saved[0].results.every((r) => r.repeated.length === 3), JSON.stringify(done.skipped || done.summary));
  ck("only the rule that was broken is counted as broken", JSON.stringify(broken) === '["rule:fr:two-meanings:bureau"]', JSON.stringify(broken));
  ck("the rules are also counted apart", done.summary.rules.cases === all.length && done.summary.rules.never === 1 && done.summary.cases === all.length);
  ck("the server asks for them", /runNotesTest\(\{\s*store, readDoc: fetchGoogleDoc, deadline, rules: true/.test(readFileSync(new URL("../../api/cahier-daily.js", import.meta.url), "utf8")));

  const tables = [];
  const db = { from(t) { tables.push(t); const q = { select: () => q, eq(k, v) { q.kind = v; return q; }, order: () => q, in: async () => ({ data: [] }),
    limit: async () => ({ data: t === "eval_runs" && q.kind === "notes" ? [{ ...store.saved[0], ran_at: "2026-12-16T16:00:00Z" }] : [] }) }; return q; } };
  const st = await evalStatus(db);
  ck("the flashcards check names the broken rule from its first run, in plain words, with no card looked up",
     st.notes.regressions.length === 1 && /French cards: each meaning of a word must be on a line of its own/.test(st.notes.regressions[0]) && !tables.includes("parse_corrections"), JSON.stringify(st.notes));
  ck("in the same words whatever the cards said, so it is raised once",
     ruleSlip({ ...store.saved[0].results.find((r) => r.id === broken[0]), why: "something else" }) === st.notes.regressions[0]);
  const flaky = ruleJobs({ read, runs: 2 }).results([null, null, null, null]);
  ck("a reading that failed counts for nothing", summarize(flaky).untried === all.length);
  ck("a class is written as Laura writes one, in each language", /^Vocabulaire Expressions\n/.test(classOf(casesFor("fr", "class"), "fr")) && /^Vocabulario\n/.test(classOf(casesFor("es", "class"), "es")));
}

ck.done();
