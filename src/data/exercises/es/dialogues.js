// The Dialogues module's texts (Spanish, test app; owner, 2026-11-07): each
// lesson's text, sentence by sentence, the English from its sheet's Traducción
// page (dialogueTexts.js). Lesson 8's time-and-date sheet shares Lesson 8's.
//
// Each text is in the shape of an exercise sheet with one exercise, whose
// items are its sentences, so the answer key, Claude's marking and the hints
// work on it as they do on an exercise (src/lib/exerciseMarking.js). Its answer
// is the text's own Spanish; Claude accepts any other correct Spanish.
//
// `id` is what its answers are kept under, `lesson` the lesson it belongs to.

import { TITLES } from "./titles.js";
import { plain } from "../../../lib/exerciseMarking.js";
import { DIALOGUE_TEXTS } from "./dialogueTexts.js";
import { DIALOGUE_PREFIX } from "../../../lib/dialogueRounds.js";

// Other answers the key takes for a sentence, by the text's own Spanish with
// its capitals and punctuation set aside ("¡Ya veo!" is "Ya veo."). Claude
// accepts any other correct Spanish; these are the ones the owner has settled
// (2026-11-07, of "veo" for "I see.": "this should be correct").
const ALSO = { "ya veo": ["Veo."] };

// Where the English opens with "okay", any Spanish word for it is right, with
// or without "ah" (owner, 2026-12-12, "bueno" for "Ah, okay." having been
// marked wrong: "the two should be interchangeable"). Only there: "bueno" also
// opens a sentence as "well", which "ok" doesn't say.
const OKAY_EN = /^(?:(?:ah|oh),?\s+)?ok(?:ay)?\b/i;
const OKAY_ES = /^(?:ah,?\s+)?(?:bueno|ok|muy bien)(?=[.,!])/i;
const OKAYS = ["Ok", "Okay", "Okey", "Bueno", "Está bien"].flatMap((w) => [w, `Ah, ${w.toLowerCase()}`]);
const okayAnswers = (en, es) => (OKAY_EN.test(en) && OKAY_ES.test(es)
  ? OKAYS.map((w) => es.replace(OKAY_ES, w)).filter((a) => plain(a) !== plain(es)) : []);

// Sentences asked together with the one after them, by lesson and place (from
// 1): too little to be a line of its own (owner, 2026-12-12, of Lesson 4's
// "Ah, okay.": "this part of the dialogue shouldn't be its own line"). Answers
// are kept under a sentence's place, so the joined one keeps its place in
// `items`, marked `joined`, and is asked nowhere; the pair is asked under the
// second one's place, and no other answer moves. `also` are other answers the
// key takes for the pair, the second sentence alone among them: it is what an
// answer kept there before the two were joined says.
const JOINED = {
  leccion4: { 4: { also: ["¿Dónde viven tus papás?"] } },
};

const INSTRUCTION = "Traduce esta frase del diálogo de la lección al español.";
const ENGLISH = "Translate this sentence of the lesson's dialogue into Spanish. Any correct, natural Spanish that says the same thing is right, even if it isn't the dialogue's own wording.";

export const DIALOGUES = Object.keys(TITLES).filter((id) => DIALOGUE_TEXTS[id]).map((id) => {
  const text = DIALOGUE_TEXTS[id];
  const items = [];
  const lines = text.lines.map((line) => ({
    ...line,
    sentences: line.sentences.flatMap((s, i) => {
      const place = items.length + 1;
      const who = line.who ? { who: line.who } : null;
      if (JOINED[id]?.[place]) {
        items.push({ prompt: s.en, answer: s.es, ...who, joined: true });
        return [];
      }
      const before = JOINED[id]?.[place - 1];
      const first = before ? line.sentences[i - 1] : null;
      const both = first ? { en: `${first.en} ${s.en}`, es: `${first.es} ${s.es}` } : s;
      const also = [...(before?.also || ALSO[plain(s.es)] || []), ...okayAnswers(both.en, both.es)];
      items.push({ prompt: both.en, answer: both.es, ...(also.length ? { also } : null), ...who });
      return [{ ...both, index: items.length - 1 }];
    }),
  }));
  return {
    id: `${DIALOGUE_PREFIX}${id}`,
    lesson: id,
    textOf: id,
    title: TITLES[id],
    ...(text.title ? { heading: text.title, headingEs: text.titleEs } : null),
    lines,
    items,
    exercises: [{ n: 1, number: 1, title: "Diálogo", instruction: INSTRUCTION, english: ENGLISH, items }],
  };
});

// By the id its answers are kept under, for findItem.
export const DIALOGUES_BY_ID = Object.fromEntries(DIALOGUES.map((d) => [d.id, d]));
// By its lesson, for the page.
export const DIALOGUE_OF = Object.fromEntries(DIALOGUES.map((d) => [d.lesson, d]));

export default DIALOGUES;
