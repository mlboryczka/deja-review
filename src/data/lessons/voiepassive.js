// La voie passive — built 2026-11-13 from Laura Caufour's LFL METHOD sheets
// in Google Drive (Français / La voie passive): "Leçon - La voie passive" and
// "EXERCICES - La voie passive" (file ids in
// .claude/topic-lessons-draft/voiepassive/sources.md). One of her topic
// lessons, in no stage (owner, 2026-11-13). She has no answer key for it:
// every answer here was written for the app and checked.
//
// THE CARDS (rebuilt 2026-12-28, owner: "Yes, replace the 18"). The owner
// rejected Les pronoms' drill cards on 2026-12-15, and the same shapes made
// up all 18 of this lesson's grammar cards: fill a gap with the verb given,
// in the passive, in the tense named, and rewrite a passive sentence with se
// faire. Each became the full sentence, hers, asked both ways, with one
// English translation on the card (hers where she has one, from ex. 1 and
// ex. 3) and the other right answers in ALSO_RIGHT. None was dropped. No
// student had answered any card of the lesson. Changed on the way:
//   - "Les colis sont livrés" and "les actrices étaient habillées" take back
//     her "toujours", which the gaps had dropped.
//   - The se faire sentences also take the passive with être ("J'ai été
//     licencié"), which her lesson gives as the other way to say it, and on
//     only where she accepts it, with me or nothing that "we" could mean ("On
//     m'a licencié", "On m'a volé ma voiture"), never "On les a choisis".
// The 11 sentence cards stay, with one English translation shown, hers, and
// no hint: "(with on)" and "(with se faire)" went, and the other form counts
// ("Tu t'es fait tirer dessus", "Il faut plus de médecins à l'hôpital").
// "I got hit (by a car)" keeps her bracket, which says what hit you.
//
// MARKING. `exactPronouns`: the pronouns must be the answer's, in its order,
// as in Les pronoms, so "On lui a dit" is Wrong for "I've been told". An
// ending one letter off ("livré" for "livrés", "faite" for "fait") is left to
// Claude by the key, like any slip the key can't settle. Section names end in
// "phrases" so the lesson test counts the new cards as sentences.
//
// The earlier history of the lesson, below, describes the drill cards.
//
// Each entry is [front, back, category, section].
//
// Card shapes:
//   "livrer (présent) → Les colis ___ toujours à l'heure" / "sont livrés"   the passive, in the tense named
//   "J'ai été licencié → avec se faire" / "Je me suis fait licencier"
//   "On m'a dit que c'était dangereux là-bas" / "I've been told …"         both ways round
//
// The passive gaps are arrow cards, marked exactly (accents aside), because
// the participle's agreement is the point: a phrase card's typo tolerance
// would pass "a été écrit" for "a été écrite". Each gap names its tense,
// because most of her sentences fit more than one ("Ils ___ par une cour
// internationale" is sont jugés or ont été jugés).
//
// The on sentences and the dessus / dedans sentences are phrase cards: what
// they teach is the shape of the whole sentence (on m'a dit, not j'ai été
// dit), which a wrong answer misses by far more than a typo.
//
// WHAT WAS SAMPLED, AND WHAT WAS LEFT:
//   - Ex. 1 and 3 (English passives to translate) and her lesson's
//     examples: thirteen gap cards, each a different verb, in five tenses
//     and the infinitive (ex. 3 no. 16, "He wants to be chosen"), and the
//     past conditional from her lesson's "j'aurais été sélectionné".
//   - Se faire: her lesson's three examples, ex. 3 no. 6 (expulser) and
//     no. 17 (going to be laid off).
//   - The on construction: three from ex. 2 (nos. 1, 3 and 5), one from
//     ex. 3 (no. 2) and three from her lesson. Each English answer carries
//     "(with on)", because the English also fits other French, such as
//     "il faut plus de médecins", which the marker would refuse.
//   - Her lesson's dessus / dedans examples: all four, as phrase cards,
//     each in one of her two forms and its English marked "(with on)" or
//     "(with se faire)", so the other form isn't marked wrong unasked.
//   - Left out: sentences whose passive needs a verb or idiom no other card
//     teaches (ex. 1 no. 3 "baked", no. 8 "is being solved", ex. 3 no. 21
//     "displaced"), and repeats of a shape another card has.
//
// DEPARTURES FROM HER SHEETS:
//   - Her lesson's first example, "Les citoyens élisent le présent":
//     président.
//   - "Il s'est fait sauté dessus": sauter, the infinitive after se faire.
//   - "On m'a m'appelé": on m'a appelé. "On lui a tiré desus": dessus.
//   - "Avant, les actrices était toujours habillées": étaient.
//   - "aucune explication" for her English "any explication": explanation.
//   - Ex. 1 no. 4's "Jean-Jacque Goldman": Jean-Jacques.
//
// THE NOTES are her lesson in English: Use (active and passive, and her
// rule that only a verb taking its object directly has a passive), Forms
// (être in any tense and the agreement, with her remark on passé composé
// or imperfect), Se faire, On (her section on verbs with à), Dessus (her
// section on sur and dans). Her "COD" and "COI" are said without the words:
// a verb that takes its object directly, with no à or de, and a verb with à
// before the person. Not hers, though a card needs it said:
//   - Se faire: "fait never changes", shown by elle s'est fait virer.
//   - Forms: the irregular participles peint, écrit and élu.
//   - On: avoir besoin de with the dire à verbs (her lesson puts it in the
//     same section), and vous among the persons.

// Other right answers, counted without being shown: the card shows one
// translation each way (as in Les pronoms).
export const ALSO_RIGHT = {
  "Les colis sont toujours livrés à l'heure": {en: ["The parcels are always delivered on time", "Packages are always delivered on time", "The packages always get delivered on time"], fr: ["Les paquets sont toujours livrés à l'heure", "Les colis sont toujours livrés à temps", "Les paquets sont toujours livrés à temps"]},
  "La chambre est nettoyée tous les jours": {en: ["The room is cleaned every day", "The bedroom is cleaned every day", "The bedroom is cleaned daily", "The room gets cleaned every day"], fr: ["La chambre est nettoyée chaque jour", "La pièce est nettoyée tous les jours", "La pièce est nettoyée chaque jour", "La chambre est nettoyée quotidiennement", "La pièce est nettoyée quotidiennement"]},
  "Les murs sont peints chaque année": {en: ["The walls are painted each year", "The walls get painted every year"], fr: ["Les murs sont peints tous les ans"]},
  "Cette chanson a été écrite par Jean-Jacques Goldman": {en: ["This song has been written by Jean-Jacques Goldman", "That song was written by Jean-Jacques Goldman"], fr: ["Cette chanson fut écrite par Jean-Jacques Goldman"]},
  "La maison a été vendue par l'agent immobilier": {en: ["The house was sold by the real estate agent", "The house has been sold by the realtor", "The house was sold by the realtor", "The house has been sold by the estate agent"]},
  "Ils ont été choisis parmi 30 candidats": {en: ["They were chosen out of 30 candidates", "They were chosen among 30 candidates", "They were chosen from among 30 candidates", "They have been chosen from 30 candidates", "They were selected from 30 candidates", "They were picked from 30 candidates", "They were chosen from thirty candidates"], fr: ["Elles ont été choisies parmi 30 candidats", "Elles ont été choisies parmi 30 candidates", "Ils ont été choisis parmi trente candidats", "Ils ont été sélectionnés parmi 30 candidats", "Elles ont été sélectionnées parmi 30 candidates"]},
  "Le film a été tourné en Alaska": {en: ["The film was shot in Alaska", "The movie was filmed in Alaska", "The film was filmed in Alaska", "The movie has been shot in Alaska"]},
  "Elle a été accusée de meurtre": {en: ["She has been accused of murder", "She's been accused of murder", "She got accused of murder"], fr: ["Elle s'est fait accuser de meurtre", "Elle a été accusée d'un meurtre"]},
  "Ils ont été jugés par une cour internationale": {en: ["They were tried by an international court", "They have been judged by an international court", "They have been tried by an international court"], fr: ["Elles ont été jugées par une cour internationale", "Ils ont été jugés par un tribunal international", "Elles ont été jugées par un tribunal international"]},
  "Le gagnant sera annoncé demain": {en: ["The winner is going to be announced tomorrow", "The winner'll be announced tomorrow"], fr: ["Le vainqueur sera annoncé demain", "La gagnante sera annoncée demain"]},
  "Il veut être choisi": {en: ["He wants to be picked", "He wants to be selected"], fr: ["Il veut être sélectionné"]},
  "Si j'avais travaillé plus, j'aurais été sélectionné": {en: ["If I'd worked harder, I would have been selected", "If I had worked harder, I'd have been selected", "If I'd worked harder, I'd have been selected", "If I had worked more, I would have been selected", "If I had worked harder, I would've been selected", "If I had worked harder, I would have been chosen"], fr: ["Si j'avais travaillé plus, j'aurais été sélectionnée", "Si j'avais plus travaillé, j'aurais été sélectionné", "Si j'avais plus travaillé, j'aurais été sélectionnée", "Si j'avais travaillé davantage, j'aurais été sélectionné", "Si j'avais travaillé davantage, j'aurais été sélectionnée", "Si j'avais travaillé plus dur, j'aurais été sélectionné", "Si j'avais travaillé plus dur, j'aurais été sélectionnée"]},
  "Avant, les actrices étaient toujours habillées par Chanel": {en: ["Actresses used to always be dressed by Chanel", "In the past, actresses were always dressed by Chanel", "Before, actresses were always dressed by Chanel", "Back then, actresses were always dressed by Chanel", "Actresses were always dressed by Chanel before"], fr: ["Les actrices étaient toujours habillées par Chanel", "Autrefois, les actrices étaient toujours habillées par Chanel", "Avant, les actrices se faisaient toujours habiller par Chanel"]},
  "Je me suis fait licencier": {en: ["I have been laid off", "I was laid off", "I got laid off"], fr: ["J'ai été licencié", "J'ai été licenciée", "On m'a licencié", "On m'a licenciée"]},
  "Je me suis fait voler ma voiture": {en: ["My car was stolen", "My car got stolen", "I had my car stolen", "I got my car stolen", "My car's been stolen"], fr: ["Ma voiture a été volée", "On m'a volé ma voiture"]},
  "Elle s'est fait virer": {en: ["She got fired", "She's been fired", "She has been fired"], fr: ["Elle a été virée", "Elle a été renvoyée", "Elle s'est fait renvoyer", "Elle a été licenciée", "Elle s'est fait licencier"]},
  "Tu penses que tu vas te faire licencier ?": {en: ["Do you think you'll be laid off?", "Do you think you're going to get laid off?", "Do you think you'll get laid off?", "Do you think that you're going to be laid off?"], fr: ["Tu penses que tu vas être licencié ?", "Tu penses que tu vas être licenciée ?", "Tu crois que tu vas te faire licencier ?", "Tu crois que tu vas être licencié ?", "Tu crois que tu vas être licenciée ?", "Vous pensez que vous allez vous faire licencier ?", "Vous pensez que vous allez être licencié ?", "Vous pensez que vous allez être licenciée ?", "Vous pensez que vous allez être licenciés ?", "Est-ce que tu penses que tu vas te faire licencier ?"]},
  "Elle s'est fait expulser": {en: ["She has been evicted", "She was evicted", "She got evicted", "She's been expelled", "She was expelled", "She got kicked out"], fr: ["Elle a été expulsée"]},
  "On m'a dit que c'était dangereux là-bas": {en: ["I've been told it's dangerous there", "I was told that it was dangerous there", "I was told it was dangerous there", "I was told it's dangerous there", "I was told that it's dangerous there", "Someone told me it was dangerous there"], fr: ["On m'a dit que c'est dangereux là-bas"]},
  "On ne m'a pas demandé mon opinion": {en: ["I wasn't asked my opinion", "I was not asked for my opinion", "I haven't been asked for my opinion", "I haven't been asked my opinion", "Nobody asked my opinion", "Nobody asked me for my opinion"], fr: ["On ne m'a pas demandé mon avis", "Personne ne m'a demandé mon avis", "Personne ne m'a demandé mon opinion"]},
  "On ne lui a donné aucune explication": {en: ["He wasn't given any explanation", "He was given no explanation", "She hasn't been given any explanation", "She wasn't given any explanation", "She was given no explanation"], fr: ["On ne lui a pas donné d'explication"]},
  "On a besoin de plus de médecins à l'hôpital": {en: ["More doctors are needed in the hospital"], fr: ["Il faut plus de médecins à l'hôpital", "On a besoin de davantage de médecins à l'hôpital", "Il faut davantage de médecins à l'hôpital"]},
  "On nous a donné une carte": {en: ["We were given a card", "We have been given a card", "We've been given a map", "We were given a map"]},
  "On leur a demandé de partir plus tôt": {en: ["They were asked to leave earlier", "They have been asked to leave earlier"]},
  "On ne m'a rien dit": {en: ["I wasn't told anything", "I've been told nothing", "I was told nothing", "Nobody told me anything"], fr: ["Personne ne m'a rien dit"]},
  "On t'a tiré dessus": {en: ["You were shot", "You've been shot at", "You were shot at", "Someone shot at you", "Somebody shot at you"], fr: ["Tu t'es fait tirer dessus", "On vous a tiré dessus", "Vous vous êtes fait tirer dessus"]},
  "On lui a sauté dessus dans la rue": {en: ["He was jumped in the street", "She got jumped in the street", "She was jumped in the street"], fr: ["Il s'est fait sauter dessus dans la rue"]},
  "Ils n'aiment pas qu'on leur crie dessus": {en: ["They don't like being yelled at", "They don't like to be shouted at", "They don't like being shouted at"], fr: ["Ils n'aiment pas se faire crier dessus", "Elles n'aiment pas qu'on leur crie dessus", "Elles n'aiment pas se faire crier dessus"]},
  "Je me suis fait rentrer dedans": {en: ["I got hit", "I was hit", "I got hit by a car", "I was hit by a car", "Somebody ran into me", "Someone ran into me", "Someone crashed into me", "Somebody crashed into me"], fr: ["On m'est rentré dedans", "Je me suis fait rentrer dedans par une voiture", "Une voiture m'est rentrée dedans", "Je me suis fait percuter par une voiture", "J'ai été percuté par une voiture", "J'ai été percutée par une voiture"]},
};

export const CARDS = [
  // ── The passive with être (her lesson, ex. 1 and ex. 3)
  ["Les colis sont toujours livrés à l'heure", "The packages are always delivered on time", "E", "passivephrases"],
  ["La chambre est nettoyée tous les jours", "The room is cleaned daily", "E", "passivephrases"],
  ["Les murs sont peints chaque année", "The walls are painted every year", "E", "passivephrases"],
  ["Cette chanson a été écrite par Jean-Jacques Goldman", "This song was written by Jean-Jacques Goldman", "E", "passivephrases"],
  ["La maison a été vendue par l'agent immobilier", "The house has been sold by the real estate agent", "E", "passivephrases"],
  ["Ils ont été choisis parmi 30 candidats", "They were chosen from 30 candidates", "E", "passivephrases"],
  ["Le film a été tourné en Alaska", "The movie was shot in Alaska", "E", "passivephrases"],
  ["Elle a été accusée de meurtre", "She was accused of murder", "E", "passivephrases"],
  ["Ils ont été jugés par une cour internationale", "They were judged by an international court", "E", "passivephrases"],
  ["Le gagnant sera annoncé demain", "The winner will be announced tomorrow", "E", "passivephrases"],
  ["Il veut être choisi", "He wants to be chosen", "E", "passivephrases"],
  ["Si j'avais travaillé plus, j'aurais été sélectionné", "If I had worked harder, I would have been selected", "E", "passivephrases"],
  ["Avant, les actrices étaient toujours habillées par Chanel", "Actresses always used to be dressed by Chanel", "E", "passivephrases"],

  // ── Se faire + infinitive (her lesson and ex. 3)
  ["Je me suis fait licencier", "I've been laid off", "E", "sefairephrases"],
  ["Je me suis fait voler ma voiture", "My car has been stolen", "E", "sefairephrases"],
  ["Elle s'est fait virer", "She was fired", "E", "sefairephrases"],
  ["Tu penses que tu vas te faire licencier ?", "Do you think you're going to be laid off?", "E", "sefairephrases"],
  ["Elle s'est fait expulser", "She's been evicted", "E", "sefairephrases"],

  // ── On, for verbs with à before the person (her lesson and ex. 2 and 3)
  ["On m'a dit que c'était dangereux là-bas", "I've been told that it's dangerous there", "E", "on", null, "I've been told that it's dangerous there / I've been told it's dangerous there / I was told that it was dangerous there / I was told it was dangerous there / I was told it's dangerous there / I was told that it's dangerous there / Someone told me it was dangerous there (with on)"],
  ["On ne m'a pas demandé mon opinion", "I wasn't asked for my opinion", "E", "on", null, "I wasn't asked for my opinion / I wasn't asked my opinion / I was not asked for my opinion / I haven't been asked for my opinion / I haven't been asked my opinion / Nobody asked my opinion / Nobody asked me for my opinion (with on)"],
  ["On ne lui a donné aucune explication", "He hasn't been given any explanation", "E", "on", null, "He hasn't been given any explanation / He wasn't given any explanation / He was given no explanation / She hasn't been given any explanation / She wasn't given any explanation / She was given no explanation (with on)"],
  ["On a besoin de plus de médecins à l'hôpital", "More doctors are needed at the hospital", "E", "on", null, "More doctors are needed at the hospital / More doctors are needed in the hospital (with on)"],
  ["On nous a donné une carte", "We've been given a card", "E", "on", null, "We've been given a card / We were given a card / We have been given a card / We've been given a map / We were given a map (with on)"],
  ["On leur a demandé de partir plus tôt", "They've been asked to leave earlier", "E", "on", null, "They've been asked to leave earlier / They were asked to leave earlier / They have been asked to leave earlier (with on)"],
  ["On ne m'a rien dit", "I haven't been told anything", "E", "on", null, "I haven't been told anything / I wasn't told anything / I've been told nothing / I was told nothing / Nobody told me anything (with on)"],

  // ── Dessus and dedans (her lesson, 3C)
  ["On t'a tiré dessus", "You've been shot", "E", "dessus", null, "You've been shot / You were shot / You've been shot at / You were shot at / Someone shot at you / Somebody shot at you (with on)"],
  ["On lui a sauté dessus dans la rue", "He got jumped in the street", "E", "dessus", null, "He got jumped in the street / He was jumped in the street / She got jumped in the street / She was jumped in the street (with on)"],
  ["Ils n'aiment pas qu'on leur crie dessus", "They don't like to be yelled at", "E", "dessus", null, "They don't like to be yelled at / They don't like being yelled at / They don't like to be shouted at / They don't like being shouted at (with on)"],
  ["Je me suis fait rentrer dedans", "I got hit (by a car)", "E", "dessus", null, "I got hit / I was hit / I got hit by a car / I was hit by a car / Somebody ran into me / Someone ran into me / Someone crashed into me / Somebody crashed into me (with se faire)"],
];

export const NOTES = [
  {
    tab: "Use",
    h: "1 · What the passive is for",
    blocks: [
      { t: "lead", v: "The passive puts first what the action is done to: *le président est élu par les citoyens*, \"the president is elected by the citizens\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Les citoyens élisent le président", "The citizens elect the president"],
        ["Le président est élu par les citoyens", "The president is elected by the citizens"],
      ]},
      { t: "note", v: "In French, the passive is made from a verb that takes what it acts on directly, with no à or de in between: *voler une voiture → la voiture a été volée*, \"the car was stolen\". English says \"I was told\", but dire takes à before the person, so French says it another way, with on." },
    ],
  },
  {
    tab: "Forms",
    h: "2 · How to make it",
    blocks: [
      { t: "lead", v: "Put être in any tense, then the past participle, which takes an -e, an -s or -es to match the subject, as an adjective does: *la maison a été vendue*, \"the house was sold\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Le courrier est distribué chaque matin par la Poste", "The mail is delivered every morning by the post office"],
        ["Ils ont été choisis parmi 30 candidats", "They were chosen from 30 candidates"],
        ["Le film a été tourné en Alaska", "The film was shot in Alaska"],
        ["Le gagnant sera annoncé demain", "The winner will be announced tomorrow"],
      ]},
      { t: "note", v: "Some past participles are irregular: *peindre → peint*, *écrire → écrit*, *élire → élu*: *cette chanson a été écrite*, \"this song was written\"." },
      { t: "sub", v: "Passé composé or imperfect" },
      { t: "note", v: "For something that happened once, être goes in the passé composé: *il a été viré en 2023*, \"he was fired in 2023\". For something that happened again and again, in the imperfect: *avant, les actrices étaient toujours habillées par Chanel*, \"actresses always used to be dressed by Chanel\"." },
    ],
  },
  {
    tab: "Se faire",
    h: "3 · Se faire + infinitive",
    blocks: [
      { t: "lead", v: "In speech, when something is done to a person, people often say se faire and the infinitive: *je me suis fait voler ma voiture*, \"my car was stolen\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Je me suis fait licencier", "I got laid off"],
        ["Je me suis fait voler ma voiture", "My car got stolen"],
        ["Elle s'est fait virer", "She got fired"],
      ]},
      { t: "note", v: "Fait never changes, even for a woman or for several people: *elle s'est fait virer*, \"she got fired\", not faite." },
    ],
  },
  {
    tab: "On",
    h: "4 · I've been told: on",
    blocks: [
      { t: "lead", v: "With a verb that takes à or de, such as dire à, demander à, donner à or avoir besoin de, French has no passive: it uses on, with the person as me, te, lui, nous, vous or leur: *on m'a dit*, \"I've been told\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["On m'a dit que tu étais ici", "I've been told that you were here"],
        ["On ne m'a pas demandé mon opinion", "I wasn't asked for my opinion"],
        ["On ne lui a donné aucune explication", "He hasn't been given any explanation"],
        ["On a besoin de plus de médecins à l'hôpital", "More doctors are needed at the hospital"],
      ]},
      { t: "note", v: "On here means nobody in particular. It works with other verbs too, *on m'a volé mon vélo*, \"my bike has been stolen\", but not where it could mean \"we\": *on l'a choisi* could be \"we chose him\", so say *il a été choisi*, \"he's been chosen\"." },
    ],
  },
  {
    tab: "Dessus",
    h: "5 · Shot at, yelled at: dessus and dedans",
    blocks: [
      { t: "lead", v: "With tirer sur, sauter sur, crier sur and rentrer dans, French uses on, or se faire, and puts dessus or dedans after the verb: *on t'a tiré dessus*, \"you've been shot\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["On t'a tiré dessus / Tu t'es fait tirer dessus", "You've been shot"],
        ["On lui a sauté dessus dans la rue / Il s'est fait sauter dessus dans la rue", "He got jumped in the street"],
        ["Ils n'aiment pas qu'on leur crie dessus / Ils n'aiment pas se faire crier dessus", "They don't like to be yelled at"],
        ["On m'est rentré dedans / Je me suis fait rentrer dedans", "I got hit"],
      ]},
      { t: "note", v: "*Tu t'es fait tirer dessus* is more spoken than *on t'a tiré dessus*; both mean \"you've been shot\"." },
    ],
  },
];

export const LESSON = {
  id: "voiepassive",
  title: "La voie passive",
  subtitle: "Was done, has been told: être + participle, se faire, and on",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's), as the
  // notes tabs run. No card needs a line above it: every card is a sentence
  // asked both ways.
  teachingOrder: ["passivephrases", "sefairephrases", "on", "dessus"],
};

export default LESSON;
