// L'impératif — built from Laura Caufour's LFL METHOD lesson and exercise
// sheets (Le présent de l'impératif, EXERCICES).
//
// THE CARDS (rebuilt 2026-12-28, owner: "Yes, replace the 53"). The owner
// rejected Les pronoms' drill cards on 2026-12-15, and the same shape made
// up 53 of this lesson's 80 grammar cards: rewrite a sentence in the
// imperative or in the negative ("Tu me regardes → à l'impératif",
// "Regarde-moi → au négatif"). Each became a full sentence, most of them
// hers (her pronoun tables and ex. 1, 2, 5, 6, 7 and 8), asked both ways,
// with one English translation on the card and the other right answers in
// ALSO_RIGHT. No student had answered any card of the lesson. Changed on
// the way:
//   - "Ne nous souvenons pas" became "Ne nous battons pas" (Let's not fight)
//     and "Ne t'amuse pas" became "Ne t'habille pas comme ça" (her ex. 8 no.
//     27): nobody says "let's not remember" or "don't have fun". "Ne sois
//     pas prudent" became "Sois prudent" (her ex. 1 no. 6): nobody is told
//     not to be careful, and "Ne sois pas timide !" has the negative.
//   - "Donnez-lui" and "Ne lui donne pas" take her "le stylo" (ex. 6 no. 22),
//     since "give him" needs something to give. Her "N'en parlons plus" is
//     the negative of "Parlons-en".
//   - 13 were dropped as repeats of another card: "Tu me dis", "Regarde-moi
//     → au négatif", "Dis-moi → au négatif" (the phrase cards Dis-moi !, Ne
//     me regarde pas comme ça, Ne me dis pas ça); "Tu devrais te souvenir"
//     (the drill se souvenir → tu); "Vous devriez vous taire" (Tais-toi !);
//     "Tu devrais l'acheter", "Tu devrais y réfléchir", "Tu devrais en
//     prendre plus" (Achète-le, Réfléchis-y, Prends-en); "Vous devriez y
//     aller" (Vas-y has its English, Go ahead); "Tu devrais en profiter",
//     "Tu devrais me le rappeler plus tard" (Profites-en bien !, Rappelle-
//     le-moi demain); "Tu devrais te les couper plus courts" and "Vous
//     devriez le lui dire", whose English ("Cut them shorter", "Tell him")
//     is answered right without the two pronouns they are for.
// The 28 phrase cards stay, with one English translation shown and no hint:
// "Make me some tea!" for "Make me a tea!", and "Tell it to me!" for "Tell
// me (it)! / Tell it to me!", since "Tell me!" is Dis-moi !'s. The 27 verb-
// form drills stay.
//
// MARKING. `exactPronouns`: the pronouns must be the answer's, in its order,
// as in Les pronoms, so "Donne-moi-le" is Wrong. English doesn't say tu or
// vous, so both count ("Look at me": Regarde-moi, Regardez-moi); the drills
// name the person. "Let's …" also takes on + present ("On en parle"), which
// her lesson calls the usual way to say it, and ça or là-bas for the pronoun
// counts where it means the same ("Ne pense pas à ça", "Retourne là-bas"),
// as in Les pronoms. A pronoun moved before the verb ("Y réfléchis") is the
// same words in another order, which the key leaves to Claude. Section names
// end in "phrases" so the lesson test counts the new cards as sentences.
//
// The earlier history of the lesson, below, describes the drill cards.
//
// Each entry is [front, back, category, section, previousFront?].
//
// previousFront is there only on a card whose front has been reworded. The
// card's identity is a hash of its front, so a rewording would otherwise read
// to the sync as "the lesson dropped this card": the row would be retired,
// taking its FSRS history, and re-inserted as New. Carrying the old front keeps
// the old identity, and the sync rewrites the stored text instead.
//
// front is ALWAYS the French side and back the English one, because that is
// what the rest of the app assumes: speakFrench() reads card.f aloud and
// cleanFrenchPrompt(f, b) strips English glosses off the French. The
// translation cards therefore store the French as the front even though the
// exercise asks for English -> French; the direction toggle decides which
// side you are shown.
//
// The paradigm drills say "(impératif)" in the front, the same way the deck's
// own conjugation drills say "(subjonctif)". They used not to, on the theory
// that the lesson badge carried the mood. It did not: "finir → tu" reads as a
// présent drill, and "finis" is the présent too, so the card was reported as
// "not an imperative card" twice (finir → tu, avoir → vous) with the badge on
// screen. A badge is context you glance past; the mood is part of the question.
// The transformation cards ("Tu me dis → à l'impératif") already name it.
//
// EVERY card is a thing to produce, never a rule to recite. An earlier
// version had cards like "impératif : -er et aller devant en / y" answered by
// "prennent un -s" — a statement, not a question, and unanswerable in a
// typing box. Each of those rules is now carried by examples that make you
// apply it: the -s rule by Vas-y, Profites-en, Retournes-y, Regardes-en un
// and Penses-y, the pronoun-placement rules by the affirmative/negative
// pairs, and "three persons, no subject pronoun" by the paradigms themselves.
//
// Every French-answered card carries an arrow in its front. That is load
// bearing, not decoration: classifyCard() treats it as a conjugation drill,
// and FlashcardApp's answerLang() reads it to know the typed answer should be
// French rather than English.
//
// Two answers deliberately depart from the source PDF:
//   - Laura's pronoun table pairs "Vous lui donnez" with "Donne-lui". The
//     subject is vous, so the impératif is "Donnez-lui".
//   - Negation of "Prends une douche" is "Ne prends pas DE douche": the
//     partitive changes under negation, which a mechanical ne...pas wrap
//     would miss.

// Other right answers, counted without being shown: the card shows one
// translation each way (as in Les pronoms).
export const ALSO_RIGHT = {
  "Aide ta sœur": {en: ["Help your sister!"], fr: ["Aidez votre sœur", "Aide ta soeur"]},
  "Prends une douche": {en: ["Have a shower", "Go take a shower"], fr: ["Prenez une douche", "Douche-toi", "Douchez-vous"]},
  "Pars à l'heure": {en: ["Go on time"], fr: ["Partez à l'heure", "Pars à temps", "Partez à temps"]},
  "Tenez la porte": {en: ["Hold the door open", "Keep the door open"], fr: ["Tiens la porte"]},
  "Sortez de la maison": {en: ["Go out of the house", "Leave the house", "Get out of the house!"], fr: ["Sors de la maison"]},
  "Sois prudent": {en: ["Be cautious", "Be careful!"], fr: ["Sois prudente", "Soyez prudent", "Soyez prudente", "Soyez prudents", "Soyez prudentes", "Fais attention", "Faites attention"]},
  "N'aide pas ta sœur": {en: ["Do not help your sister"], fr: ["N'aidez pas votre sœur"]},
  "Ne prends pas de douche": {en: ["Do not take a shower", "Don't have a shower"], fr: ["Ne prenez pas de douche"]},
  "N'allez pas à la banque": {en: ["Do not go to the bank"], fr: ["Ne va pas à la banque"]},
  "Regarde-moi": {en: ["Watch me"], fr: ["Regardez-moi"]},
  "Réfléchis-y": {en: ["Think about it"], fr: ["Réfléchissez-y"]},
  "Achète-le": {fr: ["Achète-la", "Achetez-le", "Achetez-la"]},
  "Donnez-lui le stylo": {en: ["Give her the pen", "Give the pen to him", "Give the pen to her"], fr: ["Donne-lui le stylo"]},
  "Prends-en": {en: ["Have some"], fr: ["Prenez-en"]},
  "Attendez-nous": {fr: ["Attends-nous"]},
  "Parlons-en": {en: ["Let's discuss it", "Let us talk about it"], fr: ["On en parle", "Parlons-en ensemble"]},
  "Dites-lui": {en: ["Tell her"], fr: ["Dis-lui"]},
  "Envoie-leur un mail": {en: ["Send them an e-mail", "Send an email to them", "Email them"], fr: ["Envoie-leur un email", "Envoie-leur un e-mail", "Envoie-leur un courriel", "Envoyez-leur un mail", "Envoyez-leur un email", "Envoyez-leur un e-mail", "Envoyez-leur un courriel"]},
  "Lisez-le": {fr: ["Lis-le", "Lisez-la", "Lis-la"]},
  "N'y réfléchis pas": {en: ["Do not think about it", "Don't think it over"], fr: ["N'y réfléchissez pas", "N'y pense pas", "N'y pensez pas", "Ne pense pas à ça", "Ne pensez pas à ça", "Ne réfléchis pas à ça", "Ne réfléchissez pas à ça"]},
  "Ne l'achète pas": {en: ["Do not buy it"], fr: ["Ne l'achetez pas"]},
  "Ne lui donne pas le stylo": {en: ["Don't give her the pen", "Don't give the pen to him", "Don't give the pen to her", "Do not give him the pen"], fr: ["Ne lui donnez pas le stylo"]},
  "N'en prends pas": {en: ["Don't have any", "Do not take any"], fr: ["N'en prenez pas"]},
  "Ne nous attendez pas": {en: ["Do not wait for us"], fr: ["Ne nous attends pas"]},
  "N'en parlons plus": {en: ["Let's not talk about it any more", "Let's stop talking about it", "Let us not talk about it anymore"], fr: ["On n'en parle plus"]},
  "Dis-m'en plus": {en: ["Tell me more about it"], fr: ["Dites-m'en plus", "Raconte-m'en plus", "Racontez-m'en plus", "Dis-m'en davantage", "Dites-m'en davantage"]},
  "Offre-lui-en un": {en: ["Give her one", "Buy him one", "Buy her one", "Get him one", "Get her one", "Offer him one", "Offer her one"], fr: ["Offre-lui-en une", "Offrez-lui-en un", "Offrez-lui-en une", "Donne-lui-en un", "Donne-lui-en une", "Donnez-lui-en un", "Donnez-lui-en une"]},
  "Donne-le-moi": {en: ["Give me it"], fr: ["Donne-la-moi", "Donnez-le-moi", "Donnez-la-moi"]},
  "Occupez-vous-en maintenant": {en: ["Deal with it now", "Handle it now", "Take care of that now", "Take care of it right now"], fr: ["Occupe-t'en maintenant", "Occupez-vous-en tout de suite", "Occupe-t'en tout de suite"]},
  "Vas-y": {en: ["Go on", "Go for it", "Go there"], fr: ["Allez-y"]},
  "Retournes-y": {en: ["Go back"], fr: ["Retournez-y", "Retourne là-bas", "Retournez là-bas"]},
  "Regardes-en un": {en: ["Look at one"], fr: ["Regardes-en une", "Regardez-en un", "Regardez-en une"]},
  "Penses-y": {en: ["Think about that"], fr: ["Pensez-y", "Réfléchis-y", "Réfléchissez-y"]},
  "Réveille-toi": {en: ["Wake up!"], fr: ["Réveillez-vous"]},
  "Habille-toi": {en: ["Get dressed!"], fr: ["Habillez-vous"]},
  "Assieds-toi": {en: ["Have a seat", "Take a seat"], fr: ["Assois-toi", "Asseyez-vous", "Assoyez-vous"]},
  "Ne te lève pas": {en: ["Do not get up", "Don't stand up"], fr: ["Ne vous levez pas"]},
  "Ne t'habille pas comme ça": {en: ["Don't get dressed like that", "Do not dress like that"], fr: ["Ne vous habillez pas comme ça", "Ne t'habille pas comme cela", "Ne vous habillez pas comme cela"]},
  "Ne nous battons pas": {en: ["Let's not argue", "Let us not fight"], fr: ["Ne nous disputons pas", "On ne se bat pas", "On ne se dispute pas"]},
  "Ne vous battez pas": {en: ["Do not fight"], fr: ["Ne te bats pas", "Ne vous disputez pas", "Ne te dispute pas"]},
  "Dis-moi !": {fr: ["Dites-moi !"]},
  "Réponds-moi !": {fr: ["Répondez-moi !"]},
  "Fais-moi un thé !": {en: ["Make me a tea!", "Make me a cup of tea!", "Make some tea for me!"], fr: ["Faites-moi un thé !", "Fais-moi du thé !", "Faites-moi du thé !", "Prépare-moi un thé !", "Préparez-moi un thé !"]},
  "Attends-moi !": {fr: ["Attendez-moi !"]},
  "Envoie-moi un email !": {en: ["Send me an e-mail!", "Email me!"], fr: ["Envoyez-moi un email !", "Envoie-moi un mail !", "Envoie-moi un e-mail !", "Envoie-moi un courriel !", "Envoyez-moi un mail !", "Envoyez-moi un e-mail !", "Envoyez-moi un courriel !"]},
  "Rends-moi mon livre !": {en: ["Give me back my book!", "Return my book!"], fr: ["Rendez-moi mon livre !"]},
  "Ne me dis pas ça.": {en: ["Do not tell me that"], fr: ["Ne me dites pas ça", "Ne me dis pas cela", "Ne me dites pas cela"]},
  "Ne me regarde pas comme ça.": {en: ["Do not look at me like that"], fr: ["Ne me regardez pas comme ça", "Ne me regarde pas comme cela", "Ne me regardez pas comme cela"]},
  "Ne m'attends pas.": {en: ["Do not wait for me"], fr: ["Ne m'attendez pas"]},
  "Ne m'écris pas en anglais.": {en: ["Don't write me in English", "Do not write to me in English"], fr: ["Ne m'écrivez pas en anglais"]},
  "Ne me mens pas.": {en: ["Do not lie to me"], fr: ["Ne me mentez pas"]},
  "Dis-moi ce que tu as": {en: ["Tell me what is wrong", "Tell me what's the matter"], fr: ["Dites-moi ce que vous avez", "Dis-moi ce qui ne va pas", "Dites-moi ce qui ne va pas"]},
  "Amuse-toi bien !": {en: ["Have a good time!", "Enjoy yourself!"], fr: ["Amusez-vous bien !", "Amuse-toi !", "Amusez-vous !"]},
  "Ne vous disputez pas !": {en: ["Do not argue!", "Don't fight!"], fr: ["Ne te dispute pas !"]},
  "Allons-y !": {en: ["Let us go!"], fr: ["On y va !"]},
  "Ne me parle pas comme ça !": {en: ["Do not talk to me like that!", "Don't speak to me like that!"], fr: ["Ne me parlez pas comme ça !", "Ne me parle pas comme cela !", "Ne me parlez pas comme cela !"]},
  "Profites-en bien !": {en: ["Enjoy it!"], fr: ["Profitez-en bien !", "Profites-en !", "Profitez-en !"]},
  "Rappelle-le-moi demain": {en: ["Remind me about it tomorrow", "Remind me of it tomorrow"], fr: ["Rappelez-le-moi demain"]},
  "Dis-le-moi !": {en: ["Tell me!", "Say it to me!"], fr: ["Dites-le-moi !"]},
  "Donne-les-moi": {en: ["Give me them"], fr: ["Donnez-les-moi"]},
  "Mange-le.": {fr: ["Mange-la", "Mangez-le", "Mangez-la"]},
  "Ne conduis pas trop vite !": {en: ["Do not drive too fast!"], fr: ["Ne conduisez pas trop vite !", "Ne roule pas trop vite !", "Ne roulez pas trop vite !"]},
  "Parle-lui-en.": {en: ["Talk to him about it", "Tell her about it", "Tell him about it", "Speak to her about it"], fr: ["Parlez-lui-en"]},
  "Donne-le-lui.": {en: ["Give it to her"], fr: ["Donne-la-lui", "Donnez-le-lui", "Donnez-la-lui"]},
  "Tais-toi !": {en: ["Be quiet!", "Keep quiet!"], fr: ["Taisez-vous !"]},
  "Dépêche-toi !": {en: ["Hurry!"], fr: ["Dépêchez-vous !"]},
  "Ne sois pas timide !": {en: ["Do not be shy!"], fr: ["Ne soyez pas timide !", "Ne soyez pas timides !"]},
  "Choisis-en un !": {en: ["Pick one!"], fr: ["Choisis-en une !", "Choisissez-en un !", "Choisissez-en une !"]},
};

export const CARDS = [
  // ── The forms (her part 2)
  ["regarder (impératif) → tu", "regarde", "G", "forms", "regarder → tu"],
  ["regarder (impératif) → nous", "regardons", "G", "forms", "regarder → nous"],
  ["regarder (impératif) → vous", "regardez", "G", "forms", "regarder → vous"],
  ["finir (impératif) → tu", "finis", "G", "forms", "finir → tu"],
  ["finir (impératif) → nous", "finissons", "G", "forms", "finir → nous"],
  ["finir (impératif) → vous", "finissez", "G", "forms", "finir → vous"],
  ["prendre (impératif) → tu", "prends", "G", "forms", "prendre → tu"],
  ["prendre (impératif) → nous", "prenons", "G", "forms", "prendre → nous"],
  ["prendre (impératif) → vous", "prenez", "G", "forms", "prendre → vous"],

  // ── Very irregular verbs (her part 2)
  ["être (impératif) → tu", "sois", "G", "irregular", "être → tu"],
  ["être (impératif) → nous", "soyons", "G", "irregular", "être → nous"],
  ["être (impératif) → vous", "soyez", "G", "irregular", "être → vous"],
  ["avoir (impératif) → tu", "aie", "G", "irregular", "avoir → tu"],
  ["avoir (impératif) → nous", "ayons", "G", "irregular", "avoir → nous"],
  ["avoir (impératif) → vous", "ayez", "G", "irregular", "avoir → vous"],
  ["aller (impératif) → tu", "va", "G", "irregular", "aller → tu"],
  ["aller (impératif) → nous", "allons", "G", "irregular", "aller → nous"],
  ["aller (impératif) → vous", "allez", "G", "irregular", "aller → vous"],
  ["savoir (impératif) → tu", "sache", "G", "irregular", "savoir → tu"],
  ["savoir (impératif) → nous", "sachons", "G", "irregular", "savoir → nous"],
  ["savoir (impératif) → vous", "sachez", "G", "irregular", "savoir → vous"],

  // ── Orders and advice (her ex. 1 and 2)
  ["Aide ta sœur", "Help your sister", "E", "advicephrases"],
  ["Prends une douche", "Take a shower", "E", "advicephrases"],
  ["Pars à l'heure", "Leave on time", "E", "advicephrases"],
  ["Tenez la porte", "Hold the door", "E", "advicephrases"],
  ["Sortez de la maison", "Get out of the house", "E", "advicephrases"],
  ["Sois prudent", "Be careful", "E", "advicephrases"],
  ["N'aide pas ta sœur", "Don't help your sister", "E", "dontphrases"],
  ["Ne prends pas de douche", "Don't take a shower", "E", "dontphrases"],
  ["N'allez pas à la banque", "Don't go to the bank", "E", "dontphrases"],

  // ── One pronoun, after the verb (her pronoun table and ex. 6)
  ["Regarde-moi", "Look at me", "E", "pronounphrases"],
  ["Réfléchis-y", "Think it over", "E", "pronounphrases"],
  ["Achète-le", "Buy it", "E", "pronounphrases"],
  ["Donnez-lui le stylo", "Give him the pen", "E", "pronounphrases"],
  ["Prends-en", "Take some", "E", "pronounphrases"],
  ["Attendez-nous", "Wait for us", "E", "pronounphrases"],
  ["Parlons-en", "Let's talk about it", "E", "pronounphrases"],
  ["Dites-lui", "Tell him", "E", "pronounphrases"],
  ["Envoie-leur un mail", "Send them an email", "E", "pronounphrases"],
  ["Lisez-le", "Read it", "E", "pronounphrases"],

  // ── The pronoun before the verb when the order is negative (her table)
  ["N'y réfléchis pas", "Don't think about it", "E", "negpronounphrases"],
  ["Ne l'achète pas", "Don't buy it", "E", "negpronounphrases"],
  ["Ne lui donne pas le stylo", "Don't give him the pen", "E", "negpronounphrases"],
  ["N'en prends pas", "Don't take any", "E", "negpronounphrases"],
  ["Ne nous attendez pas", "Don't wait for us", "E", "negpronounphrases"],
  ["N'en parlons plus", "Let's not talk about it anymore", "E", "negpronounphrases"],

  // ── Orders with me (her ex. 3 and 4)
  ["Dis-moi !", "Tell me!", "E", "ex3"],
  ["Réponds-moi !", "Answer me!", "E", "ex3"],
  ["Fais-moi un thé !", "Make me some tea!", "E", "ex3", null, "Make me a tea!"],
  ["Attends-moi !", "Wait for me!", "E", "ex3"],
  ["Envoie-moi un email !", "Send me an email!", "E", "ex3"],
  ["Rends-moi mon livre !", "Give me my book back!", "E", "ex3"],
  ["Ne me dis pas ça.", "Don't tell me that.", "E", "ex4"],
  ["Ne me regarde pas comme ça.", "Don't look at me like that.", "E", "ex4"],
  ["Ne m'attends pas.", "Don't wait for me.", "E", "ex4"],
  ["Ne m'écris pas en anglais.", "Don't write to me in English.", "E", "ex4"],
  ["Ne me mens pas.", "Don't lie to me.", "E", "ex4"],

  // ── Two pronouns (her detail 2 and ex. 7)
  ["Dis-m'en plus", "Tell me more", "E", "twophrases"],
  ["Offre-lui-en un", "Give him one", "E", "twophrases"],
  ["Donne-le-moi", "Give it to me", "E", "twophrases"],
  ["Occupez-vous-en maintenant", "Take care of it now", "E", "twophrases"],

  // ── The -s before y and en (her detail 1 and ex. 7)
  ["Vas-y", "Go ahead", "E", "sphrases"],
  ["Retournes-y", "Go back there", "E", "sphrases"],
  ["Regardes-en un", "Watch one", "E", "sphrases"],
  ["Penses-y", "Think about it", "E", "sphrases"],

  // ── Reflexive verbs (her part 4 and ex. 5)
  ["se lever (impératif) → tu", "Lève-toi", "G", "pronominal", "se lever → tu"],
  ["se lever (impératif) → nous", "Levons-nous", "G", "pronominal", "se lever → nous"],
  ["se lever (impératif) → vous", "Levez-vous", "G", "pronominal", "se lever → vous"],
  ["se souvenir (impératif) → tu", "Souviens-toi", "G", "pronominal", "se souvenir → tu"],
  ["s'amuser (impératif) → tu", "Amuse-toi", "G", "pronominal", "s'amuser → tu"],
  ["se battre (impératif) → tu", "Bats-toi", "G", "pronominal", "se battre → tu"],
  ["Réveille-toi", "Wake up", "E", "reflexivephrases"],
  ["Habille-toi", "Get dressed", "E", "reflexivephrases"],
  ["Assieds-toi", "Sit down", "E", "reflexivephrases"],
  ["Ne te lève pas", "Don't get up", "E", "reflexivenegphrases"],
  ["Ne t'habille pas comme ça", "Don't dress like that", "E", "reflexivenegphrases"],
  ["Ne nous battons pas", "Let's not fight", "E", "reflexivenegphrases"],
  ["Ne vous battez pas", "Don't fight", "E", "reflexivenegphrases"],

  // ── Her phrases to learn by heart, and ex. 8
  ["Dis-moi ce que tu as", "Tell me what's wrong", "E", "phrase"],
  ["Amuse-toi bien !", "Have fun!", "E", "phrase"],
  ["Ne vous disputez pas !", "Don't argue!", "E", "phrase"],
  ["Allons-y !", "Let's go!", "E", "phrase"],
  ["Ne me parle pas comme ça !", "Don't talk to me like that!", "E", "phrase"],
  ["Profites-en bien !", "Make the most of it!", "E", "phrase"],
  ["Rappelle-le-moi demain", "Remind me tomorrow", "E", "phrase"],
  ["Dis-le-moi !", "Tell it to me!", "E", "phrase", null, ["Tell me (it)! / Tell it to me!","Tell me!"]],
  ["Donne-les-moi", "Give them to me", "E", "phrase"],
  ["Mange-le.", "Eat it.", "E", "ex8"],
  ["Ne conduis pas trop vite !", "Don't drive too fast!", "E", "ex8"],
  ["Parle-lui-en.", "Talk to her about it.", "E", "ex8"],
  ["Donne-le-lui.", "Give it to him.", "E", "ex8"],
  ["Tais-toi !", "Shut up!", "E", "ex8"],
  ["Dépêche-toi !", "Hurry up!", "E", "ex8"],
  ["Ne sois pas timide !", "Don't be shy!", "E", "ex8"],
  ["Choisis-en un !", "Choose one!", "E", "ex8"],
];

// The lesson itself, distilled to what fits beside a card you are stuck on.
//
// Built from Laura Caufour's PDF, translated. Six pages of prose and worked
// tables are a different job from a panel you open mid-session: you are not
// reading it, you are checking one thing. So this keeps the paradigms, the
// pairs and the rules people actually get wrong, and drops the sentences that
// only restate them.
//
// SHAPE. Four sections, one per numbered section of her lesson, each rendered
// as a tab. A section is an ORDERED list of blocks, because her material
// interleaves — a rule, its examples, then a caveat on those examples. The
// earlier fixed order (note, then table, then pairs, then lines) could not
// express that.
//
// Block types:
//   lead   the one sentence saying what this section is for
//   sub    a subheading within a section
//   note   a paragraph. Supports **bold** and *italic*
//   list   bullets; an item may be { v, ex } to carry its own example
//   forms  a labelled line of French specimens
//   pairs  two columns, `head` names them
//   table  `cols` + `rows`; `bold` picks the column that carries the weight
//
// EVERY EXAMPLE KEEPS ITS LABEL. Her PDF captions each specimen block
// ("Impératif présent", "Exemples :"). Stripping those captions while
// distilling left French words floating with nothing saying what they were —
// the single biggest source of confusion in review. Likewise every rule keeps
// an example: a rule stated in the abstract is a riddle.
//
// THREE ERRORS IN THE SOURCE ARE CORRECTED HERE, not reproduced:
//   - She pairs "Vous lui donnez" with "Donne-lui". The subject is vous, so
//     the imperative is "Donnez-lui" — which is also what the card says.
//   - "Ne faites pas de bêtises" was missing its exclamation mark.
//   - She calls "Dis-le-moi" an exception to pronoun order. It is not: it
//     obeys the same order as "Dis-le-lui" — direct object first, always. It
//     only looks exceptional because she never states the order, deferring to
//     a pronoun lesson this app does not have. The order is given instead.
//
// Two sentences here are NOT hers and carry rules her prose never states,
// only implies through its tables: the "take the present indicative and drop
// the subject pronoun" lead, and the me/te -> moi/toi table. Without them the
// sections were tables with nothing telling you what to do.
export const NOTES = [
  {
    tab: "Use",
    h: "1 · Presentation and use",
    blocks: [
      { t: "note", v: "The present imperative is used mainly to express an order or a piece of advice." },
      { t: "note", v: "It has two major specificities:" },
      { t: "list", v: [
        "It is made up of only 3 persons: 2nd person singular (tu), 1st person plural (nous), 2nd person plural (vous).",
        { v: "The personal pronoun is not expressed. It is the only tense in French that is used without mentioning the subject.",
          ex: "tu regardes → regarde" },
      ]},
      { t: "table", bold: 1,
        cols: ["Present indicative", "Present imperative"],
        rows: [
          ["Tu regardes", "Regarde"],
          ["Nous regardons", "Regardons"],
          ["Vous regardez", "Regardez"],
        ]},
      { t: "sub", v: "Second person · tu, vous" },
      { t: "note", v: "In the second person (tu and vous), the present imperative is used like the imperative in English." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Arrête de faire du bruit !", "Stop making noise!"],
        ["Viens ici !", "Come here!"],
        ["Prenez votre manteau !", "Take your coat!"],
        ["Ne faites pas de bêtises !", "Don't do anything stupid!"],
      ]},
      { t: "sub", v: "First person plural · nous" },
      { t: "note", v: "In the first person plural (nous), it can be used to translate « let's » + base form." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Allons-y", "Let's go"],
        ["Parlons-en", "Let's talk about it"],
      ]},
      { t: "note", v: "« on » + the present indicative says the same thing." },
      { t: "pairs", head: ["French", "English"], v: [
        ["On y va", "Let's go"],
        ["On en parle", "Let's talk about it"],
      ]},
    ],
  },
  {
    tab: "Forms",
    h: "2 · Formation",
    blocks: [
      { t: "lead", v: "Take the present indicative and drop the subject pronoun. That is the whole rule — with one wrinkle: -er verbs also drop the -s of the tu form." },
      { t: "sub", v: "Affirmative form" },
      { t: "note", v: "The three verbs below are one from each French verb family: **regarder** (-er), **finir** (-ir), **prendre** (everything else). The rule is the same for all three." },
      { t: "table", caption: "Present indicative", dense: true,
        cols: ["Person", "regarder", "finir", "prendre"],
        rows: [
          ["tu", "Tu regardes", "Tu finis", "Tu prends"],
          ["nous", "Nous regardons", "Nous finissons", "Nous prenons"],
          ["vous", "Vous regardez", "Vous finissez", "Vous prenez"],
        ]},
      { t: "table", caption: "Present imperative",
        cols: ["Person", "regarder", "finir", "prendre"],
        rows: [
          ["tu", "Regarde", "Finis", "Prends"],
          ["nous", "Regardons", "Finissons", "Prenons"],
          ["vous", "Regardez", "Finissez", "Prenez"],
        ]},
      { t: "sub", v: "Very irregular verbs" },
      { t: "pairs", head: ["Verb", "tu · nous · vous"], v: [
        ["Être", "Sois · Soyons · Soyez"],
        ["Avoir", "Aie · Ayons · Ayez"],
        ["Aller", "Va · Allons · Allez"],
        ["Savoir", "Sache · Sachons · Sachez"],
      ]},
      { t: "sub", v: "Negative form" },
      { t: "note", v: "Ne + verb in the imperative + pas / plus / jamais etc." },
      { t: "table", caption: "Present imperative · negative", dense: true,
        cols: ["Person", "regarder", "finir", "prendre"],
        rows: [
          ["tu", "Ne regarde pas", "Ne finis pas", "Ne prends pas"],
          ["nous", "Ne regardons pas", "Ne finissons pas", "Ne prenons pas"],
          ["vous", "Ne regardez pas", "Ne finissez pas", "Ne prenez pas"],
        ]},
    ],
  },
  {
    tab: "Pronouns",
    h: "3 · Use of object pronouns",
    blocks: [
      { t: "sub", v: "Affirmative form" },
      { t: "lead", v: "Object pronouns go after the verb, joined by a hyphen. Two of those pronouns change form when they move there." },
      { t: "table", bold: 1,
        cols: ["Normally", "After the verb"],
        rows: [
          ["me", "moi"],
          ["te", "toi"],
        ]},
      { t: "note", v: "Every other pronoun keeps its usual form: **le / la / l'**, **les**, **lui**, **leur**, **nous**, **vous**, **en**, **y**." },
      { t: "sub", v: "Direct object" },
      { t: "pairs", head: ["Indicative", "Imperative"], v: [
        ["Tu me regardes", "Regarde-moi"],
        ["Tu l'achètes", "Achète-le"],
        ["Vous nous attendez", "Attendez-nous"],
      ]},
      { t: "sub", v: "Indirect object · verbs of communication" },
      { t: "pairs", head: ["Indicative", "Imperative"], v: [
        ["Tu me dis", "Dis-moi"],
        ["Vous lui donnez", "Donnez-lui"],
        ["Tu nous envoies une lettre", "Envoie-nous une lettre"],
      ]},
      { t: "sub", v: "Other object pronouns" },
      { t: "pairs", head: ["Indicative", "Imperative"], v: [
        ["Tu y réfléchis", "Réfléchis-y"],
        ["Tu en prends", "Prends-en"],
        ["Nous en parlons", "Parlons-en"],
      ]},
      { t: "sub", v: "Negative form" },
      { t: "note", v: "In the negative form, on the other hand, object pronouns are used normally. They are therefore placed before the verb." },
      { t: "pairs", head: ["Affirmative", "Negative"], v: [
        ["Regarde-moi", "Ne me regarde pas"],
        ["Dis-moi", "Ne me dis pas"],
        ["Réfléchis-y", "N'y réfléchis pas"],
        ["Achète-le", "Ne l'achète pas"],
        ["Donne-lui", "Ne lui donne pas"],
        ["Prends-en", "N'en prends pas"],
        ["Attendez-nous", "Ne nous attendez pas"],
        ["Envoie-nous une lettre", "Ne nous envoie pas de lettre"],
        ["Parlons-en", "N'en parlons plus"],
      ]},
      { t: "sub", v: "Detail 1 · advanced" },
      { t: "note", v: "First-group verbs and the verb aller take an « s » in the second person singular when they are followed by the pronouns « en » and « y », to make pronunciation easier." },
      { t: "forms", label: "Examples", v: ["Profites-en bien !", "Retournes-y !", "Vas-y !"] },
      { t: "sub", v: "Detail 2 · advanced" },
      { t: "note", v: "When two pronouns are present, they follow the verb in this order. The hyphen is doubled, or an apostrophe is added (for « y » and « en »)." },
      { t: "table", bold: 1,
        cols: ["Order", "Pronouns"],
        rows: [
          ["1st", "le / la / les"],
          ["2nd", "moi / toi / lui / nous / vous / leur"],
          ["3rd", "y"],
          ["4th", "en"],
        ]},
      { t: "forms", label: "Examples", v: [
        "Dis-le-lui !", "Dis-le-moi.", "Donne-la-moi.",
        "Donne-les-leur.", "Ramène-m'en ce soir.", "Rappelle-le-moi demain.",
      ]},
      { t: "note", v: "**The trap:** in every other tense me and te come *first* — *Tu me le dis*. After the verb they come second and become moi and toi — *Dis-le-moi*." },
    ],
  },
  {
    tab: "Reflexive",
    h: "4 · Reflexive verbs",
    blocks: [
      { t: "lead", v: "The reflexive pronoun moves like any other. Affirmative: after the verb, and te becomes toi — *Lève-toi*. Negative: back in front of the verb, and toi returns to te — *Ne te lève pas*." },
      { t: "note", v: "nous and vous never change; only te does." },
      { t: "pairs", head: ["Affirmative", "Negative"], v: [
        ["Lève-toi", "Ne te lève pas"],
        ["Levons-nous", "Ne nous levons pas"],
        ["Levez-vous", "Ne vous levez pas"],
        ["Souviens-toi", "Ne te souviens pas"],
        ["Souvenons-nous", "Ne nous souvenons pas"],
        ["Souvenez-vous", "Ne vous souvenez pas"],
        ["Amuse-toi", "Ne t'amuse pas"],
        ["Amusons-nous", "Ne nous amusons pas"],
        ["Amusez-vous", "Ne vous amusez pas"],
        ["Bats-toi", "Ne te bats pas"],
        ["Battons-nous", "Ne nous battons pas"],
        ["Battez-vous", "Ne vous battez pas"],
      ]},
    ],
  },
];

export const LESSON = {
  id: "imperatif",
  title: "L'impératif",
  subtitle: "Orders and advice — three persons, no subject pronoun",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's): each set of
  // sentences straight after the forms it uses, grouped as the notes tabs
  // are: Forms, then Pronouns, then Reflexive, then her phrases. Within a
  // section, cards keep their order in the array. The drills' line above the
  // card comes from their shape ("Imperative, tu form"); no other card needs
  // one.
  teachingOrder: [
    "forms", "irregular", "advicephrases", "dontphrases",
    "pronounphrases", "negpronounphrases", "ex3", "ex4", "twophrases", "sphrases",
    "pronominal", "reflexivephrases", "reflexivenegphrases",
    "phrase", "ex8",
  ],
};

export default LESSON;
