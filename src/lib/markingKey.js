// The Exercises module's marking against the answer key (Spanish, test app,
// owner 2026-10-24: "create a new module only in the spanish module for
// quizzing me on the exercises you put together for each lesson").
//
// Every item of a lesson's exercise sheet is in src/data/exercises/es/, with
// the answers a Mexican Spanish teacher would accept (the sheets have no key
// of their own). An answer is marked here first, the same way on the page
// and on the server:
//
//   right    it is one of the key's answers, capitals, punctuation, ¿ ¡ and
//            spaces aside, and accents too but for those that count
//            (owner, 2026-10-26; src/lib/spanishAccents.js): "Hoy don Rafael
//            esta de mal humor", "estan", "manana" are right
//   almost   it is one of them with only small slips, however many (owner,
//            2026-11-07): a word that isn't a verb off by one letter
//            ("quando" for "cuando"), one word written as two or two as one
//            ("por que" for "porque").
//            Almost counts as right in every figure: countsAsRight, below
//   wrong    it is one of them but for another real form of a verb, even one
//            letter off, or an accent that makes one (owner, 2026-11-16, of
//            "pones" for "pone": "you have to be able to discern a
//            misspelling from an inaccurate verb form"): "pones" for "pone",
//            "trabajo" for "trabajé", "se vistan" for "se visten", "llego"
//            for "llegó" (src/data/lessons/es/verbForms.js). Or for an
//            article or demonstrative of another gender, number or distance
//            (owner, 2026-11-28, of "la mapa, una mapa": "it's masculine and
//            i said feminine. that's always wrong across the board for all
//            answers"; of "estos" for "esos": "a single mispelling in these
//            contexts means a completely wrong error"): "la mapa", "las
//            problemas", "este días", "estos" for "esos" (cerca de ti). A
//            word off only by a final s, one thing or several ("nuevo" for
//            "nuevos"), goes to Claude, which can tell a slip from a word
//            that doesn't agree. So does a letter off that makes another word
//            of the course ("buen" for "bien", "pero" for "perro"), which may
//            be the wrong word (src/data/lessons/es/nearWords.js, which
//            exerciseMarking.js adds: the lists are large, and only the pages
//            that mark exercises need them)
//   null     the key doesn't have it: Claude decides (api/_lib/exercises.js),
//            so a right answer the key doesn't list is still right. So does
//            a verb off by one letter that makes no real form: a typo
//            ("caminaro") is Almost, a made-up form ("fuemos") Wrong
//
// A true-or-false item pressed the wrong way is wrong without asking anyone.
// A free-writing item ("Escribir una frase con…") has no key to match but its
// one example: it goes to Claude unless it is that example word for word (or
// the same but for punctuation, capitals and accents that change no tense).
//
// Pure, plain JS: the page imports it, and so do the server and the tests.

import { accentSlip, OLD_ACCENTS } from "./spanishAccents.js";
import { VERB_FORMS } from "../data/lessons/es/verbForms.js";

// What a key comparison ignores: capitals, punctuation (¿ and ¡ included),
// quotation marks and extra spaces. Apostrophes are made one kind.
//
// But for one comma: the one after a "No" that starts a sentence. "No,
// tengo tiempo" ("No, I have time") is not "No tengo tiempo", and "No, no
// tengo tiempo" is the answer to "¿Tienes tiempo? No, …" (found by the
// check of Lesson 7's key, 2026-10-24).
export function plain(s) {
  return String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/(^|[.!?¿¡]\s*)no\s*,/g, "$1no§ ")
    .replace(/[’‘ʼ`]/g, "'")
    // a.m. and p.m. in any spelling are one word, am or pm: "2:39 pm" is
    // "2:39 p.m." (code check 2026-11-07, no. 41).
    .replace(/(^|[^\p{L}])([ap])\.\s?m\.?(?!\p{L})/gu, "$1$2m")
    .replace(/[¿¡?!.,;:"“”«»()\[\]…–—\-/|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w) => OLD_ACCENTS.get(w) || w)
    .join(" ");
}

// The same, accents and the tilde of ñ set aside too.
export function bare(s) {
  return plain(s).normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
}

// The kind of an item: "gaps" (typed into the sentence's blanks), "truth"
// (Verdadero or Falso, then a sentence), "open" (free writing) or "answer"
// (one box).
// Whether an exercise is about the lesson's text, so that its text goes to
// Claude's marking AND to the tutor by one test: the sheet's title or
// instruction names the text, or an item is true-or-false or free writing.
// (Marking and the tutor used to use two tests and agreed on only 7 of 14.)
export function aboutTheText(exercise) {
  if (/comprensi|compréhension|comprehension|diálogo|dialogo|dialogue|texto|texte|lección|leccion|leçon|lecon/i.test(`${exercise?.title} ${exercise?.instruction}`)) return true;
  return (exercise?.items || []).some((it) => {
    const k = kindOf(it);
    return k === "truth" || k === "open";
  });
}

// The lesson's text as lines, one way for both.
export function lessonTextOf(lines) {
  return (Array.isArray(lines) ? lines : [])
    .map((l) => l.title ? `# ${l.title}` : l.scene ? `(${l.scene})` : l.question ? `– ${l.question}` : l.who ? `${l.who}: ${l.text}` : l.text)
    .filter(Boolean)
    .join("\n");
}

export function kindOf(item) {
  if (Array.isArray(item?.gaps)) return "gaps";
  if (typeof item?.truth === "boolean") return "truth";
  if (item?.open === true) return "open";
  return "answer";
}

// The key's right answers for one box.
export const answersOf = (item) => [item?.answer, ...(Array.isArray(item?.also) ? item.also : [])].filter((a) => typeof a === "string" && a.trim());

// ── The marking itself, for one language ───────────────────────────────
// Everything below that differs by language comes from `rules` (2026-11-25,
// French Exercises and Dialogues, owner: "extend the spanish dialogue and
// exercises modules to french"):
//   accentSlip(typed, right)  whether an accent slip on a word of the right
//                             answer makes the answer wrong
//   nearWords                 for each answer word, the course's other words
//                             one letter away, which only Claude can tell
//                             from a slip
//   verbForms                 for each answer word that is a verb form, the
//                             other forms of its verb one letter away
//   determiners               the articles and demonstratives, each with its
//                             kind (`set`: two of one set are one word in
//                             another gender, number or distance) and what
//                             it says: gender "m" or "f", number "s" or "p",
//                             and for a demonstrative how near (a Map)
//   determinerWhy(t, r, n)    why the article or demonstrative t is wrong
//                             where the key has r, before the word n
//   genderEnding(a, b)        whether two words differ only in an ending that
//                             says who is meant, which only Claude can judge
//   eitherGender              a noun either gender can be, so its article
//                             is Claude's to judge
//   truth                     { yes, no }: the words a true-or-false answer
//                             starts with
//   nothing                   what a dash alone in a blank stands for, or null
//   accentChanges             what an accent that counts changes, for "Why?"
//   formWhy(t, r), accentWhy(t, r)   optional: why another form of the verb,
//                             or an accent, is wrong, where the endings make
//                             it certain; null for the plain sentence
// The Spanish rules are below; src/lib/frenchMarking.js has the French ones.
export function makeMarking(rules) {
  // The words of a typed text off only in an accent that counts, as [typed,
  // right] pairs, against a right answer it matches accents aside. Both are
  // plain(), and accents don't move words, so they line up word for word.
  function countingSlips(t, a) {
    const want = a.split(" ");
    return t.split(" ").map((w, i) => [w, want[i]]).filter(([w, r]) => w !== r && accentSlip(w, r));
  }

  // One wrong, missing, extra or swapped letter between two different words.
  function oneLetterOff(a, b) {
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    if (a === b || l.length - s.length > 1) return false;
    let i = 0;
    while (i < s.length && s[i] === l[i]) i++;
    if (s.length < l.length) return s.slice(i) === l.slice(i + 1);
    return s.slice(i + 1) === l.slice(i + 1) || (s[i] === l[i + 1] && s[i + 1] === l[i] && s.slice(i + 2) === l.slice(i + 2));
  }

  // The language's own word lists (its rules, below the factory).
  const { determiners: DETERMINERS, genderEnding, eitherGender: EITHER_GENDER, verbForms: VERB_FORMS, nearWords: NEAR_WORDS = {}, accentSlip } = rules;

  // What a typed word is against the key's word (both plain()): "slip", a word
  // that isn't a verb off by a letter (Almost); "agree", an article or
  // demonstrative of another gender, number or distance (Wrong: "la mapa",
  // "estos" for "esos"); "form", another real form of the key's verb, even one
  // letter off (Wrong: "pones" for "pone"); "verb", a verb off by a letter that
  // makes no real form, a typo ("caminaro") or a made-up form ("fuemos"), which
  // only Claude can tell apart; "near", close to the key's word but not for the
  // key to say; or null, another word. The wrong vowel in an infinitive's
  // ending ("tenir" for "tener") is a slip (owner, 2026-12-12).
  //
  // Near: a word of three letters off by a letter; a word off only by a final s
  // ("nuevo" for "nuevos"): it may
  // be one thing where the sentence says several, which only Claude can tell
  // from a slip. A final x is the same in French ("bateau" for "bateaux"). Nor
  // is a letter off that makes another word of the course ("buen" for "bien"):
  // it may be the wrong word. `after` is the key's next word, the noun an
  // article goes with.
  //
  // `either`: the item says "you" to one person without saying which you
  // (owner, 2026-11-26: "accept tú where the English doesn't say"), so the tú
  // form where the key has the usted form, or the other way round ("quieres"
  // for "quiere"), isn't for the key to call another form: Claude judges it.
  function slipKind(typed, want, after, either = false, words = null) {
    const [t, w] = [bare(typed), bare(want)];
    const [dt, dw] = [DETERMINERS.get(typed), DETERMINERS.get(want)];
    if (dt && dw && dt.set === dw.set) {
      // Only the gender differs, before a noun either gender can be ("una
      // turista"): it may be just as right, so Claude judges it.
      const onlyGender = dt.number === dw.number && dt.near === dw.near;
      return onlyGender && EITHER_GENDER.test(bare(after)) ? "near" : "agree";
    }
    const forms = Object.hasOwn(VERB_FORMS, w) ? VERB_FORMS[w] : null;
    if (forms?.includes(t)) return either && rules.youForms?.(t, w) ? "near" : "form";
    if (!forms && ["s", "x"].some((end) => t === w + end || w === t + end)) return "near";
    // The wrong vowel in an infinitive's ending. "teñir" is a word one letter
    // from "tener", but "tenir" typed for "tener" isn't it: here alone the ñ
    // must be typed for the word to be the other one.
    const ending = rules.infinitiveSlip?.(t, w);
    const list = Object.hasOwn(NEAR_WORDS, w) ? NEAR_WORDS[w] : words ? words(w) : null;
    const asTyped = /ñ/.test(typed) ? null : t;
    if (list?.some((n) => (ending && asTyped ? n === t : bare(n) === t))) return "near";
    if (!oneLetterOff(t, w)) return null;
    if (genderEnding(t, w)) return "near";
    if (Math.min(t.length, w.length) < 4) return Math.min(t.length, w.length) < 3 ? null : "near";
    if (words && !list) return "near";
    return forms && !ending ? "verb" : "slip";
  }

  // A typed text against one right answer (both plain()), word by word, or null
  // when anything else differs: a different word, or one left out or added.
  // What differs, each as the places of its words in the two ({ t: [..], a:
  // [..] }): `slips` (Almost), `forms` (another form of a verb, Wrong; `accent`
  // when an accent that changes the tense makes it, "llego" for "llegó"),
  // `agrees` (an article or demonstrative that doesn't agree, Wrong, with the
  // word it goes with as `after`) and `verbs` (Claude's to judge). `after` is
  // the word after the answer, for a blank: the sentence's next word.
  function slipsAgainst(typed, answer, either = false, after = "", words = null) {
    const [t, a] = [typed.split(" "), answer.split(" ")];
    const found = { slips: [], forms: [], agrees: [], verbs: [], near: [] };
    let i = 0, j = 0;
    while (i < t.length && j < a.length) {
      const [x, y] = [bare(t[i]), bare(a[j])];
      if (x === y) {
        if (t[i] !== a[j] && accentSlip(t[i], a[j])) found.forms.push({ t: [i], a: [j], accent: true });
        i++; j++;
        continue;
      }
      const next = a[j + 1] ?? after;
      const kind = slipKind(t[i], a[j], next, either, words);
      const split = i + 1 < t.length && x + bare(t[i + 1]) === y;
      const joined = j + 1 < a.length && x === y + bare(a[j + 1]);
      if (kind && !(kind === "near" && (split || joined))) {
        if (kind === "agree") found.agrees.push({ t: [i], a: [j], after: next || "" });
        else found[{ form: "forms", verb: "verbs", near: "near" }[kind] || "slips"].push({ t: [i], a: [j] });
        i++; j++;
      } else if (split) {
        found.slips.push({ t: [i, i + 1], a: [j] });
        i += 2; j++;
      } else if (joined) {
        found.slips.push({ t: [i], a: [j, j + 1] });
        i++; j += 2;
      } else {
        return null;
      }
    }
    return i === t.length && j === a.length ? found : null;
  }

  // One typed text against a list of right answers: { mark: "right" }, { mark:
  // "accents", answer } (only an accent that changes the tense is off: Wrong),
  // { mark: "slips", answer, slips } (Almost), { mark: "forms", answer, forms,
  // agrees, slips } (another form of a verb, or an article or demonstrative
  // that doesn't agree: Wrong), or null. The answer it comes closest to: one it
  // matches with only slips, else one that only Claude can judge (null), else
  // one it matches but for those. Free writing has only an example to go by, so
  // `slips` is off for it: "Mi hermano es alto" for an example "Mi hermana es
  // alta" is as good a sentence. `after`: the word after a blank.
  //
  // `tell`: say so ({ mark: "unsure", typo }) when an answer is close but only
  // Claude can judge it, instead of null, which then means none is close.
  // `typo`: all that keeps the key from saying Almost is a verb a letter off
  // that makes no real form. `words`, for a flashcard: words(w) is the list of
  // real words one letter from the bare word w, or null for a word no list
  // covers, whose slips are then Claude's to judge.
  function against(typed, answers, { slips = true, either = false, after = "", tell = false, words = null } = {}) {
    const t = plain(typed);
    if (!t) return null;
    if (answers.some((a) => plain(a) === t)) return { mark: "right" };
    const b = bare(typed);
    const near = answers.filter((a) => bare(a) === b);
    if (near.length) return near.some((a) => !countingSlips(t, plain(a)).length) ? { mark: "right" } : { mark: "accents", answer: near[0] };
    if (!slips) return null;
    let best = null, wrong = null, unsure = null;
    const misses = (f) => f.forms.length + f.agrees.length + f.slips.length;
    for (const answer of answers) {
      const found = slipsAgainst(t, plain(answer), either, plain(after), words);
      if (!found) continue;
      if (found.forms.length || found.agrees.length) {
        if (!wrong || misses(found) < misses(wrong)) wrong = { mark: "forms", answer, forms: found.forms, agrees: found.agrees, slips: found.slips };
      } else if (found.verbs.length || found.near.length) unsure = { mark: "unsure", answer, typo: !found.near.length };
      else if (!best || found.slips.length < best.slips.length) best = { mark: "slips", answer, slips: found.slips };
    }
    return best || (unsure ? (tell ? unsure : null) : wrong);
  }

  // A true-or-false answer's sentence, with or without the "Verdadero." or
  // "Falso." the key's answers start with.
  const TRUTH_START = new RegExp(`^\\s*(${rules.truth.yes}|${rules.truth.no})\\s*[.,:;!]?\\s*`, "i");
  const YES_START = new RegExp(`^\\s*${rules.truth.yes}\\b`, "i");
  const NO_START = new RegExp(`^\\s*${rules.truth.no}\\b`, "i");
  const truthSentence = (s) => String(s ?? "").replace(TRUTH_START, "");

  // What the student typed for an item, in the shape its kind takes:
  //   gaps    ["soy", "…"]  one per blank
  //   truth   { truth: true|false, text: "…" }
  //   other   "…"
  // Whether it is complete enough to mark.
  // A dash alone in a blank is "nada" (code check 2026-11-07, no. 40): the keys
  // list "—" and "-" for it, and plain() would set it aside as punctuation.
  const gapText = (t) => (rules.nothing && /^\s*[-–—]+\s*$/.test(String(t ?? "")) ? rules.nothing : t);
  function isAnswered(item, typed) {
    const kind = kindOf(item);
    if (kind === "gaps") return Array.isArray(typed) && typed.length === item.gaps.length && typed.every((t) => plain(gapText(t)));
    if (kind === "truth") return typeof typed?.truth === "boolean" && !!plain(typed?.text);
    return !!plain(typed);
  }

  // Whether an item says "you" in English without saying which you: no
  // "(tú)", "(usted)", "(formal)", "(informal)", "(to a friend)" or the like.
  // Only for a language whose rules say which forms are the two yous.
  const SAYS_WHICH_YOU = /\([^)]*\b(?:tú|tu|usted|ustedes|formal|informal|friend|friends|several people|polite)\b[^)]*\)/i;
  const eitherYou = (item) => !!rules.youForms && /\byou(?:r|rs|rself)?\b/i.test(String(item?.prompt || "")) && !SAYS_WHICH_YOU.test(String(item?.prompt || ""));

  // The word after a blank in the item's sentence ("audífonos" after the blank
  // of "¿___ audífonos son nuevos?"), the noun an article in it goes with.
  const afterGap = (item, i) => plain(String(item?.prompt || "").split("___")[i + 1] || "").split(" ")[0] || "";

  // The key's verdict: { verdict: "right" }, { verdict: "almost", slips: true },
  // { verdict: "wrong", form: true } (another form of a verb, or an accent that
  // makes one, or an article or demonstrative that doesn't agree), { verdict:
  // "wrong", truth: true } (pressed the wrong way), or
  // null when Claude has to decide. A miss in one box says which of the key's
  // answers it comes closest to (`correct`).
  const isForm = (v) => v?.mark === "forms" || v?.mark === "accents";
  const verdictOf = (found) =>
    found.some(isForm) ? { verdict: "wrong", form: true }
      : found.some((f) => f.mark === "slips") ? { verdict: "almost", slips: true }
      : { verdict: "right" };

  function markByKey(item, typed) {
    if (!isAnswered(item, typed)) return null;
    const kind = kindOf(item);
    if (kind === "gaps") {
      const each = item.gaps.map((list, i) => against(gapText(typed[i]), list, { either: eitherYou(item), after: afterGap(item, i) }));
      // Another form of a verb in one blank is Wrong, whatever the others are.
      if (each.some(isForm)) return verdictOf(each.filter(Boolean));
      if (each.some((v) => v === null)) return null;
      return verdictOf(each);
    }
    if (kind === "truth") {
      if (typed.truth !== item.truth) return { verdict: "wrong", truth: true };
      const v = against(truthSentence(typed.text), answersOf(item).map(truthSentence), { either: eitherYou(item) });
      if (!v) return null;
      if (v.mark === "right") return { verdict: "right" };
      // The key's own answer it comes closest to, with its Verdadero. or Falso.,
      // so the correction shown is the student's sentence put right (no. 39).
      const correct = v.answer === undefined ? undefined : answersOf(item).find((a) => truthSentence(a) === v.answer);
      return { ...verdictOf([v]), ...(correct ? { correct } : {}) };
    }
    // Free writing matches only its own example word for word: anything else
    // is Claude's to judge.
    const v = against(typed, answersOf(item), { slips: kind !== "open", either: eitherYou(item) });
    return !v ? null : v.mark === "right" ? { verdict: "right" } : { ...verdictOf([v]), correct: v.answer };
  }

  // The typed answer as one line, for the log and for Claude: the blanks filled
  // into the sentence, or "Verdadero. …".
  function typedText(item, typed) {
    const kind = kindOf(item);
    if (kind === "gaps") {
      let i = 0;
      return String(item.prompt || "").replace(/___/g, () => `[${String(typed?.[i++] ?? "").trim()}]`);
    }
    if (kind === "truth") return `${typed?.truth ? rules.truth.yes : rules.truth.no}. ${truthSentence(typed?.text).trim()}`;
    return String(typed ?? "").trim();
  }

  // The key's answer to show after marking: the sentence with its blanks
  // filled, or the model answer.
  function keyAnswer(item) {
    if (kindOf(item) === "gaps") {
      let i = 0;
      return String(item.prompt || "").replace(/___/g, () => item.gaps[i++]?.[0] ?? "___");
    }
    return String(item?.answer ?? "");
  }

  // Why the key marked an answer a miss, for "Why?" under it (owner,
  // 2026-10-26: "there should also be a "why was my answer wrong" option").
  // A miss Claude marked carries Claude's own sentence (its note); the key's
  // misses are an answer right but for its slips, an accent that changes a
  // verb's tense, another form of a verb, an article or demonstrative that
  // doesn't agree, and a true-or-false pressed the wrong way. Each says what is
  // wrong, why, and what the right word is (owner, 2026-11-28: "the format for
  // Why? answers should indicate why the answer is wrong and what the correct
  // answer is"), not only the right word ("Right but for one word: "Esos",
  // not "estos"" said no more). `line` is the answer as kept (typedText). ""
  // when the key has nothing to say.
  function keyReason(item, line) {
    const kind = kindOf(item);
    const text = String(line ?? "");
    if (kind === "truth") {
      const chose = YES_START.test(text) ? true : NO_START.test(text) ? false : null;
      if (chose !== null && chose !== item.truth) {
        // The key's own sentence is what the text says, so it is the reason.
        const says = truthSentence(answersOf(item)[0] || "").trim();
        const word = item.truth ? rules.truth.yes : rules.truth.no;
        const is = item.truth ? "true" : "false";
        return says ? `The statement is ${is}: ${/[.!?]$/.test(says) ? says : `${says}.`} So the answer is ${word}.` : `The statement is ${is}, so the answer is ${word}.`;
      }
    }
    // Word by word against the key's answer it comes closest to: another form of
    // a verb, an accent that changes the tense, an article that doesn't agree,
    // and every slip, in that order. Words are quoted as written ("Habló", not
    // "habló").
    const forms = [], accents = [], agrees = [], slipLines = [];
    const written = (s) => String(s ?? "").normalize("NFC")
      .replace(/(^|[^\p{L}])([ap])\.\s?[mM]\.?(?!\p{L})/gu, "$1$2m")
      .replace(/[¿¡?!.,;:"“”«»()\[\]…–—\-/|]+/g, " ").trim().split(/\s+/);
    const name = (typed, answers, after = "") => {
      const found = against(typed, answers, { slips: kind !== "open", either: eitherYou(item), after });
      if (!found?.answer) return;
      const [want, got] = [plain(found.answer).split(" "), plain(typed).split(" ")];
      const [wantAs, typedAs] = [written(found.answer), written(typed)];
      const R = (a) => a.map((j) => wantAs[j] ?? want[j]).join(" ");
      const T = (t) => t.map((i) => typedAs[i] ?? got[i]).join(" ");
      const accentLine = (i) => rules.accentWhy?.(got[i], want[i], T([i]), R([i]))
        || `"${T([i])}" ${/[áéíóúàèìòùâêîôûë]/.test(got[i]) ? "with" : "without"} the accent is another ${rules.accentChanges}: here it's "${R([i])}".`;
      if (found.mark === "accents") {
        got.forEach((w, i) => { if (w !== want[i] && accentSlip(w, want[i])) accents.push(accentLine(i)); });
        return;
      }
      for (const f of found.forms || []) {
        if (f.accent) accents.push(accentLine(f.t[0]));
        else forms.push(rules.formWhy?.(got[f.t[0]], want[f.a[0]], T(f.t), R(f.a)) || `"${T(f.t)}" is another form of the verb, not the one this sentence needs: here it's "${R(f.a)}".`);
      }
      for (const f of found.agrees || []) agrees.push(rules.determinerWhy(got[f.t[0]], want[f.a[0]], f.after, T(f.t), R(f.a)));
      for (const s of found.slips || []) {
        slipLines.push(s.t.length > 1 ? `"${T(s.t)}" is one word: "${R(s.a)}".`
          : s.a.length > 1 ? `"${T(s.t)}" is two words: "${R(s.a)}".`
          : `"${T(s.t)}" is misspelled: it's "${R(s.a)}".`);
      }
    };
    if (kind === "gaps") {
      // The blanks as typed, out of "Yo [esta] aquí." ([[…]] is the sheet's
      // underlining).
      const typed = [...text.matchAll(/\[\[[^\]]*\]\]|\[([^\]]*)\]/g)].filter((m) => m[1] !== undefined).map((m) => m[1]);
      item.gaps.forEach((list, i) => name(typed[i] ?? "", list, afterGap(item, i)));
    } else if (kind === "truth") {
      name(truthSentence(text), answersOf(item).map(truthSentence));
    } else {
      name(text, answersOf(item));
    }
    return [...forms, ...accents, ...agrees, ...slipLines].join(" ");
  }

  // The typed answer back out of the line it was kept as (typedText's), or
  // null when it can't be read back.
  function typedFromLine(item, line) {
    const kind = kindOf(item);
    const text = String(line ?? "");
    if (kind === "gaps") {
      const typed = [...text.matchAll(/\[\[[^\]]*\]\]|\[([^\]]*)\]/g)].filter((m) => m[1] !== undefined).map((m) => m[1]);
      return typed.length === item.gaps.length ? typed : null;
    }
    if (kind === "truth") {
      const truth = YES_START.test(text) ? true : NO_START.test(text) ? false : null;
      return truth === null ? null : { truth, text: truthSentence(text) };
    }
    return text;
  }

  // The verdict known without asking Claude, or null when Claude has to mark it.
  // The one copy of the rule, for the pages and the server: an answer accepted
  // before is right, or Almost where only slips keep it from being right; one the
  // owner marked wrong for every student is wrong unless the key itself says
  // otherwise; or else it is the key's. "My answer should be accepted" can raise
  // a verdict and never lower one (owner, 2026-12-21).
  function settled(item, typed, { accepted = false, rejected = false } = {}) {
    const keyed = markByKey(item, typed);
    if (accepted) return acceptedAs(item, typed, keyed);
    return rejected && !keyed ? { verdict: "wrong", correct: keyAnswer(item) } : keyed;
  }
  // What an accepted answer is: Almost when the key says so or when its only
  // miss is a verb misspelled by a letter, and right otherwise.
  function acceptedAs(item, typed, keyed = markByKey(item, typed)) {
    if (keyed?.verdict === "almost") return keyed;
    if (!keyed && kindOf(item) === "answer") {
      const v = against(typed, answersOf(item), { either: eitherYou(item), tell: true });
      if (v?.mark === "unsure" && v.typo) return { verdict: "almost", slips: true, correct: v.answer };
    }
    return { verdict: "right" };
  }

  // An answer kept under an earlier rule, shown with the verdict the key gives it
  // now. The key's Almost while every accent still counted (before 2026-10-26):
  // "Hoy don Rafael esta de mal humor" was Almost and is Right. A Wrong before
  // the key took the answer: "veo" for "I see." was Wrong and is Right. An
  // Almost, whoever marked it, before another form of a verb was Wrong
  // (2026-11-16): "pones" for "pone" and "se vistan" were Almost and are Wrong;
  // or before an article that doesn't agree was Wrong (2026-11-28): "la mapa"
  // and "estos" for "esos" were Almost and are Wrong. An
  // Almost the key can't settle now (a verb a letter off, only Claude's to
  // judge) keeps its verdict. The row kept stays as it was.
  //
  // A Wrong the owner's decision made ("wrong for every student",
  // lib/answerDecisions.js) stays Wrong unless the key itself settles the line,
  // as the server marks it (settled, above).
  function markedNow(item, answer) {
    const v = answer?.verdict;
    if (!item || !(v === "almost" || v === "wrong")) return answer;
    const typed = typedFromLine(item, answer.typed);
    const now = typed === null ? null : markByKey(item, typed)?.verdict;
    if (v === "almost") {
      if (now === "wrong") return { ...answer, verdict: "wrong" };
      return answer.markedBy === "key" && now === "right" ? { ...answer, verdict: "right" } : answer;
    }
    return now === "almost" || now === "right" ? { ...answer, verdict: now } : answer;
  }

  // An answer the student had accepted with "My answer should be accepted"
  // (es_exercise_disputes) shows as Right. `accepted` is { [item key]: Set of
  // lines as kept }, as exerciseApi's loadAccepted gives it. The row kept stays
  // as it was.
  // With `item`, an accepted answer with only slips shows as Almost.
  function acceptedNow(answer, accepted, item = null) {
    if (!answer || answer.pending || answer.verdict === "right") return answer;
    if (!isAccepted(accepted, answer.key, answer.typed)) return answer;
    const typed = item ? typedFromLine(item, answer.typed) : null;
    const now = typed === null ? { verdict: "right" } : acceptedAs(item, typed);
    return { ...answer, verdict: now.verdict, ...(now.correct && !answer.correct ? { correct: now.correct } : null), accepted: true };
  }
  // Whether a line is one the student had accepted: the same words, compared as
  // the key's own answers are (accents aside, but for one that changes a verb's
  // tense).
  const matchesAccepted = (lines, line) => !!lines?.length && against(line, lines, { slips: false })?.mark === "right";
  const isAccepted = (accepted, key, line) => matchesAccepted([...(accepted?.[key] || [])], line);
  return { rules, against, isAnswered, markByKey, settled, typedText, typedFromLine, keyAnswer, keyReason, markedNow, acceptedNow, matchesAccepted, isAccepted, truthSentence };
}

// ── Why an article or demonstrative is wrong, in any language ────────────
// `determiners` as the rules give them; `near`, what each demonstrative's
// distance means; `notNouns`, words (bare) that follow an article or
// demonstrative but aren't what it goes with ("Esta es mi casa"); `verbForms`,
// the language's verbs, also not what it goes with. `special(t, r, after, T,
// R)` may answer first (French "cet", "mon amie"). t and r are the words as
// plain() has them, T and R as written; `after` is the key's next word.
//   "la" is feminine, but "mapa" is masculine, so it's "el".
//   "estos" is for something near you, the speaker, but here it is near the
//   person you're talking to, so it's "esos".
export function determinerReason({ determiners, near = {}, notNouns = new Set(), verbForms = {}, special = null }) {
  const agreement = (d, other) => [
    d.gender && other.gender && d.gender !== other.gender ? (d.gender === "f" ? "feminine" : "masculine") : "",
    d.number !== other.number ? (d.number === "p" ? "plural" : "singular") : "",
  ].filter(Boolean).join(" ");
  return (t, r, after, T, R) => {
    const first = special?.(t, r, after, T, R);
    if (first) return first;
    const [a, b] = [determiners.get(t), determiners.get(r)];
    if (!a || !b) return `Here it's "${R}", not "${T}".`;
    const word = bare(after || "");
    const noun = word && !notNouns.has(word) && !Object.hasOwn(verbForms, word) ? after : "";
    const parts = [];
    const [is, needs] = [agreement(a, b), agreement(b, a)];
    if (is) parts.push(noun ? `"${T}" is ${is}, but "${noun}" is ${needs}` : `"${T}" is ${is}, but this sentence needs a ${needs} word`);
    if (a.near !== b.near && near[a.near] && near[b.near]) parts.push(`"${T}" is for something ${near[a.near]}, but here it is ${near[b.near]}`);
    return parts.length ? `${parts.join("; ")}, so it's "${R}".` : `Here it's "${R}", not "${T}".`;
  };
}

// ── Spanish ──────────────────────────────────────────────────────────────
// The articles and demonstratives. Two of one set are one word in another
// gender, number or distance: "la" where the key has "el", "este" where it has
// "estos", "estos" where it has "esos". (The key's "está" and "él" aren't
// here.)
const ES_DETERMINERS = new Map([
  ...[["el", "m", "s"], ["la", "f", "s"], ["los", "m", "p"], ["las", "f", "p"]].map(([w, gender, number]) => [w, { set: "the", gender, number }]),
  ...[["un", "m", "s"], ["una", "f", "s"], ["unos", "m", "p"], ["unas", "f", "p"]].map(([w, gender, number]) => [w, { set: "a", gender, number }]),
  ...[["este", "me"], ["ese", "you"], ["aquel", "far"]].flatMap(([m, near]) => {
    const f = m === "aquel" ? "aquella" : `${m.slice(0, -1)}a`;
    const mp = m === "aquel" ? "aquellos" : `${m.slice(0, -1)}os`;
    return [[m, "m", "s"], [f, "f", "s"], [mp, "m", "p"], [`${f}s`, "f", "p"]].map(([w, gender, number]) => [w, { set: "this", gender, number, near }]);
  }),
]);
const ES_NEAR = { me: "near you, the speaker", you: "near the person you're talking to", far: "far from you both" };
// Words after an article or demonstrative that aren't what it goes with.
const ES_NOT_NOUNS = new Set(["es", "son", "esta", "estan", "era", "eran", "fue", "fueron", "sera", "y", "o", "e", "u", "de", "del", "que", "muy", "mas", "me", "te", "se", "lo", "le", "nos", "les", "no", "en", "con", "por", "para", "a", "al", "mi", "mis", "tu", "tus", "su", "sus"]);
const esDeterminerWhy = determinerReason({ determiners: ES_DETERMINERS, near: ES_NEAR, notNouns: ES_NOT_NOUNS, verbForms: VERB_FORMS });

// Another form of the verb: which person it is, where the ending makes that
// certain (a final s is the tú form, a final n the ellos form, -mos the
// nosotros form); null for the plain sentence.
const esFormWhy = (t, r, T, R) => {
  const [a, b] = [bare(t), bare(r)];
  if (a === `${b}s`) return `"${T}" is the tú form; this sentence needs "${R}".`;
  if (b === `${a}s`) return `This sentence needs the tú form, "${R}", not "${T}".`;
  if (a === `${b}n`) return `"${T}" is the ellos, ellas or ustedes form; this sentence needs "${R}".`;
  if (b === `${a}n`) return `This sentence needs the ellos, ellas or ustedes form, "${R}", not "${T}".`;
  if (a.endsWith("mos") && !b.endsWith("mos")) return `"${T}" is the nosotros form; this sentence needs "${R}".`;
  if (b.endsWith("mos") && !a.endsWith("mos")) return `This sentence needs the nosotros form, "${R}", not "${T}".`;
  return null;
};

// An accent that changes the tense: a final ó is the past for él, ella or
// usted ("habló"), a final o the present for yo ("hablo"); null for the plain
// sentence ("hablé" and "hable" are told apart by more than one tense).
const esAccentWhy = (t, r, T, R) => {
  if (/ó$/.test(r) && /o$/.test(t)) return `"${T}" without the accent is the present, for yo; this sentence needs the past, "${R}", for él, ella or usted.`;
  if (/o$/.test(r) && /ó$/.test(t)) return `"${T}" with the accent is the past, for él, ella or usted; this sentence needs the present, "${R}", for yo.`;
  return null;
};
// What only Claude can tell from a slip, because it may be just as right as
// the key's word: an ending that says who is meant ("cansada" where the key
// has "cansado", "doctora" for "doctor"), and an article on a noun either
// gender can be ("una turista" where the key has "un turista").
// And a plural in -es where the other has -as ("españoles" for "españolas",
// "vendedores" for "vendedoras").
const genderEnding = (a, b) =>
  a.replace(/(ora|or|o|a)(s?)$/, "$2") === b.replace(/(ora|or|o|a)(s?)$/, "$2")
  || (/[^aeiou][ea]s$/.test(a) && /[^aeiou][ea]s$/.test(b) && a.slice(0, -2) === b.slice(0, -2));
// An infinitive with the wrong vowel in its ending: "tenir" for "tener".
const infinitiveSlip = (t, w) => /[aei]r$/.test(t) && /[aei]r$/.test(w) && t.slice(0, -2) === w.slice(0, -2);
const EITHER_GENDER = /(ista|nte)s?$/;

// Spanish but for its lists of near words (exerciseMarking.js adds them).
export const SPANISH_KEY = {
  accentSlip,
  verbForms: VERB_FORMS,
  determiners: ES_DETERMINERS,
  determinerWhy: esDeterminerWhy,
  formWhy: esFormWhy,
  accentWhy: esAccentWhy,
  genderEnding,
  infinitiveSlip,
  eitherGender: EITHER_GENDER,
  truth: { yes: "Verdadero", no: "Falso" },
  nothing: "nada",
  // The tú form and the usted form of a verb that differ only by the tú
  // form's final s ("quieres" and "quiere", "estabas" and "estaba"): either is
  // right where the English says "you" without saying which. And the tú form
  // typed where the key has the ustedes form ("tienes" for "tienen"): "Do you
  // have books about the history of Mexico?" asks a shop in the sheet ("¿Tienen
  // libros…?"), but the English alone may ask one person, and the owner
  // counted "tienes libros…" right (2026-11). Claude judges these rather than
  // the key calling them another form. `a` is typed, `b` the key's. The
  // ustedes form typed for a tú or usted one stays Wrong by the key: the owner's
  // rule was "accept tú where the English doesn't say" (2026-11-26).
  youForms: (a, b) => a === `${b}s` || b === `${a}s` || (/s$/.test(a) && /n$/.test(b) && a.slice(0, -1) === b.slice(0, -1)),
  accentChanges: "tense",
};

// A hint for an item still to answer (owner, 2026-10-26: "exercises should
// have a hint option"). It is the key's first answer with only the first
// `level` letters of each word showing and the rest as _, so the words and
// their lengths show; punctuation, ¿ and ¡ stay. Each level shows one more
// letter of every word, and at hintLevels(item) the whole answer shows:
//   level 1   "Prefiero comer cosas dulces." → "P_______ c____ c____ d_____."
// A gap item hints each blank, numbered when it has more than one ("1. m_
// 2. n___"); a true-or-false item hints the key's sentence, Verdadero or
// Falso included. How far it went is kept with the answer (migration_026); it
// never changes the marking.
const hintSources = (item) =>
  (kindOf(item) === "gaps" ? item.gaps.map((list) => list?.[0]) : [item?.answer]).map((s) => String(s ?? "").normalize("NFC"));

// A word keeps its apostrophe, which always shows: "It's" is "I_'_".
const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const LETTER = /[\p{L}\p{N}]/u;
const lettersOf = (w) => [...w].filter((c) => LETTER.test(c)).length;

export function hintLevels(item) {
  return Math.max(1, ...hintSources(item).flatMap((s) => s.match(WORD) || []).map(lettersOf));
}

export function hintText(item, level) {
  const show = Math.max(1, Math.floor(level) || 1);
  const masked = hintSources(item).map((s) =>
    s.replace(WORD, (w) => { let seen = 0; return [...w].map((c) => (!LETTER.test(c) || ++seen <= show ? c : "_")).join(""); })
  );
  return masked.length > 1 ? masked.map((m, i) => `${i + 1}. ${m}`).join("   ") : masked[0];
}

// Where an item's answers are kept: lesson, exercise number, item number.
export const itemKey = (lessonId, exerciseN, index) => `${lessonId}/${exerciseN}/${index + 1}`;

export function parseItemKey(key) {
  const m = /^([a-z0-9-]+)\/(\d+)\/(\d+)$/.exec(String(key || ""));
  return m ? { lesson: m[1], exercise: Number(m[2]), index: Number(m[3]) - 1 } : null;
}

// One item of the exercise data by its key, with its exercise, or null.
export function findItem(exercisesById, key) {
  const k = parseItemKey(key);
  const lesson = k && exercisesById?.[k.lesson];
  const exercise = lesson?.exercises?.find((e) => e.n === k.exercise);
  const item = exercise?.items?.[k.index];
  return item ? { lesson, exercise, item, index: k.index } : null;
}

// The verdicts the page and the log use, and what each counts as.
export const VERDICTS = ["right", "almost", "wrong"];
// Almost counts as right in every figure on Exercises and Dialogues (owner,
// 2026-11-07): the figures say what the student knows, and the Almost badge and
// the correction show the slip. The verdict kept stays "almost", so what is
// counted can change without losing anything. A card is marked by its own rules.
export const countsAsRight = (verdict) => verdict === "right" || verdict === "almost";
