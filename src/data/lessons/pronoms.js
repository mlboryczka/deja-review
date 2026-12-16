// Les pronoms — built 2026-11-15 from Laura Caufour's LFL METHOD sheets in
// Google Drive (Français / Les pronoms): "Les pronoms" (her summary lesson,
// "leçon récapitulative") and "EXERCICES - Les pronoms" (file ids in
// .claude/topic-lessons-draft/pronoms/sources.md). One of her topic
// lessons, in no stage (owner, 2026-11-13). She has no answer key for it:
// every answer here was written for the app and checked.
//
// Each entry is [front, back, category, section, previousFront?, previousBack?].
//
// REBUILT 2026-12-16 (owner, 2026-12-15: "it is garbage. none of these cards
// would be acceptable"). The 31 grammar cards went: nine to pick from a list
// of pronouns, 18 to answer a question in a full sentence, four to rewrite a
// sentence "avec un pronom". 26 short sentences replaced them, most made from
// those cards' answers, and the eight phrase cards stayed. Every card is a
// phrase card, asked both ways round, and an independent French reader
// checked all 34.
//
//   - A card shows one English translation. Brackets say what "it" or "them"
//     is, or which verb to use, and never the pronoun itself. The other right
//     answers are in ALSO_RIGHT, so they count without showing.
//   - `exactPronouns`: the pronouns must be the answer's, in its order. The
//     phrase cards' typo tolerance passed 268 of 293 wrong-pronoun answers
//     tried. A slip in any other word is still close enough.
//   - Five of the old cards have no sentence of their own: bac, vos parents,
//     expliquer à Marie and le poisson repeat another card's point, and
//     "Tu t'es coupé les cheveux seul ?" tested three things at once.
//   - "Il m'en parle souvent" and "Je m'en souviens bien" aren't accepted for
//     a person: her lesson keeps de lui, d'elle there.
//
// OVERLAP: Leçon 16 drills le, la, les, lui and leur on their own, Leçon 20
// y for places, Le pronom EN en (kept a lesson of its own; owner,
// 2026-12-16), L'impératif the pronouns after a command. No front is used by
// another lesson. Her exercises 1 and 7 are on the Exercises page.
//
// DEPARTURES FROM HER SHEETS:
//   - Ex. 1 no. 11 has "Tu es allé … ? Oui, je suis allée": the card asks
//     no gender, only y.
//   - Her lesson's "je lui ai téléphoné un message": je lui ai téléphoné.
//     "Il y en a dans la placard": le placard. "Tu t'intéresse à moi ?":
//     t'intéresses.
//   - Ex. 2 no. 20, "de la tarte au pommes": aux pommes. Not a card.
//   - Ex. 5 no. 17, "C'est toi qui leur a parlé": as. Not a card.
//   - Two pronouns where she says speech keeps only one (le lui → lui,
//     her Remarque): "I sent it to him" is a phrase card for the two
//     (Je le lui ai envoyé), and the notes give the spoken one.
//   - "La grand-mère s'est bien occupée de ses petits-enfants ? → Oui, …"
//     accepts only "d'eux": her lesson calls "s'en est occupée"
//     grammatically wrong, though common in speech.
//
// THE NOTES are her lesson in English: Which one (her table and her four
// sections on le/la/les, lui/leur, en and y, by the first word of the
// group), Where (her part 3, and the imperative), Two (her order of
// pronouns) and Moi, toi (her part 4, with her remarks on à and de + a
// person). Her COD / COI definitions are said without the words: the thing
// right after the verb, after à, after de. Not hers, though a card needs it
// said:
//   - Two: "the past participle takes -e, -s or -es after le, la, les" for
//     montrée, mises and coupés; her ex. 4 and 5 rely on it, her lesson
//     doesn't say it.
//   - Where: the ne … pas row, for the answer-no cards.
//   - Which one: "Téléphoner à takes lui", from her example "je lui ai
//     téléphoné".
//   - "Je pense souvent à ma sœur" is written for the app, beside her "Je
//     pense à mes vacances", which is in the notes.

export const CARDS = [
  // ── Le, la, les
  ["Je la connais bien", "I know her well", "E", "lephrases"],
  ["Je vais les mettre sur la table", "I'm going to put them on the table", "E", "lephrases"],
  ["Je l'ai appelé hier", "I called him yesterday (appeler)", "E", "lephrases"],
  ["Je les aide beaucoup", "I help them a lot", "E", "lephrases"],
  ["Je les ai mises dans le sac", "I've put them in the bag (the apples)", "E", "lephrases"],

  // ── Lui, leur
  ["Je lui ai parlé hier", "I talked to her yesterday", "E", "luiphrases"],
  ["Je leur ai tout expliqué", "I explained everything to them", "E", "luiphrases"],
  ["Je vais lui demander", "I'm going to ask him", "E", "luiphrases"],

  // ── Y
  ["Je vais y penser", "I'm going to think about it (penser)", "E", "yphrases"],
  ["Il y croit", "He believes in it", "E", "yphrases"],
  ["Elle y a répondu hier", "She replied to it yesterday (an email)", "E", "yphrases"],
  ["J'y tiens beaucoup", "It means a lot to me (tenir)", "E", "yphrases"],

  // ── En
  ["Je vais en prendre", "I'm going to have some (salad, prendre)", "E", "enphrases"],
  ["J'en mangeais trop", "I used to eat too much of it (cheese)", "E", "enphrases"],
  ["Ils en avaient un", "They used to have one (a dog)", "E", "enphrases"],
  ["Je ne veux pas en parler", "I don't want to talk about it", "E", "enphrases"],
  ["Je ne voulais pas en acheter", "I didn't want to buy any", "E", "enphrases"],

  // ── Ça
  ["J'adore ça", "I love it (chocolate in general)", "E", "caphrases"],

  // ── Two pronouns
  ["Je veux t'en parler", "I want to talk to you about it (tu)", "E", "twophrases"],
  ["Il me l'a montré hier", "He showed it to me yesterday (his phone)", "E", "twophrases"],
  ["Je lui en ai offert une", "I gave her one (a ring, offrir)", "E", "twophrases"],

  // ── Elle, lui, eux after à or de
  ["Je pense souvent à elle", "I often think about her", "E", "personphrases"],
  ["Je tiens à elle", "I care about her (tenir)", "E", "personphrases"],
  ["Elle fait toujours attention à eux", "She always pays attention to them (the children)", "E", "personphrases"],
  ["Il me parle souvent de lui", "He often talks to me about him (his father)", "E", "personphrases"],
  ["Je me souviens bien d'elle", "I remember her well", "E", "personphrases"],

  // ── Her sentences (ex. 7 and her lesson)
  ["Je m'y suis habitué maintenant", "I've got used to it now (said by a man)", "E", "phrases", null, "I'm used to it now / I am used to it now / I've got used to it now (said by a man)"],
  ["Ils vont nous le montrer demain", "They're going to show it to us tomorrow (the film)", "E", "phrases", null, "They're going to show it to us tomorrow / They are going to show it to us tomorrow / They're going to show us it tomorrow / They'll show it to us tomorrow / They will show it to us tomorrow"],
  ["Je ne lui en ai pas parlé", "I didn't talk to him about it", "E", "phrases", null, "I didn't tell him about it / I didn't tell her about it / I didn't talk to him about it / I didn't talk to her about it / I haven't told him about it / I haven't told her about it / I haven't talked to him about it / I haven't talked to her about it / I didn't mention it to him / I didn't mention it to her"],
  ["Je te le prêterai plus tard", "I'll lend it to you later (the book, tu, future tense)", "E", "phrases", null, "I'll lend it to you later / I will lend it to you later / I'll lend you it later (tu, future tense)"],
  ["Je te l'ai donné hier", "I gave it to you yesterday (tu)", "E", "phrases", null, "I gave it to you yesterday / I gave you it yesterday (tu)"],
  ["Il y en a dans le placard", "There's some in the cupboard", "E", "phrases", null, "There's some in the cupboard / There is some in the cupboard / There are some in the cupboard / There's some in the closet / There are some in the closet"],
  ["Je le lui ai envoyé", "I sent it to him (a message, with both pronouns)", "E", "phrases", null, "I sent it to him / I sent it to her (with le and lui)"],
  ["Je suis très proche d'eux", "I'm very close to them (my parents)", "E", "phrases", null, "I'm very close to them / I am very close to them (eux)"],
];

// Other right answers, which the card doesn't show (lessonAlsoRight in
// catalogue.js), by the language typed.
export const ALSO_RIGHT = {
  "Je la connais bien": {en: ["I know it well"]},
  "Je vais les mettre sur la table": {en: ["I'll put them on the table", "I'm going to place them on the table"], fr: ["Je vais les poser sur la table"]},
  "Je l'ai appelé hier": {en: ["I phoned him yesterday", "I rang him yesterday"]},
  "Je les aide beaucoup": {en: ["I'm helping them a lot", "I help them out a lot", "I really help them"]},
  "Je les ai mises dans le sac": {en: ["I put them in the bag"]},
  "Je lui ai parlé hier": {en: ["I talked to him yesterday", "I spoke to her yesterday", "I spoke to him yesterday", "I talked with her yesterday", "I talked with him yesterday"], fr: ["J'ai parlé avec elle hier"]},
  "Je leur ai tout expliqué": {en: ["I've explained everything to them", "I explained it all to them"]},
  "Je vais lui demander": {en: ["I'm going to ask her", "I'll ask him", "I'll ask her"], fr: ["Je vais le lui demander"]},
  "Je vais y penser": {en: ["I'll think about it", "I'm going to think about that"], fr: ["Je vais penser à ça", "Je vais penser à cela"]},
  "Il y croit": {en: ["He believes in that", "He does believe in it", "He believes it"], fr: ["Il croit à ça", "Il croit en ça", "Il croit à cela", "Il croit en cela"]},
  "Elle y a répondu hier": {en: ["She answered it yesterday", "She responded to it yesterday"]},
  "J'y tiens beaucoup": {en: ["I'm very attached to it", "I care a lot about it", "I care about it a lot", "It's very important to me", "It matters a lot to me"], fr: ["Je tiens beaucoup à ça", "Je tiens beaucoup à cela", "Ça me tient à cœur", "Ça me tient beaucoup à cœur"]},
  "Je vais en prendre": {en: ["I'll have some", "I'm going to take some", "I'm going to get some"]},
  "J'en mangeais trop": {en: ["I ate too much of it", "I was eating too much of it", "I used to eat too much", "I used to eat too many of them"]},
  "Ils en avaient un": {en: ["They had one"], fr: ["Elles en avaient un"]},
  "Je ne veux pas en parler": {en: ["I don't want to speak about it", "I don't want to discuss it", "I don't want to talk about that"], fr: ["Je ne veux pas parler de ça", "Je ne veux pas parler de cela", "Je n'ai pas envie d'en parler", "Je ne veux pas en discuter"]},
  "Je ne voulais pas en acheter": {en: ["I didn't want to buy any of it", "I didn't want to buy any of them", "I didn't want to get any", "I didn't want to buy some"], fr: ["Je n'ai pas voulu en acheter", "Je ne voulais en acheter aucun", "Je ne voulais en acheter aucune"]},
  "J'adore ça": {en: ["I love that", "I love this", "I adore it"], fr: ["J'adore cela", "J'adore"]},
  "Je veux t'en parler": {en: ["I want to speak to you about it", "I want to tell you about it", "I want to talk to you about that", "I want to talk with you about it"], fr: ["Je veux te parler de ça", "Je veux te parler de cela", "J'ai envie de t'en parler"]},
  "Il me l'a montré hier": {en: ["He showed me it yesterday"]},
  "Je lui en ai offert une": {en: ["I gave him one", "I've given her one", "I've given him one", "I bought her one", "I bought him one", "I offered her one", "I offered him one"]},
  "Je pense souvent à elle": {en: ["I often think of her", "I think about her often", "I think of her often"]},
  "Je tiens à elle": {en: ["I'm attached to her", "She means a lot to me", "I'm fond of her", "She matters to me"]},
  "Elle fait toujours attention à eux": {en: ["She's always careful with them", "She always looks out for them", "She's always attentive to them"], fr: ["Elle leur prête toujours attention"]},
  "Il me parle souvent de lui": {en: ["He often talks to me about himself", "He often tells me about him", "He often tells me about himself", "He often speaks to me about him"]},
  "Je me souviens bien d'elle": {en: ["I remember her clearly", "I remember her very well", "I do remember her"], fr: ["Je me la rappelle bien"]},
  "Je m'y suis habitué maintenant": {en: ["I'm used to it now", "I am used to it now", "I've gotten used to it now", "I'm accustomed to it now"], fr: ["Je me suis habitué à ça maintenant", "Je me suis habitué à cela maintenant", "J'y suis habitué maintenant", "Je m'y suis fait maintenant"]},
  "Ils vont nous le montrer demain": {en: ["They are going to show it to us tomorrow", "They're going to show us it tomorrow", "They'll show it to us tomorrow", "They will show it to us tomorrow"], fr: ["Elles vont nous le montrer demain"]},
  "Je ne lui en ai pas parlé": {en: ["I didn't tell him about it", "I didn't tell her about it", "I didn't talk to her about it", "I haven't told him about it", "I haven't told her about it", "I haven't talked to him about it", "I haven't talked to her about it", "I didn't mention it to him", "I didn't mention it to her"], fr: ["Je ne lui ai pas parlé de ça", "Je ne lui ai pas parlé de cela", "Je n'en ai pas parlé avec lui"]},
  "Je te le prêterai plus tard": {en: ["I will lend it to you later", "I'll lend you it later", "I'll loan it to you later"]},
  "Je te l'ai donné hier": {en: ["I gave you it yesterday"], fr: ["Je te l'ai donnée hier"]},
  "Il y en a dans le placard": {en: ["There is some in the cupboard", "There are some in the cupboard", "There's some in the closet", "There are some in the closet", "There's some in the cabinet", "There are some in the cabinet"], fr: ["Il y en a dans l'armoire"]},
  "Je le lui ai envoyé": {en: ["I sent it to her", "I've sent it to him", "I've sent it to her", "I sent him it", "I sent her it"]},
  "Je suis très proche d'eux": {en: ["I am very close to them", "I'm really close to them"]},
};

export const NOTES = [
  {
    tab: "Which one",
    h: "1 · Which pronoun: look at the first word",
    blocks: [
      { t: "lead", v: "To choose the pronoun, look at the first word of what it replaces: *tu as trouvé tes lunettes ? Tu les as trouvées ?*, \"did you find your glasses? Did you find them?\"." },
      { t: "table", caption: "Which pronoun",
        cols: ["The words start with", "Pronoun"],
        rows: [
          ["le, la, les, mon, ce, or a name", "le, la, l', les"],
          ["à + a person (parler à)", "lui, leur"],
          ["à + a thing, or a place", "y"],
          ["de + a thing, or an amount", "en"],
        ] },
      { t: "table", bold: 1,
        cols: ["Question", "Answer", "English"],
        rows: [
          ["Vous voyez la girafe ?", "Vous la voyez ?", "Can you see the giraffe? → Can you see it?"],
          ["Il a envoyé un message à ses parents ?", "Il leur a envoyé un message", "Did he send his parents a message? → He sent them a message"],
          ["Tu vas à Marseille ?", "Oui, j'y vais", "Are you going to Marseille? → Yes, I'm going there"],
          ["Il porte des lunettes ?", "Oui, il en porte", "Does he wear glasses? → Yes, he does"],
        ] },
      { t: "note", v: "Mon stands for ton, son, notre, leur and the rest, and ce for cette and ces: *tes enfants ont eu leur bac ? Oui, ils l'ont eu*, \"did your children pass their exams? Yes, they did\". À also means au and aux; lui and leur are for verbs of talking, asking and sending, like parler à, dire à, demander à and envoyer à." },
      { t: "note", v: "With a number or an amount, en goes before the verb and the number after it: *vous avez un chien ? Oui, on en a un*, \"do you have a dog? Yes, we have one\"." },
      { t: "note", v: "Appeler and aider take le, la, les, as in English \"call her\" and \"help her\", with no \"to\": *tu as appelé Sophie ? Oui, je l'ai appelée*, \"did you call Sophie? Yes, I called her\". Téléphoner à takes lui: *je lui ai téléphoné*, \"I phoned her\"." },
      { t: "sub", v: "Ça for things in general" },
      { t: "note", v: "When le, la or les means something in general, as in \"I love cheese\", either say nothing or put ça at the end: *tu adores le fromage ? Oui, j'adore ça*, \"do you love cheese? Yes, I love it\"." },
    ],
  },
  {
    tab: "Where",
    h: "2 · Where the pronoun goes",
    blocks: [
      { t: "lead", v: "A pronoun goes in front of the verb it belongs to: *je le vois*, \"I see him\"." },
      { t: "note", v: "With avoir or être + past participle, it goes before avoir or être; with two verbs, between them; with ne … pas, ne goes before the pronoun and pas after the verb." },
      { t: "table", caption: "Where it goes",
        cols: ["With", "Example", "English"],
        rows: [
          ["one verb", "Je le vois", "I see him"],
          ["avoir, être", "Je lui ai dit", "I told him"],
          ["two verbs", "Je vais en prendre", "I'm going to have some"],
          ["ne … pas", "Ils ne l'ont pas eu", "They didn't get it"],
        ] },
      { t: "sub", v: "In a command" },
      { t: "note", v: "In a command without ne, the pronoun goes after the verb, with a hyphen, and me and te become moi and toi: *écoute-moi*, \"listen to me\"." },
    ],
  },
  {
    tab: "Two",
    h: "3 · Two pronouns together",
    blocks: [
      { t: "lead", v: "With two pronouns, both go before the verb, in this order: me, te, se, nous, vous first; then le, la, les; then lui, leur; then y; then en: *je te l'ai donné hier*, \"I gave it to you yesterday\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Je te l'ai donné hier", "I gave it to you yesterday"],
        ["Il y en a dans le placard", "There's some in the cupboard"],
        ["Je m'en occupe demain", "I'll take care of it tomorrow"],
        ["Je lui en ai parlé", "I told him about it"],
      ]},
      { t: "note", v: "After le, la, l' or les, the past participle takes -e, -s or -es to match what they stand for: *ta voiture ? Il me l'a montrée*, \"your car? He showed it to me\"; *les cheveux ? Je me les suis coupés*, \"my hair? I cut it myself\"." },
      { t: "note", v: "Moi, toi, lui, elle and the rest go after the verb, as usual, even with another pronoun before it: *je lui ai parlé de toi*, \"I talked to him about you\"; *je me suis habitué à lui*, \"I got used to him\"." },
      { t: "sub", v: "Le lui in speech" },
      { t: "note", v: "Le, la or les together with lui or leur is correct but rare in speech; people keep only lui or leur. For \"I sent it to him\", *je le lui ai envoyé* is correct, and *je lui ai envoyé* is what you'll hear." },
    ],
  },
  {
    tab: "Moi, toi",
    h: "4 · Moi, toi, lui, elle, nous, vous, eux, elles",
    blocks: [
      { t: "lead", v: "After avec, chez, sans, pour, devant and other prepositions, use moi, toi, lui, elle, nous, vous, eux or elles: *tu veux venir avec moi ?*, \"do you want to come with me?\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Je l'ai acheté pour toi", "I bought it for you"],
        ["Ils sont encore chez eux", "They're still at home"],
        ["Je vais partir sans toi", "I'm going to leave without you"],
        ["Place-toi devant lui", "Stand in front of him"],
      ]},
      { t: "sub", v: "À or de + a person" },
      { t: "note", v: "The trap: y, and en after de, are for things. For a person after à, with verbs like penser à, tenir à and faire attention à, or after de, keep à or de and use moi, toi, lui, elle and the rest: *je pense à mes vacances → j'y pense*, \"I think about my holidays → I think about them\", but *je pense à ma sœur → je pense à elle*, \"I think about her\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Je tiens à elle", "I care about her"],
        ["Elle fait toujours attention à eux", "She always looks out for them"],
        ["Il me parle de lui", "He talks to me about him"],
        ["Elle s'occupe bien d'eux", "She takes good care of them"],
      ]},
      { t: "note", v: "Lui and leur before the verb are for verbs of talking, asking and sending, like parler à, dire à, demander à, téléphoner à and envoyer à: *je lui ai parlé*, \"I talked to her\"." },
      { t: "sub", v: "To stress who" },
      { t: "note", v: "Moi, toi and the rest also stress or contrast the person: *moi, j'adore le fromage. Et toi ?*, \"I love cheese. What about you?\"; *elle veut habiter à la campagne mais lui, il préfère la ville*, \"she wants to live in the country, but he prefers the city\"." },
    ],
  },
];

export const LESSON = {
  id: "pronoms",
  title: "Les pronoms",
  subtitle: "Le, lui, y, en, and moi, toi, eux: choosing, placing and combining them",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  // The pronouns are marked exactly, both ways round (src/FlashcardApp.jsx,
  // pronounsRight).
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's).
  teachingOrder: ["lephrases", "luiphrases", "yphrases", "enphrases", "caphrases", "twophrases", "personphrases", "phrases"],
};

export default LESSON;
