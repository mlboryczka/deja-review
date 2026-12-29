// Les pronoms relatifs — built 2026-11-13 from Laura Caufour's LFL METHOD
// sheets in Google Drive (Français / Les pronoms relatifs): "Les pronoms
// relatifs" and "EXERCICES - Les pronoms relatifs" (file ids in
// .claude/topic-lessons-draft/pronomsrelatifs/sources.md). One of her topic
// lessons, in no stage (owner, 2026-11-13). She has no answer key for it:
// every answer here was written for the app and checked.
//
// THE CARDS (rebuilt 2026-12-29, owner: "Yes, replace the 27"). The owner
// rejected Les pronoms' drill cards on 2026-12-15, and the same shape made
// up all 27 of this lesson's grammar cards: fill a gap with one of the
// pronouns named in the front. Each became her full sentence, asked both
// ways, with one English translation on the card (hers where she has one,
// from ex. 3, 5 and 7) and the other right answers in ALSO_RIGHT. None was
// dropped. No student had answered any card of the lesson. Changed on the
// way:
//   - "C'est ce qui m'a fait peur" shows "That's what scared me", in the
//     past, as her French is; her ex. 5 has "This is what scares me".
//   - The risotto card no longer sits among dont cards to vary the answer:
//     as a sentence it is simply a que sentence, her lesson's own example.
// The 13 sentence cards stay, with one English translation shown and no
// "(said by a man)": arrivée, allée and nées count too.
//
// MARKING. `exactPronouns`: the pronouns must be the answer's, in its
// order, as in Les pronoms. Since 2026-12-29 qui, que (qu'), quoi and dont
// are among them (src/lib/answerMatch.js), so "C'est l'homme qui j'aime" is
// Wrong for "C'est l'homme que j'aime", as it was on the gap cards, and
// "ce que" for "ce qui" too. Où needs nothing: "quand" or "que" for it is
// more than a slip already, and accents are never checked. Section names
// end in "phrases" so the lesson test counts the new cards as sentences.
//
// The earlier history of the lesson, below, describes the gap cards.
//
// Each entry is [front, back, category, section].
//
// Card shapes:
//   "qui ou que → C'est l'homme ___ j'aime" / "que"                pick the pronoun
//   "ce qui, ce que ou quoi → Je ne sais pas ___ te dire" / "quoi"
//   "J'adore les chaussures que tu as achetées" / "I love the shoes you bought"   both ways round
//
// The choices are arrow cards, marked exactly: on a phrase card "qui" and
// "que" are one letter apart, and typo tolerance would let either through.
// Each front names the pronouns to choose from, as her ex. 2 and 4 do, so
// the line above the card can be the same for all and give nothing away.
//
// WHAT WAS SAMPLED, AND WHAT WAS LEFT:
//   - Ex. 1 (circle the pronoun, underline what it stands for, say why) asks
//     for no typed answer, so its sentences became gap cards: "Le canapé où
//     il est assis", "Je ne trouve plus la rue où je suis garé", "C'est le
//     petit garçon dont la mère travaille pour L'Oréal" and "Le gilet dont
//     les boutons sont bleus a rétréci".
//   - Ex. 2 (qui or que): eight, among them her pair "C'est l'homme que
//     j'aime" and "C'est l'homme qui m'aime".
//   - Ex. 4 (ce qui, ce que or quoi): eight, none repeating a phrase card.
//     Ce dont, in her lesson's table, has one gap card ("Je ne comprends pas
//     ce dont il parle") and her phrase "C'est exactement ce dont j'avais
//     besoin".
//   - Ex. 7 (dont): seven dont gaps from her lesson and ex. 7, with one que
//     among them, so the answer isn't always dont.
//   - Ex. 3, 5, 6 and 8 (translate): her eight "phrases à apprendre par
//     cœur" as phrase cards, and five of ex. 6's où sentences.
//   - Left out, from the cards and the notes: her table's ways to ask
//     "what?" (qu'est-ce que, que + inversion, quoi at the end), which are
//     questions, not relative pronouns, and "dont" for "including", which is in the notes: as a
//     phrase card its comma would let "dont deux Français" alone pass.
//
// DEPARTURES FROM HER SHEETS:
//   - Her lesson's "J'aime bien les livres que tu m'a donnés": m'as.
//   - Her lesson's "il se traduit pas including": par.
//   - "la Révolution Française": française, as French writes the adjective.
//   - Ex. 2 no. 5, "J'ai mis l'argent … tu m'avais donné à la banque", reads as
//     if the money was given at the bank; the card puts à la banque first.
//   - Ex. 6's English drops the preposition ("The city I live is very nice",
//     "This is the school I went"); the cards' English has it.
//
// THE NOTES are her lesson in English: Use (her presentation and her table
// of the four pronouns), Qui, que, Où, Dont and What, one tab each. Her
// "sujet", "COD" and "COI" are said without the words: the one doing the
// action, the one it's done to, a verb with de. Not hers, though a card
// needs it said:
//   - Qui, que: "que becomes qu' before a vowel".
//   - Qui, que: "English can leave out that; French never leaves out que".
//     Her lesson says only that English sometimes leaves it out.
//   - Qui, que: "Qui never does" (become qu').
//   - Où: "for a time … French says où, never quand".
//   - Dont: "No de, no dont", for the risotto card, which sits among the
//     dont cards so that the answer isn't always dont.

// Other right answers, counted without being shown: the card shows one
// translation each way (as in Les pronoms).
export const ALSO_RIGHT = {
  "Mon frère a pris l'argent qui était dans le tiroir": {en: ["My brother took the money which was in the drawer", "My brother took the money in the drawer", "My brother has taken the money that was in the drawer"]},
  "C'est ton professeur que j'ai vu là-bas ?": {en: ["Was that your teacher I saw over there?", "Is that your teacher that I saw over there?", "Is it your teacher I saw over there?", "Is that your teacher I saw there?", "Is that your professor I saw over there?", "Was it your teacher I saw over there?"], fr: ["C'est ton prof que j'ai vu là-bas ?", "C'est ta professeure que j'ai vue là-bas ?", "C'est ta prof que j'ai vue là-bas ?", "C'est votre professeur que j'ai vu là-bas ?", "C'était ton professeur que j'ai vu là-bas ?", "Est-ce que c'est ton professeur que j'ai vu là-bas ?", "Est-ce que c'est ton prof que j'ai vu là-bas ?"]},
  "Au cinéma, j'ai vu un film que j'ai adoré": {en: ["At the movies, I saw a movie I loved", "At the movies, I saw a film that I loved", "At the movies, I saw a movie that I loved", "At the cinema, I saw a film I loved", "At the theater, I saw a movie I loved", "I saw a movie I loved at the movies", "I saw a film I loved at the cinema"], fr: ["Au cinéma, j'ai vu un film que j'ai vraiment aimé", "Au ciné, j'ai vu un film que j'ai adoré"]},
  "C'est l'homme que j'aime": {en: ["He is the man I love", "He's the man that I love", "He's the man whom I love", "That's the man I love", "This is the man I love", "It's the man I love"]},
  "C'est l'homme qui m'aime": {en: ["He is the man who loves me", "He's the man that loves me", "That's the man who loves me", "This is the man who loves me", "It's the man who loves me"]},
  "Le restaurant que Camille adorait a fermé": {en: ["The restaurant Camille loved closed", "The restaurant that Camille loved has closed", "The restaurant that Camille loved closed", "The restaurant Camille used to love has closed", "The restaurant Camille used to love closed", "The restaurant Camille loved is closed"], fr: ["Le restaurant que Camille adorait est fermé", "Le restaurant que Camille aimait beaucoup a fermé"]},
  "C'est lui qui est parti ou c'est elle ?": {en: ["Was it him who left or her?", "Is he the one who left or is it her?", "Was it him that left or was it her?", "Is it him who left or her?", "Did he leave or did she?", "Was it him or her who left?"], fr: ["C'est lui qui est parti ou elle ?", "C'était lui qui est parti ou c'était elle ?", "Est-ce que c'est lui qui est parti ou c'est elle ?", "C'est lui qui est parti, ou c'est elle ?"]},
  "J'ai mis à la banque l'argent que tu m'avais donné": {en: ["I put the money you had given me in the bank", "I put the money that you'd given me in the bank", "I put the money that you had given me in the bank", "I deposited the money you'd given me in the bank", "I put the money you gave me in the bank"], fr: ["J'ai mis l'argent que tu m'avais donné à la banque", "J'ai déposé à la banque l'argent que tu m'avais donné", "J'ai déposé l'argent que tu m'avais donné à la banque", "J'ai mis à la banque l'argent que vous m'aviez donné", "J'ai mis l'argent que vous m'aviez donné à la banque"]},
  "C'est l'année où je suis né": {en: ["It's the year I was born", "This is the year I was born", "That's the year when I was born", "That's the year that I was born", "That was the year I was born", "It's the year when I was born"], fr: ["C'est l'année où je suis née", "C'était l'année où je suis né", "C'était l'année où je suis née"]},
  "Le canapé où il est assis n'est pas confortable": {en: ["The couch he is sitting on isn't comfortable", "The couch he's sitting on is not comfortable", "The sofa he's sitting on isn't comfortable", "The couch he's sitting on is uncomfortable", "The couch that he's sitting on isn't comfortable", "The couch where he's sitting isn't comfortable", "The sofa he's sitting on is uncomfortable"], fr: ["Le canapé sur lequel il est assis n'est pas confortable", "Le canapé où il est assis est inconfortable", "Le sofa où il est assis n'est pas confortable", "Le canapé où il est assis n'est pas très confortable"]},
  "Je ne trouve plus la rue où je suis garé": {en: ["I can't find the street where I parked anymore", "I can't find the street I'm parked on anymore", "I can't find the street where I'm parked anymore", "I can no longer find the street where I parked", "I can no longer find the street I parked on", "I can't find the street that I parked on anymore"], fr: ["Je ne trouve plus la rue où je suis garée", "Je ne trouve plus la rue où je me suis garé", "Je ne trouve plus la rue où je me suis garée", "Je ne retrouve plus la rue où je suis garé", "Je ne retrouve plus la rue où je suis garée", "Je ne retrouve plus la rue où je me suis garé", "Je ne retrouve plus la rue où je me suis garée", "Je n'arrive plus à trouver la rue où je suis garé", "Je n'arrive plus à trouver la rue où je me suis garé", "Je n'arrive plus à retrouver la rue où je me suis garé"]},
  "Les patients dont elle s'est occupée sont sur cette liste": {en: ["The patients she has taken care of are on this list", "The patients that she took care of are on this list", "The patients she looked after are on this list", "The patients she cared for are on this list", "The patients she's taken care of are on this list", "The patients she took care of are on that list"], fr: ["Les patientes dont elle s'est occupée sont sur cette liste", "Les patients dont elle a pris soin sont sur cette liste", "Les patients qu'elle a soignés sont sur cette liste", "Les malades dont elle s'est occupée sont sur cette liste"]},
  "C'est la voiture dont j'ai besoin": {en: ["That's the car I need", "It's the car I need", "This is the car that I need", "That's the car that I need"], fr: ["C'est la voiture qu'il me faut", "C'est de cette voiture que j'ai besoin", "Voilà la voiture dont j'ai besoin"]},
  "C'est le chien dont Maxime a peur": {en: ["That's the dog Maxime is afraid of", "It's the dog Maxime is afraid of", "This is the dog that Maxime is afraid of", "This is the dog Maxime is scared of", "That's the dog Maxime is scared of", "This is the dog Maxime's afraid of", "That's the dog Maxime's afraid of"], fr: ["C'est le chien qui fait peur à Maxime", "C'est de ce chien que Maxime a peur"]},
  "Le bateau dont je rêve est très cher": {en: ["The boat I dream about is very expensive", "The boat that I dream of is very expensive", "The boat I dream of is really expensive", "The boat I dream about is really expensive", "The boat I'm dreaming of is very expensive", "The boat of my dreams is very expensive"], fr: ["Le bateau dont je rêve coûte très cher", "Le bateau dont je rêve est vraiment cher", "Le bateau dont je rêve coûte vraiment cher"]},
  "C'est le petit garçon dont la mère travaille pour L'Oréal": {en: ["This is the little boy whose mother works for L'Oréal", "It's the little boy whose mother works for L'Oréal", "That's the little boy whose mom works for L'Oréal", "This is the little boy whose mom works for L'Oréal", "That's the little boy whose mother works at L'Oréal", "He's the little boy whose mother works for L'Oréal"], fr: ["C'est le petit garçon dont la mère travaille chez L'Oréal", "C'est le petit garçon dont la maman travaille pour L'Oréal", "C'est le petit garçon dont la maman travaille chez L'Oréal"]},
  "Le gilet dont les boutons sont bleus a rétréci": {en: ["The cardigan whose buttons are blue has shrunk", "The cardigan with the blue buttons shrank", "The cardigan with the blue buttons has shrunk", "The cardigan with blue buttons shrank", "The vest whose buttons are blue shrank", "The sweater whose buttons are blue shrank", "The cardigan that has blue buttons shrank"]},
  "Le risotto que j'ai mangé hier était délicieux": {en: ["The risotto that I ate yesterday was delicious", "The risotto I had yesterday was delicious", "The risotto that I had yesterday was delicious"], fr: ["Le risotto que j'ai mangé hier était très bon"]},
  "Je suis tout le temps fatigué, je ne sais pas quoi faire": {en: ["I'm tired all the time, I don't know what to do", "I am tired all the time, I don't know what to do", "I'm tired all the time and I don't know what to do", "I'm always tired and I don't know what to do", "I am always tired, I don't know what to do"], fr: ["Je suis tout le temps fatiguée, je ne sais pas quoi faire", "Je suis toujours fatigué, je ne sais pas quoi faire", "Je suis toujours fatiguée, je ne sais pas quoi faire", "Je suis fatigué tout le temps, je ne sais pas quoi faire", "Je suis fatiguée tout le temps, je ne sais pas quoi faire"]},
  "Je ne comprends pas ce que tu veux dire": {en: ["I do not understand what you mean", "I don't get what you mean"], fr: ["Je ne comprends pas ce que vous voulez dire"]},
  "Ce qui me manque le plus, c'est le fromage !": {en: ["What I miss most is cheese!", "What I miss the most is the cheese!", "What I miss most is the cheese!", "The thing I miss the most is cheese!", "What I miss the most is cheese"], fr: ["Ce qui me manque le plus, c'est le fromage", "Ce qui me manque le plus est le fromage !", "Le fromage est ce qui me manque le plus !"]},
  "J'adore ce que tu portes": {en: ["I love what you are wearing", "I love what you wear"], fr: ["J'adore ce que vous portez", "J'aime ce que tu portes", "J'aime ce que vous portez", "J'aime beaucoup ce que tu portes"]},
  "Oui, c'est justement ce qui m'embête": {en: ["Yes, that's exactly what bothers me", "Yes, that is exactly what's bothering me", "Yes, that's precisely what's bothering me", "Yes, this is exactly what's bothering me", "Yes, that's just what's bothering me", "Yes, that's exactly what is bothering me", "Yes, this is precisely what is bothering me"], fr: ["Oui, c'est exactement ce qui m'embête", "Oui, c'est précisément ce qui m'embête", "Oui, c'est justement ce qui me dérange", "Oui, c'est exactement ce qui me dérange", "Oui, c'est justement ce qui m'ennuie", "Oui, c'est exactement ce qui m'ennuie", "Oui, c'est justement ça qui m'embête"]},
  "J'ai faim mais je ne sais pas quoi manger": {en: ["I'm hungry, but I don't know what to eat", "I am hungry but I don't know what to eat"], fr: ["J'ai faim, mais je ne sais pas quoi manger"]},
  "C'est ce qui m'a fait peur": {en: ["This is what scared me", "It's what scared me", "That's what frightened me", "That is what scared me", "That's what made me scared"], fr: ["C'est ça qui m'a fait peur", "C'est ce qui m'a effrayé", "C'est ce qui m'a effrayée"]},
  "Tu peux répéter ce que tu as dit au début ?": {en: ["Could you repeat what you said at the beginning?", "Can you repeat what you said in the beginning?", "Can you repeat what you said at the start?", "Could you repeat what you said in the beginning?"], fr: ["Est-ce que tu peux répéter ce que tu as dit au début ?", "Peux-tu répéter ce que tu as dit au début ?", "Tu pourrais répéter ce que tu as dit au début ?", "Vous pouvez répéter ce que vous avez dit au début ?", "Pouvez-vous répéter ce que vous avez dit au début ?", "Tu peux répéter ce que tu as dit au départ ?"]},
  "Je ne comprends pas ce dont il parle": {en: ["I don't understand what he is talking about", "I don't get what he's talking about"], fr: ["Je ne comprends pas de quoi il parle"]},
  "J'adore les livres qui parlent de la Révolution française": {en: ["I love books about the French Revolution", "I love the books that talk about the French Revolution", "I love books that are about the French Revolution", "I love books which talk about the French Revolution"], fr: ["J'aime les livres qui parlent de la Révolution française"]},
  "J'adore les chaussures que tu as achetées": {en: ["I love the shoes you've bought", "I love the shoes that you bought", "I love the shoes that you've bought", "I love the shoes which you bought"], fr: ["J'adore les chaussures que vous avez achetées", "J'aime les chaussures que tu as achetées"]},
  "Je suis arrivé le jour où il est parti": {en: ["I arrived on the day he left", "I arrived the day that he left"], fr: ["Je suis arrivée le jour où il est parti"]},
  "Je ne sais pas ce qui se passe": {en: ["I don't know what is happening", "I don't know what's going on", "I don't know what is going on"]},
  "C'est la personne dont je t'ai parlé": {en: ["That's the person I told you about", "It's the person I told you about", "That's the person I talked to you about", "This is the person I talked to you about", "It's the person I talked to you about"]},
  "C'est exactement ce dont j'avais besoin !": {en: ["That's exactly what I needed", "It's exactly what I needed"]},
  "Je l'ai rencontré l'année où mon grand-père est mort": {en: ["I met him the year that my grandfather died"]},
  "Il a commencé à pleuvoir au moment où je suis arrivé": {en: ["It started raining the moment I arrived", "It started to rain just as I arrived", "It started raining just as I arrived", "It started to rain when I arrived", "It began to rain the moment I arrived"], fr: ["Il a commencé à pleuvoir au moment où je suis arrivée"]},
  "J'ai décidé d'arrêter le jour où j'ai rencontré Hugo": {en: ["I decided to quit the day I met Hugo", "I decided to stop on the day I met Hugo"]},
  "Mes parents ont vendu la maison où nous sommes nés": {en: ["My parents sold the house where we were born"], fr: ["Mes parents ont vendu la maison où nous sommes nées"]},
  "C'est l'école où je suis allé": {en: ["That's the school I went to", "It's the school I went to"], fr: ["C'est l'école où je suis allée"]},
};

export const CARDS = [
  // ── Qui and que (her ex. 2)
  ["Mon frère a pris l'argent qui était dans le tiroir", "My brother took the money that was in the drawer", "E", "quiquephrases"],
  ["C'est ton professeur que j'ai vu là-bas ?", "Is that your teacher I saw over there?", "E", "quiquephrases"],
  ["Au cinéma, j'ai vu un film que j'ai adoré", "At the movies, I saw a film I loved", "E", "quiquephrases"],
  ["C'est l'homme que j'aime", "He's the man I love", "E", "quiquephrases"],
  ["C'est l'homme qui m'aime", "He's the man who loves me", "E", "quiquephrases"],
  ["Le restaurant que Camille adorait a fermé", "The restaurant Camille loved has closed", "E", "quiquephrases"],
  ["C'est lui qui est parti ou c'est elle ?", "Was it him who left or was it her?", "E", "quiquephrases"],
  ["J'ai mis à la banque l'argent que tu m'avais donné", "I put the money you'd given me in the bank", "E", "quiquephrases"],

  // ── Où (her lesson and ex. 1)
  ["C'est l'année où je suis né", "That's the year I was born", "E", "ouphrases"],
  ["Le canapé où il est assis n'est pas confortable", "The couch he's sitting on isn't comfortable", "E", "ouphrases"],
  ["Je ne trouve plus la rue où je suis garé", "I can't find the street I parked on anymore", "E", "ouphrases"],

  // ── Dont (her lesson and ex. 1 and 7)
  ["Les patients dont elle s'est occupée sont sur cette liste", "The patients she took care of are on this list", "E", "dontphrases"],
  ["C'est la voiture dont j'ai besoin", "This is the car I need", "E", "dontphrases"],
  ["C'est le chien dont Maxime a peur", "This is the dog Maxime is afraid of", "E", "dontphrases"],
  ["Le bateau dont je rêve est très cher", "The boat I dream of is very expensive", "E", "dontphrases"],
  ["C'est le petit garçon dont la mère travaille pour L'Oréal", "That's the little boy whose mother works for L'Oréal", "E", "dontphrases"],
  ["Le gilet dont les boutons sont bleus a rétréci", "The cardigan whose buttons are blue shrank", "E", "dontphrases"],
  ["Le risotto que j'ai mangé hier était délicieux", "The risotto I ate yesterday was delicious", "E", "dontphrases"],

  // ── What: ce qui, ce que, quoi and ce dont (her ex. 4 and her lesson's table)
  ["Je suis tout le temps fatigué, je ne sais pas quoi faire", "I'm always tired, I don't know what to do", "E", "whatphrases"],
  ["Je ne comprends pas ce que tu veux dire", "I don't understand what you mean", "E", "whatphrases"],
  ["Ce qui me manque le plus, c'est le fromage !", "What I miss the most is cheese!", "E", "whatphrases"],
  ["J'adore ce que tu portes", "I love what you're wearing", "E", "whatphrases"],
  ["Oui, c'est justement ce qui m'embête", "Yes, that's exactly what's bothering me", "E", "whatphrases"],
  ["J'ai faim mais je ne sais pas quoi manger", "I'm hungry but I don't know what to eat", "E", "whatphrases"],
  ["C'est ce qui m'a fait peur", "That's what scared me", "E", "whatphrases"],
  ["Tu peux répéter ce que tu as dit au début ?", "Can you repeat what you said at the beginning?", "E", "whatphrases"],
  ["Je ne comprends pas ce dont il parle", "I don't understand what he's talking about", "E", "whatphrases"],

  // ── Her phrases to learn by heart, both ways round
  ["J'adore les livres qui parlent de la Révolution française", "I love books that talk about the French Revolution", "E", "phrases", null, "I love books that talk about the French Revolution / I love books about the French Revolution / I love the books that talk about the French Revolution / I love books that are about the French Revolution / I love books which talk about the French Revolution"],
  ["J'adore les chaussures que tu as achetées", "I love the shoes you bought", "E", "phrases", null, "I love the shoes you bought / I love the shoes you've bought / I love the shoes that you bought / I love the shoes that you've bought / I love the shoes which you bought"],
  ["Je suis arrivé le jour où il est parti", "I arrived the day he left", "E", "phrases", null, "I arrived the day he left / I arrived on the day he left / I arrived the day that he left (said by a man)"],
  ["Je ne comprends pas ce qu'il veut", "I don't understand what he wants", "E", "phrases"],
  ["Je ne sais pas quoi dire", "I don't know what to say", "E", "phrases"],
  ["Je ne sais pas ce qui se passe", "I don't know what's happening", "E", "phrases", null, "I don't know what's happening / I don't know what is happening / I don't know what's going on / I don't know what is going on"],
  ["C'est la personne dont je t'ai parlé", "This is the person I told you about", "E", "phrases", null, "This is the person I told you about / That's the person I told you about / It's the person I told you about / That's the person I talked to you about / This is the person I talked to you about / It's the person I talked to you about"],
  ["C'est exactement ce dont j'avais besoin !", "This is exactly what I needed", "E", "phrases", null, "This is exactly what I needed / That's exactly what I needed / It's exactly what I needed"],

  // ── Où, from her ex. 6, both ways round
  ["Je l'ai rencontré l'année où mon grand-père est mort", "I met him the year my grandfather died", "E", "ousentences", null, "I met him the year my grandfather died / I met him the year that my grandfather died"],
  ["Il a commencé à pleuvoir au moment où je suis arrivé", "It started to rain the moment I arrived", "E", "ousentences", null, "It started to rain the moment I arrived / It started raining the moment I arrived / It started to rain just as I arrived / It started raining just as I arrived / It started to rain when I arrived / It began to rain the moment I arrived (said by a man)"],
  ["J'ai décidé d'arrêter le jour où j'ai rencontré Hugo", "I decided to stop the day I met Hugo", "E", "ousentences", null, "I decided to stop the day I met Hugo / I decided to quit the day I met Hugo / I decided to stop on the day I met Hugo"],
  ["Mes parents ont vendu la maison où nous sommes nés", "My parents sold the house we were born in", "E", "ousentences", null, "My parents sold the house we were born in / My parents sold the house where we were born"],
  ["C'est l'école où je suis allé", "This is the school I went to", "E", "ousentences", null, "This is the school I went to / That's the school I went to / It's the school I went to (said by a man)"],
];

export const NOTES = [
  {
    tab: "Use",
    h: "1 · What a relative pronoun does",
    blocks: [
      { t: "lead", v: "A relative pronoun joins two sentences about the same thing, so you don't say it twice: *tu connais le restaurant qui a ouvert hier ?*, \"do you know the restaurant that opened yesterday?\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Tu connais le restaurant qui a ouvert hier ?", "Do you know the restaurant that opened yesterday?"],
        ["J'aime bien les livres que tu m'as donnés", "I like the books you gave me"],
      ]},
      { t: "table", caption: "The four relative pronouns",
        cols: ["Pronoun", "Example", "English"],
        rows: [
          ["qui", "la fille qui est partie", "the girl who left"],
          ["que", "la fille que j'ai vue", "the girl I saw"],
          ["où", "l'endroit où je suis, le jour où il est arrivé", "the place where I am, the day he arrived"],
          ["dont", "la fille dont je t'ai parlé", "the girl I told you about"],
        ] },
    ],
  },
  {
    tab: "Qui, que",
    h: "2 · Qui and que",
    blocks: [
      { t: "lead", v: "Qui stands for whoever or whatever the next verb is about; que for what someone else's verb acts on: *c'est l'homme qui m'aime*, \"he's the man who loves me\"; *c'est l'homme que j'aime*, \"he's the man I love\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["J'adore les chemises qui sont arrivées hier", "I love the shirts that arrived yesterday"],
        ["C'est la fille qui m'a parlé au restaurant", "That's the girl who talked to me at the restaurant"],
        ["J'adore les chaussures que tu portes", "I love the shoes you're wearing"],
        ["C'est la personne que j'attendais", "That's the person I was waiting for"],
      ]},
      { t: "note", v: "English can leave out \"that\": \"the shoes you're wearing\". French never leaves out que: *les chaussures que tu portes*." },
      { t: "note", v: "Que becomes qu' before a vowel: *le film qu'il a vu*, \"the film he saw\". Qui never does: *la fille qui est partie*, \"the girl who left\"." },
    ],
  },
  {
    tab: "Où",
    h: "3 · Où: a place or a time",
    blocks: [
      { t: "lead", v: "Où stands for a place, and also for a time: *c'est la rue où j'habitais*, \"it's the street where I used to live\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["C'est l'endroit où j'aimerais habiter", "It's the place where I'd like to live"],
        ["C'est l'année où je suis né", "It's the year I was born"],
        ["Il est arrivé au moment où je partais", "He arrived just as I was leaving"],
        ["Il est arrivé le jour où je suis parti", "He arrived the day I left"],
      ]},
      { t: "note", v: "The trap: for a time, English says \"when\" or nothing, and French says où, never quand: *le jour où il est arrivé*, \"the day he arrived\"." },
    ],
  },
  {
    tab: "Dont",
    h: "4 · Dont",
    blocks: [
      { t: "lead", v: "Dont stands for something after a verb or phrase that takes de, such as parler de, avoir besoin de or avoir peur de: *la personne dont je t'ai parlé*, \"the person I told you about\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["La fourchette dont j'ai besoin est sur la table", "The fork I need is on the table"],
        ["C'est la fille dont la mère est médecin", "That's the girl whose mother is a doctor"],
        ["C'est le tableau dont je suis très fière", "That's the painting I'm very proud of"],
      ]},
      { t: "note", v: "Dont also means \"whose\": *la fille dont la mère est médecin*, \"the girl whose mother is a doctor\", from *la mère de la fille*, \"the girl's mother\"." },
      { t: "note", v: "No de, no dont: *j'ai mangé le risotto*, so *le risotto que j'ai mangé*, \"the risotto I ate\"." },
      { t: "sub", v: "Detail · advanced" },
      { t: "note", v: "Dont can also mean \"including\": *il y avait six personnes dans la salle, dont deux Français*, \"there were six people in the room, including two French people\"." },
    ],
  },
  {
    tab: "What",
    h: "5 · What: ce qui, ce que, quoi",
    blocks: [
      { t: "lead", v: "In a statement, not a question, \"what\" is ce qui when it does the action: *je ne sais pas ce qui se passe*, \"I don't know what's happening\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Je ne sais pas ce que tu veux", "I don't know what you want"],
        ["Je ne comprends pas ce dont il parle", "I don't understand what he's talking about"],
        ["Je ne sais pas quoi faire", "I don't know what to do"],
      ]},
      { t: "note", v: "\"What\" is ce que when someone does something to it: *ce que tu veux*, \"what you want\"; ce dont after a verb with de: *ce dont il parle*, \"what he's talking about\", from parler de; and quoi before an infinitive: *je ne sais pas quoi faire*, \"I don't know what to do\"." },
    ],
  },
];

export const LESSON = {
  id: "pronomsrelatifs",
  title: "Les pronoms relatifs",
  subtitle: "Who, that, where and what: qui, que, où, dont, ce qui and ce que",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's), as the
  // notes tabs run, each pronoun's sentences together. No card needs a line
  // above it: every card is a sentence asked both ways.
  teachingOrder: ["quiquephrases", "ouphrases", "ousentences", "dontphrases", "whatphrases", "phrases"],
};

export default LESSON;
