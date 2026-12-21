// Marking a typed flashcard answer: Right, Almost or Wrong, by the rules every
// place marks by (src/lib/markingRules.js; owner, 2026-12-21: "we need to
// standardize how each place marks"). Until then a flashcard counted wrong
// letters (matchAnswer's tolerance), so "tengo hombre" for "tengo hambre" and
// "sé manejar" for "no sé manejar" were "Close enough".
//
//   1. matchAnswer (answerMatch.js) says whether the answer IS one of the card's
//      answers: its lists of meanings, figures, articles left off, answers
//      accepted before. That is Right. A wrong accent or article it names is Wrong.
//   2. Anything else is compared word by word with the card's answers by the
//      Exercises key (markingKey.js): only slips is Almost, another form of
//      a verb or an article that doesn't agree is Wrong.
//   3. A near miss the key can't settle is Claude's (verdict null): a letter off
//      that makes another word, or a made-up form. The server marks it
//      (api/_lib/cardMark.js), with the full lists of real words first.
//   4. An answer near none of the card's is Wrong at once. If it is in fact as
//      good, "My answer should be accepted" has Claude look at it.
//
// Pure, plain JS: the page, the server and the tests import it.

import { matchAnswer, answersIn, splitArticle, startsWithGraveA, stripParens, pronounsRight, hasMeaningList, isDrill } from "./answerMatch.js";
import { makeMarking, SPANISH_KEY, plain, bare } from "./markingKey.js";
import { FRENCH_KEY } from "./frenchKey.js";
import { RULES } from "./markingRules.js";

// The lists of near words are the server's (cardWords/), handed in as `words`.
const SPANISH = makeMarking(SPANISH_KEY);
const FRENCH = makeMarking(FRENCH_KEY);

// ── English ──────────────────────────────────────────────────────────────
// The key for answers typed in English: only slips and real words, as English
// has no gender, and accents and articles that count.
const ENGLISH_MARKING = makeMarking({
  accentSlip: () => false,
  verbForms: {},
  nearWords: {},
  determiners: new Map(),
  determinerWhy: () => "",
  genderEnding: () => false,
  eitherGender: /$^/,
  truth: { yes: "True", no: "False" },
  nothing: null,
  accentChanges: "",
});
// Written out, so "I'm" is "I am" and "can't" differs from "can" by a word.
const CONTRACTIONS = [
  [/\bwon't\b/g, "will not"], [/\bcan't\b|\bcannot\b/g, "can not"], [/\bshan't\b/g, "shall not"],
  [/n't\b/g, " not"], [/\b(i)'m\b/g, "$1 am"], [/\blet's\b/g, "let us"],
  [/\b(he|she|it|that|there|what|who|where|how|when)'s\b/g, "$1 is"],
  [/'re\b/g, " are"], [/'ll\b/g, " will"], [/'ve\b/g, " have"],
];
// The same words for what the rules call no mistake: "a", "an" and "the", and
// "to" before a verb.
const LOOSE = new Set(["a", "an", "the", "to"]);
function english(s) {
  let t = String(s ?? "").toLowerCase().replace(/[’‘ʼ`]/g, "'");
  for (const [from, to] of CONTRACTIONS) t = t.replace(from, to);
  const words = plain(t).split(" ");
  const kept = words.filter((w) => !LOOSE.has(w));
  return (kept.length ? kept : words).join(" ");
}
// Small words an English sentence can often have or do without, or swap, and say
// the same: "I thought (that) I was late", "it should be fine" for "that should
// be fine". An answer that differs only by these is a near miss, so Claude's.
const SMALL = new Set("that this it its of for from in on at up out down over there here just so then any some very really own all both long do does did will would have has had am is are was were be been being got get my your his her our their".split(" "));
// "got", "became" and "was" before a feeling or a state say the same.
const BECAME = new Set(["got", "became", "was", "were"]);

// ── French ───────────────────────────────────────────────────────────────
// A past participle typed without the accent of its last é ("j'en ai achete"
// for "acheté") is another form of the verb, so Wrong (markingRules.js,
// "tense_accent"). The course's own verbs are listed (ACCENT_FORMS); a verb
// of the student's own cards is known by the "avoir" or "être" before it.
const AUX = new Set("ai as a avons avez ont avais avait avions aviez avaient aurai auras aura aurez auront aurais aurait aie ait aient suis es est sommes etes sont etais etait etions etiez etaient serai seras sera serez seront serais serait sois soit soient avoir etre".split(" "));
const BETWEEN = new Set("pas jamais deja bien mal tout trop encore toujours plus rien beaucoup vraiment enfin ete tous toutes".split(" "));
function participleAccent(typed, answer) {
  const words = (s) => plain(s).split(/[ ']/);
  const [t, a] = [words(typed), words(answer)];
  if (t.length !== a.length) return null;
  for (let i = 1; i < a.length; i++) {
    if (!/é(e?s?)$/.test(a[i]) || bare(a[i]) !== bare(t[i]) || /é(e?s?)$/.test(t[i]) || a[i].length < 4) continue;
    let j = i - 1;
    while (j > 0 && BETWEEN.has(bare(a[j]))) j--;
    if (AUX.has(bare(a[j]))) return `"${t[i]}" without its accent is another form of the verb; after "${a[j]}" it's the past participle, "${a[i]}".`;
  }
  return null;
}

// ── The verdict ──────────────────────────────────────────────────────────
const MARKING = { es: SPANISH, fr: FRENCH, en: ENGLISH_MARKING };
const right = { verdict: "right", rule: null, answer: "" };
const wrong = (rule, answer = "", reason = "") => ({ verdict: "wrong", rule, answer, reason });
const unsure = (answer) => ({ verdict: null, rule: null, answer });

// The words of a subject Spanish can leave out: "yo tengo" for "tengo".
const ES_SUBJECTS = new Set(["yo", "tu", "el", "ella", "usted", "nosotros", "nosotras", "ellos", "ellas", "ustedes"]);
const sorted = (s) => s.split(" ").sort().join(" ");

// Whether one text is the other with words left out: those words, or null.
function leftOut(long, short) {
  const out = [];
  let j = 0;
  const s = short.split(" ");
  for (const w of long.split(" ")) { if (j < s.length && w === s[j]) j++; else out.push(w); }
  return j === s.length && out.length ? out : null;
}

// The rule an answer the key settled comes under, from what it found.
function ruleOf(found) {
  if (found.mark === "accents") return "tense_accent";
  if (found.mark === "forms") return found.forms.some((f) => f.accent) ? "tense_accent" : found.forms.length ? "verb_form" : "agreement";
  return found.slips.some((s) => s.t.length > 1 || s.a.length > 1) ? "split_or_joined" : "misspelling";
}

// The verdict on a typed answer:
//   { verdict: "right" | "almost" | "wrong", rule, answer, reason }
//   verdict null: near one of the card's answers, but only Claude can say
//
//   lang      the language typed: "es", "fr" or "en"
//   correct   the card's own answer
//   alts      other right answers: the lesson's, and other cards' for the prompt
//   accepted  answers accepted before for this card ("My answer should be
//             accepted"). One with only slips stays Almost.
//   options   matchAnswer's options for this card
//   words     words(w): the real words a letter from w, or null for a word no
//             list covers (the server's lists). Without it every near miss off
//             by a letter is Claude's.
export function markCard({ typed, lang, correct, alts = [], accepted = [], options = {}, words = null }) {
  const own = [correct, ...alts].filter(Boolean);
  const m = matchAnswer(typed, correct, [...alts, ...accepted].filter(Boolean), options);
  if (m.match && !m.close) {
    if (lang === "fr") {
      const miss = accentMiss(typed, answersIn([...own, ...accepted], options.meanings));
      if (miss) return miss;
    }
    if (!accepted.length) return right;
    const without = matchAnswer(typed, correct, alts.filter(Boolean), options);
    if (without.match && !without.close) return right;
    // Right only because it was accepted: Almost, if only slips keep it from
    // one of the card's own answers.
    const keyed = againstCard({ typed, lang, answers: own, options, words: words || (() => []) });
    return keyed.verdict === "almost" ? keyed : right;
  }
  const keyed = againstCard({ typed, lang, answers: [...own, ...accepted], options, words: words || (() => null) });
  if (keyed.verdict === "right" || keyed.verdict === "almost") return keyed;
  if (m.wrongAccent) return keyed.verdict === "wrong" && keyed.reason ? keyed : wrong("tense_accent", correct);
  if (m.wrongArticle) return keyed.verdict === "wrong" && keyed.reason ? keyed : wrong("agreement", correct);
  return keyed;
}

// Whether a French answer that matches but for its accents has one that makes
// another form of the verb, in every answer it matches: that Wrong, or null.
function accentMiss(typed, answers) {
  let miss = null;
  for (const answer of answers) {
    const [t, a] = [plain(typed), plain(stripParens(answer) || answer)];
    if (bare(t) !== bare(a)) continue;
    const found = FRENCH.against(t, [a], { slips: false });
    const why = found?.mark === "accents" ? reasonOf(FRENCH, a, t) : participleAccent(t, a);
    if (!why) return null;
    miss ||= wrong("tense_accent", answer, why);
  }
  return miss;
}

function againstCard({ typed, lang, answers, options, words }) {
  const marking = MARKING[lang];
  const { exact = false, meanings = false, articles = "fr", exactWords = null, pronouns = null } = options;
  const list = exact
    ? answers.flatMap((a) => { const x = stripParens(a) || a; return x.includes("/") ? [x, ...x.split("/")] : [x]; })
    // A note in brackets can be typed or left out: "my (male) friend".
    : answersIn(answers.flatMap((a) => (lang === "en" && /\(/.test(a) ? [a, a.replace(/[()]/g, " ")] : [a])), meanings);
  const read = (s) => (lang === "en" ? english(stripParens(s) || s) : plain(stripParens(s) || s));
  // An article typed for an answer without one, or left off one with it, is no
  // mistake; two articles are compared as words.
  const split = (s) => splitArticle(s, exact || lang === "en" ? "none" : articles, startsWithGraveA(s));

  let almost = null, no = null, maybe = null;
  for (const answer of list) {
    let [t, a] = [read(typed), read(answer)];
    if (!t || !a) continue;
    const [ts, as] = [split(t), split(a)];
    if (!ts.article !== !as.article && ts.rest && as.rest) [t, a] = [ts.rest, as.rest];
    if (pronouns && !pronounsRight(typed, answer, pronouns)) {
      if (!no && marking.against(t, [a], { tell: true, words })) no = wrong("another_word", answer);
      continue;
    }
    const found = marking.against(t, [a], { tell: true, words });
    if (found?.mark === "right") return right;
    if (found?.mark === "slips" || found?.mark === "unsure") {
      // An irregular verb form, a number or a month typed for another one
      // ("setenta" for sesenta, "pude" for puede).
      const [tw, aw] = [t.split(" "), a.split(" ")];
      const other = exactWords && tw.length === aw.length && tw.some((w, i) => w !== aw[i] && exactWords.has(aw[i]) && exactWords.has(w) && bare(w) !== bare(aw[i]));
      if (other) no ||= wrong("another_word", answer);
      else if (found.mark === "unsure") maybe ||= unsure(answer);
      else if (!almost || found.slips.length < almost.n) almost = { n: found.slips.length, verdict: "almost", rule: ruleOf(found), answer, reason: reasonOf(marking, a, t) };
      continue;
    }
    if (found) { if (!no?.reason) no = wrong(ruleOf(found), answer, reasonOf(marking, a, t)); continue; }
    const [tb, ab] = [bare(t), bare(a)];
    // The same words in another order: Claude says whether the order counts.
    if (tb.includes(" ") && sorted(tb) === sorted(ab)) { maybe ||= unsure(answer); continue; }
    const missing = leftOut(ab, tb), added = leftOut(tb, ab);
    if (lang === "es" && (missing || added)?.every((w) => ES_SUBJECTS.has(w))) {
      // "él" and "tú" are subjects, "el" and "tu" may not be: Claude's to judge.
      if ((missing || added).some((w) => w === "el" || w === "tu")) { maybe ||= unsure(answer); continue; }
      return right;
    }
    if (lang === "en" && (missing || added)?.length <= 2 && (missing || added).every((w) => SMALL.has(w))) { maybe ||= unsure(answer); continue; }
    if (tb.includes(" ") && (missing || added) && (missing || added).length <= 2) {
      const by = missing ? `the answer has "${missing.join(" ")}", which yours leaves out` : `you added "${added.join(" ")}", which the answer doesn't have`;
      no ||= wrong("missing_or_added", answer, `One thing differs: ${by}.`);
      continue;
    }
    // "He was annoyed" and "he got annoyed"; "it should be fine" and "that
    // should be fine".
    if (lang === "en") {
      const [tw, aw] = [tb.split(" "), ab.split(" ")];
      if (tw.length === aw.length && tw.every((w, i) => w === aw[i] || (BECAME.has(w) && BECAME.has(aw[i])) || (tw.length > 2 && SMALL.has(w) && SMALL.has(aw[i])))) { maybe ||= unsure(answer); continue; }
    }
  }
  if (almost) { const { n: _n, ...v } = almost; return v; }
  return maybe || no || wrong("meaning");
}

// How one card is marked, by what kind of card it is: the page and the marking
// test (api/_lib/markingChecks.js) both ask here. `card` is { f, b, shownDir,
// cat }; `twoWay` whether it is asked both ways round; `exactFrench` and
// `exactPronouns` whether its lesson asks for them.
export function cardOptions(card, { course, twoWay = true, exactFrench = false, exactPronouns = false }) {
  const spanish = course === "es", english = card.shownDir === "fr";
  // A drill is marked exactly (isDrill, matchAnswer).
  const drill = isDrill(card, card.shownDir);
  // English typed for a word or phrase whose French has no comma: the
  // answer's commas separate meanings (see matchAnswer). A grammar card
  // too, when its French is a few words and its answer a ";" list: "en même
  // temps" = "at the same time; meanwhile" refused "at the same time"
  // (feedback #44, the owner, 2026-10-14). A rule's prose answer stays whole.
  const shown = stripParens(card.f) || "";
  const meaningList = twoWay || (/;/.test(String(card.b || "")) && shown.trim().split(/\s+/).length <= 4);
  return {
    lang: english && !drill ? "en" : spanish ? "es" : "fr",
    options: {
      // A lesson whose French must be exact (La négation) marks French typed
      // as a drill is marked.
      exact: drill || (!spanish && !english && exactFrench),
      meanings: english && !drill && meaningList && hasMeaningList(shown),
      // In Spanish, which leading words are articles depends on the answer's
      // language and the kind of card (see matchAnswer).
      articles: !spanish ? "fr" : english ? "en" : card.cat === "vocab" ? "es" : "none",
      // Spanish answers have their accents checked: a drill's and any card's
      // asked English side up (owner, 2026-10-22).
      accents: spanish && (!english || drill),
      // On a Spanish card the irregular verb forms, numbers and months are
      // marked exactly, whichever side is typed (owner, 2026-10-25): which
      // list (src/data/lessons/es/exactWords.js), or null.
      exactWords: !spanish ? null : english ? "en" : "es",
      // A lesson about pronouns has them marked exactly, both ways round.
      pronouns: !spanish && !drill && exactPronouns ? (english ? "en" : "fr") : null,
    },
  };
}

// Why the key marked it so, in the Exercises' words.
const reasonOf = (marking, answer, typed) => marking.keyReason({ prompt: "", answer }, typed);

// Rules that are only spelling: an accepted answer with these stays Almost.
export const SPELLING_RULES = new Set(RULES.filter((r) => r.verdict === "almost").map((r) => r.id));

// What a verdict is called on a card, as it always was inside the app: the
// tour, the tutor and the saved place read these.
export const RESULT_OF = { right: "correct", almost: "close", wrong: "wrong" };
