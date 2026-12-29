// How a typed flashcard answer is marked (owner, 2026-12-21): Right, Almost or
// Wrong, by the rules every place marks by (src/lib/markingRules.js). The key
// first (src/lib/cardMarking.js), then the server with the full lists of real
// words, Claude's own verdict from before, and Claude (api/_lib/cardMark.js);
// and what is kept (migration_042). A stand-in for Claude. No browser, no
// network; the database checks run where this machine has Postgres.
import { readFileSync } from "node:fs";
import { checker } from "../check.mjs";
import { markCard, cardOptions, RESULT_OF, SPELLING_RULES } from "../../src/lib/cardMarking.js";
import { keyCard, handleCardMark, cardMarkSystem, cardMarkVersion, supabaseCardAnswerStore } from "../../api/_lib/cardMark.js";
import { RULES, RULE_IDS, rulesText } from "../../src/lib/markingRules.js";
import { MARK_SYSTEM, FR_MARK_SYSTEM, REVIEW_SYSTEM, FR_REVIEW_SYSTEM } from "../../api/_lib/exercises.js";
import { WHY_SYSTEM_ES, WHY_SYSTEM_FR } from "../../api/_lib/cardWhy.js";
import { answerPrompt } from "../../api/_lib/answerChecks.js";
import { cardAnswerRow, keepCardAnswer, countAlmost } from "../../src/lib/cardAnswers.js";
import { localPostgres } from "../local-postgres.mjs";

const ck = checker();
// A card as the app has it, asked one way round.
const card = (course, f, b, shownDir, cat = "expr") => ({ course, f, b, shownDir, cat });
const mark = (c, typed, more = {}) => {
  const { lang, options } = cardOptions(c, { course: c.course });
  return keyCard({ typed, lang, correct: c.shownDir === "fr" ? c.b : c.f, options, ...more });
};
const says = (c, typed, more) => mark(c, typed, more).verdict;
const es = (f, b = "x", cat) => card("es", f, b, "en", cat);
const fr = (f, b = "x", cat) => card("fr", f, b, "en", cat);
const en = (b, f = "x", course = "es") => card(course, f, b, "fr");

console.log("\n  Right: the same but for what counts for nothing");
ck("capitals and punctuation", says(es("¿Tienen libros?"), "tienen libros") === "right");
ck("an accent that changes nothing", says(es("Está aquí"), "esta aqui") === "right" && says(fr("c'est l'été"), "c'est l'ete") === "right");
ck("an article left off or put on", says(es("el vendedor", "x", "vocab"), "vendedor") === "right" && says(en("the housework"), "housework") === "right");
ck("a subject Spanish can leave out", says(es("Tengo un perro"), "yo tengo un perro") === "right");
ck("English written short or in full", says(en("I'm tired"), "I am tired") === "right");
ck("a note in brackets typed or left out", says(en("my (male) friend"), "my male friend") === "right" && says(en("my (male) friend"), "my friend") === "right");

console.log("\n  Almost: only spelling, and what was typed is no other word");
const typo = mark(es("el vendedor", "the salesman", "vocab"), "el vendador");
ck("a letter off: vendador", typo.verdict === "almost" && typo.rule === "misspelling" && /vendedor/.test(typo.reason), JSON.stringify(typo));
ck("  any number of them", says(es("El vendedor tiene diecisiete años"), "el vendador tiene dieciseite anos") === "almost");
ck("French and English the same", says(fr("choisir"), "choiser") === "almost" && says(en("a newspaper"), "a newspaer") === "almost");
ck("one word typed as two, or two as one", mark(es("porque no"), "por que no").rule === "split_or_joined");
ck("the wrong vowel in an infinitive's ending", says(es("tener una fiesta"), "tenir una fiesta") === "almost");
ck("a typo on a drill is Almost too", says(card("fr", "finir (présent) → nous", "nous finissons", "fr"), "nous finisons") === "almost");

console.log("\n  Wrong, with the reason");
const why = (c, typed, rule) => { const m = mark(c, typed); return m.verdict === "wrong" && m.rule === rule && !!m.reason; };
ck("an accent that makes another tense, in Spanish and French", why(es("Habló con ella"), "hablo con ella", "tense_accent") && why(fr("j'en ai acheté hier"), "j'en ai achete hier", "tense_accent"));
ck("the wrong article", why(es("el mapa", "x", "vocab"), "la mapa", "agreement") && why(fr("la maison", "x", "vocab"), "le maison", "agreement"));
ck("celle for celles, and celles for celle (owner, 2026-12-26)",
   why(fr("J'aime bien ta montre mais celle-là est mieux"), "j'aime bien ta montre mais celles-là est mieux", "agreement") &&
   why(fr("Ses chansons sont meilleures que celles de Jess"), "ses chansons sont meilleures que celle de Jess", "agreement"));
{
  // Les démonstratifs: every listed answer is Right, another demonstrative Wrong.
  const { LESSON } = await import("../../src/data/lessons/demonstratifs.js");
  const sets = [["ce", "cet", "cette", "ces"], ["celui", "celle", "ceux", "celles"]];
  const missed = [], passed = [];
  for (const [f, b] of LESSON.cards) {
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (says(fr(f, b), t, { alts: alsoFr }) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (says(en(b, f, "fr"), t, { alts: alsoEn }) !== "right") missed.push(t);
    for (const set of sets) for (const w of set) for (const other of set) {
      const t = f.replace(new RegExp(`(^| )${w}(?=[ -])`, "i"), `$1${other}`);
      if (t.toLowerCase() === f.toLowerCase() || alsoFr.some((x) => x.toLowerCase() === t.toLowerCase())) continue;
      if (says(fr(f, b), t, { alts: alsoFr }) !== "wrong") passed.push(t);
    }
  }
  ck("Les démonstratifs: every listed answer is Right", !missed.length, missed.join(" | "));
  ck("  and another demonstrative is Wrong", !passed.length, passed.join(" | "));
}
{
  // La condition (owner, 2026-12-28): every listed answer is Right both ways,
  // and the wrong tense after si, or after it, is Wrong.
  const { LESSON } = await import("../../src/data/lessons/condition.js");
  const missed = [];
  for (const [f, b, cat] of LESSON.cards) {
    if (cat === "G") continue;
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (says(fr(f, b), t, { alts: alsoFr }) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (says(en(b, f, "fr"), t, { alts: alsoEn }) !== "right") missed.push(t);
  }
  ck("La condition: every listed answer is Right", !missed.length, missed.join(" | "));
  const WRONG = {
    "Qu'est-ce que tu vas faire si tu rates ton train ?": ["Qu'est-ce que tu vas faire si tu rateras ton train ?", "Qu'est-ce que tu vas faire si tu raterais ton train ?"],
    "Si ton professeur est absent, appelle-moi": ["Si ton professeur est absent, appelles-moi"],
    "S'il est parti à l'heure, il sera là dans 2 heures": ["S'il a parti à l'heure, il sera là dans 2 heures", "S'il était parti à l'heure, il sera là dans 2 heures"],
    "Si j'avais plus d'argent, je voyagerais plus": ["Si j'aurais plus d'argent, je voyagerais plus", "Si j'avais plus d'argent, je voyagerai plus"],
    "Si j'avais su, je ne serais pas allé là-bas": ["Si j'aurais su, je ne serais pas allé là-bas", "Si j'avais su, je n'aurais pas allé là-bas"],
    "Si j'avais pu partir à l'heure, je serais arrivé à l'heure": ["Si j'avais pu partir à l'heure, je serai arrivé à l'heure"],
    "Si je n'avais pas porté cette chemise hier, je pourrais la mettre aujourd'hui": ["Si je n'avais pas porté cette chemise hier, j'aurais pu la mettre aujourd'hui", "Si je n'avais pas porté ce chemise hier, je pourrais la mettre aujourd'hui"],
    "Si j'avais un four, je ferais une tarte, mais je n'ai pas de four": ["Si j'avais un four, je ferai une tarte, mais je n'ai pas de four"],
  };
  const passed = [];
  for (const [f, typed] of Object.entries(WRONG)) {
    const c = LESSON.cards.find((x) => x[0] === f);
    const alts = LESSON.alsoRight[f]?.fr || [];
    for (const t of typed) if (says(fr(f, c[1]), t, { alts }) !== "wrong") passed.push(t);
  }
  ck("  and the wrong tense after si, or after it, is Wrong", !passed.length, passed.join(" | "));
}
{
  // L'impératif (owner, 2026-12-28): every listed answer is Right both ways,
  // with the pronouns exact and in order, and a pronoun out of order, a
  // missing -s or another verb form is Wrong.
  const { LESSON } = await import("../../src/data/lessons/imperatif.js");
  const markP = (c, typed, alts) => {
    const { lang, options } = cardOptions(c, { course: "fr", exactPronouns: LESSON.exactPronouns });
    return keyCard({ typed, lang, correct: c.shownDir === "fr" ? c.b : c.f, options, alts }).verdict;
  };
  const missed = [];
  for (const [f, b, cat] of LESSON.cards) {
    if (cat === "G") continue;
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (markP(fr(f, b), t, alsoFr) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (markP(en(b, f, "fr"), t, alsoEn) !== "right") missed.push(t);
  }
  ck("L'impératif: every listed answer is Right", !missed.length, missed.join(" | "));
  const WRONG = {
    "Donne-le-moi": ["Donne-moi-le", "Donne-le-lui"],
    "Dis-m'en plus": ["Dis-moi-en plus", "Dis-en-moi plus"],
    "Offre-lui-en un": ["Offre-en-lui un", "Offre-lui un"],
    "Vas-y": ["Va-y"],
    "Penses-y": ["Pense-y"],
    "Regardes-en un": ["Regarde-en un"],
    "Donnez-lui le stylo": ["Donnez-leur le stylo", "Donnez-le le stylo"],
    "Ne lui donne pas le stylo": ["Ne leur donne pas le stylo"],
    "Ne prends pas de douche": ["Ne prends pas une douche"],
    "Prends une douche": ["Prend une douche"],
    "Ne te lève pas": ["Ne te lèves pas"],
    "Sois prudent": ["Soit prudent"],
  };
  const passed = [];
  for (const [f, typed] of Object.entries(WRONG)) {
    const c = LESSON.cards.find((x) => x[0] === f);
    const alts = LESSON.alsoRight[f]?.fr || [];
    for (const t of typed) if (markP(fr(f, c[1]), t, alts) !== "wrong") passed.push(t);
  }
  ck("  and a pronoun out of order, a missing -s or another verb form is Wrong", !passed.length, passed.join(" | "));
}
{
  // Le plus-que-parfait (owner, 2026-12-28): every listed answer is Right
  // both ways, and the mistakes the lesson is about are Wrong.
  const { LESSON } = await import("../../src/data/lessons/plusqueparfait.js");
  const markP = (c, typed, alts) => {
    const { lang, options } = cardOptions(c, { course: "fr", exactPronouns: LESSON.exactPronouns });
    return keyCard({ typed, lang, correct: c.shownDir === "fr" ? c.b : c.f, options, alts }).verdict;
  };
  const missed = [];
  for (const [f, b, cat] of LESSON.cards) {
    if (cat !== "E") continue;
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (markP(fr(f, b), t, alsoFr) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (markP(en(b, f, "fr"), t, alsoEn) !== "right") missed.push(t);
  }
  ck("Le plus-que-parfait: every listed answer is Right", !missed.length, missed.join(" | "));
  const WRONG = {
    "Elle était arrivée à l'heure": ["Elle avait arrivé à l'heure", "Elle est arrivée à l'heure"],
    "Il avait pris le métro la veille": ["Il avait pris le métro hier"],
    "Je les avais achetées au marché": ["Je les avais acheté au marché", "Je l'avais achetée au marché"],
    "Je leur avais répondu": ["Je les avais répondu", "Je lui avais répondu"],
    "Je n'en avais pas acheté au marché": ["Je n'avais pas acheté au marché"],
    "J'ai pensé qu'il avait eu un problème": ["J'ai pensé qu'il avait un problème", "J'ai pensé qu'il a eu un problème"],
    "Si j'avais pu venir, tu aurais été content": ["Si j'aurais pu venir, tu aurais été content", "Si j'avais pu venir, tu serais content"],
    "S'il n'avait pas plu, on serait sortis": ["S'il n'avait pas plu, on aurait sortis"],
    "Ça faisait longtemps que je ne l'avais pas vue": ["Ça faisait longtemps que je l'avais vue"],
    "Ça faisait 20 ans que je n'avais pas fait de vélo": ["Ça faisait 20 ans que je n'avais pas fait du vélo"],
  };
  const passed = [];
  for (const [f, typed] of Object.entries(WRONG)) {
    const c = LESSON.cards.find((x) => x[0] === f);
    const alts = LESSON.alsoRight[f]?.fr || [];
    for (const t of typed) if (markP(fr(f, c[1]), t, alts) !== "wrong") passed.push(t);
  }
  ck("  and the wrong auxiliary, ending, pronoun, tense or time word is Wrong", !passed.length, passed.join(" | "));
}
{
  // La voie passive (owner, 2026-12-28): every listed answer is Right both
  // ways, and the mistakes the lesson is about are Wrong.
  const { LESSON } = await import("../../src/data/lessons/voiepassive.js");
  const markP = (c, typed, alts) => {
    const { lang, options } = cardOptions(c, { course: "fr", exactPronouns: LESSON.exactPronouns });
    return keyCard({ typed, lang, correct: c.shownDir === "fr" ? c.b : c.f, options, alts }).verdict;
  };
  const missed = [];
  for (const [f, b, cat] of LESSON.cards) {
    if (cat !== "E") continue;
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (markP(fr(f, b), t, alsoFr) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (markP(en(b, f, "fr"), t, alsoEn) !== "right") missed.push(t);
  }
  ck("La voie passive: every listed answer is Right", !missed.length, missed.join(" | "));
  const WRONG = {
    "Cette chanson a été écrite par Jean-Jacques Goldman": ["Cette chanson a été écrit par Jean-Jacques Goldman", "Cette chanson est écrite par Jean-Jacques Goldman"],
    "Elle a été accusée de meurtre": ["Elle a été accusé de meurtre", "Elle a accusée de meurtre"],
    "Il veut être choisi": ["Il veut choisir"],
    "Si j'avais travaillé plus, j'aurais été sélectionné": ["Si j'aurais travaillé plus, j'aurais été sélectionné", "Si j'avais travaillé plus, j'aurais sélectionné"],
    "Je me suis fait voler ma voiture": ["J'ai fait voler ma voiture", "Je me suis volé ma voiture"],
    "Elle s'est fait virer": ["Elle a fait virer", "Elle s'est virée"],
    "On m'a dit que c'était dangereux là-bas": ["J'ai été dit que c'était dangereux là-bas", "On lui a dit que c'était dangereux là-bas"],
    "On leur a demandé de partir plus tôt": ["On les a demandé de partir plus tôt"],
    "On t'a tiré dessus": ["On t'a tiré", "On t'a tiré dedans"],
  };
  const passed = [];
  for (const [f, typed] of Object.entries(WRONG)) {
    const c = LESSON.cards.find((x) => x[0] === f);
    const alts = LESSON.alsoRight[f]?.fr || [];
    for (const t of typed) if (markP(fr(f, c[1]), t, alts) !== "wrong") passed.push(t);
  }
  ck("  and the wrong ending, auxiliary, tense, pronoun or dessus is Wrong", !passed.length, passed.join(" | "));
}
{
  // Les pronoms relatifs (owner, 2026-12-29): every listed answer is Right
  // both ways, and the wrong relative pronoun is Wrong, not left to Claude
  // (qui, que, quoi and dont count as pronouns since that day).
  const { LESSON } = await import("../../src/data/lessons/pronomsrelatifs.js");
  const markP = (c, typed, alts) => {
    const { lang, options } = cardOptions(c, { course: "fr", exactPronouns: LESSON.exactPronouns });
    return keyCard({ typed, lang, correct: c.shownDir === "fr" ? c.b : c.f, options, alts }).verdict;
  };
  const missed = [];
  for (const [f, b, cat] of LESSON.cards) {
    if (cat !== "E") continue;
    const { fr: alsoFr = [], en: alsoEn = [] } = LESSON.alsoRight[f] || {};
    for (const t of [f, ...alsoFr]) if (markP(fr(f, b), t, alsoFr) !== "right") missed.push(t);
    for (const t of [b, ...alsoEn]) if (markP(en(b, f, "fr"), t, alsoEn) !== "right") missed.push(t);
  }
  ck("Les pronoms relatifs: every listed answer is Right", !missed.length, missed.join(" | "));
  const WRONG = {
    "C'est l'homme que j'aime": ["C'est l'homme qui j'aime", "C'est l'homme j'aime"],
    "C'est l'homme qui m'aime": ["C'est l'homme que m'aime", "C'est l'homme qu'm'aime"],
    "Au cinéma, j'ai vu un film que j'ai adoré": ["Au cinéma, j'ai vu un film qui j'ai adoré"],
    "Mon frère a pris l'argent qui était dans le tiroir": ["Mon frère a pris l'argent qu'était dans le tiroir"],
    "C'est l'année où je suis né": ["C'est l'année que je suis né", "C'est l'année quand je suis né"],
    "C'est la voiture dont j'ai besoin": ["C'est la voiture que j'ai besoin"],
    "Le bateau dont je rêve est très cher": ["Le bateau que je rêve est très cher"],
    "C'est le petit garçon dont la mère travaille pour L'Oréal": ["C'est le petit garçon qui la mère travaille pour L'Oréal"],
    "Je ne comprends pas ce que tu veux dire": ["Je ne comprends pas ce qui tu veux dire", "Je ne comprends pas quoi tu veux dire"],
    "Ce qui me manque le plus, c'est le fromage !": ["Ce que me manque le plus, c'est le fromage !"],
    "C'est ce qui m'a fait peur": ["C'est ce que m'a fait peur"],
    "Je suis tout le temps fatigué, je ne sais pas quoi faire": ["Je suis tout le temps fatigué, je ne sais pas ce que faire"],
    "Je ne comprends pas ce dont il parle": ["Je ne comprends pas ce qu'il parle", "Je ne comprends pas ce que il parle"],
  };
  const passed = [];
  for (const [f, typed] of Object.entries(WRONG)) {
    const c = LESSON.cards.find((x) => x[0] === f);
    const alts = LESSON.alsoRight[f]?.fr || [];
    for (const t of typed) if (markP(fr(f, c[1]), t, alts) !== "wrong") passed.push(t);
  }
  ck("  and qui for que, ce que for ce qui, que for dont or où is Wrong", !passed.length, passed.join(" | "));
}
ck("a word left out: 'no sé manejar' without its no", why(es("no sé manejar"), "sé manejar", "missing_or_added") && why(en("I can't go"), "I can go", "missing_or_added"));
ck("near none of the card's answers: Wrong at once", mark(es("atrasado", "late"), "tarde").rule === "meaning");

console.log("\n  Left to Claude: a near miss the key can't settle");
for (const [c, typed] of [[es("tengo hambre"), "tengo hombre"], [es("Ellas caminaron"), "ellas caminaro"], [es("Venimos aquí"), "venemos aquí"], [en("he got annoyed"), "he was annoyed"], [en("I thought I was late"), "i thought that i was late"], [en("that should be fine"), "it should be fine"]]) {
  ck(typed, mark(c, typed).verdict === null, JSON.stringify(mark(c, typed)));
}
ck("the page, without the full word lists, leaves a letter off to the server", markCard({ typed: "esmeralta", lang: "es", correct: "esmeralda", options: { articles: "es", accents: true } }).verdict === null);
ck("  and settles the rest itself, exactly the same", markCard({ typed: "la mapa", lang: "es", correct: "el mapa", options: { articles: "es", accents: true } }).verdict === "wrong");

console.log("\n  an answer accepted before");
ck("another way to say it is Right from then on", says(es("atrasado", "late"), "tarde", { accepted: ["tarde"] }) === "right");
ck("one with only a typo stays Almost", says(es("el vendedor", "x", "vocab"), "el vendador", { accepted: ["el vendador"] }) === "almost");
ck("the rules that keep it Almost are the spelling ones", [...SPELLING_RULES].join() === "misspelling,split_or_joined,infinitive_ending");
ck("Right and Almost are what the app counts as right", RESULT_OF.right === "correct" && RESULT_OF.almost === "close" && RESULT_OF.wrong === "wrong");

console.log("\n  one list of rules, in every instruction Claude gets");
ck("every rule says which verdict it gives, and has its words in all three languages", RULES.length === RULE_IDS.length && RULES.every((r) => ["almost", "wrong"].includes(r.verdict)) && ["es", "fr", "en"].every((l) => rulesText(l).length > 300));
ck("Exercises and Dialogues, marking and looking again", MARK_SYSTEM.includes(rulesText("es")) && REVIEW_SYSTEM.includes(rulesText("es")) && FR_MARK_SYSTEM.includes(rulesText("fr")) && FR_REVIEW_SYSTEM.includes(rulesText("fr")));
ck("Flashcards, marking, Why? and 'My answer should be accepted'", ["es", "en"].every((l) => cardMarkSystem(l, "es").includes(rulesText(l))) &&
   WHY_SYSTEM_ES.includes(rulesText("es")) && WHY_SYSTEM_FR.includes(rulesText("fr")) &&
   answerPrompt({ direction: "en", french: "f", english: "e", expected: "f", typed: "t", language: "Spanish" }).includes(rulesText("es")) &&
   answerPrompt({ direction: "fr", french: "f", english: "e", expected: "e", typed: "t" }).includes(rulesText("en")));
ck("no double quotation mark in a marking instruction, which Claude would copy into its note", !["es:es", "en:es", "fr:fr", "en:fr"].some((k) => cardMarkSystem(...k.split(":")).includes('"')) && ![MARK_SYSTEM, FR_MARK_SYSTEM].some((t) => t.includes('"')));

console.log("\n  the server");
const user = { id: "u-1" };
const body = (typed, more = {}) => ({ card_id: "ellas caminaron", direction: "en", french: "Ellas caminaron", english: "They walked", typed, course: "es", lang: "es", correct: "Ellas caminaron", alts: [], accepted: [], options: { articles: "none", accents: true, exactWords: "es" }, ...more });
let asks = [];
const ask = (reply) => async (q) => { asks.push(q); if (reply instanceof Error) throw reply; return reply; };
function store({ decided = null, fail = null } = {}) {
  const rows = [];
  return { rows, async save(row) { if (fail) return { error: fail }; rows.push(row); return { error: null }; }, async decided() { return decided; },
    async markedBefore(asked, version) { return rows.find((r) => r.asked === asked && r.prompt_version === version && r.marked_by === "claude") || null; } };
}
const key = () => ({ key: "k" });
{
  const s = store();
  const { status, json } = await handleCardMark({ body: body("ellas caminaro"), user, store: s, apiKey: key, ask: ask({ verdict: "almost", rule: "misspelling", note: "You left off the 'n'.", correct: "ellas caminaron" }) });
  ck("Claude's verdict comes back with its rule and reason, and is kept", status === 200 && json.answer.verdict === "almost" && json.answer.note === "You left off the 'n'." && json.saved &&
     s.rows[0].marked_by === "claude" && s.rows[0].rule === "misspelling" && s.rows[0].shown === "They walked" && s.rows[0].expected === "Ellas caminaron" && /^[0-9a-f]{40}$/.test(s.rows[0].asked) && s.rows[0].prompt_version === cardMarkVersion("es", "es"), JSON.stringify(s.rows[0]));
  ck("  told what the card showed, its answers and what was typed", asks[0].system === cardMarkSystem("es", "es") && /They walked/.test(asks[0].prompt) && /Ellas caminaron/.test(asks[0].prompt) && /<answer>\nellas caminaro\n/.test(asks[0].prompt));
  const again = await handleCardMark({ body: body("Ellas caminaro."), user: { id: "u-2" }, store: s, apiKey: null, ask: ask(null) });
  ck("the same answer again, from anyone, gets the same verdict with nobody asked or paying", asks.length === 1 && again.json.answer.verdict === "almost" && again.json.answer.markedBy === "claude" && s.rows[1].user_id === "u-2");
  await handleCardMark({ body: body("ellas caminaro", { english: "They were walking" }), user, store: s, apiKey: key, ask: ask({ verdict: "wrong", rule: "verb_form", note: "n", correct: "c" }) });
  ck("  but another card with the same answer is another question", asks.length === 2);
}
{
  asks = [];
  const s = store();
  const typo = await handleCardMark({ body: body("el vendador", { french: "el vendedor", english: "the salesman", correct: "el vendedor", options: { articles: "es", accents: true } }), user, store: s, apiKey: null, ask: ask(null) });
  ck("a letter off that makes no word is Almost by the full lists, with nobody asked", typo.json.answer.verdict === "almost" && typo.json.answer.markedBy === "key" && asks.length === 0 && s.rows[0].marked_by === "key" && s.rows[0].asked === null);
  const none = await handleCardMark({ body: body("ellas caminaro"), user, store: s, apiKey: () => ({ error: "Connect", code: "byok_required", status: 402 }), ask: ask(null) });
  ck("no Claude account: Almost, saying so, and kept under a rule of its own", none.status === 200 && none.json.answer.verdict === "almost" && /isn't connected/.test(none.json.answer.note) && s.rows[1].rule === "no_account" && s.rows[1].marked_by === "key");
  const broken = await handleCardMark({ body: body("ellas caminaro"), user, store: s, apiKey: () => ({ error: "Can't read your key", code: "key_unreadable", status: 500 }), ask: ask(null) });
  ck("any other trouble with the key is said", broken.status === 500 && broken.json.code === "key_unreadable" && s.rows.length === 2);
  const said = await handleCardMark({ body: body("ellas caminaro"), user, store: store({ decided: "reject" }), apiKey: null, ask: ask(null) });
  ck("the owner's decision comes before Claude", said.json.answer.verdict === "wrong" && asks.length === 0);
  const lower = await handleCardMark({ body: body("el vendador", { correct: "el vendedor", options: { articles: "es" } }), user, store: store({ decided: "reject" }), apiKey: null, ask: ask(null) });
  ck("  but can't lower what the key calls Almost", lower.json.answer.verdict === "almost");
}
{
  const failed = await handleCardMark({ body: body("ellas caminaro"), user, store: store(), apiKey: key, ask: ask(Object.assign(new Error("overloaded"), { status: 529 })) });
  ck("Claude failing is said, never guessed at", failed.status >= 400 && !failed.json.answer && !!failed.json.error);
  const odd = await handleCardMark({ body: body("ellas caminaro"), user, store: store(), apiKey: key, ask: ask({ verdict: "maybe" }) });
  ck("  and so is a reply that can't be read", odd.status === 502);
  const early = await handleCardMark({ body: body("ellas caminaro"), user, store: store({ fail: { code: "PGRST205", message: "no table" } }), apiKey: key, ask: ask({ verdict: "almost", rule: "misspelling", note: "n", correct: "c" }) });
  ck("before migration_042 the answer is marked all the same, and said not to be kept", early.status === 200 && early.json.answer.verdict === "almost" && early.json.saved === false && early.json.missing === true);
  for (const bad of [{ typed: " " }, { correct: "" }, { lang: "de" }, { lang: "fr" }]) ck(`refused: ${JSON.stringify(bad)}`, (await handleCardMark({ body: body("x", bad), user, store: store(), apiKey: key, ask: ask(null) })).status === 400);
  asks = [];
  await handleCardMark({ body: body(`ellas caminaro ${"x".repeat(2000)}`), user, store: store(), apiKey: key, ask: ask({ verdict: "wrong", note: "n", correct: "c" }) });
  ck("what is sent to Claude is held to a card's length", asks.every((a) => a.prompt.length < 2500));
}

console.log("\n  kept by the page");
{
  const row = cardAnswerRow({ userId: "u", course: "fr", card_id: "la maison", direction: "en", french: "la maison", english: "the house", expected: "la maison", typed: " le  maison ", mark: { verdict: "wrong", rule: "agreement", note: "n", correct: "la maison" } });
  ck("what was shown, expected and typed, and that the key marked it", row.shown === "the house" && row.typed === "le maison" && row.marked_by === "key" && row.place === "cards" && row.rule === "agreement");
  let inserts = 0;
  const db = (error) => ({ from: () => ({ insert: async () => { inserts++; return { error }; }, select: () => { const q = { eq: () => q, gte: async () => ({ count: 3, error }) }; return q; } }) });
  await keepCardAnswer(db(null), row);
  ck("today's Almosts are counted for Stats", inserts === 1 && (await countAlmost(db(null), { userId: "u", course: "fr", since: 0 })) === 3);
  await keepCardAnswer(db({ code: "PGRST205", message: "no table" }), row);
  await keepCardAnswer(db(null), row);
  ck("before migration_042 it is tried once, then left alone, and Stats shows no count", inserts === 2 && (await countAlmost(db(null), { userId: "u", course: "fr", since: 0 })) === null);
}

console.log("\n  migration_042 on a real Postgres");
{
  const pg = await localPostgres();
  if (!pg.db) { console.log(`  not run here: ${pg.why}`); if (pg.broken) ck("every migration loads", false, pg.why); }
  else {
    const { db } = pg;
    try {
      const file = readFileSync(new URL("../../migrations/migration_042_card_answers.sql", import.meta.url), "utf8");
      const again = db.sql(file);
      ck("it runs a second time without harm", again.ok, again.err);
      const [A, B] = ["00000000-0000-0000-0000-00000000000a", "00000000-0000-0000-0000-00000000000b"];
      db.sql(`grant usage on schema auth to authenticated; insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x');`);
      const as = (id, sql) => db.sql(`set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false); ${sql}`);
      const put = (who, over = {}) => { const r = { user_id: who, course: "es", card_id: "c", direction: "en", typed: "t", verdict: "almost", marked_by: "key", ...over }; return `insert into public.card_answers (${Object.keys(r).join()}) values (${Object.values(r).map((v) => `'${v}'`).join()});`; };
      ck("a student keeps an answer their key marked", as(A, put(A)).ok);
      ck("  not one in another student's name, nor in Claude's", !as(A, put(B)).ok && !as(A, put(A, { marked_by: "claude" })).ok && !as(A, put(A, { asked: "abc" })).ok);
      ck("  nor a verdict that isn't one of the three", !as(A, put(A, { verdict: "close" })).ok);
      as(A, "update public.card_answers set verdict = 'right';"); as(A, "delete from public.card_answers;");
      const left = db.sql("select string_agg(verdict, ',') from public.card_answers;").out;
      ck("  and can't change or delete one", left === "almost", left);
      ck("a student reads only their own", /\b1\b/.test(as(A, "select count(*) from public.card_answers;").out) && /\b0\b/.test(as(B, "select count(*) from public.card_answers;").out));
      ck("the server keeps Claude's", db.sql(`set role service_role; ${put(A, { marked_by: "claude", asked: "abc" })}`).ok);
      ck("both exercise tables take the rule", db.sql("select rule from public.es_exercise_answers limit 1; select rule from public.exercise_answers limit 1;").ok);
    } finally { db.stop(); }
  }
}
// The store's own query, on a stand-in for the client.
{
  const seen = [];
  const q = { select: () => q, eq: (k, v) => { seen.push(`${k}=${v}`); return q; }, order: () => q, limit: async () => ({ data: [{ verdict: "almost" }] }) };
  const got = await supabaseCardAnswerStore({ from: (t) => { seen.push(t); return q; } }).markedBefore("h", "v");
  ck("a verdict from before is looked up by the question, marked by Claude, with today's instructions", got.verdict === "almost" && seen.join() === "card_answers,asked=h,marked_by=claude,prompt_version=v", seen.join());
}
ck.done();
