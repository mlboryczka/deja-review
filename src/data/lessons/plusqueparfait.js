// Le plus-que-parfait — built 2026-11-13 from Laura Caufour's LFL METHOD
// sheets in Google Drive (Français / Le plus-que-parfait): "Le
// plus-que-parfait" and "EXERCICES - Le plus-que-parfait" (file ids in
// .claude/topic-lessons-draft/plusqueparfait/sources.md). One of her topic
// lessons, in no stage (owner, 2026-11-13). She has no answer key for it:
// every answer here was written for the app and checked.
//
// THE CARDS (rebuilt 2026-12-28, owner: "Yes, replace the 27"). The owner
// rejected Les pronoms' drill cards on 2026-12-15, and the same shapes made
// up 27 of this lesson's 37 grammar cards: rewrite a sentence in the
// plus-que-parfait, answer her question yes or no in a full sentence, and
// fill a gap with the verb given. Each became the full sentence, hers,
// asked both ways, with one English translation on the card and the other
// right answers in ALSO_RIGHT. None was dropped. No student had answered
// any card of the lesson. Changed on the way:
//   - The yes and no answers lose "Oui" and "Non": the card is the answer.
//   - "(the flowers)", "(the letter)" and "(the movie)" on the English say
//     what "them" and "it" stand for, since the ending of achetées, reçue
//     and vu depends on it (as Les pronoms does with "(the apples)").
//   - The four "Ça faisait" cards keep only her second sentence: the first
//     ("J'ai déjeuné avec Liliane hier", "J'ai fait du vélo hier") only set
//     the scene.
// The 9 sentence cards stay, with one English translation shown and no
// hint: "(said by a man)", "(ils)" and "(with avant de)" went, and partie
// and elles count. The 10 verb-form drills and the 3 word cards stay.
//
// MARKING. `exactPronouns`: the pronouns must be the answer's, in its order,
// as in Les pronoms, so "Je lui avais répondu" is Wrong for "I had answered
// them". English doesn't say tu or vous, or on or nous, so both count. An
// ending one letter off ("Ils l'avaient déjà vue") is left to Claude by the
// key, like any slip the key can't settle. Section names end in "phrases"
// so the lesson test counts the new cards as sentences.
//
// The earlier history of the lesson, below, describes the drill cards.
//
// Each entry is [front, back, category, section].
//
// Card shapes:
//   "faire (plus-que-parfait) → je" / "j'avais fait"            drill; its line comes from its shape
//   "Il a pris le métro hier → au plus-que-parfait" / "Il avait pris le métro la veille"
//   "Tu avais reçu la lettre le matin même ? → Oui, …"           answer as shown, with a pronoun
//   "avoir → J'ai pensé qu'il ___ un problème" / "avait eu"      a gap in her sentence
//   "la voir → … Ça faisait longtemps que ___" / "je ne l'avais pas vue"
//   "J'étais parti trois minutes avant" / "I had left three minutes before"   both ways round
//
// Every answer that tests a form is on an arrow card, marked exactly
// (accents aside): a phrase card's typo tolerance would pass "j'avais
// acheté" for "je les avais achetées" or "il était arrivée".
//
// WHAT WAS SAMPLED, AND WHAT WAS LEFT:
//   - Ex. 1 (24 English forms to say aloud): ten as drills, each a different
//     verb, with avoir and être both represented and the agreement after être
//     (ils étaient allés, nous étions sortis).
//   - Ex. 2 (18 sentences into the plus-que-parfait): eight, chosen for the
//     time words that change (hier → la veille, il y a deux jours → deux
//     jours avant, l'année dernière → l'année précédente).
//   - Ex. 3 (finish the sentence) and ex. 8 nos. 2 to 20 (fill "Ça faisait
//     ... que ...") have no single answer. Ex. 8's pattern is drilled on her
//     lesson's own examples instead.
//   - Ex. 4 and 5 (answer yes, then no, with pronouns): four of each, chosen
//     for what the pronoun does to the participle: je les avais achetées,
//     je l'avais reçue (agrees), je leur avais répondu, je n'en avais pas
//     acheté (doesn't).
//   - Ex. 6 and 7 (translate): seven as phrase cards.
//   - Her lesson's sequence of tenses and si sections: a gap card each from
//     her examples.
//
// DEPARTURES FROM HER SHEETS:
//   - Ex. 2 no. 17, "Il a plus toute la journée": plu, as the card has it.
//   - Her lesson's "Mes amis ne savait pas": savaient.
//   - Her lesson's "S'ils étaient partis à l'heure, il serait arrivé à
//     temps" (ils, then il) is not used.
//   - Her ex. 1 "I had open": opened. Not a card.
//   - Her lesson's "l'on avait pas fait" drops the ne; not used.
//   - Her ex. 2 example's "il y deux jours": il y a.
//   - Her Forms table has only il and ils; the notes add elle était allée,
//     elles étaient allées and on avait regardé, and (e) and (s) for je, tu,
//     nous and vous.
//   - On meaning we takes the plural participle, "on était partis", the
//     form Leçons 8 and 9 were corrected to on 2026-10-20 (sources in their
//     headers); "on était parti" is not accepted.
//
// THE NOTES are her lesson in English: Use (her timeline and examples),
// Forms (her two tables and her rule that the passé composé's rules hold),
// After que (her sequence of tenses), If (her si section), Ça faisait (her last
// section). Not hers, though a card needs it said:
//   - Forms: "le, la, l' or les before the verb gives the participle the -e
//     or -s of what it stands for"
//     (her ex. 4 and 5, which ask for pronouns), with en and leur not
//     changing it.
//   - Forms: the time words table, from her list of "repères temporels",
//     and "dernier becomes précédent" (her ex. 2 nos. 12 and 14).
//   - Forms: "Verbs with être" and the irregular participles, for the
//     drills; her lesson sends the reader to her passé composé lesson.
//   - The two "Il m'a dit qu'il avait (eu) le temps" phrase cards are her
//     ATTENTION box, as cards.

// Other right answers, counted without being shown: the card shows one
// translation each way (as in Les pronoms).
export const ALSO_RIGHT = {
  "J'avais mangé une soupe deux jours avant": {en: ["I had eaten soup two days earlier", "I'd eaten soup two days before", "I'd eaten soup two days earlier", "I had eaten a soup two days before", "I had eaten soup 2 days before", "I had had soup two days before"], fr: ["J'avais mangé une soupe deux jours plus tôt", "J'avais mangé une soupe deux jours auparavant", "J'avais mangé une soupe l'avant-veille", "J'avais mangé une soupe 2 jours avant", "J'avais mangé de la soupe deux jours avant", "J'avais mangé de la soupe deux jours plus tôt", "J'avais mangé de la soupe deux jours auparavant"]},
  "Il avait pris le métro la veille": {en: ["He had taken the metro the day before", "He'd taken the subway the day before", "He had taken the subway the previous day"], fr: ["Il avait pris le métro le jour d'avant", "Il avait pris le métro le jour précédent"]},
  "Elle était arrivée à l'heure": {en: ["She'd arrived on time", "She had gotten there on time"]},
  "J'avais mal dormi toute la semaine précédente": {en: ["I'd slept badly the whole week before", "I had slept badly the whole previous week", "I had slept badly all the previous week", "I had slept poorly the whole week before", "I had slept badly the entire week before", "I hadn't slept well the whole week before"], fr: ["J'avais mal dormi toute la semaine d'avant", "J'avais mal dormi pendant toute la semaine précédente", "J'avais mal dormi pendant toute la semaine d'avant"]},
  "On les avait vus au supermarché": {en: ["We'd seen them at the supermarket", "We had seen them at the grocery store"], fr: ["On les avait vues au supermarché", "Nous les avions vus au supermarché", "Nous les avions vues au supermarché"]},
  "Il avait plu toute la journée": {en: ["It had rained the whole day", "It'd rained all day", "It had been raining all day", "It had rained all day long"]},
  "Le bébé s'était réveillé deux heures avant": {en: ["The baby had woken up two hours earlier", "The baby had woken two hours before", "The baby had woken up 2 hours before", "The baby had woken up two hours beforehand"], fr: ["Le bébé s'était réveillé deux heures plus tôt", "Le bébé s'était réveillé deux heures auparavant", "Le bébé s'était réveillé 2 heures avant"]},
  "Ils avaient fait construire leur maison l'année précédente": {en: ["They had had their house built the previous year", "They'd had their house built the year before"], fr: ["Ils avaient fait construire leur maison l'année d'avant", "Ils avaient fait construire leur maison un an auparavant", "Ils avaient fait construire leur maison un an plus tôt", "Ils avaient fait construire leur maison un an avant", "Elles avaient fait construire leur maison l'année précédente", "Elles avaient fait construire leur maison l'année d'avant"]},
  "Je les avais achetées au marché": {en: ["I'd bought them at the market", "I had bought them at the farmers market"]},
  "Je l'avais reçue le matin même": {en: ["I had gotten it that same morning", "I had received it that very morning", "I'd received it that same morning", "I had got it that same morning", "I had received it the same morning"], fr: ["Je l'avais reçue ce matin-là", "Je l'avais reçue le même matin"]},
  "Ils l'avaient déjà vu": {en: ["They'd already seen it", "They had seen it already"], fr: ["Elles l'avaient déjà vu"]},
  "Je leur avais répondu": {en: ["I had replied to them", "I'd answered them", "I'd replied to them", "I had written back to them", "I had answered them back"]},
  "Je n'étais pas parti à l'heure": {en: ["I had not left on time"], fr: ["Je n'étais pas partie à l'heure"]},
  "Nous n'avions pas tout bu": {en: ["We had not drunk everything", "We hadn't drunk it all", "We hadn't drunk all of it", "We hadn't had everything to drink"], fr: ["On n'avait pas tout bu"]},
  "Je n'en avais pas acheté au marché": {en: ["I had not bought any at the market", "I hadn't bought any at the farmers market"]},
  "Je ne m'étais pas endormi sur le canapé": {en: ["I had not fallen asleep on the couch", "I hadn't fallen asleep on the sofa"], fr: ["Je ne m'étais pas endormie sur le canapé", "Je ne m'étais pas endormi sur le sofa", "Je ne m'étais pas endormie sur le sofa"]},
  "J'ai pensé qu'il avait eu un problème": {en: ["I thought that he had had a problem", "I thought he'd had a problem", "I thought that he'd had a problem", "I thought he had had an issue"], fr: ["Je pensais qu'il avait eu un problème", "J'ai pensé qu'il avait eu un souci", "Je pensais qu'il avait eu un souci"]},
  "Il m'a expliqué qu'il n'avait pas pu faire l'exercice": {en: ["He explained to me that he had not been able to do the exercise", "He explained to me he hadn't been able to do the exercise", "He explained that he hadn't been able to do the exercise", "He explained to me that he had been unable to do the exercise"]},
  "Je lui ai dit qu'on était partis la veille": {en: ["I told her we had left the day before", "I told him that we had left the day before", "I told her that we had left the day before", "I told him we'd left the day before", "I told her we'd left the day before", "I told him we had left the previous day"], fr: ["Je lui ai dit qu'on était parties la veille", "Je lui ai dit que nous étions partis la veille", "Je lui ai dit que nous étions parties la veille", "Je lui ai dit qu'on était partis le jour d'avant", "Je lui ai dit que nous étions partis le jour d'avant"]},
  "Mes amis ne savaient pas que j'avais déménagé l'année précédente": {en: ["My friends didn't know that I had moved the year before", "My friends didn't know I'd moved the year before", "My friends didn't know I had moved the previous year", "My friends did not know I had moved the year before", "My friends didn't know that I'd moved the year before"], fr: ["Mes amis ne savaient pas que j'avais déménagé l'année d'avant", "Mes amis ne savaient pas que j'avais déménagé un an avant", "Mes amis ne savaient pas que j'avais déménagé un an plus tôt", "Mes amis ne savaient pas que j'avais déménagé un an auparavant", "Mes amies ne savaient pas que j'avais déménagé l'année précédente"]},
  "Si j'avais pu venir, tu aurais été content": {en: ["If I could have come, you would have been happy", "If I had been able to come, you'd have been happy", "If I'd been able to come, you would have been happy", "If I'd been able to come, you'd have been happy", "If I had been able to come, you would have been pleased", "If I had been able to come, you would've been happy"], fr: ["Si j'avais pu venir, tu aurais été contente", "Si j'avais pu venir, vous auriez été content", "Si j'avais pu venir, vous auriez été contente", "Si j'avais pu venir, vous auriez été contents", "Si j'avais pu venir, vous auriez été contentes", "Si j'avais pu venir, tu aurais été heureux", "Si j'avais pu venir, tu aurais été heureuse"]},
  "Si tu m'avais dit ça, je serais parti plus tôt": {en: ["If you'd told me that, I would have left earlier", "If you had told me that, I'd have left earlier", "If you'd told me that, I'd have left earlier", "If you had told me that, I would've left earlier", "If you had told me that, I would have left sooner"], fr: ["Si tu m'avais dit ça, je serais partie plus tôt", "Si tu m'avais dit cela, je serais parti plus tôt", "Si tu m'avais dit cela, je serais partie plus tôt", "Si vous m'aviez dit ça, je serais parti plus tôt", "Si vous m'aviez dit ça, je serais partie plus tôt"]},
  "S'il n'avait pas plu, on serait sortis": {en: ["If it had not rained, we would have gone out", "If it hadn't rained, we'd have gone out", "If it hadn't rained, we would've gone out"], fr: ["S'il n'avait pas plu, on serait sorties", "S'il n'avait pas plu, nous serions sortis", "S'il n'avait pas plu, nous serions sorties"]},
  "Ça faisait longtemps que je ne l'avais pas vue": {en: ["It had been a long time since I had seen her", "I hadn't seen her in a long time", "I hadn't seen her for a long time", "I had not seen her in a long time", "It had been ages since I'd seen her"], fr: ["Cela faisait longtemps que je ne l'avais pas vue", "Je ne l'avais pas vue depuis longtemps"]},
  "Ça faisait longtemps qu'elle n'y était pas allée": {en: ["It had been a long time since she had been there", "It had been a long time since she'd gone there", "She hadn't been there in a long time", "She hadn't been there for a long time", "She had not been there in a long time"], fr: ["Cela faisait longtemps qu'elle n'y était pas allée", "Elle n'y était pas allée depuis longtemps"]},
  "Ça faisait longtemps que je ne leur avais pas parlé": {en: ["It had been a long time since I had talked to them", "It had been a long time since I'd spoken to them", "It had been a long time since I had spoken to them", "I hadn't talked to them in a long time", "I hadn't spoken to them in a long time", "I hadn't talked to them for a long time"], fr: ["Cela faisait longtemps que je ne leur avais pas parlé", "Je ne leur avais pas parlé depuis longtemps"]},
  "Ça faisait 20 ans que je n'avais pas fait de vélo": {en: ["It had been twenty years since I'd ridden a bike", "I hadn't ridden a bike in 20 years", "It had been 20 years since I had ridden a bike", "It had been 20 years since I'd been on a bike", "I hadn't ridden a bike in twenty years", "It had been 20 years since I'd ridden a bicycle"], fr: ["Ça faisait vingt ans que je n'avais pas fait de vélo", "Cela faisait 20 ans que je n'avais pas fait de vélo", "Cela faisait vingt ans que je n'avais pas fait de vélo", "Je n'avais pas fait de vélo depuis 20 ans", "Je n'avais pas fait de vélo depuis vingt ans"]},
  "J'étais parti trois minutes avant": {en: ["I had left 3 minutes before", "I had left three minutes earlier", "I had left 3 minutes earlier", "I'd left three minutes before", "I'd left three minutes earlier"], fr: ["J'étais partie trois minutes avant", "J'étais parti trois minutes plus tôt", "J'étais partie trois minutes plus tôt", "J'étais parti 3 minutes avant", "J'étais partie 3 minutes avant", "J'étais parti trois minutes auparavant", "J'étais partie trois minutes auparavant"]},
  "Je n'avais pas eu le temps": {en: ["I had not had the time", "I hadn't had time", "I had not had time"]},
  "Il n'était pas encore arrivé quand je suis parti": {en: ["He had not arrived yet when I left", "He hadn't yet arrived when I left", "He had not yet arrived when I left", "He still hadn't arrived when I left"], fr: ["Il n'était pas encore arrivé quand je suis partie", "Il n'était pas encore arrivé lorsque je suis parti", "Il n'était pas encore arrivé lorsque je suis partie"]},
  "Ils s'étaient vus avant": {en: ["They'd seen each other before"], fr: ["Elles s'étaient vues avant", "Ils s'étaient vus auparavant", "Elles s'étaient vues auparavant", "Ils s'étaient déjà vus", "Elles s'étaient déjà vues"]},
  "Je n'avais jamais vu la neige avant d'aller à Chamonix": {en: ["I had never seen snow before going to Chamonix", "I'd never seen snow before I went to Chamonix", "I'd never seen snow before going to Chamonix"], fr: ["Je n'avais jamais vu de neige avant d'aller à Chamonix"]},
  "Ils n'avaient pas beaucoup dormi la veille": {en: ["They hadn't slept a lot the night before", "They had not slept much the night before", "They had not slept a lot the night before", "They hadn't slept much the previous night", "They hadn't slept much the day before"], fr: ["Elles n'avaient pas beaucoup dormi la veille", "Ils n'avaient pas beaucoup dormi la nuit d'avant", "Ils n'avaient pas beaucoup dormi la nuit précédente", "Elles n'avaient pas beaucoup dormi la nuit d'avant", "Elles n'avaient pas beaucoup dormi la nuit précédente"]},
  "Il m'a dit qu'il avait eu le temps": {en: ["He told me he had had the time", "He told me that he had had time"]},
  "Il m'a dit qu'il avait le temps": {en: ["He told me he had the time", "He told me that he had time"]},
  "J'en avais acheté au supermarché": {en: ["I had bought some at the grocery store", "I'd bought some at the supermarket"]},
};

export const CARDS = [
  // ── Her time words
  ["la veille", "the day before / the night before / the previous day", "V", "words"],
  ["l'année précédente", "the previous year / the year before", "V", "words"],
  ["à ce moment-là", "at that moment / at that time / at the time / then", "V", "words"],

  // ── The forms (her ex. 1)
  ["faire (plus-que-parfait) → je", "j'avais fait", "G", "forms"],
  ["être (plus-que-parfait) → il", "il avait été", "G", "forms"],
  ["aller (plus-que-parfait) → ils", "ils étaient allés", "G", "forms"],
  ["prendre (plus-que-parfait) → nous", "nous avions pris", "G", "forms"],
  ["sortir (plus-que-parfait) → nous", "nous étions sortis / nous étions sorties", "G", "forms"],
  ["entendre (plus-que-parfait) → tu", "tu avais entendu", "G", "forms"],
  ["pouvoir (plus-que-parfait) → vous", "vous aviez pu", "G", "forms"],
  ["venir (plus-que-parfait) → je", "j'étais venu / j'étais venue", "G", "forms"],
  ["ouvrir (plus-que-parfait) → je", "j'avais ouvert", "G", "forms"],
  ["mourir (plus-que-parfait) → il", "il était mort", "G", "forms"],

  // ── The time words change in the past (her ex. 2)
  ["J'avais mangé une soupe deux jours avant", "I had eaten soup two days before", "E", "beforephrases"],
  ["Il avait pris le métro la veille", "He had taken the subway the day before", "E", "beforephrases"],
  ["Elle était arrivée à l'heure", "She had arrived on time", "E", "beforephrases"],
  ["J'avais mal dormi toute la semaine précédente", "I had slept badly the whole week before", "E", "beforephrases"],
  ["On les avait vus au supermarché", "We had seen them at the supermarket", "E", "beforephrases"],
  ["Il avait plu toute la journée", "It had rained all day", "E", "beforephrases"],
  ["Le bébé s'était réveillé deux heures avant", "The baby had woken up two hours before", "E", "beforephrases"],
  ["Ils avaient fait construire leur maison l'année précédente", "They had had their house built the year before", "E", "beforephrases"],

  // ── A pronoun before the verb, and the participle (her ex. 4 and 5)
  ["Je les avais achetées au marché", "I had bought them at the market (the flowers)", "E", "pronounphrases"],
  ["Je l'avais reçue le matin même", "I had received it that same morning (the letter)", "E", "pronounphrases"],
  ["Ils l'avaient déjà vu", "They had already seen it (the movie)", "E", "pronounphrases"],
  ["Je leur avais répondu", "I had answered them", "E", "pronounphrases"],
  ["Je n'étais pas parti à l'heure", "I hadn't left on time", "E", "notphrases"],
  ["Nous n'avions pas tout bu", "We hadn't drunk everything", "E", "notphrases"],
  ["Je n'en avais pas acheté au marché", "I hadn't bought any at the market", "E", "notphrases"],
  ["Je ne m'étais pas endormi sur le canapé", "I hadn't fallen asleep on the couch", "E", "notphrases"],

  // ── After a verb in the past (her lesson, 3A)
  ["J'ai pensé qu'il avait eu un problème", "I thought he had had a problem", "E", "saidphrases"],
  ["Il m'a expliqué qu'il n'avait pas pu faire l'exercice", "He explained to me that he hadn't been able to do the exercise", "E", "saidphrases"],
  ["Je lui ai dit qu'on était partis la veille", "I told him we had left the day before", "E", "saidphrases"],
  ["Mes amis ne savaient pas que j'avais déménagé l'année précédente", "My friends didn't know I had moved the year before", "E", "saidphrases"],

  // ── After si (her lesson, 3B)
  ["Si j'avais pu venir, tu aurais été content", "If I had been able to come, you would have been happy", "E", "ifphrases"],
  ["Si tu m'avais dit ça, je serais parti plus tôt", "If you had told me that, I would have left earlier", "E", "ifphrases"],
  ["S'il n'avait pas plu, on serait sortis", "If it hadn't rained, we would have gone out", "E", "ifphrases"],

  // ── Ça faisait longtemps que (her lesson, 3C)
  ["Ça faisait longtemps que je ne l'avais pas vue", "It had been a long time since I'd seen her", "E", "longtimephrases"],
  ["Ça faisait longtemps qu'elle n'y était pas allée", "It had been a long time since she'd been there", "E", "longtimephrases"],
  ["Ça faisait longtemps que je ne leur avais pas parlé", "It had been a long time since I'd talked to them", "E", "longtimephrases"],
  ["Ça faisait 20 ans que je n'avais pas fait de vélo", "It had been 20 years since I'd ridden a bike", "E", "longtimephrases"],

  // ── Her sentences to translate (ex. 6 and 7), both ways round
  ["J'étais parti trois minutes avant", "I had left three minutes before", "E", "sentences", null, "I had left three minutes before / I had left 3 minutes before / I had left three minutes earlier / I had left 3 minutes earlier / I'd left three minutes before / I'd left three minutes earlier (said by a man)"],
  ["Je n'avais pas eu le temps", "I hadn't had the time", "E", "sentences", null, "I hadn't had the time / I had not had the time / I hadn't had time / I had not had time"],
  ["Il n'était pas encore arrivé quand je suis parti", "He hadn't arrived yet when I left", "E", "sentences", null, "He hadn't arrived yet when I left / He had not arrived yet when I left / He hadn't yet arrived when I left / He had not yet arrived when I left / He still hadn't arrived when I left (said by a man)"],
  ["Ils s'étaient vus avant", "They had seen each other before", "E", "sentences", null, "They had seen each other before / They'd seen each other before (ils)"],
  ["Je n'avais jamais vu la neige avant d'aller à Chamonix", "I had never seen snow before I went to Chamonix", "E", "sentences", null, "I had never seen snow before I went to Chamonix / I had never seen snow before going to Chamonix / I'd never seen snow before I went to Chamonix / I'd never seen snow before going to Chamonix (with avant de)"],
  ["Ils n'avaient pas beaucoup dormi la veille", "They hadn't slept much the night before", "E", "sentences", null, "They hadn't slept a lot the night before / They hadn't slept much the night before / They had not slept much the night before / They had not slept a lot the night before / They hadn't slept much the previous night / They hadn't slept much the day before (ils)"],
  ["Il m'a dit qu'il avait eu le temps", "He told me he had had time", "E", "sentences", null, "He told me he had had time / He told me he had had the time / He told me that he had had time"],
  ["Il m'a dit qu'il avait le temps", "He told me he had time", "E", "sentences", null, "He told me he had time / He told me he had the time / He told me that he had time"],
  ["J'en avais acheté au supermarché", "I had bought some at the supermarket", "E", "sentences", null, "I had bought some at the supermarket / I'd bought some at the supermarket"],
];

export const NOTES = [
  {
    tab: "Use",
    h: "1 · What the plus-que-parfait is for",
    blocks: [
      { t: "lead", v: "The plus-que-parfait says what had already happened before something else in the past: *j'avais lu le livre*, \"I had read the book\"." },
      { t: "note", v: "It is the English \"had done\": *j'avais lu le livre donc je connaissais déjà l'histoire quand j'ai vu le film*, \"I had read the book, so I already knew the story when I saw the film\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["J'ai vu ton message mais j'étais parti", "I saw your message but I had left"],
        ["Je suis arrivé le 12. Mon ami était arrivé la veille", "I arrived on the 12th. My friend had arrived the day before"],
      ]},
      { t: "note", v: "*Il m'a proposé d'aller au restaurant mais j'ai dit non car j'avais déjà mangé*, \"he suggested going to a restaurant but I said no because I had already eaten\"." },
      { t: "note", v: "*Je suis allé le voir chez lui mais il était sorti 10 minutes avant*, \"I went to see him at his place but he had gone out 10 minutes before\"." },
    ],
  },
  {
    tab: "Forms",
    h: "2 · How to make it",
    blocks: [
      { t: "lead", v: "Take the passé composé and put avoir or être in the imperfect: *j'ai regardé → j'avais regardé*, \"I had watched\"." },
      { t: "table", caption: "With avoir and with être",
        cols: ["regarder", "aller"],
        rows: [
          ["j'avais regardé", "j'étais allé(e)"],
          ["tu avais regardé", "tu étais allé(e)"],
          ["il, elle, on avait regardé", "il était allé, elle était allée"],
          ["nous avions regardé", "nous étions allé(e)s"],
          ["vous aviez regardé", "vous étiez allé(e)(s)"],
          ["ils, elles avaient regardé", "ils étaient allés, elles étaient allées"],
        ] },
      { t: "note", v: "Ne … pas goes around avoir or être: *on n'avait pas encore compris*, \"we hadn't understood yet\". A pronoun goes in front of them: *on les avait vus la veille*, \"we had seen them the day before\"." },
      { t: "sub", v: "Verbs with être" },
      { t: "note", v: "Verbs of coming and going, such as aller, venir, partir, sortir and arriver, and mourir, and every verb with se, take être, and the participle takes -e for a woman and -s for several people: *ma mère était arrivée deux jours avant*, \"my mother had arrived two days before\"; *on s'était vus*, \"we had seen each other\"." },
      { t: "sub", v: "Irregular participles" },
      { t: "pairs", head: ["Verb", "English"], v: [
        ["faire → fait", "to do → done"],
        ["être → été", "to be → been"],
        ["prendre → pris", "to take → taken"],
        ["pouvoir → pu", "to be able to → been able to"],
        ["ouvrir → ouvert", "to open → opened"],
        ["mourir → mort", "to die → died"],
        ["venir → venu", "to come → come"],
      ]},
      { t: "sub", v: "Le, la, les before the verb" },
      { t: "note", v: "With avoir, le, la, l' or les before the verb gives the participle the -e or -s of what it stands for: *les fleurs → je les avais achetées*, \"I had bought them\". En and leur don't: *je n'en avais pas acheté*, \"I hadn't bought any\"." },
      { t: "sub", v: "Time words" },
      { t: "note", v: "Told from the past, hier becomes la veille, dernier becomes précédent and il y a becomes avant: *il a pris le métro hier → il avait pris le métro la veille*, \"he had taken the metro the day before\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["la veille", "the day before"],
        ["la semaine précédente, l'année précédente", "the previous week, the previous year"],
        ["deux jours avant", "two days before"],
        ["à ce moment-là", "at that moment"],
        ["à cette époque-là", "at that time"],
      ]},
    ],
  },
  {
    tab: "After que",
    h: "3 · After a verb in the past",
    blocks: [
      { t: "lead", v: "After a verb in the past such as il m'a dit que, something that happened before it goes in the plus-que-parfait: *il m'a dit qu'il avait eu le temps*, \"he told me he had had time\"." },
      { t: "note", v: "With the imperfect it means something else: *il m'a dit qu'il avait le temps*, \"he told me he had time\", then, as he spoke." },
      { t: "pairs", head: ["French", "English"], v: [
        ["J'ai pensé qu'il avait eu un problème", "I thought he had had a problem"],
        ["Il m'a expliqué qu'il n'avait pas pu faire l'exercice", "He explained that he hadn't been able to do the exercise"],
        ["Je lui ai dit qu'on était partis la veille", "I told him we had left the day before"],
      ]},
      { t: "note", v: "*Mes amis ne savaient pas que j'avais déménagé l'année précédente*, \"my friends didn't know I had moved the year before\"." },
    ],
  },
  {
    tab: "If",
    h: "4 · If it had happened",
    blocks: [
      { t: "lead", v: "For something that didn't happen, put si and the plus-que-parfait, then what would have happened, with aurais or serais and the participle: *si j'avais pu venir, tu aurais été content*, \"if I had been able to come, you would have been happy\"." },
      { t: "pairs", head: ["French", "English"], v: [
        ["Si tu m'avais dit ça, je serais parti plus tôt", "If you had told me that, I would have left earlier"],
        ["S'il n'avait pas plu, on serait sortis", "If it hadn't rained, we would have gone out"],
      ]},
    ],
  },
  {
    tab: "Ça faisait",
    h: "5 · Ça faisait longtemps que",
    blocks: [
      { t: "lead", v: "When you have just done something for the first time in a long while, say ça faisait longtemps que and the plus-que-parfait with ne … pas: *ça faisait longtemps que je ne l'avais pas vue*, \"I hadn't seen her in a long time\"." },
      { t: "note", v: "*J'ai eu mes parents au téléphone. Ça faisait longtemps que je ne leur avais pas parlé*, \"I spoke to my parents on the phone. I hadn't talked to them in a long time\"." },
      { t: "note", v: "*Morgane est allée à Brest. Ça faisait longtemps qu'elle n'y était pas allée*, \"Morgane went to Brest. She hadn't been there in a long time\"." },
      { t: "note", v: "Any length of time can take the place of longtemps: *ça faisait 20 ans que je n'avais pas fait de vélo*, \"I hadn't ridden a bike in 20 years\"." },
    ],
  },
];

export const LESSON = {
  id: "plusqueparfait",
  title: "Le plus-que-parfait",
  subtitle: "What had already happened: the plus-que-parfait, after si, and ça faisait longtemps que",
  source: "LFL METHOD by Laura Caufour",
  cards: CARDS,
  notes: NOTES,
  alsoRight: ALSO_RIGHT,
  exactPronouns: true,
  // The order a student meets NEW cards in (reviews are FSRS's), as her
  // lesson runs: the words and forms, then the sentences for her exercises
  // on them, then each of her three uses, then her sentences to translate.
  // The drills' line above the card comes from their shape ("Pluperfect
  // (plus-que-parfait), with je"); no other card needs one.
  teachingOrder: [
    "words", "forms", "beforephrases", "pronounphrases", "notphrases",
    "saidphrases", "ifphrases", "longtimephrases", "sentences",
  ],
};

export default LESSON;
