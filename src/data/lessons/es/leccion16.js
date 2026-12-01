// Lección 16 · Preterite or imperfect — built from the Spanish course's
// Lección 16 sheets (adapted from Laura Caufour's LFL METHOD): the lesson
// (Andrés tells how his trip began: a taxi, Mexico City's traffic, the wrong
// terminal; seven grammar sections) and the exercise sheet. There is no
// answer key: every answer here is the one a Mexican Spanish teacher would
// give, and every answer such a teacher would accept is listed.
//
// Students have had Lessons 1 to 15, including the preterite (8 to 10), the
// imperfect (14), the a before a person (10), le and les (11), estar + the
// -ando form (11) and questions (15). No card asks for more than that and
// this lesson.
//
// Each entry is [front, back, category, section]. The front is always the
// Spanish.
//
// Card shapes:
//   "Quise abrir la puerta, pero no pude"         a two-way phrase card (E): what the tense means
//   two-way phrase (E) and word (V) cards for the text and her translations
//   "Afortunadamente me creyeron y abordé el vuelo" / "Luckily they believed me and I boarded the flight"
//                                                  an irregular verb form, in a phrase
//
// WHY THE PRETERITE / IMPERFECT CHOICE IS ON EXACT CARDS. Phrase cards are
// marked with typo tolerance, and the two tenses are often a letter or two
// apart (vivía / viví, era / fue, sabía / supe in a long sentence). So the
// choice is asked on gap cards built from her ex. 8.
//
// WHY THE TENSE SENTENCES ARE ASKED BOTH WAYS ROUND (E cards, see
// src/lib/directions.js). What the tense does to the meaning (quise is "I
// tried to", supe "I found out", llovía "it was raining") is what the English
// must show, with the verb that each turns on held exactly (TENSE_TURNS_ON in
// exactWords.js). Without that, the matcher let the other tense through: "Se
// conocían en 2010" passed for "Se conocieron", "¿Cómo fue el hotel?" for
// "¿Cómo era el hotel?", "Creía que el vuelo salió…" for "…salía…". Those
// three became exact gap cards or were dropped. "Solo conocía a una persona
// cuando llegué" was dropped too: even English side, "I only met one
// person" passed for "I only knew one person". The notes keep it.
//
// The verbs: creer and esperar each get the present in all six persons. Of
// the other tenses, creer keeps the forms with a y (creyó, creyeron), creí
// and creía (the "I thought" of the lesson), and esperar keeps esperó and
// esperaba. The rest are regular and are in the notes' tables.
//
// Sampled, not transcribed. Ex. 8 keeps one gap per rule of her "regla
// completa" (an event, a number of times, a set length of time; a habit, the
// background, what someone said or thought, an action in progress), plus
// era for a description, fue for an opinion of a whole event, eran for the
// time, and supe, sabía, conocí and pudimos.
// Ex. 10 keeps one sentence per change it teaches (tengo → tenía, tienes →
// tenía, no conozco → no conocía, a question with dónde, with a qué hora,
// with si, and tu → su). Ex. 6 keeps the answers that change person (te →
// me, yo era → eras, ustedes → nosotros) and tardar en.
//
// Left out of ex. 8, as two answers fit and a card could mark only one:
// "Ana ___ abrir la puerta, pero no ___" and "no ___ ir a la ciudad"
// (quiso or quería), "La reunión ___ el lunes a las diez" (fue, or era for a
// meeting that was set for Monday), "Cuando llegué a México, solo ___ a una
// persona" (conocía, or conocí: "I only met one person"), and "¿Cómo ___ el
// viaje?" (fue, and in Mexico also estuvo). The sheet pins these with an
// English hint; the cards would have to show English on the Spanish side.
// What quise and no quise mean is asked on the two-way tense cards instead.
//
// Not made into cards: ex. 1, 2 and 7 (write your own sentences), ex. 3
// (translate the text, then compare), ex. 4 and 14 (questions on the story),
// ex. 12 and 13 (audio). Ex. 5 (Spanish to English) and ex. 9 and 11
// (English to Spanish) are sampled as phrase cards, which are asked both
// ways.
//
// Words: the sheet has no word list. The word cards are the two verbs, the
// text's travel words, her "En el texto" list (apurarse, documentar una
// maleta, abordar, la sala de abordar; tardar en and dejar are phrase cards)
// and "cambiar de opinión", glossed on ex. 5. "Tener suerte" is Lesson 10's
// word, so "¡Tuve mucha suerte!" is not a card; "¿De verdad?" is Lesson
// 10's and 14's.
//
// Where this departs from the sheets:
//   - "el o al" cards are built from her esperar examples ("Esperé el
//     autobús media hora", "Esperamos al doctor una hora").
//   - Two gap cards are not ex. 8's: "salir → Creía que el vuelo ___ de la
//     Terminal 1" is her section 1 example, and "ser → El viaje ___ genial,
//     ¡me encantó!" is made from her "¿Cómo fue el viaje? — ¡Fue genial!",
//     with "me encantó" so that only fue fits.
//   - "Llovía cuando llegó" is her section 3 example; the other tense
//     cards are her section 5 examples, ex. 5 ("No quería ir allá" turned
//     into "No quiso ir a la ciudad", her ex. 8 refusal) and ex. 9.
//   - "llegar a tiempo" is the word card for her "a tiempo": a front starting
//     "a " loses it, because the matcher reads a leading "a" as an English
//     article, so "tiempo" alone would have been accepted.
//   - Ex. 10's "Le pregunté: «¿Ves mucho a tu novio?»" is asked; its answer,
//     "Le pregunté si veía mucho a su novio", turns tu into su, which her
//     table doesn't show. The notes say it.
//   - "Le dije que…" cards accept the answer with or without its opening
//     words, as the front already shows them.
//   - No slips in the sheets needed correcting.
//
// Checked 2026-10-22 by an independent reader: 9 fixes
// Then cut: "Teníamos una casa en el campo" (translate, minding the tense).
// Typed English is marked with typo tolerance, and "We have a house…" passed
// as close enough, so it couldn't catch the slip it was there for.
//
// Taken out on 2026-10-25, at the owner's word ("Yes, take the yes-or-no
// flashcards like "¿Eres estadounidense? → Sí, …" out of the Spanish lessons
// too"): the 6 cards that answered a question with yes or no in a full
// sentence (section "respuestas").
//
// Taken out on 2026-10-25, at the owner's word ("the flashcards module for the
// spanish section should be all words and phrases, no grammar", "i have the
// exercises for those"): every grammar card, 49 here, with their sections,
// order and instruction lines. That is the drills, gaps and rewrites this
// header describes. The grammar is practised on the Exercises page.
//
// Kept as words and phrases, asked both ways round: the 6 that were grammar
// cards only in form (sentences to translate).
//
// Added: 1 phrase (section "verbforms"), one for each irregular verb form the
// drills asked that no word or phrase card had, each with words of this lesson
// that no phrase used yet, checked by an independent reader. On any Spanish
// phrase, an irregular verb form must be typed exactly (irregularForms.js).

export const CARDS = [
  // ── 1. Creer
  ["Mi abuela siempre creyó en la suerte", "My grandmother always believed in luck", "E", "creerfrases"],
  ["¿Crees que va a venir?", "Do you think he's going to come? / Do you think she's going to come? / Do you think he'll come? / Do you think she'll come? (tú, with creer)", "E", "creerfrases"],

  // ── 1. Esperar
  ["Espero el taxi", "I'm waiting for the taxi / I'm waiting for the cab / I wait for the taxi", "E", "esperarfrases"],
  ["Espero llegar a tiempo", "I hope to get there on time / I hope I get there on time / I hope to arrive on time", "E", "esperarfrases"],
  ["¡Espero que sí!", "I hope so!", "E", "esperarfrases"],

  // ── The text's words, before the cards that use them
  ["creer", "to believe / to think", "V", "vocab"],
  ["esperar", "to wait / to wait for / to hope", "V", "vocab"],
  ["la maleta", "the suitcase", "V", "vocab"],
  ["hacer la maleta", "to pack / to pack a suitcase / to pack your suitcase", "V", "vocab"],
  ["el taxista", "the taxi driver / the cab driver", "V", "vocab"],
  ["abajo", "downstairs / down / below", "V", "vocab"],
  ["el vuelo", "the flight", "V", "vocab"],
  ["documentar una maleta", "to check a bag / to check a suitcase / to check in a bag (in Mexico)", "V", "vocab"],
  ["apurarse", "to hurry / to hurry up", "V", "vocab"],
  ["la sala de abordar", "the gate / the boarding gate (in Mexico)", "V", "vocab"],
  ["abordar", "to board", "V", "vocab"],
  ["llegar a tiempo", "to arrive on time / to get there on time / to be on time", "V", "vocab"],
  ["afortunadamente", "luckily / fortunately", "V", "vocab"],
  ["cambiar de opinión", "to change your mind / to change one's mind", "V", "vocab"],

  // ── 2–3. Preterite or imperfect (her ex. 8)
  // Asked both ways round: the tense is what the English must show
  ["Llovía cuando llegó / Estaba lloviendo cuando llegó / Llovía cuando ella llegó / Estaba lloviendo cuando ella llegó", "It was raining when she arrived / It was raining when he arrived / It was raining when she got here / It was raining when he got here", "E", "pasadoingles", "Llovía cuando llegó"],

  // ── 4–5. Verbs that describe a situation, and change meaning in the preterite
  // Asked both ways round: what the verb means in this tense
  ["Ayer supe que Lucía estaba en Guadalajara", "Yesterday I found out that Lucía was in Guadalajara / Yesterday I found out Lucía was in Guadalajara / I found out yesterday that Lucía was in Guadalajara / Yesterday I learned that Lucía was in Guadalajara / Yesterday I learned Lucía was in Guadalajara", "E", "sentidoingles"],
  ["Quise abrir la puerta, pero no pude", "I tried to open the door, but I couldn't / I tried to open the door but couldn't (with querer)", "E", "sentidoingles"],
  ["No quiso ir a la ciudad", "He refused to go to the city / She refused to go to the city / He refused to go into town / She refused to go into town / He wouldn't go to the city / She wouldn't go to the city", "E", "sentidoingles"],
  ["Tenía que levantarme temprano / Me tenía que levantar temprano", "I was supposed to get up early / I had to get up early / I used to have to get up early", "E", "sentidoingles", "Tenía que levantarme temprano"],
  ["Tuve que correr para llegar a tiempo", "I had to run to get there on time / I had to run to arrive on time / I had to run to be on time / I had to run to make it on time (with tuve que)", "E", "sentidoingles"],

  // ── 7. In the text
  ["Tardamos más de una hora en llegar", "It took us more than an hour to get there / It took us over an hour to get there", "E", "texto"],
  ["Me dejó abordar", "She let me board / He let me board", "E", "texto"],
  ["Tuve que ir al aeropuerto por mi mamá", "I had to go to the airport to pick up my mom / I had to go to the airport to pick my mom up (with tuve que)", "E", "texto"],

  // ── Irregular verb forms, each in a short phrase with this lesson's words
  //    (2026-10-25). The verb must be typed exactly: irregularForms.js.
  ["Afortunadamente me creyeron y abordé el vuelo", "Luckily they believed me and I boarded the flight / Fortunately they believed me and I boarded the flight / Luckily they believed me and I got on the flight / Luckily you believed me and I boarded the flight (ustedes) / Fortunately you believed me and I boarded the flight (ustedes)", "E", "verbforms", null, "Luckily they believed me and I boarded the flight / Fortunately they believed me and I boarded the flight / Luckily they believed me and I got on the flight // Luckily you believed me and I boarded the flight / Fortunately you believed me and I boarded the flight (ustedes)"],
];

// The notes: the lesson's seven sections, in English, rebuilt to the notes
// rules in .claude/skills/building-lessons/SKILL.md. Six tabs:
//   Creer        section 1: the table, creer en and creer que
//   Esperar      section 1: the table, a thing or a person, to hope
//   Which past   sections 2 and 3: the simple rule, then the full one; was
//                as era or fue
//   Meaning      sections 4 and 5: verbs of a situation, and the ones whose
//                English changes in the preterite
//   Reported     section 6: telling what someone said or asked; answering
//                yes about the past (her ex. 6)
//   Phrases      section 7: tardar en, dejar, ir por
// Every example is from her lesson or exercises.
//
// Sentences that are not hers, kept because cards need them:
//   - Esperar: "a + el becomes al", for the "el o al" cards; her examples show
//     it ("Esperamos al doctor").
//   - Reported: "Tu, "your", becomes su", for the ex. 10 card "¿Ves
//     mucho a tu novio?"; her table doesn't show a possessive.
//   - Phrases: "Ir por someone is "to pick them up"" is her ex. 5 footnote.
//   - Reported, "Answering yes": the whole note. Her ex. 6 asks it ("¿Creías
//     que yo era estadounidense?") and her lesson never says it.
//   - Esperar: "The trap: "to wait for" is never esperar por" is her "(no:
//     esperar por)" as the lesson's one trap.
//
// Cut, as helping no card: the accents of creí, creíste, creímos (accents are
// not marked); "if what was said is still true, the present can stay"; the
// pointers to Lessons 8 to 14.
export const NOTES = [
  {
    tab: "Creer",
    h: "1 · Creer, to believe or to think",
    blocks: [
      { t: "lead", v: "Creer means \"to believe\" or \"to think\", and it follows the -er pattern, except for a y in two forms of the preterite: *creyó*, \"he believed\", and *creyeron*, \"they believed\"." },
      { t: "table", bold: 1, dense: true,
        cols: ["Person", "Present", "Preterite", "Imperfect"],
        rows: [
          ["yo", "creo", "creí", "creía"],
          ["tú", "crees", "creíste", "creías"],
          ["él, ella, usted", "cree", "creyó", "creía"],
          ["nosotros", "creemos", "creímos", "creíamos"],
          ["ellos, ellas, ustedes", "creen", "creyeron", "creían"],
        ]},
      { t: "note", v: "In the preterite, an i between two vowels becomes y: *creyó*, never creió." },
      { t: "sub", v: "Creer en, creer que" },
      { t: "note", v: "Creer en is \"to believe in\": *Mi abuela siempre creyó en la suerte*, \"my grandmother always believed in luck\"." },
      { t: "note", v: "Creer que gives an opinion, like \"I think\": *¿Crees que va a venir?*, \"do you think he's going to come?\"." },
      { t: "note", v: "In the past, creía que and creí que are both right: *Creía que el vuelo salía de la Terminal 1*, \"I thought the flight was leaving from Terminal 1\"." },
    ],
  },
  {
    tab: "Esperar",
    h: "2 · Esperar, to wait or to hope",
    blocks: [
      { t: "lead", v: "Esperar means \"to wait for\" and \"to hope\", and it follows the -ar pattern: *espero*, \"I wait\", *esperé*, \"I waited\", *esperaba*, \"I was waiting\"." },
      { t: "table", bold: 1, dense: true,
        cols: ["Person", "Present", "Preterite", "Imperfect"],
        rows: [
          ["yo", "espero", "esperé", "esperaba"],
          ["tú", "esperas", "esperaste", "esperabas"],
          ["él, ella, usted", "espera", "esperó", "esperaba"],
          ["nosotros", "esperamos", "esperamos", "esperábamos"],
          ["ellos, ellas, ustedes", "esperan", "esperaron", "esperaban"],
        ]},
      { t: "sub", v: "Waiting for a thing" },
      { t: "note", v: "**The trap:** \"to wait for\" is never esperar por. The thing comes straight after esperar: *Espero el taxi*, \"I'm waiting for the taxi\"; *Esperé el autobús media hora*, \"I waited for the bus for half an hour\"." },
      { t: "sub", v: "Waiting for a person" },
      { t: "note", v: "Before a person, put a, and a + el becomes al: *Espero a mi esposa*, \"I'm waiting for my wife\"; *Esperamos al doctor una hora*, \"we waited for the doctor for an hour\"." },
      { t: "sub", v: "To hope" },
      { t: "note", v: "To say what you hope to do, add the second verb in the infinitive: *Espero llegar a tiempo*, \"I hope to get there on time\"." },
      { t: "note", v: "Espero que and no creo que, followed by a verb, need a verb form you haven't met yet. For now, say *¡Espero que sí!*, \"I hope so!\", and *Creo que no*, \"I don't think so\"." },
    ],
  },
  {
    tab: "Which past",
    h: "3 · Preterite or imperfect?",
    blocks: [
      { t: "lead", v: "The English \"I listened\" can be either tense, so think about the meaning: an event that is over is the preterite, *escuché*; \"I was listening\" or \"I used to listen\" is the imperfect, *escuchaba*." },
      { t: "sub", v: "The preterite" },
      { t: "note", v: "Use the preterite for an event at a moment you can name, for something done a number of times, and for something that lasted a set time, like *diez años*, \"ten years\", or *todo el día*, \"all day\"." },
      { t: "pairs", head: ["Spanish", "English"], v: [
        ["Empecé a estudiar español en 2010", "I started studying Spanish in 2010"],
        ["Fui a Guadalajara tres veces", "I went to Guadalajara three times"],
        ["Viví diez años en Estados Unidos", "I lived in the United States for ten years"],
        ["Llovió todo el día", "It rained all day"],
      ]},
      { t: "sub", v: "The imperfect" },
      { t: "note", v: "Use the imperfect for a habit, for the background of a story, for an action in progress when something else happened, and for what someone said or thought after a verb in the past." },
      { t: "pairs", head: ["Spanish", "English"], v: [
        ["Cuando era niño, iba a la piscina todos los lunes", "When I was a kid, I went to the pool every Monday"],
        ["Había mucha gente, entonces tuvimos que esperar", "There were a lot of people, so we had to wait"],
        ["Llovía cuando llegó", "It was raining when she arrived"],
        ["Me dijo que tenía que esperar aquí", "She told me I had to wait here"],
      ]},
      { t: "note", v: "For an action in progress, estaba with the -ando or -iendo form says the same: *Estaba haciendo mi maleta cuando el taxista me llamó* and *Hacía mi maleta cuando el taxista me llamó* both mean \"I was packing my suitcase when the taxi driver called me\"." },
      { t: "sub", v: "Was: era or fue" },
      { t: "note", v: "Use era to describe a person, a thing or a place: *Mi abuelo era muy simpático*, \"my grandfather was very nice\"; *¿Cómo era el hotel?*, \"what was the hotel like?\"." },
      { t: "note", v: "Use fue for an event, or for your opinion of a whole event: *La reunión fue el lunes*, \"the meeting was on Monday\"; *¿Cómo fue el viaje? ¡Fue genial!*, \"how was the trip? It was great!\"." },
      { t: "note", v: "The time and someone's age take the imperfect: *Eran las cuatro y media*, \"it was four thirty\"; *Tenía diez años*, \"she was ten\"." },
    ],
  },
  {
    tab: "Meaning",
    h: "4 · Verbs that change meaning",
    blocks: [
      { t: "lead", v: "Saber, conocer and querer usually describe a situation, so they are almost always in the imperfect: *¿De verdad? ¡No sabía!*, \"really? I didn't know!\"." },
      { t: "pairs", head: ["Spanish", "English"], v: [
        ["No quería ir allá", "I didn't want to go there"],
        ["Solo conocía a una persona cuando llegué", "I only knew one person when I arrived"],
      ]},
      { t: "note", v: "Ser, estar and tener take the imperfect to describe, and the preterite for an event or a set length of time: *Estuve dos semanas en Oaxaca*, \"I was in Oaxaca for two weeks\"; *¡Tuve mucha suerte!*, \"I was very lucky!\"." },
      { t: "sub", v: "In the preterite" },
      { t: "note", v: "In the preterite, these verbs tell of an event, so their English changes:" },
      { t: "table", bold: 1,
        cols: ["Imperfect", "Preterite"],
        rows: [
          ["sabía · I knew", "supe · I found out"],
          ["conocía · I knew", "conocí · I met"],
          ["quería · I wanted", "quise · I tried to"],
          ["no quería · I didn't want to", "no quise · I refused"],
          ["podía · I could", "pude · I managed to"],
          ["tenía que · I was supposed to", "tuve que · I had to, and did"],
        ]},
      { t: "pairs", head: ["Spanish", "English"], v: [
        ["Ayer supe que Lucía estaba en Guadalajara", "Yesterday I found out that Lucía was in Guadalajara"],
        ["Conocí a mi esposa en 2015", "I met my wife in 2015"],
        ["Quise abrir la puerta, pero no pude", "I tried to open the door, but I couldn't"],
        ["Tenía que levantarme temprano", "I was supposed to get up early"],
        ["Tuve que correr para llegar a tiempo", "I had to run to get there on time"],
      ]},
    ],
  },
  {
    tab: "Reported",
    h: "5 · Telling what someone said",
    blocks: [
      { t: "lead", v: "To tell what someone said, use dijo que, and put their present-tense verb in the imperfect: *«Tengo que salir»*, \"I have to leave\", becomes *Me dijo que tenía que salir*, \"he told me he had to leave\"." },
      { t: "note", v: "The people change to fit who is telling it: *«Tienes que regresar ahora»* becomes *Le dije que tenía que regresar ahora*, \"I told her she had to come back now\"." },
      { t: "table", bold: 1,
        cols: ["What was said", "What we tell"],
        rows: [
          ["«Te espero abajo»", "Me dijo que me esperaba abajo"],
          ["«Tengo que salir»", "Me dijo que tenía que salir"],
          ["«Tienes que regresar ahora»", "Le dije que tenía que regresar ahora"],
          ["«Voy a venir mañana»", "Le dije que iba a venir mañana"],
          ["«¿Dónde estás?»", "Le pregunté dónde estaba"],
          ["«¿Hay mucha gente?»", "Le pregunté si había mucha gente"],
        ]},
      { t: "sub", v: "Questions" },
      { t: "note", v: "To tell a question, use preguntar. A question word stays, with its accent: *Te pregunté a qué hora salía el avión*, \"I asked you what time the plane was leaving\"." },
      { t: "note", v: "A question with no question word takes si, \"if\": *Le pregunté si iba a venir*, \"I asked him if he was going to come\"." },
      { t: "note", v: "Tu, \"your\", becomes su: *«¿Ves mucho a tu novio?»* becomes *Le pregunté si veía mucho a su novio*, \"I asked her if she saw her boyfriend a lot\"." },
      { t: "sub", v: "A finished event" },
      { t: "note", v: "A finished event stays in the preterite: *«Llegué tarde»*, \"I arrived late\", becomes *Me dijo que llegó tarde*, \"she told me she arrived late\"." },
      { t: "sub", v: "Answering yes" },
      { t: "note", v: "Answering a question about the past, keep its tenses and swap the people: tú becomes yo, ustedes becomes nosotros, te becomes me, and yo becomes tú: *¿Creías que yo era estadounidense? Sí, creía que eras estadounidense*, \"did you think I was American? Yes, I thought you were American\"." },
    ],
  },
  {
    tab: "Phrases",
    h: "6 · In the text",
    blocks: [
      { t: "lead", v: "Tardar, a length of time, en and a verb say how long something took: *Tardamos más de una hora en llegar*, \"it took us more than an hour to get there\"." },
      { t: "note", v: "Dejar with a verb is \"to let\": *Me dejó abordar*, \"she let me board\"." },
      { t: "note", v: "Ir por someone is \"to pick them up\": *Tuve que ir al aeropuerto por mi mamá*, \"I had to go to the airport to pick up my mom\"." },
    ],
  },
];

export const LESSON = {
  id: "leccion16",
  title: "Lesson 16 · Preterite or imperfect",
  subtitle: "Creer and esperar, the preterite or the imperfect, and telling what someone said",
  source: "Adapted from the LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  // The order a student meets NEW cards in. The grammar cards went on
  // 2026-10-25, and what is left keeps the order it had: the sheet's own, each
  // set of words before the phrases that use them, and the verb forms last, as
  // their phrases use this lesson's words. Reviews are unaffected; FSRS
  // schedules those.
  teachingOrder: [
    "creerfrases", "esperarfrases", "vocab", "pasadoingles", "sentidoingles",
    "texto", "verbforms",
  ],
};

export default LESSON;
