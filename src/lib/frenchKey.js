// The answer key's marking for the French Exercises and Dialogues (test app,
// 2026-11-25; owner: "extend the spanish dialogue and exercises modules to
// french"). The same marking as Spanish (src/lib/exerciseMarking.js), with
// French words:
//
//   right    one of the key's answers, capitals, punctuation, hyphens and
//            spaces aside, and accents too but for those that count. As in
//            Spanish (owner, 2026-10-26: "the accents shouldn't be a
//            criteria for marking something incorrect, unless the word NEEDS
//            the accent (for instance to determine the proper tense)"), an
//            accent counts only when the word typed is then another real
//            form of the same verb: "parle" for "parlé" (present for past
//            participle) is Wrong, "ete" for "été" and "a" for "à" are right
//   almost   one of them with only small slips: a word that isn't a verb off
//            by one letter ("maisn"), one word written as two or two as one
//   wrong    one of them but for another real form of a verb, even one letter
//            off (owner, 2026-11-16, in Spanish: "you have to be able to
//            discern a misspelling from an inaccurate verb form"): "parles"
//            for "parle", "finissent" for "finissons"; or for an article or
//            determiner of another gender or number (owner, 2026-11-28, in
//            Spanish: "it's masculine and i said feminine. that's always wrong
//            across the board for all answers"): "le maison", "ces livre"
//   null     Claude decides (api/_lib/exercises.js): a right answer the key
//            doesn't list, a verb a letter off that makes no real form (a
//            typo is Almost, a made-up form Wrong), an ending that says who
//            is meant ("allée" where the key has "allé", "contente" for
//            "content"), which may be just as right, and a word off only by a
//            final s ("petit" for "petits"), which may not agree
//
// The verb forms are src/data/exercises/fr/verbForms.js, made by
// scripts/fr-verb-forms.mjs from the Lefff's French conjugations.

import { determinerReason } from "./markingKey.js";
import { VERB_FORMS, ACCENT_FORMS } from "../data/exercises/fr/verbForms.js";

const low = (w) => String(w ?? "").normalize("NFC").toLowerCase();

// Whether a slip in the accents of `right`, a word of the right answer, makes
// the answer wrong: its accents are all that tells it from another form of the
// same verb ("parlé" and "parle", "achète" and "acheté"). Anywhere else an
// accent is no mistake: "a" for "à", "ou" for "où", "ca" for "ça", "ete" for
// "été", and a ç written as c. As in Spanish, whatever else is typed in place
// of the word is the slip; the key then marks it Wrong (another form of the
// verb), not Almost.
export const accentSlip = (typed, right) => {
  const [t, r] = [low(typed), low(right)];
  return t !== r && Object.hasOwn(ACCENT_FORMS, r);
};

// The articles and determiners. Two of one set are one word in another gender
// or number: "la" where the key has "le", "ces" where it has "cette". ("Le",
// "la" and "les" are pronouns too, as "la" and "las" are in Spanish: the same
// mistake either way.) "cet", "mon", "ton" and "son" are also the words before
// a vowel or a silent h ("cet ami", "mon amie"). "Celle" and "celles" are here
// because they are one letter apart (owner, 2026-12-26); "celui" and "ceux"
// are never near enough to be taken for a slip.
const FR_DETERMINERS = new Map(
  [
    ["le", "m", "s", 0], ["la", "f", "s", 0], ["les", null, "p", 0],
    ["un", "m", "s", 1], ["une", "f", "s", 1], ["des", null, "p", 1],
    ["ce", "m", "s", 2], ["cet", "m", "s", 2], ["cette", "f", "s", 2], ["ces", null, "p", 2],
    ["mon", "m", "s", 3], ["ma", "f", "s", 3], ["mes", null, "p", 3],
    ["ton", "m", "s", 4], ["ta", "f", "s", 4], ["tes", null, "p", 4],
    ["son", "m", "s", 5], ["sa", "f", "s", 5], ["ses", null, "p", 5],
    ["notre", null, "s", 6], ["nos", null, "p", 6], ["votre", null, "s", 7], ["vos", null, "p", 7],
    ["au", "m", "s", 8], ["aux", null, "p", 8],
    ["quel", "m", "s", 9], ["quelle", "f", "s", 9], ["quels", "m", "p", 9], ["quelles", "f", "p", 9],
    ["tout", "m", "s", 10], ["toute", "f", "s", 10], ["tous", "m", "p", 10], ["toutes", "f", "p", 10],
    ["celle", "f", "s", 11], ["celles", "f", "p", 11],
  ].map(([w, gender, number, set]) => [w, { set, gender: gender || undefined, number }])
);
const FR_NOT_NOUNS = new Set(["est", "sont", "etait", "et", "ou", "de", "du", "des", "que", "qui", "tres", "plus", "ne", "pas", "en", "a", "au", "y", "me", "te", "se", "nous", "vous", "lui", "leur"]);
const vowelStart = (w) => /^[aeiouyhàâäéèêëîïôöûüœæ]/i.test(String(w || ""));
// Before a vowel or a silent h, "ce" is "cet", and "ma", "ta", "sa" are
// "mon", "ton", "son".
const frSpecial = (t, r, after, T, R) => {
  const like = after ? `, like "${after}"` : "";
  if (r === "cet" && t === "ce") return `"ce" becomes "cet" before a word that starts with a vowel or a silent h${like}, so it's "cet".`;
  if (r === "ce" && t === "cet") return `"cet" is only for a word that starts with a vowel or a silent h, so here it's "ce".`;
  // No noun follows these two: they stand for one.
  if (r === "celles" && t === "celle") return `"${T}" stands for one thing, but here it's more than one, so it's "${R}".`;
  if (r === "celle" && t === "celles") return `"${T}" stands for more than one thing, but here it's only one, so it's "${R}".`;
  if (["mon", "ton", "son"].includes(r) && ["ma", "ta", "sa"].includes(t) && vowelStart(after)) return `"${T}" becomes "${R}" before a word that starts with a vowel or a silent h${like}, so it's "${R}".`;
  return null;
};

// An ending that says who is meant, which only Claude can judge: an e that
// makes a word feminine, with or without the plural s ("allé" and "allée",
// "contents" and "contentes", "pris" and "prise"). A plural s alone is
// Claude's to judge too (exerciseMarking.js): "petit" where the key has
// "petits" may not agree.
const plusE = (a, b) => a + "e" === b || b + "e" === a;
export const genderEnding = (a, b) =>
  plusE(a, b) || (a.endsWith("s") && b.endsWith("s") && plusE(a.slice(0, -1), b.slice(0, -1)));

// An infinitive with the wrong ending: "choiser" for "choisir".
const infinitiveSlip = (t, w) => /(er|ir)$/.test(t) && /(er|ir)$/.test(w) && t.slice(0, -2) === w.slice(0, -2);

// Nouns either gender can be, so "un" or "une" before them is Claude's to
// judge ("une élève", "un élève"). Compared without accents.
const EITHER_GENDER = /(iste|aire|eve|egue|ulte|ade|enfant|guide|juge|ministre)s?$/;

export const FRENCH_KEY = {
  accentSlip,
  verbForms: VERB_FORMS,
  determiners: FR_DETERMINERS,
  determinerWhy: determinerReason({ determiners: FR_DETERMINERS, notNouns: FR_NOT_NOUNS, verbForms: VERB_FORMS, special: frSpecial }),
  genderEnding,
  infinitiveSlip,
  eitherGender: EITHER_GENDER,
  truth: { yes: "Vrai", no: "Faux" },
  nothing: null,
  accentChanges: "verb form",
};
