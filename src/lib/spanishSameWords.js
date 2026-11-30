// Spanish words that answer for each other when Spanish is typed on a card
// or in a lesson's test (markTypedAnswer in src/FlashcardApp.jsx).
//
// "American": the lessons teach estadounidense, the RAE's recommended word
// for someone from the United States, and Laura's class notes use americano
// ("Tú eres americano", "¿Vos sos americano?"), which is what most people
// say. A card asking for either takes both (owner, 2026-11-29: "any card that
// asks for american should accept either spanish translation"). Each side is
// a list: estadounidense has one form for a man or a woman, so a card
// answered "estadounidense" takes americano and americana alike.
//
// "Car": a card from Laura's notes answers "un auto", and the lessons use
// carro ("en carro"); both are said across Latin America. The owner typed
// "un carro" on the "un auto" card and had to accept it by hand (2026-11-30),
// so either word now answers for the other.
const SAME_WORDS = [
  [["estadounidense"], ["americano", "americana"]],
  [["estadounidenses"], ["americanos", "americanas"]],
  [["auto"], ["carro"]],
  [["autos"], ["carros"]],
];

const LETTER = "a-záéíóúüñ";

// Every answer written with the other word of a pair in place of one it
// has: "Tú eres americano" gives "Tú eres estadounidense", and
// "estadounidense" gives "americano" and "americana". `answers` is a list
// of answer strings, each possibly several answers split by "/".
export function withSameWords(answers) {
  const out = [];
  for (const text of answers) {
    if (!text) continue;
    for (const [a, b] of SAME_WORDS) {
      for (const [from, to] of [[a, b], [b, a]]) {
        for (const word of from) {
          const pattern = `(^|[^${LETTER}])${word}(?![${LETTER}])`;
          if (!new RegExp(pattern, "i").test(text)) continue;
          for (const other of to) out.push(text.replace(new RegExp(pattern, "gi"), (_, before) => before + other));
        }
      }
    }
  }
  return out;
}
