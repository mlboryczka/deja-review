// The marking rules, once: what makes a typed answer Right, Almost or Wrong
// (owner, 2026-12-21: one list that every place that marks goes by). Every set
// of instructions Claude gets about marking is built from this list
// (api/_lib/exercises.js, answerChecks.js, cardWhy.js, cardMark.js), and the
// answer key (src/lib/exerciseMarking.js, cardMarking.js) names the same rules
// in its verdicts. A rule is changed here, in the key where the key applies it,
// and nowhere else.
//
// The owner's decisions behind them: 2026-10-26 (an accent counts only where it
// changes the tense), 2026-11-07 (any number of slips is Almost, and Almost
// counts as right), 2026-11-16 (a verb in another form, or a made-up form, is
// Wrong), 2026-11-28 (an article or demonstrative that doesn't agree is Wrong)
// and 2026-12-12 ("tenir" for "tener", accepted after Claude refused it: the
// wrong vowel in an infinitive's ending is a slip).
//
// The texts go to Claude, so they have no double quotation marks: with a
// structured reply those cut Claude's notes short (2026-11-07).
//
// Pure, plain JS: the page, the server and the tests import it.

export const RULES = [
  {
    id: "misspelling", verdict: "almost", name: "a misspelling",
    es: "a word of three letters or more off by one letter (one wrong, missing, extra or swapped letter), where the right word is plainly meant and what was typed is no other real word and no other form of the verb ('dabe' for 'debe', 'vendador' for 'vendedor', 'caminaro' for 'caminaron', 'escribaieron' for 'escribieron')",
    fr: "a word of three letters or more off by one letter (one wrong, missing, extra or swapped letter), where the right word is plainly meant and what was typed is no other real word and no other form of the verb ('maisn' for 'maison', 'françias' for 'français')",
    en: "a word of three letters or more off by one letter (one wrong, missing, extra or swapped letter), where the right word is plainly meant and what was typed is no other real word ('recieve' for 'receive', 'hosue' for 'house')",
  },
  {
    id: "split_or_joined", verdict: "almost", name: "a word split or joined",
    es: "one word written as two, or two as one ('por que' for 'porque', 'aveces' for 'a veces')",
    fr: "one word written as two, or two as one ('parceque' for 'parce que', 'aujourd hui' for 'aujourd'hui')",
    en: "one word written as two, or two as one ('some times' for 'sometimes')",
  },
  {
    id: "infinitive_ending", verdict: "almost", name: "the wrong vowel in an infinitive's ending",
    es: "an infinitive with the wrong vowel in its ending, when that makes no other real verb ('tenir' for 'tener', 'escriber' for 'escribir')",
    fr: "an infinitive with the wrong vowel in its ending, when that makes no other real verb ('choiser' for 'choisir')",
  },
  {
    id: "another_word", verdict: "wrong", name: "another word",
    es: "another real word, even one letter off ('hombre' for 'hambre', 'pero' for 'perro', 'mesas' for 'meses'), including a different one- or two-letter word ('me' for 'se', 'de' for 'en'), and a word off by more than one letter, which isn't two slips",
    fr: "another real word, even one letter off ('cher' for 'chez', 'poisson' for 'boisson'), including a different one- or two-letter word ('me' for 'te', 'de' for 'en'), and a word off by more than one letter, which isn't two slips",
    en: "another real word, even one letter off ('form' for 'from', 'she' for 'he' where the card says who is meant)",
  },
  {
    id: "verb_form", verdict: "wrong", name: "another form of the verb",
    es: "another real form of the verb, in another person, tense or mood, even one letter off, because it is not a misspelling ('pones' for 'pone' with 'usted', 'trabajo' for 'trabajé', 'se vistan' for 'se visten', 'suena' for 'sonó')",
    fr: "another real form of the verb, in another person, tense or mood, even one letter off, because it is not a misspelling ('parles' for 'parle' with 'il', 'je parle' for 'j'ai parlé', 'finissent' for 'finissons'), and a past participle that doesn't agree ('elle est allé' for 'elle est allée')",
    en: "another tense or person of the verb ('I go' for 'I went')",
  },
  {
    id: "tense_accent", verdict: "wrong", name: "an accent that makes another form of the verb",
    es: "an accent that changes a verb's tense or person ('hablo' for 'habló', 'llego' for 'llegó', 'busque' for 'busqué')",
    fr: "an accent that makes another form of the same verb ('parle' for 'parlé', 'achète' for 'acheté')",
  },
  {
    id: "made_up_form", verdict: "wrong", name: "a made-up form of the verb",
    es: "a conjugated verb form that doesn't exist, from a wrong stem or ending ('fuemos' for 'fuimos', 'tuvio' for 'tuvo', 'pongio' for 'pongo', 'venemos' for 'venimos', 'hize' for 'hizo', 'dormo' for 'duermo')",
    fr: "a conjugated verb form that doesn't exist, from a wrong stem or ending ('je suis alli' for 'je suis allé', 'ils faisent' for 'ils font', 'nous voulont' for 'nous voulons')",
  },
  {
    id: "agreement", verdict: "wrong", name: "the wrong gender, number or distance",
    es: "a word of the wrong gender or number, even one letter off, because it is not a misspelling: an article, a demonstrative, an adjective or a noun that doesn't agree ('la mapa' for 'el mapa', 'las problemas' for 'los problemas', 'este días' for 'estos días', 'a la seis' for 'a las seis', 'de la' for 'del', 'españoles' for 'españolas' about women, 'son nuevo' for 'son nuevos'); and a demonstrative of the wrong distance ('estos', near the speaker, for 'esos', near the person spoken to, where the sentence puts it there ('que tienes ahí'))",
    fr: "a word of the wrong gender or number, even one letter off, because it is not a misspelling: an article, a determiner, an adjective or a noun that doesn't agree ('le maison' for 'la maison', 'ces livre' for 'ce livre', 'une grand maison' for 'une grande maison', 'ce ami' for 'cet ami', 'celle' for 'celles', 'ma amie' for 'mon amie')",
  },
  {
    id: "missing_or_added", verdict: "wrong", name: "a word left out or added",
    es: "a word left out or added that the sentence needs or that changes it ('tengo hermanos' for 'no tengo hermanos'); a subject pronoun Spanish can leave out ('yo tengo' for 'tengo') is no mistake",
    fr: "a word left out or added that the sentence needs or that changes it ('je veux' for 'je ne veux pas'), and a missing elision ('je ai' for 'j'ai', 'le ami' for 'l'ami')",
    en: "a word left out or added that changes the meaning ('I can go' for 'I can't go')",
  },
  {
    id: "meaning", verdict: "wrong", name: "another meaning",
    es: "a different meaning, even in correct Spanish, or an answer that doesn't do what is asked (the present where the preterite is asked for)",
    fr: "a different meaning, even in correct French, or an answer that doesn't do what is asked (the present where the passé composé is asked for)",
    en: "a different meaning, even in correct English",
  },
];

export const RULE_IDS = RULES.map((r) => r.id);
export const ruleOf = (id) => RULES.find((r) => r.id === id) || null;

// What is no mistake at all, and the cases where either gender is right.
const NO_MISTAKE = {
  es: "- Any other missing or wrong accent, and a missing ñ, is no slip at all: the answer is 'right' if it is otherwise right ('estan' for 'están', 'esta' for the verb 'está', 'tu' for 'tú', 'como' for 'cómo', 'manana' for 'mañana').\n- Where nothing says whether a man or a woman is meant, either gender is right ('cansado' or 'cansada' for 'I am tired').",
  fr: "- Any other missing or wrong accent, a ç written as c, and a hyphen or apostrophe missing or added are no slip at all: the answer is 'right' if it is otherwise right ('ete' for 'été', 'a' for 'à', 'ou' for 'où', 'ca' for 'ça', 'est ce que' for 'est-ce que').\n- Where nothing says whether a man or a woman is meant, either gender is right ('content' or 'contente' for 'I am happy', 'allé' or 'allée' for 'I went').",
  en: "- 'a', 'an' and 'the' are interchangeable, 'to' before a verb can be left out, and 'got', 'became' and 'was' before a word for a feeling or state are interchangeable: none of these is a mistake.",
};

// The list as Claude reads it. `lang` is the language the answer is typed in.
export function rulesText(lang) {
  const of = (verdict) => RULES.filter((r) => r.verdict === verdict && r[lang]).map((r) => `  - ${r.id}: ${r[lang]}.`).join("\n");
  return [
    "- 'almost': with its slips corrected, the answer would be 'right'. Any number of slips is still 'almost'. Only these are slips:",
    of("almost"),
    "- 'wrong': the answer has any one of these, whatever slips it has besides:",
    of("wrong"),
    NO_MISTAKE[lang],
  ].join("\n");
}
