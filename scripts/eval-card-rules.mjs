// The eval for the rules on writing a card (api/_lib/cardRules.js), run on the
// real model before a push (the owner, 2026-12-16: "we need to create an eval
// for new rules to make sure that they work").
//
// Each rule's cases are put to Claude the way the app puts them: lines of a
// class to the French or Spanish notes reader, and a question to the tutor.
// The cards that come back are judged with the app's own code
// (api/_lib/ruleChecks.js). Nothing is read from or written to the database.
//
//   node scripts/eval-card-rules.mjs                 every rule, 3 runs
//   node scripts/eval-card-rules.mjs --rule two-meanings --runs 5
//   node scripts/eval-card-rules.mjs --code ../old   the same cases on another
//                                                    checkout's prompts, to see
//                                                    what a rule changed
//   --cards   print the cards the last run made
//
// ✓ followed every time, ~ broken now and then, ✗ broken in most tries: only
// the last ends with an error, the same bar as the server's own test. Costs a few cents on
// the owner's Anthropic key (ANTHROPIC_API_KEY, .env.local).

import Anthropic from "@anthropic-ai/sdk";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnv } from "./lib/loadEnv.mjs";
import { CARD_RULES, casesFor } from "../api/_lib/cardRules.js";
import { ruleJobs, ruleResults } from "../api/_lib/ruleChecks.js";
import { pooled } from "../api/_lib/evalRuns.js";
import { notesJudge } from "../api/_lib/notesChecks.js";

loadEnv(resolve(new URL("..", import.meta.url).pathname));
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const only = arg("rule", null);
const runs = Number(arg("runs", 3));
const code = resolve(arg("code", new URL("..", import.meta.url).pathname));
if (only && !CARD_RULES.some((r) => r.id === only)) { console.error(`No rule "${only}". There are: ${CARD_RULES.map((r) => r.id).join(", ")}`); process.exit(2); }
if (!process.env.ANTHROPIC_API_KEY) { console.error("ANTHROPIC_API_KEY isn't set (.env.local)."); process.exit(2); }

const from = (p) => import(pathToFileURL(resolve(code, p)).href);
const [cahier, caderno, tutor] = await Promise.all([from("api/parse-cahier.js"), from("api/_lib/caderno.js"), from("api/chat.js")]);
const anthropic = new Anthropic({ maxRetries: 4 });

const made = [];
const read = async (block, course) => {
  const cards = course === "es"
    ? caderno.cadernoCardsFromExtracted(await caderno.extractCadernoCards(anthropic, block))
    : cahier.cardsFromExtracted(await cahier.extractCardsFromBlock(anthropic, block));
  made.push([`${course} class`, cards]);
  return cards;
};
// One question to the tutor, as the app sends it: the cards it proposes.
const ask = async (c) => {
  const t = tutor.tutorFor({ course: c.course });
  const res = await anthropic.messages.create({
    model: tutor.MODEL || "claude-sonnet-5", max_tokens: 8000, thinking: { type: "adaptive" }, output_config: { effort: tutor.EFFORT || "low" },
    system: t.system, tools: t.tools,
    messages: tutor.buildRequestMessages({
      course: c.course, messages: [{ role: "user", content: c.ask }],
      context: { course: c.course, relatedCards: (c.deck || []).map(([front, back]) => ({ front, back })) },
    }),
  });
  const cards = res.content.filter((b) => b.type === "tool_use" && b.name === "propose_flashcards").flatMap((b) => tutor.normalizeCards(b.input, t.categories));
  made.push([c.id, cards]);
  return cards;
};

const classes = ruleJobs({ read, runs, only });
const asked = ["fr", "es"].flatMap((language) => casesFor(language, "tutor", only));
const reads = await pooled([...classes.jobs, ...asked.flatMap((c) => Array.from({ length: runs }, () => () => ask(c)))], 8);
const failed = reads.filter((r) => r?.error);
const results = [
  ...classes.results(reads.slice(0, classes.jobs.length)),
  ...asked.flatMap((c, i) => ruleResults([c], reads.slice(classes.jobs.length + i * runs, classes.jobs.length + (i + 1) * runs))),
];

let broken = 0, shaky = 0;
for (const rule of CARD_RULES.filter((r) => !only || r.id === only)) {
  console.log(`\n${rule.id}`);
  for (const r of results.filter((x) => x.rule === rule.id)) {
    const usable = r.repeated.filter((x) => x !== null);
    const kept = usable.filter((x) => !x).length;
    const said = notesJudge(r);
    if (said === "mixed") shaky++;
    else if (said !== "pass") broken++;
    console.log(`  ${{ pass: "✓", mixed: "~" }[said] || "✗"} ${r.id.split(":")[1]} ${r.id.split(":")[3].padEnd(16)} ${kept} of ${usable.length}${r.why ? `   ${r.why}` : ""}`);
  }
}
if (process.argv.includes("--cards")) for (const [what, cards] of made) console.log(`\n${what}\n${cards.map((c) => `  ${c.front} = ${c.back}`).join("\n")}`);
if (failed.length) console.log(`\n${failed.length} calls to Claude failed: ${failed[0].error.message}`);
console.log(`\n${results.length - broken - shaky} of ${results.length} cases followed their rule in every run; ${shaky} broke it now and then, ${broken} in most runs or couldn't be read.`);
process.exit(broken ? 1 : 0);
