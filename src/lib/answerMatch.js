// Marking a typed flashcard answer against the card: fuzzy, and strict about
// gender. Cards and a lesson's test mark with it (src/FlashcardApp.jsx), and
// the tests and the lesson checker import it, so they check the live code.
//
// Pure, plain JS.

import { accentCounts, OLD_ACCENTS } from "./spanishAccents.js";
import { isConjugationDrill } from "./cardInstruction.js";
import { lessonIdOf } from "./lessonSource.js";

// Whether a card shown `dir` side first is a drill, answered in the language
// being learned ("vivre → je", "relatif → adverbe") and marked exactly. Only a
// real drill, a lesson card or one of the tutor's grammar cards ("Il pleut. →
// bien que"), which have a French answer by design (code check 2026-11-07, no.
// 12): a leftover rule card with an arrow ("si + imparfait → conditionnel") has
// English prose for an answer. The marking, the request to Claude about a
// disputed answer and the line that says which language to type all read it here.
export const isDrill = (card, dir) =>
  dir === "fr" && String(card?.f || "").includes("→") &&
  (isConjugationDrill(card.f) || !!lessonIdOf(card) || card.source === "tutor-chat");

// Strip accents, lowercase, remove parentheticals and punctuation
function normalize(s) {
  return s.toLowerCase()
    // Most keyboards have no œ or æ key: "une soeur" is how "une sœur" gets
    // typed, and it was marked wrong (2 edits on a short word, limit 0).
    .replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, "")
    // Curly quotes too: smart punctuation types ’, so "d’un air" and "d'un air" differ
    // by a character the reader can't see.
    // ¿ and ¡ open a Spanish question or exclamation (the Spanish module):
    // "Cómo estás?" typed without them is the same answer.
    // A leading elided l' ("l'eau", "l'IA") is the article l, so it may be
    // left off like le and la (code check 2026-11-07, no. 15). The apostrophe
    // is removed below, which made "l'eau" one word that never split.
    .replace(/^\s*l['’](?=\S)/, "l ")
    .replace(PUNCTUATION, "")
    .replace(/\s+/g, " ")
    .trim();
}
// The punctuation a typed answer ignores, kept in one place for normalize and
// keepAccents, which must split words the same way.
const PUNCTUATION = /[.,!?;:""''«»’‘“”…¿¡]/g;
// English particles are interchangeable / optional, but French articles carry gender
const EN_PARTICLES = new Set(["to", "the", "a", "an"]);
// Which leading words count as an article, by `articles` (see matchAnswer):
// both languages' for French (d' is no article: "abord" is not "d'abord"); in the Spanish module only the
// answer's own language, so a Spanish "le" (him, her) or "a" (to) is never
// set aside as a French or English article.
const ARTICLES = {
  fr: /^(to |the |a |an |le |la |les |un |une |des |du |de |l )/i,
  es: /^(el |la |los |las |un |una |unos |unas )/i,
  en: /^(to |the |a |an )/i,
};
// Separate leading article from content
// `graveA`: the text began with "à", which normalize() has made an "a": a
// French preposition, never the English article (code check 2026-11-07, no.
// 13), so "maison" is not "à la maison".
export const startsWithGraveA = (raw) => /^\s*à(\s|$)/i.test(String(raw || ""));
export function splitArticle(s, articles = "fr", graveA = false) {
  const re = ARTICLES[articles];
  const m = re && !(graveA && /^a /.test(s)) ? s.match(re) : null;
  if (m) {
    const article = m[0].trim().toLowerCase();
    return { article, rest: s.slice(m[0].length).trim() };
  }
  return { article: "", rest: s };
}
// Check if typed article is compatible with answer article
function articlesCompatible(tArt, aArt) {
  if (!tArt) return true; // user omitted article — lenient
  if (!aArt) return true; // answer has no article
  if (tArt === aArt) return true; // exact match
  // Both English → interchangeable (a/an/the/to)
  if (EN_PARTICLES.has(tArt) && EN_PARTICLES.has(aArt)) return true;
  // Any other pair is strict: French, and the Spanish module's el, los, las,
  // una, unos and unas, carry gender (un ≠ une, le ≠ la, "la mano" is not "el mano").
  return false;
}
// Damerau-Levenshtein edit distance (transpositions count as 1)
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({length: a.length+1}, () => new Array(b.length+1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i-1] === b[j-1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + cost
      );
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i-2][j-2] + 1);
      }
    }
  }
  return dp[a.length][b.length];
}
// Remove every parenthetical, nested or unclosed: "je suis allé (I went
// (passé)" never closes its outer group, and an unclosed group runs to the end.
export function stripParens(s) {
  let out = String(s || "");
  let prev;
  do { prev = out; out = out.replace(/\([^()]*\)/g, " "); } while (out !== prev);
  return out.replace(/\(.*$/, " ").replace(/\)/g, " ").replace(/\s+/g, " ").trim();
}
// Spanish answers are marked with the accents that change a verb's tense
// (owner, 2026-10-22: "accents must be checked"; 2026-10-26: "the accents
// shouldn't be a criteria for marking something incorrect, unless the word
// NEEDS the accent (for instance to determine the proper tense)"): "habló"
// is not "hablo", but "esta" is right for está, "tu" for tú and "ano" for
// año (src/lib/spanishAccents.js). The match itself is made with
// accents set aside, as before, so a typo elsewhere is still forgiven; then
// every typed word that is a word of the answer but for an accent that
// counts is a wrong answer. A word with a typo in it isn't judged for its
// accents: the tolerance has already judged it. French answers are marked as
// they always were, accents aside.
function keepAccents(s) {
  return String(s || "").toLowerCase().normalize("NFC")
    .replace(/\([^)]*\)/g, "")
    .replace(PUNCTUATION, "")
    .replace(/\s+/g, " ")
    .trim();
}
const withoutAccents = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const noTilde = (w) => w.replace(/ñ/g, "n");
function accentsRight(typed, answer) {
  const forms = new Map();
  for (const w of keepAccents(answer).split(" ")) {
    const k = withoutAccents(w);
    if (!forms.has(k)) forms.set(k, new Set());
    forms.get(k).add(w);
  }
  for (const w of keepAccents(typed).split(" ")) {
    const fs = forms.get(withoutAccents(w));
    if (!fs || fs.has(w)) continue;
    // A missing ñ is no mistake even on a word whose accent counts: "bano"
    // for baño (code check 2026-11-07, no. 19). Only the vowel's accent
    // decides: "enseño" for enseñó is still the wrong tense.
    if ([...fs].some((f) => noTilde(f) === noTilde(w))) continue;
    if (OLD_ACCENTS.has(w) && fs.has(OLD_ACCENTS.get(w))) continue;
    if (![...fs].some(accentCounts)) continue;
    return false;
  }
  return true;
}
// The words of the answer that must be typed exactly (owner, 2026-10-25),
// accents included where they change a verb's tense: those on `exactWords`,
// a Map from each to the spellings that count as typing it
// (src/data/lessons/es/exactWords.js: the Spanish lessons' irregular verb
// forms, numbers and months), and any word with a figure in it. "right" when
// each was typed, "accent" when one was typed but for an accent that counts,
// and "missing" when one wasn't typed at all: "poní" for puse, "setenta" for
// sesenta, "July" for June.
// Each typed word that is another spelling of an exact word the answer has
// becomes that word: "3" for three, "7th" for seventh (code check 2026-11-07,
// no. 18). Without it the figure counted only where the typo tolerance
// happened to cover the difference.
function foldFigures(typed, answer, exactWords) {
  const swap = new Map();
  for (const w of keepAccents(answer).split(" ")) {
    const ways = exactWords.get(w);
    if (ways) for (const x of ways) if (x !== w) swap.set(x, w);
  }
  if (!swap.size) return typed;
  return String(typed).split(/(\s+)/).map((part) => {
    const k = keepAccents(part);
    return swap.has(k) ? swap.get(k) : part;
  }).join("");
}
function exactWordsTyped(typed, answer, exactWords) {
  if (!exactWords) return "right";
  const want = keepAccents(answer).split(" ").filter((w) => exactWords.has(w) || /\d/.test(w));
  if (!want.length) return "right";
  const words = keepAccents(typed).split(" ");
  const asTyped = new Set(words);
  // A number typed without its hyphen ("forty five") is the same words
  // (code check 2026-11-07, no. 14); "forty four" still isn't forty-five.
  const spaced = ` ${words.join(" ").replace(/-/g, " ")} `;
  const bare = new Set(words.map(withoutAccents));
  let accent = false, slip = false;
  for (const w of want) {
    const ways = exactWords.get(w) || [w];
    if (ways.some((x) => asTyped.has(x) || (x.includes("-") && spaced.includes(` ${x.replace(/-/g, " ")} `)))) continue;
    if (!ways.some((x) => bare.has(withoutAccents(x)))) {
      if (words.some((t) => isSlipOf(t, w, exactWords))) { slip = true; continue; }
      return "missing";
    }
    if (accentCounts(w)) accent = true;
  }
  return accent ? "accent" : slip ? "slip" : "right";
}

// A misspelling of an exact word, not another form of it (owner,
// 2026-11-29: "ayer buqué" for "ayer busqué" is "literally a misspelling").
// It is close enough, like a slip anywhere else in the sentence, when it is
// one letter missing, extra, wrong or swapped with its neighbour, and:
//  - it is not a word of its own on the list: "setenta" for sesenta, "julio"
//    for junio, "pude" for puede stay wrong;
//  - the last two letters, which carry the person and the tense, are the
//    answer's: "pusa" for puse is not a slip;
//  - it is not the irregular part undone, the mistake the card is there to
//    catch: "quero" for quiero (ie), "pedió" for pidió and "dormió" for
//    durmió (stem vowel), "llegé" for llegué (the u after g), "leió" for
//    leyó, "empezé" for empecé, "conoco" for conozco, "salo" for salgo.
// Words of three letters or fewer are always exact ("soy", "fui", "he").
const UNDONE_SWAPS = new Set(["i>e", "e>i", "o>u", "u>o", "y>i", "i>y", "c>z", "z>c", "g>j", "j>g"]);
function isSlipOf(t, w, exactWords) {
  if (!t || w.length < 4 || exactWords.has(t)) return false;
  if (editDistance(t, w) !== 1) return false;
  if (t.slice(-2) !== w.slice(-2)) return false;
  if (t.length === w.length - 1) {
    // Every place a letter of w could have been dropped to give t.
    for (let i = 0; i < w.length; i++) {
      if (w.slice(0, i) + w.slice(i + 1) !== t) continue;
      const c = w[i], next = w[i + 1] || "", prev = w[i - 1] || "";
      if (c === "i" && /[eé]/.test(next)) return false;
      if (c === "u" && prev === "g" && /[eéií]/.test(next)) return false;
      if (c === "g" && /[oa]/.test(next)) return false;
      if (c === "z" && next === "c") return false;
      if (c === "y") return false;
    }
    return true;
  }
  if (t.length === w.length) {
    const at = [...w].findIndex((c, i) => c !== t[i]);
    const swapped = t[at] === w[at + 1] && t[at + 1] === w[at];
    if (!swapped && UNDONE_SWAPS.has(`${withoutAccents(w[at])}>${withoutAccents(t[at])}`)) return false;
    return true;
  }
  return true;
}

// The pronouns of a lesson whose cards are about pronouns (a lesson with
// `exactPronouns`, such as Les pronoms; owner, 2026-12-15) must be the
// answer's, all of them and in its order. The typo tolerance passed "Je les
// connais bien" for "Je la connais bien": 268 of 293 wrong-pronoun answers
// tried. A slip in any other word is still close enough. Since 2026-12-29
// the relative pronouns qui, que (qu'), quoi and dont count too (Les pronoms
// relatifs): "C'est l'homme qui j'aime" is Wrong for "que j'aime".
const PRONOUNS = {
  fr: new Set("je tu il elle on nous vous ils elles me te se le la l les lui leur y en ca cela moi toi eux qui que quoi dont".split(" ")),
  en: new Set("i you he she it we they me him her us them".split(" ")),
};
// "J'en ai" and "je en ai" have the same pronouns; which of le and la an l'
// stands for is the card's own question, so l' is kept apart from both.
const ELIDED = { j: "je", m: "me", t: "te", s: "se", qu: "que" };
function pronounsOf(text, lang, answer = "") {
  const words = (x) => withoutAccents(keepPunctuated(x)).split(/[^a-z0-9']+/).filter(Boolean);
  // "jen parle" typed for "j'en parle": its apostrophe is forgiven, as ever.
  const whole = new Map(words(answer).filter((w) => w.includes("'")).map((w) => [w.replace(/'/g, ""), w]));
  return words(text)
    .flatMap((w) => (whole.get(w) ?? w).split("'"))
    .map((w) => (lang === "fr" ? ELIDED[w] ?? w : w))
    .filter((w) => PRONOUNS[lang].has(w));
}
const keepPunctuated = (x) => (stripParens(x) || "").toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'");
export const pronounsRight = (typed, answer, lang) =>
  pronounsOf(typed, lang, answer).join(" ") === pronounsOf(answer, lang).join(" ");

// Match typed answer against correct answer, handling alternatives and fuzz.
//
// `exact` turns the fuzz off: the typed answer must equal one of the
// alternatives once case, accents, punctuation and parentheses are set aside.
// It is for French-answered grammar drills, where the typo tolerance accepted
// exactly the mistakes being drilled — "je vend" for je vends, "il dois" for
// il doit, "que j'aie" for que j'aille, chères and chèrement for cher,
// évidamment for évidemment — and a "Close enough" counts as remembered.
//
// `meanings`: the answer is a list of English meanings, so every part
// between commas or semicolons is an answer on its own, however long. "ça
// sert à rien" = "that serves no purpose, that's useless" refused "that's
// useless" (the owner, 2026-10-09) because "that serves no purpose" is four
// words. Only when the side shown is a few words with no comma (see
// hasMeaningList): "Quand il pleut, je reste à la maison" = "When it rains, I
// stay at home" is one sentence, and "I stay at home" isn't the answer. The
// whole answer, all its meanings typed, is right as well.
//
// `articles` says which leading words are articles, which may be left off
// and must have the right gender: "fr", the French app's (French and English
// together); in the Spanish module "en" for an English answer, "es" for a
// Spanish word card, and "none" for a Spanish phrase, where a leading le, la
// or lo is a pronoun, so a wrong one isn't called a wrong article. (The
// tolerance below still lets a slightly shorter answer through, as on French
// phrase cards; the lessons test pronouns on exact cards.)
//
// `accents`: the answer is Spanish, and its accents that change a verb's
// tense are checked (see accentsRight). A match that is right but for such an
// accent ("hablo" for habló) is { match: false, wrongAccent: true }.
//
// `exactWords`: words the tolerance must not touch, on a Spanish card the
// irregular verb forms, numbers and months (see exactWordsTyped). A near miss
// is still a match, but only with each of them typed as the answer has it:
// "Ayer puse la computadora en la sla" is close enough, "Ayer poní la
// computadora en la sala" is wrong, and "Ayer pusé…" is right, its accent
// changing no tense.
//
// `pronouns`: "fr" or "en", the language typed, on a card of a lesson about
// pronouns. A near miss must have the answer's pronouns (see pronounsRight).
// Whether the English for a shown word or phrase may be a list of meanings,
// each right on its own. Only for a word or short phrase without a comma: a
// sentence's English is one answer, so "If I were you" alone isn't right for
// "Yo en tu lugar no le diría nada" = "If I were you, I wouldn't tell him
// anything" (code check 2026-11-07, no. 3), and "Quand il pleut, je reste à
// la maison" isn't answered by "I stay at home".
export function hasMeaningList(shown) {
  const text = String(shown || "").trim();
  return !!text && text.split(/\s+/).length <= 4 && !/[,;→]/.test(text);
}

// "LA" (or "L.A.") typed for an answer that says Los Ángeles is Los Ángeles
// (feedback #59, the owner, 2026-10-30: "LA always means los angeles"). It
// is spelled as the answer spells it, so the Spanish accent is never what
// makes it wrong. Only in capitals: a lower-case "la" is the Spanish article.
function spellOutLA(typed, answers) {
  const name = answers.map((a) => String(a || "").match(/Los [ÁA]ngeles/i)?.[0]).find(Boolean);
  return name ? String(typed).replace(/(^|[^\p{L}])L\.? ?A\.?(?!\p{L})/gu, `$1${name}`) : typed;
}

// Every answer that `sources` (a card's answer and its alternates) hold, each on
// its own. cardMarking.js marks a near miss against the same ones.
export function answersIn(sources, meanings = false) {
  // Build list of valid answers: the correct one plus any alternates, plus
  // slash-separated synonyms like "mémoriser / retenir" or "un vendeur / une vendeuse"
  const alternatives = [];
  for (const src of sources) {
    // Split on / , ; | to get individual acceptable answers — BUT only if
    // every resulting piece is short enough to be a word-level alternative
    // (gendered forms, short synonyms, glosses). Long phrases with commas
    // like "i wrote correctly except for trahison, which should be betrayal"
    // must not decompose into standalone clauses, or a user typing the rest
    // of the sentence right with one wrong word still matches a clause as a
    // substring. Slashes are always split (they're always synonym markers).
    //
    // Parentheticals go BEFORE the split. "seul (only; sole)" used to split on
    // the semicolon inside its own gloss into "seul (only" and "sole)", neither
    // of which normalize() could clean, so typing "seul" was marked wrong.
    const slashParts = (stripParens(src) || src).split(/\//).map(s => s.trim()).filter(Boolean);
    for (const sp of slashParts) {
      const subParts = sp.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
      const tooLong = !meanings && subParts.some(
        p => p.split(/\s+/).filter(Boolean).length >= 4 || p.length >= 20
      );
      if (tooLong) {
        alternatives.push(sp);
      } else {
        // The whole answer is right too, and tried first, so typing all of
        // it is an exact match, not a "Close enough" against one of its parts.
        if (subParts.length > 1) alternatives.push(sp);
        for (const ap of subParts) alternatives.push(ap);
      }
    }
  }
  return alternatives;
}

export function matchAnswer(typed, correct, extraAlts = [], { exact = false, meanings = false, articles = "fr", accents = false, exactWords = null, pronouns = null } = {}) {
  typed = spellOutLA(typed, [correct, ...extraAlts]);
  const t = normalize(typed);
  if (!t) return { match: false };

  const sources = [correct, ...extraAlts];
  const alternatives = answersIn(sources, meanings);

  if (exact) {
    // Only "/" separates answers here. The comma/semicolon split above is for
    // glosses, and in an exact answer a comma is part of it: "Oui, j'y vais"
    // split into "Oui" and "j'y vais" would accept "oui" and refuse the whole.
    const pool = sources.flatMap((src) => { const x = stripParens(src) || src; return [x, ...x.split("/")]; });
    const hits = pool.filter((alt) => normalize(alt) && normalize(alt) === t);
    if (!hits.length) return { match: false };
    if (!accents || hits.some((alt) => accentsRight(typed, alt))) return { match: true };
    return { match: false, wrongAccent: true };
  }

  // An answer right but for its accents, kept while the other answers are
  // tried: one of them may be right with them.
  let accentMiss = false;
  // Likewise an answer right but for its article's gender: "une enfant" is
  // the wrong article for "un enfant", but right once accepted as an
  // alternate, so every alternative is tried before saying so (code check
  // 2026-11-07, no. 1).
  let articleMiss = false;
  // A near match on one answer is kept while the rest are tried, so one
  // typed exactly wins: "muchas" is right, not close enough, for "mucho /
  // mucha / muchos / muchas" (feedback #65, the owner, 2026-11-18).
  let closeHit = null;

  for (const alt of alternatives) {
    const a = normalize(alt);
    if (!a) continue;
    // A figure typed for a number word ("3" for three) is that word.
    const typedHere = exactWords ? foldFigures(typed, alt, exactWords) : typed;
    const tt = normalize(typedHere);
    // Split article off both sides
    const typedSplit = splitArticle(tt, articles, startsWithGraveA(typed));
    const answerSplit = splitArticle(a, articles, startsWithGraveA(alt));
    // Enforce French gender on articles
    if (!articlesCompatible(typedSplit.article, answerSplit.article)) {
      // Record that the article was wrong specifically, so we can feedback
      // "wrong article" instead of just "wrong"
      if (normalize(typedSplit.rest) === normalize(answerSplit.rest)) articleMiss = true;
      continue;
    }
    const tRest = typedSplit.rest;
    const aRest = answerSplit.rest;
    // Exact match
    if (tRest === aRest) {
      if (accents && !accentsRight(typedHere, alt)) { accentMiss = true; continue; }
      return { match: true };
    }
    // Every match below forgives something, but never in one of exactWords:
    // one typed wrong fails this answer, one wrong only in its accents is
    // wrong for them.
    const exactAre = pronouns && !pronounsRight(typedHere, alt, pronouns) ? "missing"
      : exactWordsTyped(typedHere, alt, exactWords);
    // Substring match (user typed part of a longer answer)
    if ((aRest.includes(tRest) && tRest.length >= Math.max(4, aRest.length - 3)) ||
        (tRest.includes(aRest) && aRest.length >= 4)) {
      if (exactAre === "missing") continue;
      if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
      { closeHit ??= { match: true, close: true }; continue; }
    }
    // Token-set overlap: only accepts word-order changes, not wrong/missing words.
    // Previous 0.8 threshold let "betrayal" pass for "trahison" in long phrases.
    const tTokens = new Set(tRest.split(/\s+/).filter(x => x.length >= 2));
    const aTokens = new Set(aRest.split(/\s+/).filter(x => x.length >= 2));
    if (tTokens.size >= 2 && aTokens.size >= 2) {
      let shared = 0;
      for (const tok of tTokens) if (aTokens.has(tok)) shared++;
      if (shared === tTokens.size && shared === aTokens.size) {
        if (exactAre === "missing") continue;
        if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
        { closeHit ??= { match: true, close: true }; continue; }
      }
    }
    // Fuzzy: edit distance within threshold
    const dist = editDistance(tRest, aRest);
    const longest = Math.max(tRest.length, aRest.length);
    const threshold = longest <= 4 ? 0 : longest <= 8 ? 1 : longest <= 14 ? 2 : 3;
    if (dist <= threshold) {
      if (exactAre === "missing") continue;
      if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
      if (dist === 0) return { match: true };
      closeHit ??= { match: true, close: true };
      continue;
    }
  }
  if (closeHit) return closeHit;
  if (articleMiss) return { match: false, wrongArticle: true };
  return accentMiss ? { match: false, wrongAccent: true } : { match: false };
}
