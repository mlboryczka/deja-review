// Les démonstratifs — built 2026-11-15 from Laura Caufour's LFL METHOD
// sheets in Google Drive (Français / Les démonstratifs): "Les démonstratifs"
// and "EXERCICES - Les démonstratifs" (file ids in
// .claude/topic-lessons-draft/demonstratifs/sources.md). One of her topic
// lessons, in no stage (owner, 2026-11-13). She has no answer key for it:
// every answer here was written for the app and checked.
//
// THE CARDS (rebuilt 2026-12-26, owner: "Yes, replace the 34"). The owner
// rejected Les pronoms' drill cards on 2026-12-15, and the same shape, pick a
// word from a list to fill a gap, made up 34 of this lesson's 43 cards. Each
// became the plain sentence it asked for, asked both ways, with one English
// translation on the card and the other right answers in ALSO_RIGHT. No
// student had answered any of the 34. Reworded on the way:
//   - "Tu as fait cet exercice ?", without her "ou ces exercices".
//   - The L'Oréal sentences lost the sentence about London, and "Il est parti
//     ce jour-là" lost "C'était le 3 mai": the English says this or that year.
//   - "Ce n'est pas loin", for "Ce n'est pas ici", because "It's not here" can
//     also be "Il n'est pas ici".
//   - The Carcassonne sentence is about trains, because "chemin" and "route"
//     both fitted the old one and take different words.
// The 9 phrase cards stay, with one English translation shown and no hint.
//
// MARKING. As on every card (src/lib/markingRules.js): another demonstrative
// is Wrong, "celle" for "celles" included (src/lib/frenchKey.js), and so is
// "cette année" for "cette année-là". "Celui-ci" counts for "celui-là", which
// her advanced remark allows, and "cela" for "ça". Section names end in
// "phrases" so the lesson test counts every card as a sentence.
//
// The earlier history of the lesson, below, describes the drill cards.
//
// Each entry is [front, back, category, section].
//
// Card shapes:
//   "ce, cet, cette ou ces → J'aime ___ pull" / "ce"                    pick the word
//   "ça, ce ou c' → ___ serait mieux comme ça" / "ce"
//   "celui, celle, ceux ou celles → … ___ de ta sœur" / "celle"
//   "celui-là, celle-là, ceux-là ou celles-là → … ___ est mieux" / "celle-là / celle-ci"
//   "Je suis né cette année-là" / "I was born that year …"             both ways round
//
// The choices are arrow cards, marked exactly: on a phrase card "ce" and
// "ces", or "celle" and "celles", are one letter apart, and typo tolerance
// would let either through; exact marking also holds the hyphen of
// celui-là. Each front names the words to choose from, so the line above the
// card can be the same for all and give nothing away.
//
// WHAT WAS SAMPLED, AND WHAT WAS LEFT:
//   - Ex. 2 (ce, cette, ces or ce …-là): nine gap cards for this + noun,
//     from her lesson's table, ex. 1 and ex. 2, among them three cet
//     (ordinateur, exercice, été).
//     For that + noun, three exact choice cards (cette année or cette
//     année-là, ce jour or ce jour-là), because typo tolerance on a phrase
//     card lets "Je suis né cette année" pass for "… cette année-là". French
//     alone can't say whether "cette année" means this year or that year, so
//     these three sentences are written for the app around hers (ex. 2 nos.
//     8 and 12, her lesson's "Il est parti ce jour-là"), with a date or a
//     tense that decides it. Then ex. 2 nos. 2 and 12 and ex. 1 nos. 15 and
//     17 as phrase cards with -là: deliberate repeats of the point, the
//     other way round. Ex. 2 no. 6, "That bag is
//     bigger", was left: in speech, pointing, "ce sac" says it too.
//   - Ex. 3 (ça, ce or c'): eight gap cards from ex. 3 and her lesson's
//     remark, among them "Ça a été difficile" and "Ça va être facile", where
//     ça stays though être follows. Every ça answer also accepts cela. Her
//     "Ce serait mieux comme ça" is in the notes, not a card: "Ça serait"
//     is common in speech, so a teacher would pass it.
//   - Ex. 5 (celui and its forms + qui, que, de): eight gap cards, five from
//     ex. 5, one from her lesson (celle de Jess), two from ex. 1 (nos. 7 and
//     12). Ex. 1 no. 7 accepts ceux and celles, since nothing in the
//     sentence says who.
//   - Ex. 4 (celui-là and its forms): six gap cards, four from ex. 4 and two
//     from ex. 1 (nos. 4 and 8); each also accepts the -ci form, which her
//     advanced remark says is right but rarer, and the horses card accepts
//     ceux-là, since "regarde ceux-là" fits the plural too.
//   - Ex. 1 (translate into English): five of her sentences as phrase cards,
//     none repeating a gap card.
//   - Ex. 6 mixes ex. 1 to 5 again; nothing new to sample.
//   - Left out: ex. 1 no. 11 ("Cela dit, …"), whose short comma piece would
//     let "Cela dit" alone pass as the whole sentence; ex. 1 no. 18 ("Celles
//     qui veulent participer"), where ceux fits the gap as well as celles;
//     ex. 1 no. 14 and ex. 5 nos. 4, 5, 7, 8, 10, 11 and 12, whose point a
//     card already tests.
//   - The phrase cards' English goes beyond her sheet where common English
//     says it another way: "Whoever stole my pen", "the girl in the red
//     coat", "this one is my favourite".
//
// DEPARTURES FROM HER SHEETS:
//   - Her table gives ce, cette, ces only. Ex. 2 nos. 4, 9 and 10 (été,
//     computer, exercise) need cet, so the notes give it: "cet before a
//     masculine word starting with a vowel or h". Not hers.
//   - Ex. 5 no. 6: "better that the ones": than. Ex. 5 no. 10 "go this
//     restaurant": go to (ex. 6 no. 22 has it). Neither is a card.
//   - Her advanced remark, "dans les grande majorité": la grande majorité.
//
// THE NOTES are her lesson in English: Use (her table, this + noun, that +
// noun), Ça (ça, cela, and her remark on ce before être), Celui (the
// one(s) + qui, que, de) and Celui-là (this one, that one), with her
// advanced remark on ceci and celui-ci under Detail · advanced. Not hers,
// though a card needs it said:
//   - Use: cet, as above.
//   - Use: "For a day or a year in a past you're telling about, add -là",
//     for the three choice cards.
//   - Ça: "When another verb comes before être, ça stays", from her own
//     examples "Ça a été difficile" and "Ça va être super"; "ne doesn't
//     count"; and "ça serait" in speech.
//   - Celui: "English says my sister's; French says celle de ma sœur", from
//     ex. 5 no. 2.
//   - Celui: the table of which form goes with which noun is hers; the
//     sentence "it takes the form of the noun it stands for" is not.

// Other right answers, counted without being shown: the card shows one
// translation each way (as in Les pronoms).
export const ALSO_RIGHT = {
  "J'aime ce pull": {en: ["I like that sweater", "I like this jumper", "I love this sweater"], fr: ["J'aime bien ce pull", "Ce pull me plaît"]},
  "Je connais cette librairie": {en: ["I know this bookshop", "I know that bookshop", "I know that bookstore"]},
  "Tu aimes ces chaussures ?": {en: ["Do you like those shoes?"], fr: ["Est-ce que tu aimes ces chaussures ?", "Aimes-tu ces chaussures ?", "Vous aimez ces chaussures ?", "Est-ce que vous aimez ces chaussures ?", "Aimez-vous ces chaussures ?"]},
  "Je ne sais pas vraiment quoi penser de ce nouveau projet": {en: ["I don't really know what to think about this new project", "I'm not really sure what to think of this new project"], fr: ["Je sais pas vraiment quoi penser de ce nouveau projet", "Je ne sais pas vraiment que penser de ce nouveau projet"]},
  "Cette situation commence vraiment à devenir compliquée": {en: ["This situation is really starting to become complicated", "This situation is really beginning to get complicated", "This situation is really beginning to become complicated"], fr: ["Cette situation commence vraiment à être compliquée"]},
  "Ce café est beaucoup trop froid pour moi": {en: ["This coffee is way too cold for me", "This coffee is far too cold for me"], fr: ["Ce café est bien trop froid pour moi"]},
  "Cet ordinateur est cassé": {en: ["That computer is broken"]},
  "Tu as fait cet exercice ?": {en: ["Have you done this exercise?", "Did you do that exercise?"], fr: ["Est-ce que tu as fait cet exercice ?", "As-tu fait cet exercice ?", "Vous avez fait cet exercice ?", "Est-ce que vous avez fait cet exercice ?", "Avez-vous fait cet exercice ?"]},
  "Je n'oublierai jamais cet été-là": {en: ["I will never forget that summer"], fr: ["J'oublierai jamais cet été-là", "Je n'oublierai jamais cet été"]},
  "J'ai travaillé chez L'Oréal cette année-là": {en: ["I worked for L'Oréal that year", "That year, I worked at L'Oréal"], fr: ["Cette année-là, j'ai travaillé chez L'Oréal", "Je travaillais chez L'Oréal cette année-là", "Cette année-là, je travaillais chez L'Oréal"]},
  "Je travaille chez L'Oréal cette année": {en: ["I work at L'Oréal this year", "This year, I'm working at L'Oréal"], fr: ["Cette année, je travaille chez L'Oréal"]},
  "Il est parti ce jour-là et je ne l'ai jamais revu": {en: ["He left that day and I've never seen him again"], fr: ["Il est parti ce jour-là et je l'ai jamais revu", "Ce jour-là, il est parti et je ne l'ai jamais revu"]},
  "Tu as vu ça ?": {en: ["Have you seen that?", "Did you see this?"], fr: ["Tu as vu cela ?", "Est-ce que tu as vu ça ?", "As-tu vu ça ?", "As-tu vu cela ?", "Vous avez vu ça ?", "Avez-vous vu ça ?", "Est-ce que vous avez vu ça ?", "T'as vu ça ?"]},
  "C'est vraiment génial": {en: ["It's really great", "This is really great", "That's really awesome"], fr: ["C'est vraiment super"]},
  "Ce n'est pas loin": {en: ["It isn't far", "That's not far"], fr: ["C'est pas loin"]},
  "C'était intéressant": {en: ["That was interesting"]},
  "C'est devenu plus facile": {en: ["It has become easier", "It became easier", "It got easier", "It's gotten easier"]},
  "Ça a été difficile": {en: ["It has been difficult", "It was difficult", "It's been hard"], fr: ["Cela a été difficile", "Ç'a été difficile"]},
  "Ça va être facile": {en: ["That's going to be easy", "It will be easy"], fr: ["Cela va être facile"]},
  "Ça me rappelle ma mère": {en: ["It reminds me of my mother", "This reminds me of my mother", "That reminds me of my mom"], fr: ["Cela me rappelle ma mère", "Ça me fait penser à ma mère", "Cela me fait penser à ma mère"]},
  "C'est ta chemise ? Non, c'est celle de Jess": {en: ["Is it your shirt? No, it's Jess's", "Is this your shirt? No, it's Jess's"], fr: ["Est-ce que c'est ta chemise ? Non, c'est celle de Jess", "C'est votre chemise ? Non, c'est celle de Jess"]},
  "Regarde ce livre, c'est celui que j'ai lu l'année dernière": {en: ["Look at that book, it's the one I read last year", "Look at this book, it's the one that I read last year"], fr: ["Regarde ce livre, c'est celui que j'ai lu l'an dernier", "Regardez ce livre, c'est celui que j'ai lu l'année dernière"]},
  "J'aime bien ta voiture mais je préfère celle de ta sœur": {en: ["I like your car but I prefer your sister's car", "I like your car but I like your sister's better"], fr: ["J'aime ta voiture mais je préfère celle de ta sœur", "J'aime bien votre voiture mais je préfère celle de votre sœur"]},
  "Ces légumes sont meilleurs que ceux du marché": {en: ["These vegetables are better than those from the market", "These vegetables are better than the ones at the market"], fr: ["Ces légumes sont meilleurs que ceux qui viennent du marché"]},
  "Ses nouvelles chansons sont meilleures que celles qu'elle a écrites l'année dernière": {en: ["Her new songs are better than those she wrote last year", "Her new songs are better than the ones that she wrote last year"], fr: ["Ses nouvelles chansons sont meilleures que celles qu'elle a écrites l'an dernier"]},
  "Ton texte est plus intéressant que celui de Melissa": {en: ["Your text is more interesting than Melissa's text"], fr: ["Votre texte est plus intéressant que celui de Melissa"]},
  "Ce train est plus rapide que celui qui passe par Carcassonne": {en: ["This train is quicker than the one that goes through Carcassonne", "This train is faster than the one which goes through Carcassonne", "This train is faster than the one going through Carcassonne"]},
  "Ceux qui n'ont pas encore rendu leur dossier doivent le faire avant demain": {en: ["Those who haven't handed in their file yet have to do it before tomorrow", "The ones who haven't handed in their file yet must do it before tomorrow"], fr: ["Celles qui n'ont pas encore rendu leur dossier doivent le faire avant demain"]},
  "J'aime bien ta montre mais celle-là est mieux": {en: ["I like your watch but this one is better"], fr: ["J'aime bien ta montre mais celle-ci est mieux", "J'aime ta montre mais celle-là est mieux", "J'aime bien votre montre mais celle-là est mieux"]},
  "Ces lunettes sont plus jolies mais celles-là sont moins chères": {en: ["These glasses are prettier but those ones are cheaper", "These glasses are nicer but those are cheaper", "These glasses are prettier but those are less expensive"], fr: ["Ces lunettes sont plus jolies mais celles-ci sont moins chères", "Ces lunettes sont plus belles mais celles-là sont moins chères"]},
  "Ces biscuits sont trop sucrés, tu devrais acheter ceux-là": {en: ["These biscuits are too sweet, you should buy those", "These cookies are too sweet, you should buy those ones"], fr: ["Ces biscuits sont trop sucrés, tu devrais acheter ceux-ci", "Ces biscuits sont trop sucrés, vous devriez acheter ceux-là"]},
  "Les chevaux sont tellement beaux, regarde celui-là !": {en: ["The horses are so beautiful, look at this one!"], fr: ["Les chevaux sont tellement beaux, regarde celui-ci !", "Les chevaux sont si beaux, regarde celui-là !", "Les chevaux sont tellement beaux, regardez celui-là !"]},
  "Entre tous ces gâteaux, je vais choisir celui-là, il a l'air délicieux": {en: ["Out of all these cakes, I'm going to choose that one, it looks delicious", "Of all these cakes, I'm going to choose this one, it looks delicious"], fr: ["Entre tous ces gâteaux, je vais choisir celui-ci, il a l'air délicieux", "De tous ces gâteaux, je vais choisir celui-là, il a l'air délicieux", "Parmi tous ces gâteaux, je vais choisir celui-là, il a l'air délicieux"]},
  "J'aime beaucoup ces chaussures, mais je préfère nettement celles-là": {en: ["I really like these shoes, but I much prefer those ones", "I like these shoes a lot, but I much prefer those"], fr: ["J'aime beaucoup ces chaussures, mais je préfère nettement celles-ci", "J'aime beaucoup ces chaussures, mais je préfère largement celles-là"]},
  "J'étais vraiment épuisé ce jour-là": {en: ["I was so exhausted that day", "I was really worn out that day"], fr: ["J'étais vraiment épuisée ce jour-là", "Ce jour-là, j'étais vraiment épuisé", "Ce jour-là, j'étais vraiment épuisée"]},
  "Je suis né cette année-là": {fr: ["Je suis née cette année-là"]},
  "On n'est pas partis en vacances cette année-là": {en: ["We didn't go on holiday that year", "We did not go on holiday that year", "We didn't go away on holiday that year", "We didn't go away on vacation that year"], fr: ["On n'est pas parti en vacances cette année-là", "On n'est pas parties en vacances cette année-là", "Nous ne sommes pas partis en vacances cette année-là", "Nous ne sommes pas parties en vacances cette année-là"]},
  "Je n'aime pas trop ces gens-là, ils passent leur temps à se plaindre": {en: ["I don't really like those people, they spend all their time complaining", "I don't like those people much, they spend their time complaining", "I don't really like those people, they're always complaining"]},
  "Est-ce que tu pourrais me passer ça ? C'est un peu trop loin pour moi": {en: ["Can you pass me that? It's a bit too far for me", "Could you pass me that? It's a little too far for me", "Could you hand me that? It's a bit too far for me"], fr: ["Tu pourrais me passer ça ? C'est un peu trop loin pour moi", "Pourrais-tu me passer ça ? C'est un peu trop loin pour moi", "Est-ce que tu pourrais me passer cela ? C'est un peu trop loin pour moi", "Est-ce que vous pourriez me passer ça ? C'est un peu trop loin pour moi", "Vous pourriez me passer ça ? C'est un peu trop loin pour moi", "Pourriez-vous me passer ça ? C'est un peu trop loin pour moi"]},
  "Ça ne me dérange pas du tout de t'aider pour ton déménagement": {en: ["I don't mind helping you with your move at all", "I don't mind at all helping you with your move", "It's no trouble at all to help you with your move", "I don't mind helping you move at all"], fr: ["Cela ne me dérange pas du tout de t'aider pour ton déménagement", "Ça ne me dérange pas du tout de t'aider avec ton déménagement", "Ça ne me dérange pas du tout de vous aider pour votre déménagement"]},
  "Celle qui porte un manteau rouge là-bas, c'est ma cousine": {en: ["The one who's wearing a red coat over there is my cousin", "The girl in the red coat over there is my cousin", "The woman in the red coat over there is my cousin", "The one in the red coat over there is my cousin"], fr: ["Celle qui porte un manteau rouge là-bas est ma cousine", "Celui qui porte un manteau rouge là-bas, c'est mon cousin", "Celui qui porte un manteau rouge là-bas est mon cousin"]},
  "Celui qui a volé mon stylo a intérêt à me le rendre rapidement": {en: ["Whoever stole my pen had better give it back to me quickly", "Whoever stole my pen had better give it back quickly", "Whoever stole my pen better give it back to me fast", "The person who stole my pen had better give it back to me quickly"], fr: ["Celle qui a volé mon stylo a intérêt à me le rendre rapidement"]},
  "De tous mes souvenirs d'enfance, celui-là est mon préféré": {en: ["Of all my childhood memories, that one is my favourite", "Of all my childhood memories, this one is my favorite", "Of all my childhood memories, this one is my favourite", "Of all my childhood memories, that's my favorite", "Of all my childhood memories, that's my favourite"], fr: ["De tous mes souvenirs d'enfance, celui-ci est mon préféré", "De tous mes souvenirs d'enfance, c'est celui-là mon préféré"]},
};

export const CARDS = [
  // ── This + noun: ce, cet, cette, ces (her table, ex. 1 and 2)
  ["J'aime ce pull", "I like this sweater", "E", "determinersphrases"],
  ["Je connais cette librairie", "I know this bookstore", "E", "determinersphrases"],
  ["Tu aimes ces chaussures ?", "Do you like these shoes?", "E", "determinersphrases"],
  ["Je ne sais pas vraiment quoi penser de ce nouveau projet", "I don't really know what to think of this new project", "E", "determinersphrases"],
  ["Cette situation commence vraiment à devenir compliquée", "This situation is really starting to get complicated", "E", "determinersphrases"],
  ["Ce café est beaucoup trop froid pour moi", "This coffee is much too cold for me", "E", "determinersphrases"],
  ["Cet ordinateur est cassé", "This computer is broken", "E", "determinersphrases"],
  ["Tu as fait cet exercice ?", "Did you do this exercise?", "E", "determinersphrases"],
  ["Je n'oublierai jamais cet été-là", "I'll never forget that summer", "E", "determinersphrases"],

  // ── That + noun: ce …-là, and cette année for this year (her ex. 2)
  ["J'ai travaillé chez L'Oréal cette année-là", "I worked at L'Oréal that year", "E", "laphrases"],
  ["Je travaille chez L'Oréal cette année", "I'm working at L'Oréal this year", "E", "laphrases"],
  ["Il est parti ce jour-là et je ne l'ai jamais revu", "He left that day and I never saw him again", "E", "laphrases"],
  ["J'étais vraiment épuisé ce jour-là", "I was really exhausted that day", "E", "lasentences", null, "I was really exhausted that day / I was so exhausted that day / I was really worn out that day (said by a man, with -là)"],
  ["Je suis né cette année-là", "I was born that year", "E", "lasentences", null, "I was born that year (said by a man, with -là)"],
  ["On n'est pas partis en vacances cette année-là", "We didn't go on vacation that year", "E", "lasentences", null, "We didn't go on holiday that year / We didn't go on vacation that year / We did not go on holiday that year / We didn't go away on holiday that year / We didn't go away on vacation that year (with on and -là)"],
  ["Je n'aime pas trop ces gens-là, ils passent leur temps à se plaindre", "I don't really like those people, they spend their time complaining", "E", "lasentences", null, "I don't really like those people, they spend their time complaining / I don't really like those people, they spend all their time complaining / I don't like those people much, they spend their time complaining / I don't really like those people, they're always complaining (with -là)"],

  // ── Ça, ce or c' (her ex. 3 and her lesson's remark)
  ["Tu as vu ça ?", "Did you see that?", "E", "caphrases"],
  ["C'est vraiment génial", "That's really great", "E", "caphrases"],
  ["Ce n'est pas loin", "It's not far", "E", "caphrases"],
  ["C'était intéressant", "It was interesting", "E", "caphrases"],
  ["C'est devenu plus facile", "It's become easier", "E", "caphrases"],
  ["Ça a été difficile", "It's been difficult", "E", "caphrases"],
  ["Ça va être facile", "It's going to be easy", "E", "caphrases"],
  ["Ça me rappelle ma mère", "That reminds me of my mother", "E", "caphrases"],

  // ── The one(s): celui, celle, ceux, celles (her lesson, ex. 1 and 5)
  ["C'est ta chemise ? Non, c'est celle de Jess", "Is that your shirt? No, it's Jess's", "E", "celuiphrases"],
  ["Regarde ce livre, c'est celui que j'ai lu l'année dernière", "Look at this book, it's the one I read last year", "E", "celuiphrases"],
  ["J'aime bien ta voiture mais je préfère celle de ta sœur", "I like your car but I prefer your sister's", "E", "celuiphrases"],
  ["Ces légumes sont meilleurs que ceux du marché", "These vegetables are better than the ones from the market", "E", "celuiphrases"],
  ["Ses nouvelles chansons sont meilleures que celles qu'elle a écrites l'année dernière", "Her new songs are better than the ones she wrote last year", "E", "celuiphrases"],
  ["Ton texte est plus intéressant que celui de Melissa", "Your text is more interesting than Melissa's", "E", "celuiphrases"],
  ["Ce train est plus rapide que celui qui passe par Carcassonne", "This train is faster than the one that goes through Carcassonne", "E", "celuiphrases"],
  ["Ceux qui n'ont pas encore rendu leur dossier doivent le faire avant demain", "Those who haven't handed in their file yet must do it before tomorrow", "E", "celuiphrases"],

  // ── This one, that one: celui-là and its forms (her ex. 4)
  ["J'aime bien ta montre mais celle-là est mieux", "I like your watch but that one is better", "E", "celuilaphrases"],
  ["Ces lunettes sont plus jolies mais celles-là sont moins chères", "These glasses are prettier but those are cheaper", "E", "celuilaphrases"],
  ["Ces biscuits sont trop sucrés, tu devrais acheter ceux-là", "These cookies are too sweet, you should buy those", "E", "celuilaphrases"],
  ["Les chevaux sont tellement beaux, regarde celui-là !", "The horses are so beautiful, look at that one!", "E", "celuilaphrases"],
  ["Entre tous ces gâteaux, je vais choisir celui-là, il a l'air délicieux", "Of all these cakes, I'm going to choose that one, it looks delicious", "E", "celuilaphrases"],
  ["J'aime beaucoup ces chaussures, mais je préfère nettement celles-là", "I really like these shoes, but I much prefer those", "E", "celuilaphrases"],

  // ── Her ex. 1 sentences
  ["Est-ce que tu pourrais me passer ça ? C'est un peu trop loin pour moi", "Could you pass me that? It's a bit too far for me", "E", "phrases", null, "Could you pass me that? It's a bit too far for me / Can you pass me that? It's a bit too far for me / Could you pass me that? It's a little too far for me / Could you hand me that? It's a bit too far for me (tu)"],
  ["Ça ne me dérange pas du tout de t'aider pour ton déménagement", "It doesn't bother me at all to help you with your move", "E", "phrases", null, "It doesn't bother me at all to help you with your move / I don't mind helping you with your move at all / I don't mind at all helping you with your move / It's no trouble at all to help you with your move / I don't mind helping you move at all (tu)"],
  ["Celle qui porte un manteau rouge là-bas, c'est ma cousine", "The one wearing a red coat over there is my cousin", "E", "phrases", null, "The one wearing a red coat over there is my cousin / The one who's wearing a red coat over there is my cousin / The girl in the red coat over there is my cousin / The woman in the red coat over there is my cousin / The one in the red coat over there is my cousin (with celle)"],
  ["Celui qui a volé mon stylo a intérêt à me le rendre rapidement", "The one who stole my pen had better give it back to me quickly", "E", "phrases", null, "Whoever stole my pen had better give it back to me quickly / The one who stole my pen had better give it back to me quickly / Whoever stole my pen had better give it back quickly / Whoever stole my pen better give it back to me fast / The person who stole my pen had better give it back to me quickly (with celui)"],
  ["De tous mes souvenirs d'enfance, celui-là est mon préféré", "Of all my childhood memories, that one is my favorite", "E", "phrases", null, "Of all my childhood memories, that one is my favorite / Of all my childhood memories, that one is my favourite / Of all my childhood memories, this one is my favorite / Of all my childhood memories, this one is my favourite / Of all my childhood memories, that's my favorite / Of all my childhood memories, that's my favourite"],
];

export const NOTES = [
  {
    tab: "Use",
    h: "1 · This and that before a noun",
    blocks: [
      { t: "lead", v: "Ce, cet, cette and ces mean \"this\" or \"these\" before a noun, and take the form of the noun: *j'aime ce pull*, \"I like this sweater\"." },
      { t: "table", caption: "This, these",
        cols: ["Noun", "French", "English"],
        rows: [
          ["masculine", "ce pull", "this sweater"],
          ["masculine, vowel or h", "cet ordinateur", "this computer"],
          ["feminine", "cette librairie", "this bookshop"],
          ["plural", "ces chaussures", "these shoes"],
        ] },
      { t: "note", v: "Cet is for a masculine word starting with a vowel, and most words starting with h: *cet exercice*, \"this exercise\"; *cet hôtel*, \"this hotel\"; but *ce héros*, \"this hero\". A feminine word keeps cette: *cette année*, \"this year\"." },
      { t: "sub", v: "That, those: -là after the noun" },
      { t: "note", v: "For \"that\" or \"those\", put -là after the noun: *ce jour-là*, \"that day\"; *cette année-là*, \"that year\"; *ces chemises-là*, \"those shirts\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Il est parti ce jour-là", "He left that day"],
        ["On s'est mariés cette année-là", "We got married that year"],
        ["Je préfère ces chemises-là", "I prefer those shirts"],
      ]},
      { t: "note", v: "For a day or a year in a past you're telling about, add -là: *en 2015, j'habitais à Londres. Cette année-là, j'ai travaillé chez L'Oréal*, \"in 2015 I lived in London. That year I worked at L'Oréal\". *Cette année* on its own is \"this year\": *cette année, je travaille chez L'Oréal*, \"this year I'm working at L'Oréal\"." },
    ],
  },
  {
    tab: "Ça",
    h: "2 · Ça: this or that on its own",
    blocks: [
      { t: "lead", v: "On its own, with no noun after it, \"this\" or \"that\" is ça: *tu as vu ça ?*, \"did you see that?\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Tu as vu ça ?", "Did you see that?"],
        ["J'ai acheté ça", "I bought that"],
        ["Ça me rappelle ma mère", "This reminds me of my mom"],
      ]},
      { t: "note", v: "Cela means the same as ça and is more formal: *je n'aime pas cela*, \"I don't like that\"." },
      { t: "sub", v: "Ce or c' straight before être" },
      { t: "note", v: "The trap: right before a form of être, ça becomes ce, or c' before a vowel: *c'est intéressant*, \"it's interesting\"; *ce serait mieux comme ça*, \"it would be better like that\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["C'est intéressant", "It's interesting"],
        ["C'était intéressant", "It was interesting"],
        ["Ce n'est pas ici", "It's not here"],
        ["Ce serait mieux comme ça", "It would be better like that"],
        ["C'est devenu plus facile", "It's become easier"],
      ]},
      { t: "note", v: "When another verb comes before être, ça stays: *ça a été difficile*, \"it was difficult\"; *ça va être super*, \"it's going to be great\". Ne doesn't count: *ce n'est pas ici*, \"it's not here\"." },
      { t: "note", v: "In speech you'll also hear *ça serait*, \"that would be\"." },
    ],
  },
  {
    tab: "Celui",
    h: "3 · The one, the ones: celui, celle, ceux, celles",
    blocks: [
      { t: "lead", v: "\"The one\" or \"the ones\" is celui, celle, ceux or celles, in the form of the noun it stands for, followed by qui, que or de: *c'est celui que je préfère*, \"it's the one I prefer\"." },
      { t: "table", caption: "The one, the ones",
        cols: ["Stands for", "French", "English"],
        rows: [
          ["masculine", "celui", "the one"],
          ["feminine", "celle", "the one"],
          ["masculine plural", "ceux", "the ones"],
          ["feminine plural", "celles", "the ones"],
        ] },
      { t: "pairs", head: ["French", "English"], v: [
        ["C'est celui que je préfère", "It's the one I prefer"],
        ["C'est ta chemise ? Non, c'est celle de Jess", "Is it your shirt? No, it's Jess's"],
        ["Tu aimes ceux qui sont en or ?", "Do you like the ones made of gold?"],
        ["J'ai pris celles qui étaient plus chères", "I took the ones that were more expensive"],
      ]},
      { t: "note", v: "English says \"my sister's\"; French says celle de ma sœur, \"the one of my sister\": *j'aime ta voiture mais je préfère celle de ta sœur*, \"I like your car but I prefer your sister's\"." },
    ],
  },
  {
    tab: "Celui-là",
    h: "4 · This one, that one: celui-là",
    blocks: [
      { t: "lead", v: "\"This one\" or \"that one\" is celui-là, celle-là, ceux-là or celles-là, in the form of the noun it stands for: *j'adore celui-là*, \"I love that one\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["J'adore celui-là", "I love that one"],
        ["Tu préfères celle-là ?", "Do you prefer that one?"],
        ["Ceux-là sont moins chers", "Those ones are cheaper"],
        ["Tu as vu celles-là ?", "Have you seen those ones?"],
      ]},
      { t: "note", v: "Celui-là is used for both \"this one\" and \"that one\": *j'aime bien ta montre mais celle-là est mieux*, \"I like your watch but that one is better\"." },
      { t: "sub", v: "Detail · advanced" },
      { t: "note", v: "Strictly, \"this one\" is celui-ci, celle-ci, ceux-ci or celles-ci, and \"this\" on its own is ceci: *prends celui-ci*, \"take this one\". You'll meet them in writing, but in speech celui-là and ça cover both." },
    ],
  },
];

export const LESSON = {
  id: "demonstratifs",
  title: "Les démonstratifs",
  subtitle: "This, that, the one: ce, cette, ces, ça, celui and celui-là",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  // The order a student meets NEW cards in (reviews are FSRS's), as the
  // notes tabs run, her sentences last.
  teachingOrder: ["determinersphrases", "laphrases", "lasentences", "caphrases", "celuiphrases", "celuilaphrases", "phrases"],
};

export default LESSON;
