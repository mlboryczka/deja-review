// The pure classifiers. No browser, no fixtures — just the rules, stated as
// the cases that motivated them.
import { classifyCard } from "../../src/lib/cardTypes.js";
import { looksMultiSense } from "../../src/lib/multiSense.js";
import { cleanFrenchPrompt, cleanEnglishPrompt, dropFinalPeriod, firstAnswer, numberedMeanings, spokenAnswer, withMeaning } from "../../src/lib/cardText.js";
import { drillAlternates } from "../../src/lib/cardInstruction.js";
import { findRelatedCards, relevantMisses, buildTutorContext, cardPrompt, exerciseAbout, exerciseLabel } from "../../src/lib/deckContext.js";
import { buildRequestMessages, normalizeCards, normalizeEdits, tutorFor } from "../../api/chat.js";
import { reconcileLessons } from "../../src/lib/lessonSync.js";
import { planReplace } from "../../src/lib/replaceDeck.js";
import { lessonSource, lessonCardKey } from "../../src/lib/lessonSource.js";
import { isArchived, archivedSource } from "../../src/lib/archive.js";
import { LESSONS as FRENCH_LESSONS } from "../../src/data/lessons/index.js";
import { SPANISH } from "../../src/data/lessons/es/index.js";
// Every lesson, the Spanish module's included (2026-10-22).
const LESSONS = [...FRENCH_LESSONS, ...SPANISH.LESSONS];
import { choicesOf, startedLessons, lessonsInCards, onCards, setKeyOf, dealScopeOf } from "../../src/lib/lessonChoice.js";
import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";

const ck = checker();
const table = (name, cases, run) => {
  console.log(`\n  ${name}`);
  for (const [input, want, note] of cases) {
    const got = run(input);
    ck(
      `${JSON.stringify(typeof input === "object" ? input.f ?? input.b : input)} → ${want}`,
      got === want,
      got === want ? note || "" : `got ${got}`
    );
  }
};

// The stored category is a SECTION marker, not a card type: the parser tags
// everything after the "Prononciation Grammaire" heading as G, so that bucket
// holds plain vocabulary and example sentences too. These two were reported
// from the live Grammar filter.
table("classifyCard — a section tag is not a card type", [
  [{ cat: "gram", f: "mon copain", b: "my boyfriend" }, "vocab", "tagged G, but it is a word"],
  [{ cat: "gram", f: "le seul projet que j'ai vu", b: "the only project I saw" }, "phrase", "tagged G, but it is a sentence"],
  [{ cat: "gram", f: "la voiture", b: "the car" }, "vocab"],
], classifyCard);

table("classifyCard — grammar is a rule or a form to produce", [
  [{ cat: "gram", f: "aller (subjonctif) → ils/elles", b: "aillent" }, "grammar"],
  [{ cat: "vocab", f: "vivre → nous", b: "nous vivons" }, "grammar", "drill, whatever the category says"],
  [{ cat: "pron", f: "liaison" }, "grammar"],
  [{ cat: "gram", f: "le subjonctif" }, "grammar"],
], classifyCard);

table("classifyCard — vocab is a CONCEPT, not a word count", [
  [{ cat: "vocab", f: "la patate douce", b: "the sweet potato" }, "vocab"],
  [{ cat: "vocab", f: "le chemin de fer", b: "the railway" }, "vocab", "de is glue"],
  [{ cat: "vocab", f: "une pomme de terre", b: "a potato" }, "vocab"],
  [{ cat: "vocab", f: "une machine à laver", b: "a washing machine" }, "vocab"],
  [{ cat: "vocab", f: "une colline" }, "vocab"],
  [{ cat: "vocab", f: "grimper" }, "vocab"],
  [{ cat: "vocab", f: "se lever" }, "vocab", "reflexive infinitive"],
  [{ cat: "vocab", f: "s'appeler" }, "vocab", "elision"],
  [{ cat: "vocab", f: "un vendeur / une vendeuse" }, "vocab", "gender pair"],
  [{ cat: "vocab", f: "gros, grosse (adj)" }, "vocab", "variant list"],
  [{ cat: "vocab", f: "léger (adj)" }, "vocab"],
  [{ cat: "vocab", f: "après-midi" }, "vocab"],
  [{ cat: "vocab", f: "l'eau" }, "vocab"],
  [{ cat: "vocab", f: "tomber amoureux", b: "to fall in love" }, "vocab", "one concept"],
], classifyCard);

table("classifyCard — a phrase has a clause", [
  [{ cat: "expr", f: "au début" }, "phrase", "expressions are phrases however short"],
  [{ cat: "vocab", f: "je n'ai jamais été aussi célibataire de ma vie" }, "phrase"],
  [{ cat: "expr", f: "Bonjour, comment ça va ?" }, "phrase"],
  [{ cat: "vocab", f: "ça s'est bien passé" }, "phrase"],
  [{ cat: "vocab", f: "il ne faut pas exagérer" }, "phrase"],
  [{ cat: "vocab", f: "le chemin de fer de montagne à crémaillère" }, "phrase", "too many ideas"],
], classifyCard);

table("looksMultiSense — shortlists real suspects only", [
  ["the costs; the expenses; fresh", true, "the les frais case"],
  ["half; the middle", true],
  ["to rent; to hire; to praise", true],
  ["the costs / fresh", true, "mixed part of speech"],
  ["a glass / to freeze", true],
  ["a hill", false],
  ["to unload / to discharge", false, "slash is the synonym marker"],
  ["to memorise / to retain", false],
  ["fat, big", false],
  ["gros, grosse", false, "gender pair"],
  ["at the beginning", false],
  ["light / not heavy", false],
  ["to charge (a fee)", false],
  ["I have never been so single in my life", false],
], (back) => looksMultiSense({ b: back }));

// The deck's own grammar section (all arrow drills today; no pronunciation
// cards remain in it)
// and the rule cards the owner sorted in September 2026 are the corpus the
// patterns in isGrammarCard were derived from. If a change stops recognising
// them, this catches it.
console.log("\n  classifyCard — against the real cahier corpus");
const { RAW } = await import("../../src/data/cards.js");
const section = RAW.filter(([, , c]) => c === "gram" || c === "pron");
const missed = section.filter(([f, b, c]) => classifyCard({ f, b, cat: c }) !== "grammar");
ck(
  `every card in the grammar and pronunciation sections reads as grammar (${section.length})`,
  missed.length === 0,
  missed.length ? missed.map(([f]) => f).join("; ").slice(0, 160) : ""
);
// The 56 rule cards the owner archived or converted (the "keep" ones are
// vocabulary and are not expected to read as grammar). Most rest on one
// non-arrow pattern, which keepAnswerable relies on.
const { decisions: sorted } = JSON.parse(readFileSync(new URL("../../scripts/data/grammar-sort-decisions.json", import.meta.url), "utf8"));
const ruleCards = sorted.filter((d) => d.decision !== "keep");
const unseen = ruleCards.filter((d) => classifyCard({ f: d.front, b: d.back }) !== "grammar");
ck(
  `every rule card the owner sorted in September still reads as grammar (${ruleCards.length})`,
  ruleCards.length === 56 && unseen.length === 0,
  unseen.length ? unseen.map((d) => d.front).join("; ").slice(0, 160) : `${ruleCards.length} cards`
);
const vocabSection = RAW.filter(([, , c]) => c === "vocab" || c === "expr");
const pulled = vocabSection.filter(([f, b, c]) => classifyCard({ f, b, cat: c }) === "grammar");
// These are real grammar patterns the parser filed under vocab — "il faut +
// infinitif", "après avoir + participe passé". A handful is right; a flood
// means a pattern has gone too broad.
ck(
  `few vocab cards get pulled into grammar (${pulled.length} of ${vocabSection.length})`,
  pulled.length <= 30,
  pulled.length > 30 ? pulled.slice(0, 8).map(([f]) => f).join("; ") : ""
);

console.log("\n  cleanFrenchPrompt — strips a gloss, keeps grammar tags");
for (const [fr, en, want] of [
  ["je suis allé (I went (passé)", "I went (passé composé)", "je suis allé"],
  ["je suis allé (I went (passé composé))", "I went", "je suis allé"],
  ["louer (to rent)", "to rent", "louer"],
  ["grand (adj)", "big (adj)", "grand (adj)"],
  ["le poisson (pl. poissons)", "the fish (plural)", "le poisson (pl. poissons)"],
  ["acheter (qqch)", "to buy (something)", "acheter (qqch)"],
  ["au début", "at the beginning", "au début"],
  ["gros, grosse (adj)", "fat, big", "gros, grosse (adj)"],
]) {
  const got = cleanFrenchPrompt(fr, en);
  ck(`${JSON.stringify(fr)} → ${JSON.stringify(want)}`, got === want, got === want ? "" : `got ${JSON.stringify(got)}`);
}

// What the tutor gets told about the deck. The requirement is "the cards that
// bear on THIS question", so the cases are questions with a known right answer
// — not a restatement of how the scorer works.
const DECK = [
  { f: "apporter", b: "to bring (an object)", freq: 3, last_answer_correct: true, last_review: "2026-09-01" },
  { f: "amener", b: "to bring (a person)", freq: 2, last_answer_correct: false, last_review: "2026-09-06" },
  { f: "la colline", b: "the hill", freq: 5, last_answer_correct: false, last_review: "2026-09-07" },
  { f: "le chemin de fer", b: "the railway", freq: 1, last_answer_correct: null, last_review: null },
  { f: "décharger", b: "to unload / to discharge", freq: 1, last_answer_correct: true, last_review: "2026-08-30" },
];

console.log("\n  findRelatedCards — the cards this question is about");
{
  const fronts = (q) => findRelatedCards(q, DECK).map((c) => c.front);

  const pair = fronts("What's the difference between amener and apporter?");
  ck(
    "a question naming two cards returns both",
    pair.includes("amener") && pair.includes("apporter"),
    pair.join(", ") || "nothing"
  );

  const hill = fronts("is colline feminine?");
  ck("a question naming one French word finds its card", hill[0] === "la colline", hill.join(", ") || "nothing");

  // The trap: every question is mostly function words. If those match, the
  // tutor is handed twelve arbitrary cards on every turn and the context is
  // worse than none.
  ck(
    "a question of only function words matches nothing",
    fronts("what is the difference between these?").length === 0,
    fronts("what is the difference between these?").join(", ")
  );

  // "to unload" shares "to" with three backs; only the real match should win.
  const unload = fronts("how do I say to unload?");
  ck("a shared function word in the gloss is not a match", unload.length === 1 && unload[0] === "décharger", unload.join(", ") || "nothing");
}

console.log("\n  relevantMisses — what they are actually getting wrong");
{
  const NOW = Date.parse("2026-09-12T12:00:00Z");
  const D = [
    { row_id: 1, f: "la colline", b: "the hill", last_answer_correct: false, last_review: "2026-09-10" },
    { row_id: 2, f: "la colline verte", b: "the green hill", last_answer_correct: false, last_review: "2026-09-11" },
    // Never reviewed: null means "not answered", not "missed".
    { row_id: 3, f: "le chemin de fer", b: "the hill railway", last_answer_correct: null, last_review: null },
    // Missed only asked in English, and more recently than anything else.
    { row_id: 4, f: "la pente", b: "the hill slope", cat: "vocab", last_answer_correct: true, last_review: "2020-01-01",
      en_last_answer_correct: false, en_last_review: "2026-09-12" },
  ];
  const missed = relevantMisses({ question: "hill?", cards: D, now: NOW }).map((c) => c.front);
  // The migration_006 shape of bug: null means "never reviewed", not "missed".
  // Treating it as falsy sweeps the entire unreviewed deck in.
  ck("an unreviewed card is not a miss", !missed.includes("le chemin de fer"), missed.join(", ") || "nothing");
  ck("only the missed cards come back", missed.length === 3, missed.join(", "));
  ck("a card missed only the other way round is a miss, and most recent first", missed[0] === "la pente" && missed[1] === "la colline verte", missed.join(", "));
}

console.log("\n  tidy-ups: subjunctive drill alternates, and a Spanish card's one meaning for the tutor");
{
  const alts = drillAlternates("aller (subjonctif) → je", "que j'aille");
  ck("a subjunctive drill gets \"j'aille\" and no \"je que j'aille\"", alts.includes("j'aille") && !alts.some((a) => /je que|que je que/.test(a)), alts.join(" | "));
  ck("the alternates have no repeats", new Set(alts).size === alts.length, alts.join(" | "));
  const hola = { row_id: 9, f: "hola", b: "hello / hi", shownDir: "en", answered: false };
  const ctx = buildTutorContext({ question: "hi?", cards: [], currentCard: hola, course: "es" });
  ck("a Spanish card's prompt for the tutor is its first meaning", ctx.currentCard.prompt === "hello", ctx.currentCard.prompt);
}

console.log("\n  findRelatedCards — the way learners actually type");
{
  const D = [
    { f: "la sœur", b: "the sister" },
    { f: "l’école", b: "the school" },
    { f: "être", b: "to be" },
    { f: "sale", b: "dirty" },
    { f: "salé (adj)", b: "salty" },
  ];
  const fronts = (q) => findRelatedCards(q, D).map((c) => c.front);
  // œ used to be a non-letter, so "sœur" split into "s" and "ur" and matched
  // nothing — typed with or without the ligature.
  ck("\"soeur\" finds la sœur", fronts("what does soeur mean")[0] === "la sœur", fronts("what does soeur mean").join(", "));
  ck("\"sœur\" finds la sœur", fronts("is sœur feminine")[0] === "la sœur", fronts("is sœur feminine").join(", "));
  // Elision: the card is "l’école" with a curly apostrophe, the question
  // names the bare word without its accent.
  ck("\"ecole\" finds l’école", fronts("ecole?")[0] === "l’école", fronts("ecole?").join(", "));
  ck("\"etre\" finds être", fronts("is etre irregular")[0] === "être", fronts("is etre irregular").join(", "));
  // Folding is a fallback, not an equivalence: the accented word outranks.
  ck("an exact accented match outranks a folded one", fronts("salé")[0] === "salé (adj)", fronts("salé").join(", "));
}

console.log("\n  relevantMisses — only the misses that bear on the question");
{
  const NOW = Date.parse("2026-09-12T12:00:00Z");
  const D = [
    { row_id: 1, f: "amener", b: "to bring (a person)", last_answer_correct: false, last_review: "2026-09-10" },
    { row_id: 2, f: "la colline", b: "the hill", last_answer_correct: false, last_review: "2026-09-11" },
    { row_id: 3, f: "emmener", b: "to take (a person)", last_answer_correct: false, last_review: "2026-03-01" },
  ];
  const m = relevantMisses({ question: "amener or apporter?", cards: D, now: NOW }).map((c) => c.front);
  ck("a miss sharing a word with the question is sent", m.includes("amener"), m.join(", "));
  ck("a miss about something else is not", !m.includes("la colline"), m.join(", "));
  const old = relevantMisses({ question: "emmener?", cards: D, now: NOW }).map((c) => c.front);
  ck("a miss from months ago is not recent", old.length === 0, old.join(", "));
}

console.log("\n  buildTutorContext — the card on screen, as the student has it");
{
  const D = [
    // Missed last time asked in English ("a hill → ?"); never answered in French.
    { row_id: 1, f: "une colline", b: "a hill", cat: "vocab", en_last_answer_correct: false, en_last_review: "2026-09-11" },
    { row_id: 2, f: "un coteau", b: "a hillside", last_answer_correct: true },
  ];
  const enCard = { ...D[0], shownDir: "en" };
  ck("an English-prompt card's prompt is the English", cardPrompt(enCard) === "a hill", cardPrompt(enCard));

  const before = buildTutorContext({ question: "what is a hill in French?", cards: D, currentCard: { ...enCard, answered: false } });
  ck("unanswered is stated", before.currentCard.answered === false, JSON.stringify(before.currentCard));
  // The row's last result is last session's. It is not "they just got this wrong".
  ck("last session's miss is not reported as this attempt", !before.currentCard.result && before.currentCard.missedLastTime === true, JSON.stringify(before.currentCard));
  // Each way round is its own schedule: a miss asked in English says nothing
  // about recognising the word in French.
  const frView = buildTutorContext({ question: "what is a hill in French?", cards: D, currentCard: { ...D[0], shownDir: "fr", answered: false } });
  ck("a miss the other way round is not reported for this way", frView.currentCard.missedLastTime === false, JSON.stringify(frView.currentCard));
  ck(
    "an unanswered card is kept out of the related list, which would give its answer away",
    !(before.relatedCards || []).some((c) => c.front === "une colline"),
    JSON.stringify(before.relatedCards)
  );

  const after = buildTutorContext({
    question: "why?",
    cards: D,
    currentCard: { ...enCard, answered: true, result: "wrongArticle", typed: "le colline" },
  });
  ck("what they typed and how it was marked are sent", after.currentCard.typed === "le colline" && after.currentCard.result === "wrongArticle", JSON.stringify(after.currentCard));

  // A follow-up with no content words of its own borrows the last question's.
  const follow = buildTutorContext({ question: "and the plural?", previousQuestion: "what about coteau", cards: D });
  ck("a follow-up still finds the card being discussed", (follow?.relatedCards || []).some((c) => c.front === "un coteau"), JSON.stringify(follow));
}

console.log("\n  /api/chat — what a conversation becomes");
{
  const out = buildRequestMessages({
    messages: [
      { role: "user", content: "why?", about: "a hill" },
      { role: "assistant", content: "Colline is feminine.", cards: [{ front: "une colline", back: "a hill" }] },
      { role: "user", content: "another example?", about: "a hill" },
    ],
    context: { currentCard: { prompt: "a hill", answer: "une colline", answered: false } },
  });
  const text = (m) => (typeof m.content === "string" ? m.content : m.content.map((b) => b.text).join(""));
  ck("an earlier question keeps the card it was about", /a hill/.test(text(out[0])) && /why\?/.test(text(out[0])), text(out[0]));
  ck("an earlier answer keeps the cards it proposed", /une colline — a hill/.test(text(out[1])), text(out[1]));
  ck("an unanswered card is flagged as not to be revealed", /NOT answered/.test(text(out[2])), text(out[2]));
  ck(
    "the conversation up to the latest question is cached",
    Array.isArray(out[1].content) && out[1].content[0].cache_control?.type === "ephemeral" && typeof out[2].content === "string",
    JSON.stringify(out[1].content).slice(0, 120)
  );

  const cards = normalizeCards({
    cards: [
      { front: "bien que + subjonctif", back: "although", category: "gram" },
      { front: "le e muet", back: "silent e", category: "pron" },
      { front: "venir (subjonctif) → que je", back: "vienne", category: "gram" },
      { front: "une colline", back: "a hill", category: "vocab" },
    ],
  }).map((c) => c.front);
  ck("a grammar card with nothing to produce is dropped", !cards.includes("bien que + subjonctif"), cards.join(", "));
  ck("a pronunciation card is dropped", !cards.includes("le e muet"), cards.join(", "));
  ck("an arrow drill and a word survive", cards.length === 2, cards.join(", "));

  // Changing a card the student has (2026-10-18): asked to, the tutor edits
  // it, and its next turn knows what it changed and whether it stuck.
  const edits = normalizeEdits([
    { front: "ainsi que", new_back: "as well as / along with" },
    { front: "ainsi que", new_back: "again" },
    { front: "une colline" },
    { front: "", new_back: "x" },
  ]);
  ck("an edit keeps its card and its new English", edits.length === 1 && edits[0].front === "ainsi que" && edits[0].newBack === "as well as / along with", JSON.stringify(edits));
  ck("an edit that changes nothing, or names no card, is dropped", !edits.some((e) => e.front === "une colline" || !e.front), JSON.stringify(edits));

  const edited = buildRequestMessages({
    messages: [
      { role: "user", content: "take just as off that card" },
      { role: "assistant", content: "Done.", edits: [{ was: "ainsi que — as well as / just as", now: "ainsi que — as well as", status: "done" }] },
      { role: "user", content: "and the other one?" },
      { role: "assistant", content: "Changed.", edits: [{ was: "une colline — a hill", now: "une colline — a mound", status: "undone" }] },
      { role: "user", content: "why not?" },
    ],
    context: { currentCard: { prompt: "ainsi que", answer: "as well as", front: "ainsi que", back: "as well as", answered: true } },
  });
  ck("an earlier answer keeps the cards it changed", /Cards you changed: ainsi que — as well as \/ just as → ainsi que — as well as\]/.test(text(edited[1])), text(edited[1]));
  ck("an edit the student undid says so", /they undid this/.test(text(edited[3])), text(edited[3]));
  ck("the card on screen is named as the deck stores it", /In their deck it is the card "ainsi que" — "as well as"/.test(text(edited.at(-1))), text(edited.at(-1)));

  // Removing a card the student has (owner, 2026-10-28: "the tutor should be
  // able to remove cards"): both tutors can, and are told when to, and the
  // next turn knows what went and whether it was put back.
  ck("both tutors can remove a card, and are told when to",
     [tutorFor({}), tutorFor({ course: "es" })].every((t) => t.tools.some((x) => x.name === "remove_flashcard") && /call remove_flashcard/.test(t.system)));
  const removals = normalizeEdits([
    { front: "haber", remove: true },
    { front: "haber", new_back: "to have" },
    { front: "", remove: true },
    { front: "ainsi que", new_back: "as well as", remove: false },
  ]);
  ck("a removal names its card and nothing else, and a second call on the same card is dropped",
     removals.length === 2 && JSON.stringify(removals[0]) === '{"front":"haber","remove":true}' && removals[1].front === "ainsi que" && !removals[1].remove,
     JSON.stringify(removals));
  const removed = buildRequestMessages({
    messages: [
      { role: "user", content: "remove it" },
      { role: "assistant", content: "Removed.", edits: [{ was: "haber — to have", now: "", status: "done", removed: true }] },
      { role: "user", content: "put it back" },
      { role: "assistant", content: "Done.", edits: [{ was: "haber — to have", now: "", status: "undone", removed: true }] },
      { role: "user", content: "thanks" },
    ],
  });
  ck("an earlier answer keeps the card it removed", /\[Cards you changed: haber — to have → removed from their deck\]/.test(text(removed[1])), text(removed[1]));
  ck("a removal the student undid says so", /removed from their deck \(they undid this\)/.test(text(removed[3])), text(removed[3]));
}

// The Spanish module's tutor (owner, 2026-10-26: "tutor needs to be added to
// spanish module"): its own prompt and tools, words and phrases only, Spanish
// filler words, and on Exercises the exercise on screen in place of a card.
console.log("\n  The Spanish tutor");
{
  const text = (m) => (typeof m.content === "string" ? m.content : m.content.map((b) => b.text).join(""));
  const es = tutorFor({ course: "es" });
  const fr = tutorFor({});
  ck("a Spanish request gets the Spanish tutor, and anything else the French one",
     /learner of Spanish/.test(es.system) && /learner of French/.test(fr.system) && tutorFor({ course: "de" }) === fr);
  const enumOf = (t) => t.tools.find((x) => x.name === "propose_flashcards").input_schema.properties.cards.items.properties.category.enum.join();
  ck("the Spanish tutor proposes words and phrases only, the French one grammar drills too",
     enumOf(es) === "vocab,expr" && enumOf(fr) === "vocab,expr,gram", `${enumOf(es)} / ${enumOf(fr)}`);
  const kept = normalizeCards({
    cards: [
      { front: "pedir → yo", back: "pido", category: "gram" },
      { front: "una colina", back: "a hill", category: "vocab" },
      { front: "estar de buen humor", back: "to be in a good mood", category: "expr" },
    ],
  }, es.categories).map((c) => c.front);
  ck("a Spanish grammar drill is dropped, a word and a phrase stay", kept.join(" | ") === "una colina | estar de buen humor", kept.join(" | "));

  // An accent counts only where it changes a verb's tense (owner, 2026-10-26),
  // so the tutor must not call "esta" for "está" a mistake, and a card marked
  // "✗ The accent changes the tense" reaches it with what was typed.
  ck("the Spanish tutor knows an accent counts only where it changes the tense",
     /"hablo" for "habló" is marked wrong, "esta" for "está" is not/.test(es.system) && !/marks "esta" for "está"/.test(es.system));
  const accent = text(buildRequestMessages({
    course: "es",
    messages: [{ role: "user", content: "why?" }],
    context: { currentCard: { prompt: "I spoke", answer: "hablé", answered: true, result: "wrongAccent", typed: "hable" } },
  }).at(-1));
  ck("a card marked wrong for a tense accent reaches the tutor with what was typed",
     /They typed "hable", which was marked wrong because an accent that changes the verb's tense/.test(accent), accent);

  // "la", "en" and "qué" match every card; "ya" is the word asked about.
  const ES = [
    { f: "la casa", b: "the house", row_id: 1 },
    { f: "el carro", b: "the car", row_id: 2 },
    { f: "ya", b: "already / now", row_id: 3 },
    { f: "de nada", b: "you're welcome", row_id: 4 },
  ];
  const ya = buildTutorContext({ question: "¿Qué significa ya en la frase?", cards: ES, course: "es" });
  ck("in Spanish the word asked about is found, and the filler words find nothing",
     (ya?.relatedCards || []).map((c) => c.front).join() === "ya", JSON.stringify(ya?.relatedCards));

  const exercise = {
    key: "ex:leccion4/1/2",
    lesson: "Lección 4 · Verbos regulares",
    number: 1,
    title: "Conjugación",
    instruction: "Completar con el verbo regular conjugado en presente.",
    english: "Fill each gap with the regular verb in brackets, in the present tense.",
    items: [
      { number: 1, prompt: "Yo ___ mucho con mis amigos. (caminar)", answer: "Yo camino mucho con mis amigos. (caminar)",
        answered: true, typed: "Yo [camina] mucho con mis amigos. (caminar)", verdict: "wrong", correct: "Yo camino mucho con mis amigos. (caminar)" },
      // A draft still in the box is the student's, and never sent.
      { number: 2, prompt: "Mis papás ___ cerca de Nueva York. (vivir)", answer: "Mis papás viven cerca de Nueva York. (vivir)",
        answered: false, typed: "Mis papás [viv] cerca" },
    ],
    focus: 2,
    last: 1,
  };
  const onEx = buildTutorContext({ question: "why was number 1 wrong?", cards: ES, exercise, course: "es" });
  ck("on Exercises the exercise goes, every item with it, and where the cursor is",
     onEx?.exercise?.items?.length === 2 && onEx.exercise.focus === 2 && onEx.exercise.last === 1, JSON.stringify(onEx?.exercise));
  ck("what was typed goes only once an item has been answered",
     onEx.exercise.items[0].typed && !("typed" in onEx.exercise.items[1]), JSON.stringify(onEx.exercise.items));
  ck("a card on screen wins over an exercise",
     !buildTutorContext({ question: "x", cards: ES, currentCard: { ...ES[0], shownDir: "fr", answered: false }, exercise, course: "es" })?.exercise);
  ck("a question keeps the exercise and item it was asked about",
     exerciseAbout(exercise) === "Ejercicio 1 (Conjugación), number 2: « Mis papás ___ cerca de Nueva York. (vivir) »", exerciseAbout(exercise));
  ck("the panel's header names the item with the cursor",
     exerciseLabel(exercise) === "Ejercicio 1, 2: Mis papás ___ cerca de Nueva York. (vivir)", exerciseLabel(exercise));

  const sent = text(buildRequestMessages({ course: "es", messages: [{ role: "user", content: "why was number 1 wrong?" }], context: onEx }).at(-1));
  ck("the tutor is told the exercise by its number on the page",
     /Exercise on screen: Ejercicio 1, "Conjugación", from Lección 4 · Verbos regulares\./.test(sent), sent);
  ck("and that item 1 was marked wrong, with the correct answer",
     /1\. "Yo ___ mucho con mis amigos\. \(caminar\)" — they answered "Yo \[camina\] mucho con mis amigos\. \(caminar\)", which was marked wrong\. The correct answer: "Yo camino/.test(sent), sent);
  ck("and that item 2 is not answered and not to be given away",
     /2\. "Mis papás ___ cerca de Nueva York\. \(vivir\)" — NOT answered yet, so do not give its answer away\./.test(sent), sent);
  // "Ask the tutor" under a missed answer (owner, 2026-11-07): the tutor is
  // told which item it was pressed under, and the reason "Why?" shows.
  const asking = {
    ...exercise,
    focus: 1,
    asked: 1,
    last: 2,
    items: [
      { ...exercise.items[0], why: "With yo, caminar ends in -o." },
      { ...exercise.items[1], answered: true, typed: "Mis papás [viven] cerca de Nueva York. (vivir)", verdict: "right", why: "Should not go." },
    ],
  };
  const askedCtx = buildTutorContext({ question: "why?", cards: ES, exercise: asking, course: "es" });
  ck("the item Ask the tutor was pressed under goes with the exercise",
     askedCtx?.exercise?.asked === 1 && askedCtx.exercise.focus === 1, JSON.stringify({ asked: askedCtx?.exercise?.asked, focus: askedCtx?.exercise?.focus }));
  ck("an item that isn't in the exercise isn't named as asked",
     !("asked" in buildTutorContext({ question: "why?", cards: ES, exercise: { ...asking, asked: 99 }, course: "es" }).exercise));
  ck("the reason goes with a miss, and not with a right answer",
     askedCtx.exercise.items[0].why === "With yo, caminar ends in -o." && !("why" in askedCtx.exercise.items[1]), JSON.stringify(askedCtx.exercise.items));
  const askedSent = text(buildRequestMessages({ course: "es", messages: [{ role: "user", content: "why?" }], context: askedCtx }).at(-1));
  ck("the tutor is told which item they asked from, even when another was answered later",
     /They pressed "Ask the tutor" under item 1, so that is the item they are asking about/.test(askedSent) && /The item they answered last is 2\./.test(askedSent), askedSent);
  ck("and the reason the app shows for it",
     /The reason the app shows when they press Why\?: "With yo, caminar ends in -o\."/.test(askedSent) && !/Should not go/.test(askedSent), askedSent);
  ck("and its rule says what \"this one\" then means",
     /If you are told they pressed "Ask the tutor" under an item, "this one" with no number means that item\./.test(es.system));
  ck("and where the cursor is, and which item was answered last",
     /The cursor is on item 2\./.test(sent) && /The item they answered last is 1\./.test(sent), sent);
}

// Keeping a deck in step with a lesson. The requirement that costs real data:
// the lesson may withdraw a card, and the user may correct one, and those two
// must not look the same — retiring a corrected card destroys its FSRS history.
console.log("\n  reconcileLessons — the lesson is the authority, the edit is the user's");
{
  const LESSON = {
    id: "test",
    cards: [
      ["parler → tu", "parle", "G"],
      ["finir → tu", "finis", "G"],
    ],
  };
  const stored = (front, key, row_id) => ({
    f: front,
    b: "x",
    row_id,
    source: key === null ? lessonSource("test") : lessonSource("test", key),
  });

  const empty = reconcileLessons([LESSON], []);
  ck("a deck without the lesson is given all of it", empty.missing.length === 2, String(empty.missing.length));
  ck("inserted cards carry their key", empty.missing.every((c) => /#/.test(c.source)));

  const full = [
    stored("parler → tu", lessonCardKey("parler → tu"), 1),
    stored("finir → tu", lessonCardKey("finir → tu"), 2),
  ];
  const same = reconcileLessons([LESSON], full);
  ck(
    "a deck already in step is left completely alone",
    !same.missing.length && !same.stale.length && !same.rekey.length,
    `+${same.missing.length} -${same.stale.length} ~${same.rekey.length}`
  );

  // The bug this exists for: correcting a typo used to make the row
  // unrecognisable, so it was retired and re-inserted uncorrected — losing the
  // scheduling history built up on it.
  const edited = [
    stored("parler → tu (corrected)", lessonCardKey("parler → tu"), 1),
    stored("finir → tu", lessonCardKey("finir → tu"), 2),
  ];
  const afterEdit = reconcileLessons([LESSON], edited);
  ck("an edited front is not retired", afterEdit.stale.length === 0, afterEdit.stale.join(","));
  ck("an edited card is not re-inserted from the lesson", afterEdit.missing.length === 0,
     afterEdit.missing.map((c) => c.front).join(", "));

  // Still has to work: this is how eight unanswerable cards were withdrawn
  // from decks that had already added them.
  const withdrawn = [
    ...full,
    stored("state the rule", lessonCardKey("state the rule"), 9),
  ];
  const afterWithdraw = reconcileLessons([LESSON], withdrawn);
  ck("a card the lesson dropped is retired", afterWithdraw.stale.length === 1 && afterWithdraw.stale[0] === 9,
     afterWithdraw.stale.join(","));

  // A grammar card the lesson now asks as a phrase keeps its row, and the row
  // becomes a phrase (the Spanish sentences to translate, 2026-10-25). Only
  // grammar rows move.
  const asPhrase = { id: "test", cards: [["Él es aburrido", "He is boring", "E"], ["finir → tu", "finis", "G"]] };
  const recatted = reconcileLessons([asPhrase], [
    { ...stored("Él es aburrido", lessonCardKey("Él es aburrido"), 4), cat: "gram" },
    { ...stored("finir → tu", lessonCardKey("finir → tu"), 5), cat: "gram" },
  ]);
  ck("a grammar row the lesson now asks as a phrase becomes one, kept",
     recatted.recat.length === 1 && recatted.recat[0].row_id === 4 && recatted.recat[0].category === "E" &&
     !recatted.stale.length && !recatted.missing.length, JSON.stringify(recatted.recat));
  const kept = reconcileLessons([{ id: "test", cards: [["un mot", "a word", "G"]] }], [
    { ...stored("un mot", lessonCardKey("un mot"), 6), cat: "vocab" },
  ]);
  ck("and a word or phrase row never becomes grammar", kept.recat.length === 0, JSON.stringify(kept.recat));

  // Rows written before keys existed.
  const legacy = [stored("parler → tu", null, 1), stored("who knows", null, 7)];
  const afterLegacy = reconcileLessons([LESSON], legacy);
  ck("a legacy row matching the lesson is re-keyed, not duplicated",
     afterLegacy.rekey.length === 1 && afterLegacy.missing.length === 1,
     `rekey ${afterLegacy.rekey.length}, missing ${afterLegacy.missing.map((c) => c.front).join(", ")}`);
  ck("a legacy row matching nothing is never deleted",
     afterLegacy.stale.length === 0 && afterLegacy.unkeyed.length === 1,
     `stale ${afterLegacy.stale.join(",")}`);
}

// A card the student has answered is never deleted by a lesson update: deleting
// a card deletes every answer recorded against it (the owner, 2026-09-25).
console.log("\n  reconcileLessons — a card the student has answered is kept, not deleted");
{
  const LESSON = { id: "test", cards: [["parler → tu", "parle", "G"]] };
  const keyed = (front, row_id, extra = {}) => ({ f: front, b: "x", row_id, source: lessonSource("test", lessonCardKey(front)), ...extra });
  const r = reconcileLessons([LESSON], [
    keyed("parler → tu", 1),
    keyed("dropped, never answered", 2),
    keyed("dropped, answered", 3, { fsrs_state: 2, stability: 4, last_review: "2026-09-20T12:00:00Z" }),
    keyed("dropped, answered only in English", 4, { en_fsrs_state: 2, en_stability: 1, en_last_review: "2026-09-20T12:00:00Z" }),
  ]);
  ck("a dropped card never answered is removed", r.stale.length === 1 && r.stale[0] === 2, r.stale.join(","));
  ck("a dropped card the student has answered is kept out of study instead", r.archive.join(",") === "3,4", r.archive.join(","));

  // A dropped card that a class of the student's notes landed on (it carries
  // the class date) is their notes card too: the line is recorded as read,
  // so nothing would make it again. It becomes an ordinary card, answered or
  // not (2026-10-06).
  const n = reconcileLessons([LESSON], [
    keyed("parler → tu", 1),
    keyed("actuellement", 5, { dates: ["2026-01-05"] }),
    keyed("lentement", 6, { dates: ["2026-01-05"], fsrs_state: 2, stability: 3 }),
    keyed("doucement", 7, { dates: [] }),
  ]);
  ck("a dropped card with class dates from the notes is kept as the student's own, answered or not",
     n.adopt.join(",") === "5,6" && !n.stale.includes(5) && !n.archive.includes(6), JSON.stringify({ adopt: n.adopt, stale: n.stale, archive: n.archive }));
  ck("one with no class date is still removed", n.stale.join(",") === "7", n.stale.join(","));
}

// Every lesson card ever released stays recognisable. A deck knows a lesson
// card by its first wording; reword it without keeping that wording as the
// card's fifth element, or drop it, and every deck's copy stops matching and
// is taken out of study. tests/released-lesson-cards.json lists every card
// that has gone out; `node scripts/release-lesson-cards.mjs` adds new ones.
console.log("\n  lessons — every released card still matches its lesson");
{
  const { released, retired = {} } = JSON.parse(readFileSync(new URL("../released-lesson-cards.json", import.meta.url), "utf8"));
  for (const lesson of LESSONS) {
    const now = new Set(lesson.cards.map(([front, , , , was]) => lessonCardKey(was ?? front)));
    const gone = (released[lesson.id] || []).filter((c) => !now.has(c.key) && !(retired[lesson.id] || []).some((r) => r.key === c.key));
    ck(`${lesson.id}: no released card reworded without its first wording, or dropped`, gone.length === 0,
       gone.map((c) => c.front).join(" | "));
    const listed = new Set((released[lesson.id] || []).map((c) => c.key));
    const unlisted = lesson.cards.filter(([front, , , , was]) => !listed.has(lessonCardKey(was ?? front)));
    ck(`${lesson.id}: every card is on the release list (node scripts/release-lesson-cards.mjs)`, unlisted.length === 0,
       unlisted.map(([f]) => f).join(" | "));
  }
}

// The typed-answer matcher, lifted from FlashcardApp.jsx as the lesson
// checker lifts it: the Spanish module's articles and punctuation, and French
// marked as before (2026-10-22).
console.log("\n  marking — Spanish articles and ¿ ¡, French unchanged");
{
  const { default: fs } = await import("node:fs");
  const { default: os } = await import("node:os");
  const { default: path } = await import("node:path");
  const app = readFileSync(new URL("../../src/FlashcardApp.jsx", import.meta.url), "utf8");
  const start = app.indexOf("function normalize(s)");
  const mStart = app.indexOf("function matchAnswer(");
  const end = app.indexOf("\n}\n", mStart) + 3;
  const file = path.join(os.tmpdir(), `logic-matcher-${process.pid}.mjs`);
  // The one import the matcher needs: which Spanish accents count.
  const accents = new URL("../../src/lib/spanishAccents.js", import.meta.url).href;
  fs.writeFileSync(file, `import { accentCounts, OLD_ACCENTS } from ${JSON.stringify(accents)};\n` + app.slice(start, end) + "\nexport { matchAnswer, hasMeaningList };\n");
  const { matchAnswer, hasMeaningList } = await import(`file://${file}?t=${Date.now()}`);
  fs.unlinkSync(file);
  const ok = (typed, answer, opts) => matchAnswer(typed, answer, [], opts).match === true;
  ck("a Spanish question typed without ¿ is right", ok("Como estas?", "¿Cómo estás?", { articles: "none" }));
  ck("a Spanish word card's article may be left off", ok("mano", "la mano", { articles: "es" }));
  ck("but not given the wrong gender", matchAnswer("el mano", "la mano", [], { articles: "es" }).wrongArticle === true);
  ck("each meaning after // is right alone", ok("a quarter", "a room // a quarter", { articles: "en" }) && ok("a room", "a room // a quarter", { articles: "en" }));
  ck("so is a sentence's second meaning",
     ok("Do they have books about the history of Mexico?", "Do you have books about the history of Mexico? (ustedes) // Do they have books about the history of Mexico?", { articles: "en" }));
  ck("and a wrong one is still wrong", !ok("a quilt", "a room // a quarter", { articles: "en" }));
  // A leading le or les in a Spanish phrase is a pronoun: a wrong one is a
  // wrong answer to mark as such, not "Wrong article" (French rules said that).
  ck("a Spanish pronoun is never called a wrong article",
     matchAnswer("Les hablé", "Le hablé", [], { articles: "none" }).wrongArticle !== true &&
     matchAnswer("Les hablé", "Le hablé").wrongArticle === true);
  ck("an English answer still drops its the", ok("hand", "the hand", { articles: "en" }));
  // Spanish answers have their accents checked (owner, 2026-10-22), but only
  // those that change a verb's tense (2026-10-26, src/lib/spanishAccents.js).
  const es = { articles: "none", accents: true };
  // Feedback #59 (owner, 2026-10-30): "LA always means los angeles".
  const mexicana = "Soy mexicana, pero vivo en Los Ángeles";
  const mexicanaEn = "I am Mexican, but I live in Los Angeles / I'm Mexican, but I live in Los Angeles";
  ck("LA or L.A. is Los Ángeles, typed either way round, but a lower-case la is still the article",
     ok("Soy mexicana, pero vivo en LA", mexicana, es) && ok("Soy mexicana pero vivo en L.A.", mexicana, es) &&
     ok("I'm Mexican, but I live in LA", mexicanaEn, { articles: "en" }) &&
     !ok("Soy mexicana, pero vivo en la", mexicana, es) && ok("LA casa", "la casa", { articles: "es" }));
  ck("a Spanish drill right with its accent is right", ok("habló", "habló", { exact: true, accents: true }));
  ck("and without it is a wrong accent: hablo is another tense", matchAnswer("hablo", "habló", [], { exact: true, accents: true }).wrongAccent === true);
  ck("so is llego for llegó in a phrase", matchAnswer("Ayer llego tarde", "Ayer llegó tarde", [], es).wrongAccent === true);
  ck("an accent that changes no tense is forgiven, ¿ or not: como estas for ¿Cómo estás?",
     ok("Cómo estás?", "¿Cómo estás?", es) && ok("como estas", "¿Cómo estás?", es));
  ck("esta is right for the verb está, and estan for están",
     ok("Hoy don Rafael esta de mal humor", "Hoy don Rafael está de mal humor", es) && ok("Ellos estan en casa", "Ellos están en casa", es));
  ck("a missing ñ is forgiven like an accent: anos for años", ok("Tengo diez anos", "Tengo diez años", es));
  ck("a typo elsewhere is still forgiven, with the accents right", ok("Tengo diez añoss", "Tengo diez años", es));
  ck("the accents the RAE still allows are right: sólo for solo", ok("Sólo tengo uno", "Solo tengo uno", es));
  ck("French answers are still marked accents aside", ok("tres bien", "très bien") && ok("evidemment", "évidemment"));
  ck("French still forgives a left-off article", ok("chemin de fer", "le chemin de fer"));
  ck("and still checks its gender", matchAnswer("la vélo", "le vélo").wrongArticle === true);
  // An accepted answer with the other article stays accepted (code check
  // 2026-11-07, no. 1): the first alternative used to answer "wrong article"
  // before the accepted one was tried.
  ck("une enfant, once accepted for un enfant, is right next time",
     matchAnswer("une enfant", "un enfant", ["une enfant"]).match === true &&
     matchAnswer("una turista", "un turista / una turista", [], { articles: "es" }).match === true);
  // A sentence's English is one answer (code check 2026-11-07, no. 3): "If I
  // were you" alone was right for "Yo en tu lugar no le diría nada".
  const tuLugar = "If I were you, I wouldn't tell him anything / If I were you, I wouldn't say anything to him";
  const tuLugarOpts = { meanings: hasMeaningList("Yo en tu lugar no le diría nada"), articles: "en" };
  ck("half a sentence's English is not right",
     !ok("If I were you", tuLugar, tuLugarOpts) && !ok("I wouldn't tell him anything", tuLugar, tuLugarOpts));
  ck("and the whole of it is right, not just close",
     matchAnswer("If I were you, I wouldn't tell him anything", tuLugar, [], tuLugarOpts).close !== true &&
     ok("If I were you, I wouldn't tell him anything", tuLugar, tuLugarOpts));
  ck("a short phrase still has a list of meanings: that's useless for ça sert à rien",
     hasMeaningList("ça sert à rien") &&
     ok("that's useless", "that serves no purpose, that's useless", { meanings: true }) &&
     matchAnswer("that serves no purpose, that's useless", "that serves no purpose, that's useless", [], { meanings: true }).close !== true);
  ck("and le enfant is still the wrong article", matchAnswer("le enfant", "un enfant", ["une enfant"]).wrongArticle === true);
  // On a Spanish card the irregular verb forms, numbers and months are marked
  // exactly (owner, 2026-10-25): the tolerance let "poní" through for puse,
  // and "setenta" for sesenta.
  const { SPANISH_EXACT, ENGLISH_EXACT } = await import("../../src/data/lessons/es/exactWords.js");
  const verbs = { ...es, exactWords: SPANISH_EXACT };
  const en = { articles: "en", exactWords: ENGLISH_EXACT };
  ck("a wrong number or month is wrong, either way round",
     !ok("setenta", "sesenta", verbs) && !ok("el treinta de julio", "el treinta de junio", verbs) &&
     !ok("Son las cuatro y doce", "Son las cuatro y diez", verbs) && !ok("doscientos personas", "doscientas personas", verbs) &&
     !ok("July 30th", "June 30th", en) && !ok("It's 8:45", "It's 8:15", en));
  ck("which the tolerance let through before", ok("setenta", "sesenta", es) && ok("July 30th", "June 30th", { articles: "en" }));
  ck("an English number may still be its figure", ok("I have 2 brothers", "I have two brothers", en));
  // Feedback #63 to #65 (the owner, 2026-11-18).
  ck("LA typed for Los Ángeles is right", ok("¿Por qué estás en LA?", "¿Por qué estás en Los Ángeles?", { articles: "none", accents: true }));
  ck("he danced is wrong for I danced: another person", !ok("he danced", "I danced", en) && ok("I danced", "I danced", en) && ok("I dancd", "I danced", en));
  ck("muchas is right, not close enough, for mucho / mucha / muchos / muchas",
     JSON.stringify(matchAnswer("muchas", "mucho / mucha / muchos / muchas", [], { articles: "es", accents: true })) === '{"match":true}');
  const put = "Ayer puse la computadora en la sala";
  ck("a wrong verb form in a phrase is wrong", !ok("Ayer poní la computadora en la sala", put, verbs) &&
     !ok("La semana pasada tenemos que trabajar mucho", "La semana pasada tuvimos que trabajar mucho", verbs));
  ck("so is ser for estar", !ok("Soy aquí con mi esposo", "Estoy aquí con mi esposo", verbs) &&
     !ok("Él es aburrido", "Él está aburrido", verbs));
  ck("which the tolerance let through before", ok("Ayer poní la computadora en la sala", put, es));
  ck("a slip elsewhere in the phrase is still close enough",
     matchAnswer("Ayer puse la computadora en la sla", put, [], verbs).close === true &&
     matchAnswer("Conozco el centro bien", "Conozco bien el centro", [], verbs).close === true);
  ck("an exact word right but for an accent that changes no tense is right: pusé for puse, se for sé",
     ok("Ayer pusé la computadora en la sala", put, verbs) && ok("No se", "No sé", verbs));
  ck("one whose accent changes the tense is a wrong accent",
     matchAnswer("Ella hablo con Ana", "Ella habló con Ana", [], { ...es, exactWords: new Map([["habló", ["habló"]]]) }).wrongAccent === true);
  ck("the forms the code check of 2026-11-07 found missing are wrong when mistyped (no. 2)",
     !ok("Ella no puede venir ayer", "Ella no pudo venir ayer", verbs) &&
     !ok("El café cuestan cuarenta y cinco pesos", "El café cuesta cuarenta y cinco pesos", verbs) &&
     !ok("¡Sigues derecho!", "¡Sigue derecho!", verbs) &&
     !ok("Siempre nos han encantado viajar", "Siempre nos ha encantado viajar", verbs) &&
     !ok("Yo en tu lugar no le decía nada", "Yo en tu lugar no le diría nada", verbs));
  ck("and a slip elsewhere in them is still close enough", ok("Ella no pudo venir aller", "Ella no pudo venir ayer", verbs));
  // The owner, 2026-11-29: "ayer buqué" for "ayer busqué" is "literally a
  // misspelling", so close enough, while the forms the list is there to catch
  // stay wrong.
  const gym = "Ayer busqué un gimnasio cerca del trabajo";
  ck("a misspelt exact word is close enough: buqué for busqué, pse for puse, sesneta for sesenta",
     matchAnswer("ayer buqué un gimnasio cerca del trabajo", gym, [], verbs).close === true &&
     matchAnswer("Ayer pse la computadora en la sala", put, [], verbs).close === true &&
     matchAnswer("Ayer busuqé un gimnasio cerca del trabajo", gym, [], verbs).match === false &&
     ok("sesneta", "sesenta", verbs));
  ck("but the irregular part undone, another ending or another word on the list is still wrong",
     !ok("Ayer buscé un gimnasio cerca del trabajo", gym, verbs) && !ok("Quero un café", "Quiero un café", verbs) &&
     !ok("Ella pedió la cuenta", "Ella pidió la cuenta", verbs) && !ok("Ellos dormieron bien", "Ellos durmieron bien", verbs) &&
     !ok("Ayer llegé tarde", "Ayer llegué tarde", verbs) && !ok("Él leió el libro", "Él leyó el libro", verbs) &&
     !ok("Ayer empezé a trabajar", "Ayer empecé a trabajar", verbs) && !ok("No conoco el centro", "No conozco el centro", verbs) &&
     !ok("Salo a las ocho", "Salgo a las ocho", verbs) && !ok("Ayer pusa la computadora en la sala", put, verbs) &&
     !ok("setenta", "sesenta", verbs) && !ok("Ella no pude venir", "Ella no puede venir", verbs));
  // Les pronoms (owner, 2026-12-15): the pronouns are exact and in order, a
  // slip elsewhere is still close enough, and other lessons are marked as before.
  const inFr = { pronouns: "fr" }, inEn = { pronouns: "en" };
  ck("a wrong pronoun is wrong on a pronoun lesson's card",
     !ok("Je les connais bien", "Je la connais bien", inFr) && !ok("Je vais en penser", "Je vais y penser", inFr) &&
     !ok("Il m'a montré hier", "Il me l'a montré hier", inFr) && !ok("Je tiens à lui", "Je tiens à elle", inFr) &&
     !ok("Je lui le ai envoyé", "Je le lui ai envoyé", inFr) && !ok("Je adore ca le", "J'adore ça", inFr));
  ck("but still forgiven on any other card", ok("Je les connais bien", "Je la connais bien"));
  ck("a slip in another word, or a missing apostrophe, is still close enough",
     ok("Je la conais bien", "Je la connais bien", inFr) && ok("Je lai apelé hier", "Je l'ai appelé hier", inFr) &&
     ok("Hier je l'ai appelé", "Je l'ai appelé hier", inFr) && ok("J’adore ca", "J'adore ça", inFr));
  ck("typed in English too: him is not her", !ok("I know him well", "I know her well", inEn) && ok("I know her wel", "I know her well", inEn) &&
     ok("Ill lend it to you latr", "I'll lend it to you later (the book, tu, future tense)", inEn));
  // La négation (owner, 2026-12-17): its French is marked exactly, as a
  // drill is, so a wrong negative word, order or article is wrong, and only
  // accents, capitals and punctuation are forgiven.
  {
    const { FRENCH } = await import("../../src/data/lessons/byCourse.js").then((m) => ({ FRENCH: m.catalogueFor("fr") }));
    const negCard = { source: lessonSource("negation", lessonCardKey("Il ne m'écoute plus")) };
    const pronCard = { source: lessonSource("pronoms", lessonCardKey(FRENCH_LESSONS.find((l) => l.id === "pronoms").cards[0][0])) };
    ck("La négation asks for exact French; Les pronoms doesn't", FRENCH.exactFrench(negCard) === true && FRENCH.exactFrench(pronCard) === false);
    const ex = { exact: true, articles: "fr", pronouns: "fr" };
    ck("so the usual tolerance's slips through are wrong there",
       !ok("Il ne m'écoute pas", "Il ne m'écoute plus", ex) && !ok("Je n'ai vu rien", "Je n'ai rien vu", ex) &&
       !ok("Ils n'ont jamais eu des enfants", "Ils n'ont jamais eu d'enfants", ex) && !ok("Je n'ai aucun idée", "Je n'ai aucune idée", ex) &&
       ok("Il ne m'écoute pas", "Il ne m'écoute plus"));
    ck("but accents, capitals and punctuation are still forgiven", ok("je ne vais jamais au cinema.", "Je ne vais jamais au cinéma", ex));
    ck("the app marks French typed on such a lesson exactly", /drill \|\| \(!spanish && card\.shownDir === "en" && exactFrench\(card\)\)/.test(readFileSync(new URL("../../src/FlashcardApp.jsx", import.meta.url), "utf8")));
  }
  // The owner, 2026-11-29: "any card that asks for american should accept
  // either spanish translation".
  const { withSameWords } = await import("../../src/lib/spanishSameWords.js");
  const same = (typed, answer, opts) => matchAnswer(typed, answer, withSameWords([answer]), opts);
  ck("estadounidense and americano answer for each other, typing Spanish",
     same("tu eres estadounidense", "Tú eres americano", verbs).match === true &&
     same("¿Vos sos estadounidense?", "¿Vos sos americano?", verbs).match === true &&
     same("americano", "estadounidense", { ...verbs, articles: "es" }).match === true &&
     same("americana", "estadounidense", { ...verbs, articles: "es" }).match === true &&
     same("Jessica y James son americanos", "Jessica y James son estadounidenses", verbs).match === true &&
     same("Soy americano, de Chicago", "Soy estadounidense, de Chicago", verbs).match === true);
  ck("but another nationality is still wrong: mexicano for americano or estadounidense",
     same("Tú eres mexicano", "Tú eres americano", verbs).match === false &&
     same("mexicano", "estadounidense", { ...verbs, articles: "es" }).match === false);
  ck("a misspelling of either is still close enough, and the other gender is right",
     same("Tú eres amercano", "Tú eres americano", verbs).close === true &&
     same("estadunidense", "estadounidense", { ...verbs, articles: "es" }).close === true &&
     same("Tú eres americana", "Tú eres americano", verbs).match === true);
  ck("no other word is touched",
     withSameWords(["Soy de Sudamérica", "latinoamericano", "Lucía es mexicana"]).length === 0 &&
     JSON.stringify(withSameWords(["estadounidense"])) === '["americano","americana"]');
  // The owner, 2026-11-30, typed "un carro" on the "un auto" card.
  ck("auto and carro answer for each other, typing Spanish",
     same("un carro", "un auto", { ...verbs, articles: "es" }).match === true &&
     same("un auto", "un carro", { ...verbs, articles: "es" }).match === true &&
     same("Voy al trabajo en auto", "Voy al trabajo en carro", verbs).match === true &&
     same("los carros", "los autos", { ...verbs, articles: "es" }).match === true &&
     same("un camión", "un auto", { ...verbs, articles: "es" }).match === false &&
     withSameWords(["el autobús", "automático"]).length === 0);
  ck("se, not on the list, is never asked for as sé", ok("Mi esposa se lama Linda", "Mi esposa se llama Linda", verbs));
  // Code check 2026-11-07, no. 12: the tutor's grammar cards are marked exactly.
  ck("a tutor grammar card is marked exactly: bien qu'il pleut is not bien qu'il pleuve",
     matchAnswer("bien qu'il pleut", "bien qu'il pleuve", [], { exact: true }).match === false &&
     ok("bien qu'il pleuve", "bien qu'il pleuve", { exact: true }) &&
     /card\.source === "tutor-chat"/.test(app));
  // No. 13: à is not the English "a".
  ck("à la maison is not right as maison, nor à droite as droite",
     !ok("maison", "à la maison") && matchAnswer("droite", "à droite").close === true &&
     matchAnswer("à droite", "à droite").close !== true && ok("a droite", "à droite"));
  ck("but a cat is still a cat", ok("cat", "a cat", { articles: "en" }) && ok("cat", "a cat"));
  // No. 14: a number without its hyphen.
  ck("forty five is forty-five, forty four still is not",
     ok("The coffee is forty five pesos", "The coffee is forty-five pesos", en) && !ok("The coffee is forty four pesos", "The coffee is forty-five pesos", en) &&
     ok("The coffee is forty-five pesos", "The coffee is forty-five pesos", en));
  // No. 15: l' may be left off like le and la.
  ck("IA for l'IA, eau pétillante for l'eau pétillante, and the wrong gender still refused",
     ok("IA", "l'IA (l'intelligence artificielle)") && matchAnswer("eau pétillante", "l'eau pétillante").close !== true &&
     ok("eau pétillante", "l'eau pétillante") && ok("l'eau", "l'eau") && matchAnswer("abord", "d'abord").close === true);
  ck("a Spanish article is no French article: colline is right for une colline, not for una colline",
     ok("colline", "une colline") && !ok("colline", "una colline"));
  // No. 18: a figure for an English number word.
  ck("a figure counts for the number word: 3 for three, 7th for seventh, 2nd floor for second floor",
     ok("I have 3 brothers", "I have three brothers", en) && ok("the 7th", "the seventh", en) && ok("on the 2nd floor", "on the second floor", en) &&
     !ok("I have 4 brothers", "I have three brothers", en) && !ok("8th", "seventh", en));
  // No. 19: a missing ñ on a word whose accent counts.
  ck("el bano is right for el baño, bañó is still a tense mistake, enseño for enseñó too",
     ok("Voy al bano", "Voy al baño", es) && ok("Le ensenó la foto", "Le enseñó la foto", es) &&
     matchAnswer("Le enseño la foto", "Le enseñó la foto", [], es).wrongAccent === true &&
     matchAnswer("Voy al bañó", "Voy al baño", [], es).wrongAccent === true && ok("Llamame manana", "Llámame mañana", es));
}

// A Spanish card's row is found by its front (es_user_cards is unique on
// user and front, as user_cards is), so two Spanish lessons with one front
// would write over each other's row.
console.log("\n  Spanish lessons — no front in two of them");
{
  const seen = new Map();
  const twice = [];
  for (const lesson of SPANISH.LESSONS) {
    for (const [front] of lesson.cards) {
      if (seen.has(front) && seen.get(front) !== lesson.id) twice.push(`${front} (${seen.get(front)}, ${lesson.id})`);
      seen.set(front, lesson.id);
    }
  }
  ck("every Spanish front belongs to one lesson", twice.length === 0, twice.join(" | "));
  // Words and phrases only (owner, 2026-10-25: "the flashcards module for the
  // spanish section should be all words and phrases, no grammar"); the
  // grammar is on the Exercises page.
  const grammar = SPANISH.LESSONS.flatMap((l) => l.cards.filter(([, , c]) => c === "G").map(([f]) => `${l.id}: ${f}`));
  ck("no Spanish lesson has a grammar card", grammar.length === 0, grammar.slice(0, 5).join(" | "));
  // The verb tables' irregular forms live on in phrases, and marking holds
  // them exact; a phrase made for one that has none of them is no use.
  const { IRREGULAR_FORMS } = await import("../../src/data/lessons/es/irregularForms.js");
  const words = (f) => f.toLowerCase().normalize("NFC").split(/[\s¿?¡!.,]+/);
  const bare = SPANISH.LESSONS.flatMap((l) => l.cards
    .filter(([f, , , s]) => s === "verbforms" && !words(f).some((w) => IRREGULAR_FORMS.has(w)))
    .map(([f]) => `${l.id}: ${f}`));
  ck("every verb-form phrase holds an irregular form", bare.length === 0, bare.join(" | "));
  // And on every Spanish front, not only the verb-form phrases, an irregular
  // form is on the list (code check 2026-11-07, no. 2: pudo, cuesta, sigue
  // and others were missing, so "El café cuestan…" passed). Checked against
  // the irregular forms below, of the verbs the lessons use. A form with a
  // pronoun joined on (dime, dímelo, hazme, diviértete) is skipped and kept
  // off the list, as the check's final review said.
  const KNOWN_IRREGULAR = (
    "pudo pude pudiste pudimos pudieron tenga tengas tengan cuesta cuestan duele duelen " +
    "estuve estuviste estuvo estuvimos estuvieron sigue siguen sigues siga sigas sigan " +
    "ha han has he hemos hay hubo mientas miente miento mienten pierdo pierde pierden pierdes " +
    "llueve llueva mide mido miden harías haría haríamos harían hará haré podría podrías " +
    "podríamos podrían podré podrá tendré tendrá tendría tendríamos diré dirá diría vendrá vendría " +
    "querrá querría sabré sabría saldría saldríamos saldrían siento siente sienten sintió " +
    "cierra cierro empieza empiezo empiezan juega juego juegan vuelvo vuelves vuelven " +
    "encuentro encuentra muestra piensa pienso piensan muero murió haga hagas hagan ponga " +
    "salga venga vengas diga digas digan sea sean vaya vayas vayan vayamos sepa dé den esté " +
    "estén tuviera pudiera hubiera dijera hiciera quisiera quisieras tuvo tuviste tuvieron " +
    "quisieron quisimos supimos supo trajo traje trajeron caigo cayó cayeron oiga traiga " +
    "sirve sirven pida pidan repito repiten consigo elijo elige recuerdo recuerda recuerdas " +
    "almuerzo almuerza despierto despierta despiertan pruebo prueba suena nieva huele " +
    "mueve muevo devuelvo devuelve comienza comienzo conduzco traduzco ofrezco parezco " +
    "conozca conozcas durmiendo pidiendo sintiendo leyendo oyendo trayendo diciendo viniendo"
  ).split(" ");
  const JOINED = new Set(["dime", "dímelo", "hazme", "diviértete"]);
  const { SPANISH_EXACT: EXACT_ES } = await import("../../src/data/lessons/es/exactWords.js");
  const missing = new Set();
  // After el, un, una, del or al the word is a noun, never a verb form: "en el
  // almuerzo" is lunch, not "I have lunch" (2026-11-16). La, los and las are
  // left out, since they also come before a verb as pronouns ("la conozco").
  const ARTICLE = new Set(["el", "un", "una", "unos", "unas", "del", "al"]);
  for (const lesson of SPANISH.LESSONS) for (const [f] of lesson.cards) {
    const ws = words(f);
    ws.forEach((w, i) => {
      if (ARTICLE.has(ws[i - 1])) return;
      if (!JOINED.has(w) && KNOWN_IRREGULAR.includes(w) && !EXACT_ES.has(w)) missing.add(`${w} (${lesson.id}: ${f})`);
    });
  }
  ck("every irregular form on a Spanish front is typed exactly", missing.size === 0, [...missing].join(" | "));
  ck("a form with a pronoun joined on stays off the list", [...JOINED].every((w) => !IRREGULAR_FORMS.has(w)));
}

// "Replace my existing deck" deleted the whole deck before adding the upload,
// and every answer with it: one tick wiped a student's history. Then it
// matched cards by their exact French and deleted those never answered. Since
// 2026-10-06 it works by class and deletes nothing: a card with none of its
// classes in the upload leaves study, marked "replaced", and comes back when a
// later Replace has its class again.
console.log("\n  replacing the deck works by class and never deletes a card");
{
  const row = (id, front, dates, extra = {}) => ({ id, front, dates, source: "cahier-upload", fsrs_state: 0, en_fsrs_state: 0, ...extra });
  const existing = [
    row(1, "une colline", ["2026-01-05"]),                                   // its class is in the upload
    row(2, "le vélo", ["2026-01-05", "2026-02-05"], { fsrs_state: 2 }),        // one of its classes is
    row(3, "chercher", ["2026-02-05"], { en_fsrs_state: 2 }),                 // answered, its class isn't
    row(4, "ouvrir", ["2026-02-05"]),                                        // never answered, its class isn't
    row(5, "parler → tu", [], { source: lessonSource("imperatif", "k"), fsrs_state: 2 }),
    row(6, "grimper", [], { source: "tutor-chat" }),
    row(7, "occupé", ["2026-02-05"], { source: "archived:cahier-upload", archived_reason: "removed" }),
    row(8, "fermer", ["2026-01-05"], { source: "archived:cahier-upload", archived_reason: "replaced" }),
    row(9, "partir", ["2026-03-05"], { source: "archived:cahier-upload", archived_reason: "replaced" }),
  ];
  const plan = planReplace(existing, ["2026-01-05"]);
  const out = plan.archive.map((r) => r.id).join(",");
  ck("a card with a class in the upload stays", !plan.archive.some((r) => r.id === 1 || r.id === 2));
  ck("a card never answered with none of its classes in the upload leaves study", out === "4", out);
  // An answered card stays in study whatever the classes say (2026-10-07):
  // the owner's "Le 28 et 29 septembre 2026" wasn't read as a date, and a
  // Replace took out "pas grand chose à dire", answered five times.
  ck("an answered card stays in study whatever the classes say, and is counted", plan.stay.map((r) => r.id).join(",") === "3",
     plan.stay.map((r) => r.id).join(","));
  const oneWay = [
    row(11, "a", ["2026-02-05"], { fsrs_state: 1 }),
    row(12, "b", ["2026-02-05"], { en_fsrs_state: 3 }),
    row(13, "c", ["2026-02-05"], { reps: 2 }),
    row(14, "d", ["2026-02-05"], { en_reps: 1 }),
    row(15, "e", ["2026-02-05"], { last_review: "2026-02-06T08:00:00Z" }),
    row(16, "f", ["2026-02-05"], { en_last_review: "2026-02-06T08:00:00Z" }),
    row(17, "g", ["2026-02-05"]),
  ];
  const ow = planReplace(oneWay, ["2026-01-05"]);
  ck("answered either way round, by any sign of an answer, counts", ow.stay.length === 6 && ow.archive.map((r) => r.id).join(",") === "17",
     JSON.stringify({ stay: ow.stay.map((r) => r.id), out: ow.archive.map((r) => r.id) }));
  ck("nothing is ever deleted", !("remove" in plan));
  ck("lesson and tutor cards are left alone", !plan.archive.some((r) => r.id === 5 || r.id === 6));
  // A card added with "Add to my cards" under a podcast passage (2026-10-09)
  // belongs to the student as a tutor card does: it has no class dates, so a
  // Replace would otherwise take it out unanswered, for good.
  const added = planReplace([
    row(21, "un cortège", [], { source: "podcast:3f2a9c4e-0000-4000-8000-000000000001" }),
    row(22, "grimper", [], { source: "tutor-chat" }),
    row(23, "ouvrir", []),
  ], ["2026-01-05"]);
  ck("a card added from a podcast passage is left alone, as a tutor card is, while a notes card with no class in the upload leaves",
     added.archive.map((r) => r.id).join(",") === "23", added.archive.map((r) => r.id).join(","));
  ck("a card a Replace took out comes back when its class is in the upload", plan.restore.map((r) => r.id).join(",") === "8",
     plan.restore.map((r) => r.id).join(","));
  ck("a card the student removed never does", !plan.restore.some((r) => r.id === 7));
  const blind = planReplace(existing, ["2026-01-05"], { reasons: false });
  ck("before migration_016, when the reason isn't known, nothing comes back", blind.restore.length === 0);

  // A card a Replace took out doesn't come back beside a card in study that
  // is the same card: a lesson card added meanwhile, or another copy it is
  // bringing back. The card in study gains its dates (2026-10-06).
  const twins = [
    row(1, "je vais bien", ["2026-01-05"], { source: "archived:cahier-upload", archived_reason: "replaced", fsrs_state: 2 }),
    row(2, "Je vais bien", [], { source: lessonSource("lecon1", "k") }),
    row(3, "une écharpe", ["2026-01-05"], { source: "archived:cahier-upload", archived_reason: "replaced" }),
    row(4, "Une écharpe", ["2026-01-05"], { source: "archived:cahier-upload", archived_reason: "replaced" }),
  ].map((r) => ({ ...r, back: { 1: "I'm fine", 2: "I'm fine", 3: "a scarf", 4: "a scarf" }[r.id] }));
  const t = planReplace(twins, ["2026-01-05"]);
  ck("a card whose word is in study on another card stays out, and that card is named to gain its dates",
     !t.restore.some((r) => r.id === 1) && t.kept.some((k) => k.row.id === 1 && k.into.id === 2), JSON.stringify(t.kept.map((k) => [k.row.id, k.into.id])));
  ck("of two copies a Replace took out, one comes back", t.restore.map((r) => r.id).join(",") === "3" && t.kept.some((k) => k.row.id === 4 && k.into.id === 3),
     JSON.stringify({ restore: t.restore.map((r) => r.id), kept: t.kept.map((k) => [k.row.id, k.into.id]) }));
}

// A lesson may reword a card. The reworded card must keep its row — and its
// FSRS history — rather than being retired as dropped and re-inserted as New.
console.log("\n  reconcileLessons — a reworded lesson card keeps its row");
{
  const LESSON = { id: "test", cards: [["finir (impératif) → tu", "finis", "G", "forms", "finir → tu"]] };
  const key = lessonCardKey("finir → tu");
  const row = (f, row_id) => ({ f, b: "finis", row_id, source: lessonSource("test", key) });

  const r = reconcileLessons([LESSON], [row("finir → tu", 5)]);
  ck("a renamed card is not retired", r.stale.length === 0, r.stale.join(","));
  ck("a renamed card is not re-inserted", r.missing.length === 0, r.missing.map((c) => c.front).join(", "));
  ck("the stored front is rewritten to the new wording",
     r.retext.length === 1 && r.retext[0].row_id === 5 && r.retext[0].front === "finir (impératif) → tu",
     JSON.stringify(r.retext));

  const mine = reconcileLessons([LESSON], [row("finir → tu (my note)", 5)]);
  ck("a front the user edited is not overwritten by the rename", mine.retext.length === 0, JSON.stringify(mine.retext));

  const done = reconcileLessons([LESSON], [row("finir (impératif) → tu", 5)]);
  ck("once renamed, nothing more is written",
     !done.retext.length && !done.missing.length && !done.stale.length, JSON.stringify(done));
}

// A lesson may correct the English a card shows (code check 2026-11-07, no.
// 11: "¿Qué tienen sobre México?" showed no "(ustedes)"). The students' copies
// take the new English on the same row, so their schedule, answers and
// accepted answers stay with it.
console.log("\n  reconcileLessons — a corrected English side reaches existing copies");
{
  const es3 = SPANISH.LESSONS.find((l) => l.id === "leccion3");
  const card = es3.cards.find(([f]) => f === "¿Qué tienen sobre México?");
  // Owner, 2026-11-29: "what do you mean what do you have". The shown English
  // (the first answer) says "(all)" and gives a setting.
  ck("the card's first English says who you is and gives a setting", /^What do you \(all\) have about Mexico\? \(e\.g\. books, at a bookstore\) \//.test(card[1]), card[1]);
  const key = lessonCardKey(card[0]);
  const row = (b, extra = {}) => ({ f: card[0], b, row_id: 9, source: lessonSource("leccion3", key), fsrs_state: 2, en_fsrs_state: 2, ...extra });
  const LESSON = { id: "leccion3", cards: [card] };
  // The sixth element may list every English the card has had.
  for (const old of [].concat(card[5])) {
    const r = reconcileLessons([LESSON], [row(old)]);
    ck(`a copy with the old English is rewritten on its own row (${old.slice(0, 30)}…)`,
       r.retext.length === 1 && r.retext[0].row_id === 9 && r.retext[0].back === card[1] && r.retext[0].front === card[0] &&
       !r.missing.length && !r.stale.length && !r.archive.length, JSON.stringify(r));
  }
  ck("a copy the student edited is left alone", reconcileLessons([LESSON], [row("What have you got on Mexico?")]).retext.length === 0);
  ck("once rewritten, nothing more is written", reconcileLessons([LESSON], [row(card[1])]).retext.length === 0);

  // French, 2026-12-01 (owner approved the 15 cards): "un avocat" shows its two
  // meanings on numbered lines. A copy with the slash English takes the new
  // English on its own row, so its schedule and answers stay with it.
  const fr17 = FRENCH_LESSONS.find((l) => l.id === "lecon17");
  const avocat = fr17.cards.find(([f]) => f === "un avocat");
  ck("un avocat has two numbered meanings and keeps its old English", avocat[1] === "an avocado // a lawyer" && avocat[5] === "an avocado / a lawyer", JSON.stringify(avocat));
  const frRow = { f: "un avocat", b: "an avocado / a lawyer", row_id: 12, source: lessonSource("lecon17", lessonCardKey("un avocat")), fsrs_state: 2, en_fsrs_state: 2 };
  const fr = reconcileLessons([{ id: "lecon17", cards: [avocat] }], [frRow]);
  ck("French: a copy with the slash English is rewritten on its own row, nothing archived or dealt again",
     fr.retext.length === 1 && fr.retext[0].row_id === 12 && fr.retext[0].back === "an avocado // a lawyer" && fr.retext[0].front === "un avocat" &&
     !fr.missing.length && !fr.stale.length && !fr.archive.length, JSON.stringify(fr));
}

// From feedback: grammar drills filed as vocab, and prompts that give the
// answer away or end in a stray full stop.
console.log("\n  card text — what the prompt may not show");
{
  ck("pp drills are grammar", classifyCard({ f: "pp de devoir : dû", b: "past participle of devoir: had to / owed", cat: "gram" }) === "grammar");
  ck("an English prompt drops a note naming the French form",
     cleanEnglishPrompt("to re-elect (past participle: réélu)") === "to re-elect");
  ck("a bare part-of-speech note stays",
     cleanEnglishPrompt("interested (past participle)") === "interested (past participle)");
  ck("other disambiguators stay",
     cleanEnglishPrompt("a range, a line (of products)") === "a range, a line (of products)");
  ck("a sentence-final full stop is dropped", dropFinalPeriod("Ne me dis pas ça.") === "Ne me dis pas ça");
  ck("so is one before a slash", dropFinalPeriod("Je pense à mon projet. / J'y pense.") === "Je pense à mon projet / J'y pense");
  ck("an ellipsis is not a full stop", dropFinalPeriod("c'est pour ça que...") === "c'est pour ça que...");
  ck("nor is etc.", dropFinalPeriod("tout etc.") === "tout etc.");
  ck("? and ! are untouched", dropFinalPeriod("Tu viens ?") === "Tu viens ?");
}

// Owner, 2026-10-25, on Spanish cards: "one version of the correct
// translation is fine". The card shows one; marking reads the card itself.
console.log("\n  firstAnswer — a Spanish card shows one answer of its list");
{
  ck("the first of a list",
     firstAnswer("Sí, somos de Nueva York / Somos de Nueva York / Nosotros somos de Nueva York") === "Sí, somos de Nueva York");
  ck("a single answer is unchanged", firstAnswer("they (women only)") === "they (women only)");
  ck("a note for the whole card stays",
     firstAnswer("What's your name? / What are you called? (tú)") === "What's your name? (tú)");
  ck("a note naming who the last answer's you is goes",
     firstAnswer("They are teachers / They're teachers / You are teachers (ustedes)") === "They are teachers");
  ck("so does one for the last answer's your",
     firstAnswer("his book / her book / your book (usted, ustedes)") === "his book");
  ck("and a usage note", firstAnswer("on the second floor / on the third floor (US)") === "on the second floor");
  ck("a note the first answer already says goes",
     firstAnswer("It went well for me / I did well / It went well (for me)") === "It went well for me");
  ck("a slash with no spaces is not a list", firstAnswer("ser (presente) → él/ella") === "ser (presente) → él/ella");
}

// Owner, 2026-11-30: every meaning a card accepts is shown, each on its own
// numbered line; wordings of one meaning stay one line.
console.log("\n  meanings — a card shows every meaning, one per numbered line");
{
  ck("two meanings, two numbered lines", firstAnswer("a room // a quarter") === "(1) a room\n(2) a quarter", firstAnswer("a room // a quarter"));
  ck("each meaning shows its first wording, and its own note",
     firstAnswer("They are teachers / They're teachers // You are teachers (ustedes)") === "(1) They are teachers\n(2) You are teachers (ustedes)");
  ck("a whole-meaning note stays on its line",
     firstAnswer("Do you have books? / Do you guys have books? (ustedes) // Do they have books?") === "(1) Do you have books? (ustedes)\n(2) Do they have books?");
  ck("read aloud without numbers", spokenAnswer("un cuarto // una habitación") === "un cuarto, una habitación");
  ck("a meaning is added once", withMeaning("a room", "a quarter") === "a room // a quarter");
  ck("one the card has is not added again", withMeaning("a room // a quarter", "a quarter") === "a room // a quarter");
  ck("nor one it has as a wording", withMeaning("a room / a bedroom", "a bedroom") === "a room / a bedroom");
  const they = SPANISH.LESSONS.flatMap((l) => l.cards).find((c) => c[0] === "Son profesores");
  // "They" or "you all" is one meaning read two ways: every reading is
  // accepted, one is shown (owner, 2026-12-01).
  ck("Son profesores shows one answer", firstAnswer(they[1]) === "They are teachers", firstAnswer(they[1]));
  ck("Son profesores still accepts you all", they[1].split("/").map((p) => p.trim()).includes("You are teachers (ustedes)"), they[1]);
  const numberedTheyCards = SPANISH.LESSONS.flatMap((l) => l.cards).filter((c) => / \/\/ /.test(c[1]) && /ustedes|you all|you guys/i.test(c[1]));
  ck("no lesson card puts they and you all on numbered lines", numberedTheyCards.length === 0, numberedTheyCards.map((c) => c[0]).join(", "));

  // French, 2026-12-01 (French–Spanish parity): the same numbered lines, but
  // a French card shows every wording of each meaning, as it always has.
  ck("French: two meanings, two numbered lines", numberedMeanings("an avocado // a lawyer") === "(1) an avocado\n(2) a lawyer", numberedMeanings("an avocado // a lawyer"));
  ck("French: each meaning keeps all its wordings",
     numberedMeanings("a starter / a first course // an entrance / an entry") === "(1) a starter / a first course\n(2) an entrance / an entry");
  ck("French: a card with one meaning is shown as before",
     numberedMeanings("the woman / the wife") === "the woman / the wife" && numberedMeanings("ser → él/ella") === "ser → él/ella" && numberedMeanings("") === "");
  const app = readFileSync(new URL("../../src/FlashcardApp.jsx", import.meta.url), "utf8");
  ck("French cards are shown through numberedMeanings on the card and the lesson test",
     /const oneAnswer = spanish \? firstAnswer : numberedMeanings;/.test(app));
  const frNumbered = FRENCH_LESSONS.flatMap((l) => l.cards).filter((c) => / \/\/ /.test(c[1]));
  ck("French lesson cards with numbered meanings keep their old English as the sixth element, so students' copies change",
     frNumbered.every((c) => c[5] && [].concat(c[5]).some((b) => !/ \/\/ /.test(b))), frNumbered.filter((c) => !c[5]).map((c) => c[0]).join(", "));
  ck("and never for they or you all", frNumbered.every((c) => !/\b(they|you all|you guys)\b/i.test(c[1])), frNumbered.map((c) => c[0]).join(", "));
}

console.log("\n  archive — out of circulation, recoverable");
{
  ck("an archived source keeps where the card came from", archivedSource("cahier-upload") === "archived:cahier-upload");
  ck("archiving twice changes nothing", archivedSource(archivedSource("tutor-chat")) === "archived:tutor-chat");
  ck("an archived row is recognised", isArchived({ source: "archived:cahier-upload" }));
  ck("ordinary rows are not", !isArchived({ source: "cahier-upload" }) && !isArchived({ source: null }) && !isArchived({}));
}

// ── Cahier parser: a card must be answerable by typing ─────────────────────
// The owner's rule (2026-09-24): no grammar-rule cards, no pronunciation
// cards; the grammar that stays is the conjugation drill. api/parse-cahier.js
// enforces it after the model (keepAnswerable) and no longer keeps a
// conjugation table beside its drills (expandConjugations). Every upload path
// runs both. Self-contained — its own import — so it moves or goes as one block.
{
  const { keepAnswerable, expandConjugations } = await import("../../api/parse-cahier.js");
  const G = (front, back, extra = {}) => ({ front, back, category: "G", dates: ["2026-09-24"], ...extra });
  const outcome = (card) => {
    const out = keepAnswerable([card]);
    return out.length === 0 ? "dropped" : out[0].category;
  };

  console.log("\n  cahier parser — a rule or a sound note is not a card");
  for (const [front, back] of [
    ["Pronoms toniques", "moi, toi, lui/elle…"],
    ["qui = sujet / que = COD", "qui = subject / que = direct object"],
    ["moins + adj / moins de + nom", "less + adjective / less + noun"],
    ["du riz {ri}", "riz: silent z"],
    ["vivre : je vis, tu vis, il vit, nous vivons, vous vivez, ils vivent", "to live (present tense)"],
    ["relatif → adverbe", "relativement"],
    // Starts and ends with accented letters: \b missed both edges until
    // GRAMMAR_TERM used \p{L} lookarounds.
    ["passé composé avec être", "passé composé with être"],
  ]) {
    const got = outcome(G(front, back));
    ck(`"${front}" → dropped`, got === "dropped", got === "dropped" ? "" : `kept as ${got}`);
  }

  console.log("\n  cahier parser — a conjugation drill stays grammar");
  for (const [front, back] of [
    ["vivre → je", "je vis"],
    ["aller (subj) → que je", "que j'aille"],
    ["devoir → pp", "dû"],
    ["devoir → participe passé", "dû"],
    ["vivre (présent) → je", "je vis"],
  ]) {
    const got = outcome(G(front, back));
    ck(`"${front}" → G`, got === "G", got === "G" ? "" : `got ${got}`);
  }

  console.log("\n  cahier parser — a real word under the grammar heading is an ordinary card");
  for (const [front, back] of [
    ["mon copain", "my boyfriend"],
    ["du riz", "rice"],
    ["le seul projet que j'ai vu", "the only project I saw"],
  ]) {
    const got = outcome(G(front, back));
    ck(`"${front}" → V`, got === "V", got === "V" ? "" : `got ${got}`);
  }
  {
    const card = G("mon copain", "my boyfriend");
    keepAnswerable([card]);
    ck("re-tagging copies the card rather than editing the caller's", card.category === "G");
    const v = { front: "je viens de + infinitif", back: "I have just + infinitive", category: "V", dates: [] };
    const out = keepAnswerable([v]);
    ck("a V card is left alone, even one shaped like a rule", out.length === 1 && out[0] === v, JSON.stringify(out));
    const table = G("être : je suis, tu es, il est", "to be", {
      conjugation: true, infinitive: "être", tense: "présent", forms: ["je suis", "tu es", "il est", null, null, null],
    });
    ck("a table still waiting to be expanded is passed through for the commit",
       keepAnswerable([table])[0] === table);
  }

  console.log("\n  cahier parser — a table becomes its drills, and only its drills");
  {
    const table = G("vivre : je vis, tu vis, il vit, nous vivons, vous vivez, ils vivent", "to live (present tense)", {
      conjugation: true, infinitive: "vivre", tense: "présent",
      forms: ["je vis", "tu vis", "il vit", "nous vivons", "vous vivez", "ils vivent"],
    });
    const word = { front: "une colline", back: "a hill", category: "V", dates: ["2026-09-24"] };
    const { expanded, drillsGenerated } = expandConjugations([table, word]);
    const fronts = expanded.map((c) => c.front);
    ck("one drill per form", drillsGenerated === 6 && fronts.includes("vivre (présent) → nous"), JSON.stringify(fronts));
    ck("the table card itself is not kept — its front lists every answer",
       !fronts.includes(table.front), JSON.stringify(fronts));
    ck("each drill asks for one form, with its pronoun",
       expanded.find((c) => c.front === "vivre (présent) → il/elle")?.back === "il vit");
    ck("ordinary cards pass through", expanded.some((c) => c.front === "une colline" && c.back === "a hill" && c.category === "V"));
    ck("and every drill survives the answerable check as grammar",
       keepAnswerable(expanded).filter((c) => c.category === "G").length === 6);

    const partial = G("aller : je vais, tu vas, il va", "to go", {
      conjugation: true, infinitive: "aller", tense: "présent", forms: ["je vais", "tu vas", "il va", null, null, null],
    });
    const p = expandConjugations([partial]);
    ck("a table with gaps gives drills for the forms it has, and no table card",
       p.drillsGenerated === 3 && p.expanded.length === 3 && !p.expanded.some((c) => c.front === partial.front),
       JSON.stringify(p.expanded.map((c) => c.front)));

    const noVerb = G("vivre : je vis, tu vis, il vit", "to live", {
      conjugation: true, infinitive: null, tense: "présent", forms: ["je vis", "tu vis", "il vit"],
    });
    const nv = expandConjugations([noVerb]);
    ck("a table that yields no drills is kept for the answerable check to judge",
       nv.drillsGenerated === 0 && nv.expanded.length === 1 && !("conjugation" in nv.expanded[0]),
       JSON.stringify(nv.expanded));
    ck("which drops it", keepAnswerable(nv.expanded).length === 0, JSON.stringify(keepAnswerable(nv.expanded)));
  }
}

// ── Cahier parser: one card per thing to learn, inside one reading ──────────
// The deck holds one card per front, and a save holding two is refused whole.
// On 2026-09-25 "pas aussi … que" ("not as … as"), taught in three classes,
// became three identical cards and the upload lost the 499 cards saved
// alongside them. Since 2026-10-06 the merge inside one reading is the rule
// every card-writer uses (src/lib/sameCard.js); what it can't settle is put
// to Claude by the matcher, and only a "different" answer makes a label
// (src/lib/cardMatch.js, tested with a stand-in Claude in the repeats suite).
{
  const { mergeRepeats } = await import("../../api/parse-cahier.js");
  const { matchNewCards, plannedWrites } = await import("../../src/lib/cardMatch.js");
  const V = (front, back, date) => ({ front, back, category: "V", dates: [date] });

  console.log("\n  cahier parser — one card per thing to learn");
  const same = mergeRepeats([
    V("pas aussi … que", "not as … as", "2026-02-11"),
    V("pas aussi … que", "not as … as", "2026-03-02"),
    V("pas aussi … que", "not as … as", "2026-03-20"),
  ]);
  ck("a word taught in three classes, glossed only in small words, is one card with all three dates",
     same.length === 1 && same[0].front === "pas aussi … que" && same[0].dates.length === 3, JSON.stringify(same));

  const spelt = mergeRepeats([V("soulagé (adj)", "relieved", "2026-01-05"), V("Soulagé", "relieved", "2026-02-05"), V("Je pars.", "I'm leaving", "2026-01-05"), V("je pars", "I'm leaving", "2026-02-05")]);
  ck("the same word spelt two ways in two classes is one card, the first spelling kept",
     spelt.length === 2 && spelt[0].front === "soulagé (adj)" && spelt[0].dates.length === 2 && spelt[1].front === "Je pars.", JSON.stringify(spelt.map((c) => c.front)));

  const assis = mergeRepeats([V("être assis", "to be seated", "2026-01-05"), V("être assis", "to be sitting", "2026-02-05")]);
  ck("the same word with English worded differently is not split into labelled cards by the merge", assis.every((c) => c.front === "être assis"),
     JSON.stringify(assis.map((c) => c.front)));
  const asked = [];
  const sameAnswer = await matchNewCards({ incoming: assis, deck: [], ask: async (pairs) => { asked.push(...pairs); return pairs.map(() => "same"); } });
  const one = plannedWrites(sameAnswer.decisions);
  ck("Claude is asked, and \"same\" makes one card with both dates", asked.length === 1 && one.inserts.length === 1 && one.inserts[0].dates.length === 2,
     JSON.stringify(one.inserts));

  const senses = [V("voler", "to steal", "2026-01-05"), V("voler", "to fly", "2026-02-05")];
  // French classes, 2026-12-01 (French–Spanish parity): two meanings of one
  // word in a reading are one card with both, on numbered lines.
  const frNew = plannedWrites((await matchNewCards({ incoming: senses, deck: [], ask: async (pairs) => pairs.map(() => "different") })).decisions);
  ck("French: \"different\" in one reading makes one card with both meanings, never two with one front",
     frNew.inserts.length === 1 && frNew.inserts[0].front === "voler" && frNew.inserts[0].back === "to steal // to fly" && frNew.inserts[0].dates.length === 2,
     JSON.stringify(frNew.inserts));
  const avocat = { id: 9, front: "un avocat", back: "an avocado", category: "V", dates: ["2026-11-01"], source: "cahier-upload" };
  const frWrites = plannedWrites((await matchNewCards({ incoming: [V("un avocat", "a lawyer", "2026-11-20")], deck: [avocat], ask: async (pairs) => pairs.map(() => "different") })).decisions);
  ck("French: a class's other meaning joins the card the student has, and gives it the class's date; no labelled card",
     frWrites.inserts.length === 0 && frWrites.meanings.length === 1 && frWrites.meanings[0].id === 9 &&
     frWrites.meanings[0].back === "an avocado // a lawyer" && frWrites.updates[0]?.dates.includes("2026-11-20"),
     JSON.stringify(frWrites));
  const frSame = plannedWrites((await matchNewCards({ incoming: [V("un avocat", "an avocado", "2026-11-20")], deck: [avocat], ask: async (pairs) => pairs.map(() => "same") })).decisions);
  ck("French: the same meaning again only adds the date", frSame.meanings.length === 0 && frSame.inserts.length === 0 && frSame.updates[0]?.dates.includes("2026-11-20"),
     JSON.stringify(frSame));
  // The podcasts' "Add to my cards" adds new cards only, and keeps labels.
  const apart = plannedWrites((await matchNewCards({ incoming: senses, deck: [], ask: async (pairs) => pairs.map(() => "different"), labelSenses: true })).decisions);
  ck("labelSenses (podcasts): \"different\" makes two cards, and never two with one front", apart.inserts.map((c) => c.front).join(" | ") === "voler | voler (to fly)",
     apart.inserts.map((c) => c.front).join(" | "));
  const podcasts = readFileSync(new URL("../../api/_lib/podcasts.js", import.meta.url), "utf8");
  ck("the podcasts' add asks for labelSenses", /matchNewCards\(\{[^}]*labelSenses: true/.test(podcasts));

  // Spanish, owner 2026-11-30: a class's other meaning joins the card.
  const cuarto = { id: 7, front: "un cuarto", back: "a room", category: "V", dates: ["2026-11-01"], source: "cahier-upload" };
  const esMatch = await matchNewCards({ incoming: [V("un cuarto", "a quarter", "2026-11-20")], deck: [cuarto], ask: async (pairs) => pairs.map(() => "different"), language: "es" });
  const esWrites = plannedWrites(esMatch.decisions);
  ck("Spanish: a different meaning joins the card, no labelled card",
     esWrites.inserts.length === 0 && esWrites.meanings.length === 1 && esWrites.meanings[0].back === "a room // a quarter" && esWrites.updates[0]?.dates.includes("2026-11-20"),
     JSON.stringify(esWrites));
  const esNew = plannedWrites((await matchNewCards({ incoming: [V("un cuarto", "a room", "2026-01-05"), V("un cuarto", "a quarter", "2026-02-05")], deck: [], ask: async (pairs) => pairs.map(() => "different"), language: "es" })).decisions);
  ck("Spanish: two meanings in one reading make one card", esNew.inserts.length === 1 && esNew.inserts[0].back === "a room // a quarter", JSON.stringify(esNew.inserts));

  const failed = await matchNewCards({ incoming: senses, deck: [], ask: async () => { throw new Error("down"); } });
  ck("no answer: the card waits rather than being added on a guess", failed.decisions.filter((d) => d.action === "wait").length === 1,
     JSON.stringify(failed.decisions.map((d) => d.action)));
}

// ── Which lessons come up on Cards ─────────────────────────────────────────
// The owner's rules (2026-10-04): a lesson the student has answered cards in
// is on until they say otherwise, one they haven't started is off, and My
// cahier is every card that isn't a lesson's.
{
  console.log("\n  lesson switches and My cahier");
  const ids = ["imperatif", "adverbes"];
  const card = (source, extra = {}) => ({ cat: "vocab", f: "x", b: "y", source, fsrs_state: 0, en_fsrs_state: 0, ...extra });
  const answeredEnOnly = card("lesson:imperatif#k1", { en_fsrs_state: 2 });
  const untouched = card("lesson:adverbes#k2");
  const own = card("cahier-upload");
  const tutor = card("tutor-chat");
  const cards = [answeredEnOnly, untouched, own, tutor];
  const started = startedLessons(cards);

  ck("a lesson answered only English side up counts as started", started.has("imperatif") && !started.has("adverbes"),
     JSON.stringify([...started]));
  const byDefault = lessonsInCards(ids, started, {});
  ck("without a choice, a started lesson is on and an untouched one is off",
     byDefault.has("imperatif") && !byDefault.has("adverbes"), JSON.stringify([...byDefault]));
  const chosen = lessonsInCards(ids, started, { imperatif: false, adverbes: true });
  ck("the student's choice overrides that, either way", !chosen.has("imperatif") && chosen.has("adverbes"),
     JSON.stringify([...chosen]));
  const catalogue = FRENCH_LESSONS.map((l) => l.id);
  const fresh = lessonsInCards(catalogue, new Set(), {});
  ck("without a choice, the five basic lessons are on and L'impératif and the adverbs are off",
     ["lecon1", "lecon2", "lecon3", "lecon4", "lecon5"].every((id) => fresh.has(id)) &&
     !fresh.has("imperatif") && !fresh.has("adverbes"), JSON.stringify([...fresh]));
  ck("a basic lesson switched off by hand stays off", !lessonsInCards(catalogue, new Set(), { lecon1: false }).has("lecon1"));
  const spanishFresh = lessonsInCards(SPANISH.LESSONS.map((l) => l.id), new Set(), {});
  ck("in Spanish, Lessons 1 to 6 are on without a choice and the later ones off",
     SPANISH.LESSONS.every((l) => spanishFresh.has(l.id) === /^leccion[1-6]$/.test(l.id)), JSON.stringify([...spanishFresh]));

  const all = { scope: "all", lessonsOn: byDefault, lessonIds: ids };
  const cahier = { scope: "cahier", lessonsOn: byDefault, lessonIds: ids };
  ck("Everything deals the student's own cards and the lessons switched on",
     onCards(own, all) && onCards(tutor, all) && onCards(answeredEnOnly, all) && !onCards(untouched, all));
  ck("My cahier deals no lesson card, and does deal words added from the tutor",
     onCards(own, cahier) && onCards(tutor, cahier) && !onCards(answeredEnOnly, cahier) && !onCards(untouched, cahier));
  ck("a card from a lesson no longer in the catalogue is dealt as before",
     onCards(card("lesson:retired#k3"), { ...all, lessonsOn: new Set() }));

  ck("the whole deck and a lesson keep the set keys they had, so kept sets come back",
     setKeyOf("all", "all", "all") === "all|all" && setKeyOf("grammar", "all", "all") === "grammar|all" &&
     setKeyOf("all", "imperatif", "cahier") === "all|imperatif");
  ck("My cahier keeps a set of its own", setKeyOf("all", "all", "cahier") === "all|all|cahier");
  ck("a set's record says which lessons were off", dealScopeOf("all|all", "adverbes") === "all|all|off=adverbes" &&
     dealScopeOf("all|all", "") === "all|all");

  ck("choices are read from the account, and junk there is ignored",
     choicesOf({ user_metadata: { lessons_in_cards: { imperatif: true } } }).imperatif === true &&
     Object.keys(choicesOf({ user_metadata: { lessons_in_cards: ["imperatif"] } })).length === 0 &&
     Object.keys(choicesOf(null)).length === 0);
}

// The tutor on Podcasts (built owner-only on 2026-10-09; the test app's users have it too since 2026-10-19). There is no card on screen
// there: the tutor is told the RFI episode, its transcript and the passage
// being answered, and until the passage is answered it must not translate or
// summarise it, because that is the exercise.
console.log("\n  the tutor on Podcasts — the episode and the passage, instead of a card");
{
  const { PODCAST_TRANSCRIPT_MAX, podcastAbout } = await import("../../src/lib/deckContext.js");
  const text = (m) => (typeof m.content === "string" ? m.content : m.content.map((b) => b.text).join(""));
  const passageFr = "Les manifestants ont défilé dans le calme jusqu’à la place de la République.";
  // Long enough to be cut by the 200-character limit cards get, with a marker
  // well past it, and another past the transcript's own limit.
  const middle = "BIEN-AU-DELA-DE-DEUX-CENTS";
  const beyond = "AU-DELA-DE-LA-LIMITE";
  const transcript = `Bonsoir à tous. ${"Il fait beau. ".repeat(40)}${middle} ${"x".repeat(PODCAST_TRANSCRIPT_MAX)}${beyond}`;
  const podcast = (passage) => ({
    key: "pod:ep-1:s1-abcdef12",
    episode: { title: "Les mots de l’info : défiler", date: "Tuesday 6 October", show: "Les mots de l’info" },
    passage,
    transcript,
  });
  const unanswered = podcast({ fr: passageFr, kind: "translate", answered: false, typed: "the protesters", verdict: null });

  const ctx = buildTutorContext({ question: "what does défiler mean?", cards: [], podcast: unanswered });
  ck("the passage on screen is sent, marked as not answered", ctx?.podcast?.passage?.fr === passageFr && ctx.podcast.passage.answered === false,
     JSON.stringify(ctx?.podcast?.passage));
  ck("a half-typed answer is not sent before the passage is checked", !("typed" in (ctx?.podcast?.passage || {})),
     JSON.stringify(ctx?.podcast?.passage));
  ck("the transcript is kept up to its limit and no further",
     ctx?.podcast?.transcript.length === PODCAST_TRANSCRIPT_MAX && ctx.podcast.transcript.includes(middle) && !ctx.podcast.transcript.includes(beyond),
     `${ctx?.podcast?.transcript.length} characters`);
  ck("no card is described on Podcasts", !ctx?.currentCard, JSON.stringify(Object.keys(ctx || {})));
  const withCard = buildTutorContext({ question: "why?", cards: [], currentCard: { f: "une colline", b: "a hill", shownDir: "fr", answered: false }, podcast: unanswered });
  ck("a card on screen is what the tutor is told about, never both", !!withCard?.currentCard && !withCard.podcast, JSON.stringify(Object.keys(withCard || {})));

  const about = podcastAbout(unanswered);
  ck("a question keeps the episode and the start of its passage as what it was about",
     about.length <= 200 && about.includes("Les mots de l’info") && about.includes("Les manifestants"), about);
  ck("never the transcript", !about.includes("Bonsoir"), about);

  const out = buildRequestMessages({
    messages: [
      { role: "user", content: "a hint?", about },
      { role: "assistant", content: "Think of a parade." },
      { role: "user", content: "what does défiler mean?" },
    ],
    context: ctx,
  });
  const last = text(out[out.length - 1]);
  ck("an earlier question keeps what was on screen, without calling it a card",
     /Asked while this was on screen/.test(text(out[0])) && /Les manifestants/.test(text(out[0])) && !/this card/.test(text(out[0])), text(out[0]));
  ck("the passage goes with the latest question", last.includes(passageFr), last.slice(0, 300));
  ck("an unanswered passage is flagged as not to be translated", /NOT answered/.test(last) && /do not translate/.test(last), last.slice(0, 400));
  ck("it says which exercise the passage is", /translate it into English/.test(last), last.slice(0, 400));
  // The server clips on its own as well: a request built some other way is
  // held to the same limit.
  const raw = text(buildRequestMessages({
    messages: [{ role: "user", content: "what does défiler mean?" }],
    context: { podcast: { ...ctx.podcast, transcript } },
  }).at(-1));
  ck("the transcript reaches the tutor well past the 200 characters a card gets, up to its limit",
     last.includes(middle) && raw.includes(middle) && !raw.includes(beyond), `${raw.length} characters sent from ${transcript.length}`);
  ck("the earlier turns carry no transcript, so the history stays the same from turn to turn",
     !text(out[0]).includes("Bonsoir") && !text(out[1]).includes("Bonsoir"), text(out[0]).slice(0, 120));

  const answeredCtx = buildTutorContext({
    question: "why only partly?",
    cards: [],
    podcast: podcast({ fr: passageFr, kind: "gist", answered: true, typed: "People marched calmly", verdict: "partly" }),
  });
  const after = text(buildRequestMessages({ messages: [{ role: "user", content: "why only partly?" }], context: answeredCtx }).at(-1));
  ck("once checked, what they typed and how it was marked are sent",
     after.includes("People marched calmly") && /partly right/.test(after) && !/NOT answered/.test(after), after.slice(0, 400));
  ck("a gist passage is described as giving the idea", /give the idea of it in English/.test(after), after.slice(0, 400));

  // The questions are numbered on the page, and "question 2" in the chat
  // means the second whichever passage is on screen (owner, 2026-10-18).
  const numbered = {
    ...podcast({ number: 1, fr: passageFr, kind: "gist", answered: true, typed: "People marched calmly", verdict: "partly" }),
    questions: [
      { number: 1, fr: passageFr, kind: "gist", answered: true, typed: "People marched calmly", verdict: "partly" },
      { number: 2, fr: "Le gouvernement a promis de répondre avant vendredi.", kind: "translate", answered: false, typed: "a half-typed draft", verdict: null },
    ],
  };
  const numCtx = buildTutorContext({ question: "question 2", cards: [], podcast: numbered });
  const numText = text(buildRequestMessages({ messages: [{ role: "user", content: "question 2" }], context: numCtx }).at(-1));
  ck("the passage on screen says which question it is", /passage on their screen \(Question 1\)/.test(numText), numText.slice(0, 300));
  ck("every question goes, numbered as on the page", /Question 1 \(give the idea/.test(numText) && /Question 2 \(translate into English; NOT answered/.test(numText) && numText.includes("répondre avant vendredi"),
     numText.slice(0, 900));
  ck("a question not yet answered sends no draft", !numText.includes("a half-typed draft"), numText.slice(0, 900));
  ck("an answered one says what they wrote and how it was marked", /Question 1 \(give the idea in English; answered "People marched calmly", which was marked as partly right\)/.test(numText), numText.slice(0, 900));
  ck("what a question was about names its number", /Question 1, « Les manifestants/.test(podcastAbout(numbered)) && podcastAbout(numbered).length <= 200, podcastAbout(numbered));

  const episodeOnly = buildTutorContext({ question: "what does amerrir mean?", cards: [], podcast: podcast(null) });
  const epText = text(buildRequestMessages({ messages: [{ role: "user", content: "what does amerrir mean?" }], context: episodeOnly }).at(-1));
  ck("with no passage on screen, the episode and its transcript still go", /Podcast episode on screen/.test(epText) && epText.includes(middle) && !/passage on their screen/.test(epText),
     epText.slice(0, 200));
}

// A picture pasted into the tutor (owner, 2026-10-18). It goes to the tutor
// as a picture before the words typed with it; the newest three go with the
// history and an older one as a note that it was there.
console.log("\n  the tutor — a pasted picture");
{
  const pic = (n) => ({ media_type: "image/jpeg", data: `/9j/${"A".repeat(40 + n)}` });
  const out = buildRequestMessages({
    messages: [{ role: "user", content: "what does this mean?", image: pic(0) }],
    context: { currentCard: { prompt: "la colline", answer: "the hill", answered: true } },
  });
  const blocks = out[0].content;
  ck("the picture goes first, then the words", Array.isArray(blocks) && blocks[0].type === "image" && blocks[0].source.media_type === "image/jpeg" && blocks[1].type === "text",
     JSON.stringify(blocks).slice(0, 200));
  ck("the [Context] block still rides with the latest question", /\[Context\]/.test(blocks[1].text) && /what does this mean\?$/.test(blocks[1].text), blocks[1].text.slice(0, 200));

  const only = buildRequestMessages({ messages: [{ role: "user", content: "", image: pic(0) }] });
  ck("a picture with nothing typed is still a question", only.length === 1 && only[0].content[0].type === "image" && only[0].content[1].text.length > 0,
     JSON.stringify(only).slice(0, 200));

  const bad = buildRequestMessages({ messages: [{ role: "user", content: "this?", image: { media_type: "text/html", data: "PGI+" } }] });
  ck("something that isn't a picture is not passed on", typeof bad[0].content === "string" && !/PGI/.test(bad[0].content), JSON.stringify(bad));
  const huge = buildRequestMessages({ messages: [{ role: "user", content: "this?", image: { media_type: "image/png", data: "A".repeat(1_300_000) } }] });
  ck("nor a picture past the size limit", typeof huge[0].content === "string", typeof huge[0].content);

  const turns = [];
  for (let i = 0; i < 5; i++) {
    turns.push({ role: "user", content: `picture ${i}`, image: pic(i) });
    turns.push({ role: "assistant", content: `answer ${i}` });
  }
  turns.push({ role: "user", content: "and now?" });
  const thread = buildRequestMessages({ messages: turns });
  const pictured = thread.filter((m) => Array.isArray(m.content) && m.content.some((b) => b.type === "image"));
  ck("only the latest three pictures go", pictured.length === 3, String(pictured.length));
  const flat = (m) => (typeof m.content === "string" ? m.content : m.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
  ck("an older one goes as a note that it was there", /no longer attached/.test(flat(thread[0])) && /picture 0/.test(flat(thread[0])), flat(thread[0]));
  const cached = thread.at(-2).content;
  ck("the history before the latest question is still marked for caching", Array.isArray(cached) && !!cached.at(-1).cache_control, JSON.stringify(cached).slice(0, 200));
  // The turn marked for caching is the one just before the latest question, so
  // the picture turn has to sit there.
  const picTurn = buildRequestMessages({ messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "yes" }, { role: "user", content: "this?", image: pic(1) }, { role: "user", content: "why?" }] });
  const marked = picTurn.at(-2).content;
  ck("a picture turn marked for caching keeps its picture", Array.isArray(marked) && marked[0].type === "image" && marked.at(-1).type === "text" && !!marked.at(-1).cache_control, JSON.stringify(marked).slice(0, 120));
}

// Several pictures with one question, now that a screenshot saved as a file
// can be added too (owner, 2026-11-01: "screenshots need to be able to be
// added to the tutor"). The newest three in the thread go; the rest are
// counted in a note.
console.log("\n  the tutor — several pictures with one question");
{
  const pic = (n) => ({ media_type: "image/png", data: `iVBO${"B".repeat(40 + n)}` });
  const flat = (m) => (typeof m.content === "string" ? m.content : m.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
  const two = buildRequestMessages({
    messages: [{ role: "user", content: "compare these", images: [pic(0), pic(1)] }],
    context: { currentCard: { prompt: "la colline", answer: "the hill", answered: true } },
  });
  const blocks = two[0].content;
  ck("both pictures go, then the words", blocks.length === 3 && blocks[0].type === "image" && blocks[1].type === "image" && blocks[2].type === "text",
     JSON.stringify(blocks.map((b) => b.type)));
  ck("the [Context] block rides with the words", /\[Context\]/.test(blocks[2].text) && /compare these$/.test(blocks[2].text), blocks[2].text.slice(0, 120));

  const none = buildRequestMessages({ messages: [{ role: "user", content: "", images: [pic(0), pic(1)] }] });
  ck("pictures with nothing typed are still a question", none.length === 1 && /these pictures with nothing typed/.test(flat(none[0])), flat(none[0]));

  const thread = buildRequestMessages({
    messages: [
      { role: "user", content: "first", images: [pic(2)] },
      { role: "assistant", content: "one" },
      { role: "user", content: "second", images: [pic(3), pic(4)] },
      { role: "assistant", content: "two" },
      { role: "user", content: "third", images: [pic(5), pic(6)] },
    ],
  });
  const count = (m) => (Array.isArray(m.content) ? m.content.filter((b) => b.type === "image").length : 0);
  ck("three pictures in all go, the newest first", thread.map(count).join(",") === "0,0,1,0,2", thread.map(count).join(","));
  ck("one left out of a turn is noted there", /one more picture here/.test(flat(thread[2])) && /second/.test(flat(thread[2])), flat(thread[2]));
  ck("a turn with none left says it had one", /sent a picture here; it is no longer attached/.test(flat(thread[0])), flat(thread[0]));

  const held = buildRequestMessages({ messages: [{ role: "user", content: "earlier", imagesDropped: 2 }, { role: "assistant", content: "ok" }, { role: "user", content: "now?" }] });
  ck("pictures the page held back are counted", /sent 2 pictures here; they are no longer attached/.test(flat(held[0])), flat(held[0]));
}

// Code check 2026-11-07, no. 17: the editors' notes in Spanish Lessons 1, 2, 5, 6
// and 8 describe the marking as it is, not as it was before 2026-10-25.
console.log("\n  Spanish lesson notes — what the cards catch now");
{
  const read = (n) => readFileSync(new URL(`../../src/data/lessons/es/leccion${n}.js`, import.meta.url), "utf8");
  ck("Lessons 1 and 2 no longer say the verb mix-ups pass on phrase cards",
     !/Ella eres mexicana" passes/.test(read(1)) && !/pass on them as close enough/.test(read(2)) &&
     /is wrong for "Ella es mexicana"/.test(read(1)) && /marked wrong there too/.test(read(2)));
  ck("Lesson 5 says ¿Quiero intentarlo? is wrong now", /is wrong for "Can I try\?"/.test(read(5)));
  ck("Lesson 8 no longer says the app doesn't mark an accent", !/which the app doesn't mark/.test(read(8)));
}

ck.done();
