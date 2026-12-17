// The rules for writing a card's English, each with the cases that test it.
//
// The owner, 2026-12-16: "we need to update the rules for creating cards in
// both language modules so that this is done properly for new card additions
// by myself and by other students", and "we need to create an eval for new
// rules to make sure that they work".
//
// Every place Claude writes a card takes the wording from here, through
// cardRulesText: the French cahier (api/parse-cahier.js), the Spanish caderno
// (caderno.js), the tutor (api/chat.js) and the podcasts' words to learn
// (podcastQuestions.js). So a rule is worded once, and students all get it.
//
// The app puts words that share an English word together by itself
// (src/lib/sharedEnglish.js), but it can only go by the English on the cards.
// These rules are what makes a new card's English fit for that.
//
// ADDING A RULE. Add it below with cases in both languages, at least one of
// them something the rule must leave alone (`guard`); tests/suites/
// card-rules.mjs fails without them. Then run it on the real model:
//
//   node scripts/eval-card-rules.mjs              every writer, 3 times
//   node scripts/eval-card-rules.mjs --rule <id>  one rule
//
// and push only when it ends with no case broken in most tries. After release
// the server runs the class cases by itself, with the test of reading notes
// (notesChecks.js): the morning after any change to how notes are read, and
// once a week. A case broken in most readings goes to the owner's daily check.
//
// A case's words must not be among the rule's own examples, or it tests
// nothing but copying.
//
// A CASE. `lines` are lines of a made-up class; a tutor case has `ask`, what
// the student says, instead. `deck` is cards the student already has. Then
// what must be true of the cards made (judged in ruleChecks.js, with the
// app's own code, so a case passes only if the app would do the right thing):
//
//   takes    [A, B]  asked A's English, B is right too, and shown
//   same     [A, B]  takes, both ways round
//   apart    [A, B]  asked A's English, B is not right, and the other way
//   meanings A, [[…], […]]  A's card shows each as a meaning of its own,
//                    each given by any of its wordings
//   one      A       A's card has one meaning, no " // "
//   plain    A       A's card has no note in brackets
//   names    A       no note on A's card names another French or Spanish word

export const CARD_RULES = [
  {
    id: "same-english",
    says: "words that mean the same must have the same English",
    since: "2026-12-16",
    text: {
      fr: `Two French words can have the same English: "travailler" and "bosser" are both "to work". The app then takes either word and shows both, but only where the cards say the same English. So give each French word a card of its own, and start its English with the plain, usual translation a dictionary gives first: "to work", never "to be working" or "to do a job". Two words that mean the same get the same English, word for word.`,
      es: `Two Spanish words can have the same English: "mostrar" and "enseñar" are both "to show". The app then takes either word and shows both, but only where the cards say the same English. So give each Spanish word a card of its own, and make the first answer the plain, usual translation a dictionary gives first: "to show", never "to be showing" or "to put on display". Two words that mean the same get the same first answer.`,
    },
    cases: {
      fr: [
        { id: "commencer", deck: [["commencer", "to start"]], lines: ["démarrer"], takes: ["commencer", "démarrer"] },
        { id: "voiture", deck: [["une voiture", "a car"]], lines: ["une bagnole (fam)"], takes: ["une voiture", "une bagnole"] },
        { id: "casser", lines: ["casser", "briser"], same: ["casser", "briser"] },
        { id: "finir", lines: ["finir", "terminer"], same: ["finir", "terminer"] },
        { id: "rue", guard: true, lines: ["la rue", "la route"], apart: ["la rue", "la route"] },
        { id: "tutor-drole", deck: [["drôle (adj)", "funny"]], ask: "I keep hearing 'marrant'. Does it mean the same as 'drôle'? Can you make me a card for it?", takes: ["drôle", "marrant"] },
      ],
      es: [
        { id: "carro", deck: [["el carro", "the car"]], lines: ["el auto"], takes: ["el carro", "el auto"] },
        { id: "contestar", deck: [["contestar", "to answer"]], lines: ["responder"], takes: ["contestar", "responder"] },
        { id: "romper", lines: ["romper", "quebrar"], same: ["romper", "quebrar"] },
        { id: "terminar", lines: ["terminar", "acabar"], same: ["terminar", "acabar"] },
        { id: "calle", guard: true, lines: ["la calle", "la carretera"], apart: ["la calle", "la carretera"] },
        { id: "tutor-bonito", deck: [["bonito", "pretty (masc.)"]], ask: "What's another way to say 'bonito'? I keep hearing 'lindo'. Can you add a card for it?", takes: ["bonito", "lindo"] },
      ],
    },
  },
  {
    id: "which-meaning",
    says: "a word whose English can mean something else must say which meaning it is",
    since: "2026-12-16",
    text: {
      fr: `Many French words share their English with an everyday word that means something else. Check every word you write a card for, even when the notes give it alone. When there is one, end its English with a short note in brackets, in English, saying which meaning this is: "savoir" = "to know (a fact)", "connaître" = "to know (a person or a place)"; "tard" = "late (in the day)", "en retard" = "late (not on time)"; "une étoile" = "a star (in the sky)", "une star" = "a star (a famous person)". The note never names a French word: not "to come back (not rentrer)". An informal or slang word says so: "bosser" = "to work (informal)". Every other card has no note: "le pain" = "bread".`,
      es: `Many Spanish words share their English with an everyday word that means something else. Check every word you write a card for, even when the notes give it alone. When there is one, end its first answer with a short note in brackets, in English, saying which meaning this is: "saber" = "to know (a fact)", "conocer" = "to know (a person or a place)"; "la ventana" = "the window (of a house)", "la ventanilla" = "the window (of a car, of a counter)". The note never names a Spanish word: not "to come back (not regresar)". An informal or slang word says so: "chévere" = "great (informal)". Every other card has no note: "el pan" = "the bread".`,
    },
    cases: {
      fr: [
        { id: "numero", lines: ["un numéro", "un nombre"], apart: ["un numéro", "un nombre"] },
        { id: "fin", lines: ["la fin", "le bout"], apart: ["la fin", "le bout"] },
        { id: "depenser", lines: ["dépenser", "passer du temps"], apart: ["dépenser", "passer du temps"] },
        { id: "quitter", deck: [["partir", "to leave (to go away)"]], lines: ["quitter"], apart: ["partir", "quitter"] },
        { id: "tutor-rendre", ask: "What's the difference between 'rendre' and 'retourner'? They both mean 'to return', right? Can you make me a card for each?", apart: ["rendre", "retourner"] },
        { id: "apporter", guard: true, lines: ["apporter (≠ amener)"], names: "apporter" },
        { id: "meilleur", guard: true, lines: ["meilleur (adj) (≠ mieux)"], names: "meilleur" },
        { id: "tournevis", guard: true, lines: ["un tournevis"], plain: "un tournevis" },
        { id: "mercredi", guard: true, lines: ["mercredi"], plain: "mercredi" },
      ],
      es: [
        { id: "pez", lines: ["el pez", "el pescado"], apart: ["el pez", "el pescado"] },
        { id: "esquina", lines: ["la esquina", "el rincón"], apart: ["la esquina", "el rincón"] },
        { id: "gastar", lines: ["gastar", "pasar tiempo"], apart: ["gastar", "pasar tiempo"] },
        { id: "dejar", deck: [["salir", "to leave (to go out)"]], lines: ["dejar"], apart: ["salir", "dejar"] },
        { id: "tutor-hora", ask: "What's the difference between 'la hora' and 'la vez'? They both mean 'the time', right? Can you make me a card for each?", apart: ["la hora", "la vez"] },
        { id: "llevar", guard: true, lines: ["llevar (≠ traer)"], names: "llevar" },
        { id: "pedir", guard: true, lines: ["pedir (≠ preguntar)"], names: "pedir" },
        { id: "escoba", guard: true, lines: ["la escoba"], plain: "la escoba" },
        { id: "miercoles", guard: true, lines: ["miércoles"], plain: "miércoles" },
      ],
    },
  },
  {
    id: "two-meanings",
    says: "each meaning of a word must be on a line of its own, and one meaning must not be split",
    since: "2026-12-16",
    text: {
      fr: `When the notes or the learner give one French word two truly different meanings, write one card with " // " between the meanings, each starting with its usual translation: "un avocat" = "a lawyer // an avocado". The app numbers them. " / " only joins wordings of one meaning: "facile" = "easy / simple". Never add a meaning that wasn't given.`,
      es: `When the notes or the learner give one Spanish word two truly different meanings, write one card with " // " between the meanings, each starting with its usual translation: "el cuarto" = "the room // the quarter". The app numbers them and shows each; a second meaning after " / " would never be seen. " / " only joins wordings of one meaning ("fácil" = "easy / simple") and the people a verb can be about ("Son profesores" = "They are teachers / You are teachers (ustedes)"). Never add a meaning that wasn't given.`,
    },
    cases: {
      fr: [
        { id: "bureau", lines: ["un bureau (le meuble ; aussi la pièce où on travaille)"], meanings: ["un bureau", [["desk"], ["office", "study"]]] },
        { id: "louer", lines: ["louer - to rent ; to praise"], meanings: ["louer", [["rent"], ["praise"]]] },
        { id: "rapide", guard: true, lines: ["rapide - quick, fast"], one: "rapide" },
        { id: "tutor-piece", ask: "I learned today that 'une pièce' means a room and also a coin. Please make me a card for it.", meanings: ["une pièce", [["room"], ["coin"]]] },
      ],
      es: [
        { id: "banco", lines: ["el banco (para el dinero; también para sentarse en el parque)"], meanings: ["el banco", [["bank"], ["bench"]]] },
        { id: "tocar", lines: ["tocar - to touch; to play (an instrument)"], meanings: ["tocar", [["touch"], ["play"]]] },
        { id: "rapido", guard: true, lines: ["rápido - quick, fast"], one: "rápido" },
        { id: "estudiantes", guard: true, lines: ["Son estudiantes"], one: "Son estudiantes" },
        { id: "tutor-carta", ask: "I learned today that 'la carta' means the letter and also the menu. Please make me a card for it.", meanings: ["la carta", [["letter"], ["menu"]]] },
      ],
    },
  },
];

// The rules as a prompt has them. A podcast's word has the one meaning it has
// in its passage, so it goes without the last rule (`meanings: false`).
export function cardRulesText(language, { meanings = true } = {}) {
  const lang = language === "es" ? "es" : "fr";
  return CARD_RULES.filter((r) => meanings || r.id !== "two-meanings").map((r) => `- ${r.text[lang]}`).join("\n");
}

// A language's cases, flat: { ...case, rule, id: "rule:fr:same-english:finir" }.
// `by`: "class" for the cases read as a class, "tutor" for those asked.
export function casesFor(language, by, only = null) {
  return CARD_RULES.filter((r) => !only || r.id === only).flatMap((r) =>
    r.cases[language].filter((c) => !!c.ask === (by === "tutor")).map((c) => ({ ...c, rule: r.id, course: language, id: `rule:${language}:${r.id}:${c.id}` })));
}
