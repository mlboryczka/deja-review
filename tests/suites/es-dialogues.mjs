// The Spanish Dialogues (2026-11-07): each lesson's text, shown in the sheet's
// English a sentence at a time, and typed back into Spanish.
//
// What must hold, in plain words:
//   - every lesson with a text has its dialogue, in the same four stages as
//     everywhere; Lesson 8's annex shares Lesson 8's;
//   - not a word of the text is lost in cutting it into sentences, every
//     sentence has its English and its Spanish, and no box asks for one word
//     when there is a sentence to go with it;
//   - the sentences stay where they are: answers are kept under a sentence's
//     place, so one added or taken out would move every answer after it;
//   - the key marks a sentence's own Spanish right, with or without accents
//     but for one that changes the tense; other words go to Claude, and any
//     correct Spanish can be right;
//   - a round is every sentence, then each one that was Wrong once more (an
//     Almost counts as right, owner 2026-11-07), and it is worked out from the
//     answers alone: an unfinished round carries
//     on through the day, a finished one ends where it ends, and the next
//     answer starts the next round; each morning, from 4am, every text starts
//     from its first sentence;
//   - the app never asks for a text to be done again (owner, 2026-11-07): the
//     list says only how many times it has been gone through, and when;
//   - the server marks with the sheet's own sentence, whatever the page sends,
//     keeps it with the exercises' answers under a key of its own, and the two
//     pages read only their own answers;
//   - the tutor is told a text as an exercise with no number, named by its
//     title.
//
// No browser and no network: Claude and the database are stand-ins.

import { checker } from "../check.mjs";
import { DIALOGUES, DIALOGUES_BY_ID, DIALOGUE_OF } from "../../src/data/exercises/es/dialogues.js";
import { DIALOGUE_TITLES, DIALOGUE_GROUPS } from "../../src/data/exercises/es/dialogueTitles.js";
import { TITLES, EXERCISE_GROUPS } from "../../src/data/exercises/es/titles.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";
import { LESSON_TEXTS } from "../../src/data/exercises/es/texts.js";
import { stageIds } from "../../src/data/lessons/es/stages.js";
import { plain, markByKey, isAnswered, itemKey, findItem, hintText, hintLevels, keyReason } from "../../src/lib/exerciseMarking.js";
import { askedPlaces, roundsOf as roundsToday, nextSentence, dialogueStatus, statusLine, DIALOGUE_PREFIX } from "../../src/lib/dialogueRounds.js";
import { loadAnswers } from "../../src/lib/exerciseApi.js";
import { exerciseLabel, exerciseAbout, exerciseContext } from "../../src/lib/deckContext.js";
import { handleExerciseRequest } from "../../api/_lib/exercises.js";
import fs from "node:fs";

const ck = checker();

// ── The texts ───────────────────────────────────────────────────────────
console.log("The texts");
ck("every lesson's sheet but Lesson 8's annex has its text",
   DIALOGUES.length === 26 && Object.keys(TITLES).every((id) => !!DIALOGUE_OF[id] === (id !== "leccion8-anexo")));
ck("the sidebar's list and the texts name the same lessons, in course order",
   JSON.stringify(DIALOGUE_TITLES.map((l) => l.id)) === JSON.stringify(DIALOGUES.map((d) => d.lesson)));
{
  const inStages = DIALOGUE_GROUPS.flatMap(stageIds);
  ck("every text is in one stage, in course order", JSON.stringify(inStages) === JSON.stringify(DIALOGUES.map((d) => d.lesson)));
  ck("the stages are Exercises' four, in the same order",
     JSON.stringify(DIALOGUE_GROUPS.map((g) => g.title)) === JSON.stringify(EXERCISE_GROUPS.map((g) => g.title)));
  const eight = DIALOGUE_GROUPS.flatMap((g) => g.rows).find((r) => r.id === "leccion8");
  ck("Lesson 8 is one row, its annex having no text of its own", eight?.title === TITLES.leccion8 && !eight.parts);
  const seven = DIALOGUE_GROUPS.flatMap((g) => g.rows).find((r) => r.key === "leccion7");
  ck("Lesson 7 opens to its three parts", seven?.parts?.length === 3);
}
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
{
  const off = [];
  for (const d of DIALOGUES) {
    const here = d.lines.map((l) => norm(l.sentences.map((s) => s.es).join(" ")));
    const there = LESSON_TEXTS[d.lesson].filter((l) => !l.title).map((l) => norm(l.scene || l.question || l.text));
    if (JSON.stringify(here) !== JSON.stringify(there)) off.push(d.lesson);
  }
  ck("not a word of a text is lost: its sentences together are the sheet's lines", off.length === 0, off.join("; "));
}
{
  const empty = [];
  const oneWord = [];
  const noWho = [];
  const outOfOrder = [];
  for (const d of DIALOGUES) {
    let at = 0;
    for (const line of d.lines) {
      for (const s of line.sentences) {
        if (!s.en.trim() || !s.es.trim()) empty.push(`${d.lesson}/${s.index}`);
        while (d.items[at]?.joined) at++;
        if (s.index !== at++) outOfOrder.push(`${d.lesson}/${s.index}`);
        const short = s.en.trim().split(/\s+/).length === 1 || s.es.trim().split(/\s+/).length === 1;
        if (short && line.sentences.length > 1) oneWord.push(`${d.lesson}: ${s.es}`);
        const item = d.items[s.index];
        if (item.prompt !== s.en || item.answer !== s.es) empty.push(`${d.lesson}/${s.index}: item`);
        if (line.who ? item.who !== line.who : item.who) noWho.push(`${d.lesson}/${s.index}`);
      }
    }
  }
  ck("every sentence has its English and its Spanish, in the text's order", empty.length === 0 && outOfOrder.length === 0, [...empty, ...outOfOrder].slice(0, 5).join("; "));
  ck("no box asks for one word when there is a sentence to go with it", oneWord.length === 0, oneWord.slice(0, 5).join("; "));
  ck("a sentence said by someone knows who", noWho.length === 0, noWho.slice(0, 5).join("; "));
}
// Owner, 2026-12-12, of Lesson 4's "Ah, okay.": "this part of the dialogue
// shouldn't be its own line". It is asked with the sentence after it, and no
// other sentence's answers move.
{
  const four = DIALOGUE_OF.leccion4;
  const places = askedPlaces(four);
  const pair = four.items[4];
  ck("Lesson 4 asks \"Ah, okay.\" with the question after it, not on its own",
     four.items[3].joined && !places.includes(3) && places.length === 18 && pair.prompt === "Ah, okay. Where do your parents live?" && pair.answer === "Ah, ok. ¿Dónde viven tus papás?");
  ck("the sentence after it keeps its place", four.items[5].answer === "Mis papás viven en Montauk, cerca de Nueva York.");
  ck("with or without the \"ah, ok\", the key takes the question",
     ["Ah, ok. ¿Dónde viven tus papás?", "bueno, dónde viven tus papás", "¿Dónde viven tus papás?"].every((a) => markByKey(pair, a)?.verdict === "right"));
  const at = (i) => ({ index: i, verdict: "right", pending: false, answeredAt: new Date(Date.now() - (30 - i) * 1000).toISOString() });
  const old = roundsToday(places, four.items.map((_, i) => at(i)));
  ck("a time through with the old line in it still counts, and the next one skips the line",
     old.finished.length === 1 && old.finished[0].total === 18 && nextSentence(places, new Map([[0, [at(0)]], [1, [at(1)]], [2, [at(2)]]])).index === 4);
  const { statsQuestions, sectionPools } = await import("../../src/lib/lessonTest.js");
  const keys = statsQuestions(sectionPools({ cards: [], sheets: [], dialogue: four })).sentenceKeys;
  ck("no lesson test or Stats row asks it on its own", !keys.includes("dialogo-leccion4/1/4") && keys.includes("dialogo-leccion4/1/5"));
}
// The same in Lessons 5, 19 and 23 (owner, 2026-12-12: "Yes, join all three").
{
  const want = {
    leccion5: [22, "Ah, okay. Then here's a map of the city.", "Ah, bueno. Entonces aquí tiene un mapa de la ciudad.", "Entonces aquí tiene un mapa de la ciudad."],
    leccion19: [9, "Ah, okay. I used to love meat, but I've been a vegetarian for two years.", "Ah, ok. A mí me encantaba la carne, pero soy vegetariana desde hace dos años.", "A mí me encantaba la carne, pero soy vegetariana desde hace dos años."],
    leccion23: [22, "Oh, OK. If you want, I can recommend a really good website to buy cheap plane tickets.", "Ah, ok. Si quieren, les recomiendo una página muy buena para comprar boletos de avión baratos.", "Si quieren, les recomiendo una página muy buena para comprar boletos de avión baratos."],
  };
  for (const [id, [n, prompt, answer, alone]] of Object.entries(want)) {
    const t = DIALOGUE_OF[id];
    const pair = t.items[n];
    ck(`${id}: "okay" is asked with the sentence after it, under that sentence's place`,
       t.items[n - 1].joined && !askedPlaces(t).includes(n - 1) && pair.prompt === prompt && pair.answer === answer && markByKey(pair, alone)?.verdict === "right");
  }
  ck("only those four lines are joined", DIALOGUES.flatMap((d) => d.items).filter((i) => i.joined).length === 4);
}
// Owner, 2026-12-12: "ah, bueno" and "ah, ok" "should be interchangeable".
{
  const okays = DIALOGUES.flatMap((d) => d.items.map((item) => ({ d, item }))).filter(({ item }) => /^((ah|oh),? )?ok(ay)?\b/i.test(item.prompt) && !item.joined);
  const off = [];
  for (const { d, item } of okays) {
    const rest = item.answer.replace(/^(Ah, )?(bueno|ok|muy bien)/i, "");
    if (rest === item.answer) off.push(`${d.lesson}: ${item.answer}`);
    for (const w of ["Ah, bueno", "Bueno", "Ah, ok", "ok", "okay", "está bien"]) if (markByKey(item, w + rest)?.verdict !== "right") off.push(`${d.lesson}: ${w}${rest}`);
  }
  ck("every line opening with \"okay\" takes \"bueno\" and \"ok\" alike, with or without \"ah\"", okays.length === 9 && off.length === 0, `${okays.length} lines; ${off.join("; ")}`);
  const sheet = EXERCISES_BY_ID.leccion4.exercises.flatMap((e) => e.items).find((i) => i.prompt === "Ah, okay!");
  ck("and so does Lesson 4's sheet", ["bueno", "ah bueno", "ok", "ah, ok"].every((a) => markByKey(sheet, a)?.verdict === "right"));
  const well = DIALOGUES.flatMap((d) => d.items).find((i) => /^Well, /.test(i.prompt) && /^Bueno, /.test(i.answer));
  ck("but \"ok\" isn't \"well\"", !!well && markByKey(well, well.answer.replace(/^Bueno/, "Ok"))?.verdict !== "right");
}
// Pinned: answers are kept under a sentence's place, so a change here moves
// them. Only change these on purpose, knowing what it does to answers kept.
const COUNTS = {
  leccion1: 14, leccion2: 16, leccion3: 17, leccion4: 19, leccion5: 24, leccion6: 21, "leccion7-1": 21, "leccion7-2": 19, "leccion7-3": 17,
  leccion8: 15, leccion9: 17, leccion10: 24, leccion11: 24, "leccion12-1": 22, "leccion12-2": 20, leccion13: 31, leccion14: 24, leccion15: 42, leccion16: 13,
  leccion17: 40, leccion18: 32, leccion19: 24, leccion20: 39, leccion21: 28, leccion22: 20, leccion23: 29,
};
ck("each text still has the sentences its answers are kept under",
   JSON.stringify(Object.fromEntries(DIALOGUES.map((d) => [d.lesson, d.items.length]))) === JSON.stringify(COUNTS));
{
  const d = DIALOGUE_OF["leccion12-1"];
  ck("a title's dot doesn't end a sentence: \"Mrs. Duarte\" stays with its sentence",
     DIALOGUE_OF.leccion11.items.some((it) => it.prompt === "Hey, did you send an email to Mrs. Duarte, like I told you yesterday?"));
  ck("an ellipsis before a small letter doesn't end one: \"¡y a mí tampoco!\"",
     DIALOGUE_OF.leccion20.items.some((it) => it.answer === "A mi amigo no le gusta mucho el chile… ¡y a mí tampoco!"));
  ck("an ellipsis before a capital does: \"Ay, qué mal…\", then \"Pero a ver\"",
     d.items.some((it) => it.answer === "Ay, qué mal…" && it.prompt === "Oh, that's too bad…") &&
     d.items.some((it) => it.answer.startsWith("Pero a ver")));
  ck("the scene is there to translate too, with nobody saying it",
     d.lines[0].kind === "scene" && d.items[0].prompt === "Paola has trouble sleeping." && d.items[0].answer === "Paola tiene problemas para dormir." && !d.items[0].who);
  ck("the speaker's name is in English with the English, in Spanish with the Spanish",
     d.lines.some((l) => l.who === "Her friend" && l.whoEs === "Su amiga"));
  ck("a text's own title is kept in both languages", DIALOGUE_OF.leccion1.heading === "First Spanish class" && DIALOGUE_OF.leccion1.headingEs === "Primera clase de español");
}

// ── Marking ─────────────────────────────────────────────────────────────
console.log("Marking");
const asleep = DIALOGUE_OF["leccion12-1"].items.find((it) => it.answer === "Duermo muy mal estos días.");
ck("the text's own Spanish is right", markByKey(asleep, "Duermo muy mal estos días.")?.verdict === "right");
ck("capitals, punctuation and accents that change no tense don't matter", markByKey(asleep, "duermo muy mal estos dias")?.verdict === "right");
ck("other words go to Claude, which can call them right", markByKey(asleep, "Estoy durmiendo muy mal estos días.") === null);
{
  const said = { prompt: "He spoke with Ana.", answer: "Habló con Ana." };
  {
    const seen = DIALOGUES.flatMap((d) => d.items).filter((it) => plain(it.answer) === "ya veo");
    ck("veo is right for I see, with or without the text's own ya", seen.length > 0 && seen.every((it) => markByKey(it, "veo")?.verdict === "right" && markByKey(it, "ya veo")?.verdict === "right"));
  }
  ck("an accent that changes the tense is Wrong, and says why (owner, 2026-11-16)",
     markByKey(said, "Hablo con Ana.")?.verdict === "wrong" && keyReason(said, "Hablo con Ana.") === '"Hablo" without the accent is the present, for yo; this sentence needs the past, "Habló", for él, ella or usted.');
}
ck("an empty box isn't marked", !isAnswered(asleep, "   "));
{
  const off = [];
  for (const d of DIALOGUES) d.items.forEach((item, i) => {
    if (markByKey(item, item.answer)?.verdict !== "right") off.push(`${d.lesson}/${i}: key`);
    if (hintText(item, hintLevels(item)) !== item.answer) off.push(`${d.lesson}/${i}: hint`);
    const key = itemKey(d.id, 1, i);
    if (findItem(DIALOGUES_BY_ID, key)?.item !== item || findItem(EXERCISES_BY_ID, key)) off.push(`${d.lesson}/${i}: found`);
  });
  ck("every sentence: the key takes its Spanish, the hint ends on it, and its key finds it and no exercise", off.length === 0, off.slice(0, 5).join("; "));
}
ck("a sentence's answers are kept under a key of their own", itemKey(DIALOGUE_OF.leccion1.id, 1, 4) === `${DIALOGUE_PREFIX}leccion1/1/5`);
{
  const hint = hintText(asleep, 1);
  ck("the hint shows each word's first letter and its length", hint === "D_____ m__ m__ e____ d___.", hint);
}

// ── Rounds ──────────────────────────────────────────────────────────────
console.log("Rounds");
const local = (y, m, d, h = 10) => new Date(y, m - 1, d, h).toISOString();
const NOW = local(2026, 11, 7);
const TODAY = "2026-11-07";
const roundsOf = (count, rows, today = TODAY) => roundsToday(count, rows, today);
const row = (index, verdict, answeredAt = NOW, more = {}) => ({ index, verdict, answeredAt, ...more });
const R = "right", W = "wrong", A = "almost";
ck("a new text starts at its first sentence", JSON.stringify(nextSentence(3, new Map())) === JSON.stringify({ index: 0, again: false }));
{
  const { tries, finished } = roundsOf(3, [row(0, R)]);
  ck("the next sentence is the one after the last answered", nextSentence(3, tries).index === 1 && !finished.length && tries.size === 1);
}
{
  const { finished, tries } = roundsOf(3, [row(0, R), row(1, R), row(2, R)]);
  ck("every sentence right finishes the round, with nothing under way", finished.length === 1 && finished[0].missed === 0 && finished[0].total === 3 && tries.size === 0);
}
{
  const { finished, tries } = roundsOf(3, [row(0, R), row(1, W), row(2, R)]);
  const next = nextSentence(3, tries);
  ck("a miss comes back after the last sentence", !finished.length && next.index === 1 && next.again === true);
}
{
  const again = roundsOf(3, [row(0, R), row(1, W), row(2, R), row(1, R)]);
  const twice = roundsOf(3, [row(0, R), row(1, W), row(2, R), row(1, W)]);
  ck("it comes back once: right or wrong the second time, the round is over, and it counts as missed",
     again.finished.length === 1 && again.finished[0].missed === 1 && twice.finished.length === 1 && twice.finished[0].missed === 1);
}
{
  const { finished, tries } = roundsOf(2, [row(0, A), row(1, R)]);
  ck("Almost counts as right: it doesn't come back, the round is over and it isn't a miss", finished.length === 1 && finished[0].missed === 0 && tries.size === 0);
}
{
  const a = roundsOf(2, [row(0, W), row(1, W)]);
  ck("misses come back in the text's order", nextSentence(2, a.tries).index === 0);
  const b = roundsOf(2, [row(0, W), row(1, W), row(0, R)]);
  ck("then the next", nextSentence(2, b.tries).index === 1 && nextSentence(2, b.tries).again);
}
{
  const { tries } = roundsOf(3, [row(0, undefined, NOW, { pending: true })]);
  ck("an answer being marked doesn't hold up the next sentence", nextSentence(3, tries).index === 1);
  const all = roundsOf(2, [row(0, undefined, NOW, { pending: true }), row(1, R)]);
  ck("with only answers being marked left, there is nothing to ask and the round isn't over",
     nextSentence(2, all.tries) === null && all.finished.length === 0);
  const back = roundsOf(2, [row(0, undefined, NOW, { pending: true }), row(1, W)]);
  ck("a miss comes back even while another answer is being marked", nextSentence(2, back.tries).index === 1 && nextSentence(2, back.tries).again);
}
{
  const { finished, tries } = roundsOf(2, [row(0, R), row(1, R), row(0, W)]);
  ck("the next answer after a finished round starts the next round", finished.length === 1 && tries.size === 1 && tries.get(0)[0].verdict === W);
}
{
  const { finished, tries } = roundsOf(2, [row(0, R, local(2026, 11, 6)), row(1, R, local(2026, 11, 7))]);
  ck("a round not finished is dropped overnight: today's answer starts a new one, from the first sentence still to do",
     finished.length === 0 && tries.size === 1 && tries.has(1) && nextSentence(2, tries).index === 0);
  const left = roundsOf(2, [row(0, R, local(2026, 11, 6))]);
  ck("one left yesterday and not touched today is nothing under way", left.finished.length === 0 && left.tries.size === 0 && nextSentence(2, left.tries).index === 0);
  const late = roundsOf(2, [row(0, R, local(2026, 11, 6, 23)), row(1, R, local(2026, 11, 7, 1))]);
  ck("the day runs from 4am: 1am is still the night before", late.finished.length === 1);
  const whole = roundsOf(2, [row(0, R, local(2026, 11, 6)), row(1, R, local(2026, 11, 6))]);
  ck("a round finished on an earlier day stays counted", whole.finished.length === 1 && whole.tries.size === 0);
}
{
  const { finished, tries } = roundsOf(1, [row(5, R)]);
  ck("an answer to a sentence the text doesn't have is ignored", !finished.length && !tries.size);
}

// ── What the list says ──────────────────────────────────────────────────
console.log("What the list says");
const full = (n, verdict, at) => Array.from({ length: n }, (_, i) => row(i, verdict, at));
{
  const st = dialogueStatus(4, [], TODAY);
  ck("a text not started says how long it is", statusLine(4, st, TODAY) === "4 sentences");
}
{
  const st = dialogueStatus(4, [row(0, R), row(1, W)], TODAY);
  ck("a first round under way says how far", statusLine(4, st, TODAY) === "4 sentences · 2 done");
  ck("and not the next morning", statusLine(4, dialogueStatus(4, [row(0, R), row(1, W)], "2026-11-08"), "2026-11-08") === "4 sentences");
}
{
  const at = local(2026, 11, 7);
  const rows = [row(0, W, at), row(1, R, at), row(2, R, at), row(3, R, at), row(0, R, at)];
  ck("a finished one says how many times, when, and how it went",
     statusLine(4, dialogueStatus(4, rows, TODAY), TODAY) === "Gone through once · last today, 3 of 4 sentences right", statusLine(4, dialogueStatus(4, rows, TODAY), TODAY));
  ck("another day it names the day",
     statusLine(4, dialogueStatus(4, rows, "2026-11-20"), "2026-11-20") === "Gone through once · last on Nov 7, 3 of 4 sentences right");
}
{
  const rows = [...full(2, R, local(2026, 11, 7)), ...full(2, R, local(2026, 11, 8))];
  ck("twice", statusLine(2, dialogueStatus(2, rows, "2026-11-08"), "2026-11-08") === "Gone through twice · last today, 2 of 2 sentences right");
  ck("then a number", statusLine(2, dialogueStatus(2, [...rows, ...full(2, R, local(2026, 11, 8, 12))], "2026-11-08"), "2026-11-08").startsWith("Gone through 3 times"));
  const again = dialogueStatus(2, [...rows, row(0, R, local(2026, 11, 9))], "2026-11-09");
  ck("going through it again says how far today",
     statusLine(2, again, "2026-11-09") === "Gone through twice · last on Nov 8, 2 of 2 sentences right · 1 done today", statusLine(2, again, "2026-11-09"));
}
{
  const st = dialogueStatus(2, full(2, R, local(2026, 11, 1)), "2026-12-25");
  const page = fs.readFileSync(new URL("../../src/DialoguesPage.jsx", import.meta.url), "utf8");
  ck("however long ago, the app doesn't ask for it to be done again (owner, 2026-11-07)",
     !("due" in st) && !("isDue" in st) && !/due|comes back|again\b.*(tomorrow|today)/i.test(statusLine(2, st, "2026-12-25")) && !/Due today|comes back the next|whenLine|scheduleOf/.test(page));
}

// ── The server ──────────────────────────────────────────────────────────
console.log("The server");
const user = { id: "u-1" };
const store = () => ({ rows: [], async save(r) { this.rows.push(r); return { row: { answered_at: NOW } }; } });
const asked = [];
const ask = (reply) => async ({ apiKey, prompt }) => { asked.push({ apiKey, prompt }); return reply; };
const d = DIALOGUE_OF["leccion12-1"];
const at = d.items.indexOf(asleep);
const key = itemKey(d.id, 1, at);
{
  const s = store();
  asked.length = 0;
  const { status, json } = await handleExerciseRequest({ body: { action: "answer", key, typed: "duermo muy mal estos dias" }, user, store: s, apiKey: () => ({ key: "k" }), ask: ask(null) });
  ck("the text's own Spanish is right and kept, and Claude isn't asked",
     status === 200 && json.answer.verdict === "right" && json.answer.markedBy === "key" && json.saved === true && asked.length === 0 &&
     s.rows[0].item_key === key && s.rows[0].lesson === d.id && s.rows[0].prompt === asleep.prompt);
}
{
  const s = store();
  asked.length = 0;
  const { status, json } = await handleExerciseRequest({
    body: { action: "answer", key, typed: "Estoy durmiendo muy mal estos días." }, user, store: s, apiKey: () => ({ key: "sk-ant-test" }),
    ask: ask({ verdict: "right", note: "", correct: "" }),
  });
  const p = asked[0]?.prompt || "";
  ck("other words go to Claude, which can call them right, and they are kept",
     status === 200 && json.answer.verdict === "right" && json.answer.markedBy === "claude" && s.rows.length === 1 && s.rows[0].marked_by === "claude");
  ck("Claude is told the English, who says it, the text's Spanish and the whole text",
     p.includes(`Item: ${asleep.prompt}`) && p.includes(`Said by: ${asleep.who}`) && p.includes(`The key's answers: ${asleep.answer}`) &&
     p.includes("The lesson's text:") && p.includes("Lo que pasa es que me despierto") && p.includes("Any correct, natural Spanish"));
}
{
  const s = store();
  const { status, json } = await handleExerciseRequest({ body: { action: "answer", key, typed: "No sé" }, user, store: s, apiKey: () => ({ error: "Connect", code: "byok_required", status: 402 }), ask: ask(null) });
  ck("with no Claude account of their own the answer is Almost, says so, and is kept (owner, 2026-12-21)",
     status === 200 && json.answer.verdict === "almost" && /isn't connected/.test(json.answer.note) && json.answer.correct === "" + (findItem(DIALOGUES_BY_ID, key)?.item.answer ?? "") && s.rows.length === 1 && s.rows[0].marked_by === "key" && s.rows[0].rule === "no_account", JSON.stringify(json));
}
{
  const { status, json } = await handleExerciseRequest({ body: { action: "answer", key: `${DIALOGUE_PREFIX}leccion8-anexo/1/1`, typed: "x" }, user, store: store(), apiKey: () => ({ key: "k" }), ask: ask(null) });
  ck("a sentence the app doesn't have is refused", status === 400 && json.code === "no_item");
}
{
  // The two pages share a table and read only their own rows.
  const seen = [];
  const chain = (name) => ({
    select() { return this; },
    eq() { return this; },
    like(col, pattern) { seen.push(["like", name, col, pattern]); return this; },
    not(col, op, pattern) { seen.push(["not", name, col, op, pattern]); return this; },
    order() { return this; },
    range() { return Promise.resolve({ data: [], error: null }); },
  });
  const supabase = { from: chain };
  await loadAnswers({ supabase, userId: "u-1", dialogues: true });
  await loadAnswers({ supabase, userId: "u-1" });
  ck("Dialogues reads its own answers, and Exercises everything else",
     JSON.stringify(seen) === JSON.stringify([
       ["like", "es_exercise_answers", "item_key", `${DIALOGUE_PREFIX}%`],
       ["not", "es_exercise_answers", "item_key", "like", `${DIALOGUE_PREFIX}%`],
     ]), JSON.stringify(seen));
}
{
  // An answer said in a live class with Laura counts on Stats only.
  const data = [
    { item_key: "leccion14/9/1", typed: "a", verdict: "right", marked_by: "key", answered_at: "2026-11-24T10:00:00Z" },
    { item_key: "leccion14/9/2", typed: "b", verdict: "wrong", marked_by: "class", answered_at: "2026-11-25T17:00:00Z" },
  ];
  const chain = () => ({ select() { return this; }, eq() { return this; }, like() { return this; }, not() { return this; }, order() { return this; }, range() { return Promise.resolve({ data, error: null }); } });
  const { answers } = await loadAnswers({ supabase: { from: chain }, userId: "u-1" });
  ck("an answer said in class isn't shown on the Exercises or Dialogues page", answers.length === 1 && answers[0].key === "leccion14/9/1", JSON.stringify(answers));
}

// ── The tutor ───────────────────────────────────────────────────────────
console.log("The tutor");
{
  const ctx = {
    lesson: d.title, number: 0, title: "The lesson's dialogue", instruction: "Traduce", english: "Translate",
    items: [{ number: 1, prompt: "Paola has trouble sleeping.", answer: "Paola tiene problemas para dormir.", answered: true, typed: "x", verdict: "wrong", correct: "Paola tiene problemas para dormir.", why: "Because." }, { number: 2, prompt: "Paola: I'm sleeping very badly.", answer: "Duermo muy mal.", answered: false }],
    focus: 2, last: 1,
  };
  ck("the panel names a text by its title", exerciseLabel(ctx) === "The lesson's dialogue, 2: Paola: I'm sleeping very badly.", exerciseLabel(ctx));
  ck("with nothing being answered, just its title", exerciseLabel({ ...ctx, focus: 0 }) === "The lesson's dialogue");
  ck("a question is kept with what it was about", exerciseAbout(ctx).startsWith("The lesson's dialogue, number 2:"), exerciseAbout(ctx));
  const sent = exerciseContext(ctx);
  ck("the tutor gets every sentence, with what was typed only once answered",
     sent.items.length === 2 && sent.items[0].typed === "x" && sent.items[0].why === "Because." && !sent.items[1].typed && sent.focus === 2 && sent.last === 1);
  const longest = Math.max(...DIALOGUES.map((x) => x.items.length));
  const longestLine = Math.max(...DIALOGUES.flatMap((x) => x.items.map((it) => it.prompt.length + (it.who?.length || 0) + 2)));
  ck("the longest text fits what the tutor is sent", longest <= 60 && longestLine <= 800, `${longest} sentences, ${longestLine} characters`);
}

ck.done();
