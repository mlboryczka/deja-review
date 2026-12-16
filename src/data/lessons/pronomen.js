// Le pronom EN — built 2026-11-15 from Laura Caufour's LFL METHOD sheets in
// Google Drive (Français / Le pronom EN): "Le pronom EN" and "EXERCICES - Le
// pronom EN" (file ids in .claude/topic-lessons-draft/pronomen/sources.md).
// One of her topic lessons, in no stage (owner, 2026-11-13). She has no
// answer key for it: every answer here was written for the app and checked.
//
// Each entry is [front, back, category, section, previousFront?, previousBack?].
//
// REBUILT 2026-12-16, like Les pronoms (owner: "Yes, replace the 29"). The 29
// grammar cards went: rewrite a sentence "avec en", or answer a question in a
// full sentence. 21 short sentences made from their answers replaced them, and
// her 17 phrases and expressions stayed. Every card is asked both ways round,
// and an independent AI reader checked all 38.
//
//   - A card shows one English translation; the other right answers are in
//     ALSO_RIGHT. Brackets say what "it" or "them" is, or which verb to use,
//     and never "en".
//   - `exactPronouns`: the pronouns must be the answer's, in its order.
//   - Eight old cards have no sentence of their own, because each repeats
//     another card here or in Les pronoms.
//
// OVERLAP: Leçon 20 has y and "je m'en vais" as an answer to "je pars";
// Leçon 17 has amounts with de; Les pronoms has en among the other pronouns.
// No front here is used by another lesson. Her exercises are on the Exercises
// page. Her lesson's pronunciation part is not a card and not in the notes.
//
// DEPARTURES FROM HER SHEETS:
//   - Her phrase "Combien tu en a pris ?": as.
//   - Her ex. 7 no. 3, "Combien d'exercices tu as fait ?": faits, since
//     combien d'exercices comes before the verb. The answer, "J'en ai fait
//     5", has no -s: en never makes the participle change.
//   - Her expression "En avoir raz-le-bol": ras-le-bol. Not a card.
//   - Her expression "En être quelque part": the notes give it as "en être
//     (où)", the way it's said.
//   - Her list of verbs with de is in the notes whole: it is the rule's
//     reach, not words to learn.
//   - "La préposition « de » est généralement induite par un verbe à un
//     verbe": by a verb. Not quoted.
//
// THE NOTES are her lesson in English: Use (her synthesis: what en stands
// for, where it goes), After de (her part 2, verbs and adjectives with de,
// and de + a person under Detail · advanced), Amounts (her part 3 and her
// reminder on the negative) and Expressions (her part 4). Not hers, though
// a card needs it said:
//   - Use: "with two verbs, en goes before the second" (Je vais m'en
//     débarrasser, Je vais m'en occuper), and "with avoir or être + past
//     participle, before avoir or être" (her examples show it: Il en a
//     acheté, Il m'en a parlé).
//   - Use: "en never makes the past participle change".
//   - Amounts: "ne goes before en and any pronoun with it, and pas after
//     the verb", for the answer-no cards.

export const CARDS = [
  // ── En for de + a thing, after a verb or an adjective (from her ex. 3 to 5)
  ["Tu en as besoin ?", "Do you need them? (the headphones, tu)", "E", "dephrases"],
  ["Je n'en ai pas besoin", "I don't need it (the knife)", "E", "dephrases"],
  ["Tu en as déjà fait ?", "Have you ever done it? (surfing, tu)", "E", "dephrases"],
  ["Elle en joue depuis dix ans", "She's been playing it for ten years (the guitar)", "E", "dephrases"],
  ["Qu'est-ce qu'il en a pensé ?", "What did he think of it? (your idea, penser)", "E", "dephrases"],
  ["Je m'en suis débarrassé", "I got rid of them (my old clothes, said by a man)", "E", "dephrases"],
  ["Je vais m'en débarrasser", "I'm going to get rid of them (my shoes)", "E", "dephrases"],
  ["Ils ne m'en ont pas parlé", "They didn't tell me about it (parler)", "E", "dephrases"],
  ["Il en est très fier", "He's very proud of it (his career)", "E", "dephrases"],
  ["Je vais m'en occuper demain", "I'm going to take care of it tomorrow (s'occuper)", "E", "dephrases"],
  ["J'en ai envie", "I feel like some (strawberries, avoir envie)", "E", "dephrases"],
  ["Il ne s'en souvient pas", "He doesn't remember it (the code, se souvenir)", "E", "dephrases"],

  // ── En for an amount (from her ex. 6 to 8)
  ["Natacha en a trois", "Natacha has three (dogs)", "E", "amountphrases"],
  ["J'en ai acheté beaucoup", "I bought a lot (fruit)", "E", "amountphrases"],
  ["On en a une", "We have one (a car, on)", "E", "amountphrases"],
  ["Il y en a assez", "There's enough (water)", "E", "amountphrases"],
  ["Je vais en acheter quatre", "I'm going to buy four (chairs)", "E", "amountphrases"],
  ["Elle en a un peu", "She has a little (money)", "E", "amountphrases"],
  ["Je n'en ai pas", "I don't have any (fruit)", "E", "amountphrases"],
  ["Je n'en ai jamais vu", "I've never seen one (a lion)", "E", "amountphrases"],
  ["Il n'y en a pas", "There isn't any (salt)", "E", "amountphrases"],

  // ── Her phrases to learn by heart
  ["J'en ai acheté hier", "I bought some yesterday", "E", "phrases", null, "I bought some yesterday / I bought some of it yesterday / I bought some of them yesterday (with en)"],
  ["Combien tu en as pris ?", "How many did you take? (tu)", "E", "phrases", null, "How many did you take? / How much did you take? / How many have you taken? / How much have you taken? (tu, with en)"],
  ["Il en parle très souvent", "He talks about it very often", "E", "phrases", null, "He talks about it very often / He talks about it a lot / He speaks about it very often / He often talks about it (with en)"],
  ["J'en fais tous les étés", "I do it every summer (sailing, faire)", "E", "phrases", null, "I do it every summer / I do some every summer (a sport, with en)"],
  ["Je m'en souviens", "I remember it (se souvenir)", "E", "phrases", null, "I remember it / I remember (with en)"],
  ["Je t'en ai parlé hier", "I told you about it yesterday (tu, parler)", "E", "phrases", null, "I told you about it yesterday / I talked to you about it yesterday / I spoke to you about it yesterday / I mentioned it to you yesterday (tu, with en)"],
  ["Ils en ont beaucoup", "They have a lot", "E", "phrases", null, "They have a lot / They have lots / They have a lot of them / They have a lot of it / They've got a lot (with en)"],
  ["Il y en a cinq là-bas", "There are five over there", "E", "phrases", null, "There are five over there / There are five there / There are 5 over there (with en)"],
  ["J'en ai marre !", "I'm sick of it! (avoir marre)", "E", "phrases", null, "I'm sick of it! / I'm fed up! / I've had enough! / I'm fed up with it! / I'm tired of it!"],
  ["Il s'en fout !", "He doesn't care! (very informal, se foutre)", "E", "phrases", null, "He doesn't care! / He couldn't care less! / He doesn't give a damn! (very informal, with foutre)"],

  // ── Her expressions with en
  ["J'en ai marre de travailler ici", "I'm sick of working here (avoir marre)", "E", "expressions", null, "I'm sick of working here / I'm fed up with working here / I'm tired of working here"],
  ["Tu en es où ?", "How far along are you? (with your work, tu)", "E", "expressions", null, "How far along are you? / How far have you got? / How far are you? / Where are you at? / Where are you up to? (tu)"],
  ["Je n'en peux plus", "I can't take it anymore (pouvoir)", "E", "expressions", null, "I can't take it anymore / I can't take it any more / I can't stand it anymore / I can't go on / I'm exhausted / I'm worn out"],
  ["Je m'en suis rendu compte hier", "I realized it yesterday (se rendre compte)", "E", "expressions", null, "I realized that yesterday / I realised that yesterday / I realized it yesterday / I realised it yesterday / I noticed it yesterday"],
  ["Je m'en vais", "I'm leaving (aller, reflexive)", "E", "expressions", null, "I'm leaving / I'm off / I'm going (with s'en aller)"],
  ["Il en veut beaucoup à sa mère", "He's very angry with his mother (vouloir)", "E", "expressions", null, "He's very upset with his mom / He's very upset with his mum / He really resents his mother / He's really angry with his mother / He holds a big grudge against his mother / He's very angry with his mother / He's very angry with his mom"],
  ["Ne t'en fais pas", "Don't worry (tu, faire)", "E", "expressions", null, "Don't worry / Don't worry about it (tu)"],
];

// Other right answers, which the card doesn't show (lessonAlsoRight in
// catalogue.js), by the language typed.
export const ALSO_RIGHT = {
  "Tu en as besoin ?": {en: ["Do you need it?", "Do you need any?", "Do you need some?"], fr: ["En as-tu besoin ?", "Est-ce que tu en as besoin ?"]},
  "Je n'en ai pas besoin": {en: ["I don't need them", "I don't need any"]},
  "Tu en as déjà fait ?": {en: ["Have you ever done any?", "Have you done it before?", "Have you already done it?", "Have you already done some?"], fr: ["En as-tu déjà fait ?", "Est-ce que tu en as déjà fait ?", "Tu as déjà fait ça ?"]},
  "Elle en joue depuis dix ans": {en: ["She's played it for ten years", "She has been playing for ten years", "She's been playing for ten years"], fr: ["Elle en joue depuis 10 ans", "Ça fait dix ans qu'elle en joue"]},
  "Qu'est-ce qu'il en a pensé ?": {en: ["What did he think about it?", "What did he think of them?"], fr: ["Qu'en a-t-il pensé ?", "Il en a pensé quoi ?"]},
  "Je m'en suis débarrassé": {en: ["I got rid of it", "I've gotten rid of them", "I've got rid of them", "I've gotten rid of it", "I've got rid of it"]},
  "Je vais m'en débarrasser": {en: ["I'm going to get rid of it", "I'll get rid of them", "I'll get rid of it"], fr: ["Je m'en débarrasserai"]},
  "Ils ne m'en ont pas parlé": {en: ["They haven't told me about it", "They didn't talk to me about it", "They didn't mention it to me", "They didn't tell me about them"], fr: ["Elles ne m'en ont pas parlé"]},
  "Il en est très fier": {en: ["He's really proud of it", "He's very proud of them"]},
  "Je vais m'en occuper demain": {en: ["I'll take care of it tomorrow", "I'm going to deal with it tomorrow", "I'll deal with it tomorrow", "I'll handle it tomorrow", "I'm going to take care of them tomorrow"], fr: ["Je m'en occuperai demain", "Je m'en occupe demain"]},
  "J'en ai envie": {en: ["I want some", "I want it", "I feel like it", "I'm in the mood for some", "I feel like having some"], fr: ["J'ai envie d'en manger"]},
  "Il ne s'en souvient pas": {en: ["He can't remember it", "He doesn't remember", "He doesn't remember them"]},
  "Natacha en a trois": {en: ["Natacha has three of them", "Natacha has got three", "Natacha has 3"], fr: ["Natacha en a 3"]},
  "J'en ai acheté beaucoup": {en: ["I bought a lot of it", "I bought a lot of them", "I bought lots", "I've bought a lot"], fr: ["J'en ai beaucoup acheté", "J'en ai acheté plein"]},
  "On en a une": {en: ["We've got one", "We have one of them"]},
  "Il y en a assez": {en: ["There is enough", "There are enough", "There's enough of it", "There are enough of them"], fr: ["Il y en a suffisamment"]},
  "Je vais en acheter quatre": {en: ["I'm going to buy four of them", "I'll buy four", "I'm going to buy 4"], fr: ["Je vais en acheter 4", "J'en achèterai quatre"]},
  "Elle en a un peu": {en: ["She has a little bit", "She has a bit", "She has a little of it", "She has some"]},
  "Je n'en ai pas": {en: ["I have none", "I don't have one", "I don't have some", "I haven't got any"]},
  "Je n'en ai jamais vu": {en: ["I've never seen any", "I have never seen one of them"]},
  "Il n'y en a pas": {en: ["There aren't any", "There is none", "There are none", "There isn't one"]},
  "J'en ai acheté hier": {en: ["I bought some of it yesterday", "I bought some of them yesterday"], fr: ["J'en ai acheté quelques-uns hier", "J'en ai acheté quelques-unes hier"]},
  "Combien tu en as pris ?": {en: ["How much did you take?", "How many have you taken?", "How much have you taken?", "How many of them did you take?"], fr: ["Combien en as-tu pris ?", "Tu en as pris combien ?", "Combien est-ce que tu en as pris ?"]},
  "Il en parle très souvent": {en: ["He talks about it a lot", "He speaks about it very often", "He often talks about it", "He very often talks about it", "He talks about them very often"]},
  "J'en fais tous les étés": {en: ["I do some every summer", "I do that every summer", "I do it each summer"], fr: ["Je fais ça tous les étés"]},
  "Je m'en souviens": {en: ["I remember", "I remember them", "I remember that"]},
  "Je t'en ai parlé hier": {en: ["I talked to you about it yesterday", "I spoke to you about it yesterday", "I mentioned it to you yesterday", "I told you about them yesterday"]},
  "Ils en ont beaucoup": {en: ["They have lots", "They have a lot of them", "They have a lot of it", "They've got a lot", "They have many"], fr: ["Elles en ont beaucoup"]},
  "Il y en a cinq là-bas": {en: ["There are five there", "There are 5 over there", "There are five of them over there"], fr: ["Il y en a 5 là-bas"]},
  "J'en ai marre !": {en: ["I'm fed up!", "I've had enough!", "I'm fed up with it!", "I'm tired of it!", "I'm sick of this!"]},
  "Il s'en fout !": {en: ["He couldn't care less!", "He doesn't give a damn!", "He doesn't care about it!"]},
  "J'en ai marre de travailler ici": {en: ["I'm fed up with working here", "I'm tired of working here", "I've had enough of working here"]},
  "Tu en es où ?": {en: ["How far have you got?", "How far are you?", "Where are you at?", "Where are you up to?", "How far have you gotten?"], fr: ["Où en es-tu ?", "Où tu en es ?"]},
  "Je n'en peux plus": {en: ["I can't take it any more", "I can't stand it anymore", "I can't go on", "I'm exhausted", "I'm worn out", "I can't take any more", "I've had enough"], fr: ["Je ne peux plus supporter ça", "Je ne peux plus le supporter"]},
  "Je m'en suis rendu compte hier": {en: ["I realized that yesterday", "I realised that yesterday", "I realised it yesterday", "I noticed it yesterday", "I realized yesterday"]},
  "Je m'en vais": {en: ["I'm off", "I'm going", "I'm going away"]},
  "Il en veut beaucoup à sa mère": {en: ["He's very upset with his mom", "He's very upset with his mum", "He really resents his mother", "He's really angry with his mother", "He holds a big grudge against his mother", "He's very angry with his mom", "He's very mad at his mother", "He's really angry at his mother"]},
  "Ne t'en fais pas": {en: ["Don't worry about it"], fr: ["Ne te fais pas de souci"]},
};

export const NOTES = [
  {
    tab: "Use",
    h: "1 · What en stands for, and where it goes",
    blocks: [
      { t: "lead", v: "En stands for a group of words starting with de, or with an amount, so you don't say it twice: *j'ai parlé de la situation → j'en ai parlé*, \"I talked about it\"." },
      { t: "table", bold: 1,
        cols: ["Without en", "With en", "English"],
        rows: [
          ["J'ai parlé de la situation", "J'en ai parlé", "I talked about the situation → I talked about it"],
          ["J'ai une voiture", "J'en ai une", "I have a car → I have one"],
          ["J'ai des amis", "J'en ai", "I have friends → I have some"],
          ["J'ai beaucoup d'amis", "J'en ai beaucoup", "I have a lot of friends → I have a lot"],
        ] },
      { t: "note", v: "En never changes, whatever it stands for: *j'en ai une*, \"I have one\"; *j'en ai beaucoup*, \"I have a lot\"." },
      { t: "sub", v: "Where en goes" },
      { t: "note", v: "En goes before the verb: *il en parle*, \"he talks about it\". With avoir or être + past participle, it goes before avoir or être: *il en a acheté*, \"he bought some\"." },
      { t: "note", v: "With two verbs, en goes before the second: *je vais m'en occuper*, \"I'm going to take care of it\"." },
      { t: "note", v: "With another pronoun, en comes second, still before the verb: *il m'en a parlé*, \"he told me about it\"." },
      { t: "note", v: "En never makes the past participle change: *des fleurs ? Il en a acheté*, \"flowers? He bought some\"." },
      { t: "sub", v: "Detail · advanced" },
      { t: "note", v: "In a command without ne, en goes after the verb: *prends-en*, \"take some\"." },
    ],
  },
  {
    tab: "After de",
    h: "2 · En for de + a thing, an idea or an action",
    blocks: [
      { t: "lead", v: "After a verb or an adjective that takes de, en stands for de and the thing, idea or action after it: *tu te souviens de ces vacances ? Tu t'en souviens ?*, \"do you remember that holiday? Do you remember it?\"." },
      { t: "note", v: "The commonest verbs with de: parler de, penser de, faire de (a sport), s'occuper de, rêver de, avoir besoin de, se servir de, avoir envie de, jouer de (an instrument), se souvenir de, avoir honte de, manquer de, se débarrasser de, venir de (a place)." },
      { t: "table", bold: 1,
        cols: ["Without en", "With en", "English"],
        rows: [
          ["Il me parle de sa relation", "Il m'en parle", "He talks to me about his relationship → about it"],
          ["Qu'est-ce que tu penses du film ?", "Qu'est-ce que tu en penses ?", "What do you think of the film? → of it?"],
          ["J'ai besoin de partir en vacances", "J'en ai besoin", "I need to go on holiday → I need to"],
          ["Tu as déjà fait du ski ?", "Tu en as déjà fait ?", "Have you ever been skiing? → Have you ever done it?"],
        ] },
      { t: "sub", v: "Adjectives with de" },
      { t: "table", bold: 1,
        cols: ["Without en", "With en", "English"],
        rows: [
          ["Il est très fier de sa carrière", "Il en est très fier", "He's very proud of his career → of it"],
          ["Je suis content de ma nouvelle voiture", "J'en suis content", "I'm happy with my new car → with it"],
        ] },
      { t: "sub", v: "Detail · advanced" },
      { t: "note", v: "For a person, say de and moi, toi, lui, elle, nous, vous, eux or elles after the verb: *il me parle de son père → il me parle de lui*, \"he talks to me about his father → he talks to me about him\". In speech, en is common here too: *il m'en parle*, \"he talks to me about him\"." },
    ],
  },
  {
    tab: "Amounts",
    h: "3 · En for an amount",
    blocks: [
      { t: "lead", v: "En stands for the thing after un, une, des, du, de la, de l', a number or a word like beaucoup; un, une, a number or a word like beaucoup stays after the verb: *il y a 5 personnes → il y en a 5*, \"there are 5\"." },
      { t: "table", bold: 1,
        cols: ["Without en", "With en", "English"],
        rows: [
          ["J'ai un ami français", "J'en ai un", "I have a French friend → I have one"],
          ["Je vois beaucoup d'arbres", "J'en vois beaucoup", "I see a lot of trees → I see a lot"],
          ["Tu veux combien de fleurs ?", "Tu en veux combien ?", "How many flowers do you want? → How many do you want?"],
          ["Il boit du lait", "Il en boit", "He drinks milk → He drinks some"],
          ["Il a acheté des fleurs", "Il en a acheté", "He bought flowers → He bought some"],
        ] },
      { t: "sub", v: "In the negative" },
      { t: "note", v: "The trap: in the negative, un and une go: *j'ai un livre → j'en ai un*, \"I have a book → I have one\", but *je n'ai pas de livre → je n'en ai pas*, \"I don't have one\". Never add un or une: not je n'en ai pas un." },
      { t: "note", v: "Ne goes before en and any pronoun with it, and pas after the verb, or after avoir or être: *il y en a → il n'y en a pas*, \"there isn't any\"; *ils m'en ont parlé → ils ne m'en ont pas parlé*, \"they didn't tell me about it\"." },
      { t: "table", bold: 1,
        cols: ["Without en", "With en", "English"],
        rows: [
          ["Je n'ai pas d'argent", "Je n'en ai pas", "I don't have any money → I don't have any"],
          ["Il n'a pas de question", "Il n'en a pas", "He doesn't have a question → He doesn't have one"],
        ] },
    ],
  },
  {
    tab: "Expressions",
    h: "4 · Expressions with en",
    blocks: [
      { t: "lead", v: "En is part of some everyday expressions, which you learn whole: *j'en ai marre*, \"I'm sick of it\"." },
      { t: "table", caption: "Very common",
        cols: ["Expression", "Example", "English"],
        rows: [
          ["en avoir marre (de)", "J'en ai marre de travailler ici", "I'm sick of working here"],
          ["s'en ficher", "Il s'en fiche", "He doesn't care"],
          ["en être (où)", "Tu en es où ?", "How far along are you?"],
          ["ne plus en pouvoir", "Je n'en peux plus", "I can't take it anymore"],
        ] },
      { t: "table", caption: "Quite common",
        cols: ["Expression", "Example", "English"],
        rows: [
          ["s'en rendre compte", "Je m'en suis rendu compte hier", "I realized that yesterday"],
          ["s'en aller", "Je m'en vais", "I'm leaving"],
          ["en vouloir à quelqu'un", "Il en veut beaucoup à sa mère", "He's very upset with his mom"],
          ["s'en faire", "Ne t'en fais pas", "Don't worry"],
        ] },
      { t: "note", v: "*Il s'en fout*, \"he doesn't care\", is the same as *il s'en fiche*, but very informal." },
    ],
  },
];

export const LESSON = {
  id: "pronomen",
  title: "Le pronom EN",
  subtitle: "Some, any, of it, about it: en for de and for an amount",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  // The pronouns are marked exactly, both ways round (src/FlashcardApp.jsx,
  // pronounsRight).
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's).
  teachingOrder: ["dephrases", "amountphrases", "phrases", "expressions"],
};

export default LESSON;
