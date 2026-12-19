// The lesson test by kind in the browser (2026-11-26): everything is answered
// on the test page itself, flashcards too (owner: "the test should be
// self-contained"), and opening it leaves the page at its top (owner: "it
// took me to part 4 first").
//
// What must hold, in plain words:
//   - Lessons has "Test this lesson" on a lesson, and it opens the test;
//   - after Start, the page is still at its top and no answer box has the
//     cursor;
//   - the flashcards are asked on the page, one at a time: the right answer is
//     marked Correct, a wrong one is not, and Next moves to the next card;
//   - there is no button sending you to Cards, and no Hint anywhere.
//
// On a French lesson since 2026-12-12: every Spanish lesson now has the test
// of sentences alone (es-lesson-test-sentences-page), and French lessons keep
// the test by kind. The deck is a stand-in: Leçon 1's first 25 cards, each
// studied French side up 30 days ago, so every one of them is asked.

import { checker } from "../check.mjs";
import { openApp, pageOf, cardsSaved } from "../harness.mjs";
import lecon1 from "../../src/data/lessons/lecon1.js";

const ck = checker();
const DAY = 86400000, now = Date.now();
const USER = "00000000-0000-0000-0000-000000000001";
const deck = lecon1.cards.slice(0, 25).map(([front, back, category], i) => ({
  id: 9000 + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: "lesson:lecon1",
  next_due_at: new Date(now + 10 * DAY).toISOString(), lapses: 0, stability: 20, difficulty: 5, fsrs_state: 2, reps: 3,
  last_review: new Date(now - 30 * DAY).toISOString(), last_answer_correct: true,
  en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
}));
const byId = new Map(deck.map((c) => [c.id, c]));
// What the app saves for a test's cards (2026-11-29: "Test card answers count
// as normal reviews"): the record of each answer, and each card's schedule.
const saved = [], patched = [];
const bodyOf = (r) => { try { return JSON.parse(r.request().postData() || "null"); } catch { return null; } };

const { browser, page } = await openApp({
  ready: "[data-module]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "fr"), USER);
    await p.route("**/rest/v1/user_cards*", (r) => {
      if (r.request().method() === "GET") return r.fulfill({ json: pageOf(r.request().url(), deck) });
      patched.push(bodyOf(r));
      return cardsSaved(r);
    });
    await p.route("**/rest/v1/card_reviews*", (r) => {
      if (r.request().method() === "GET") return r.fulfill({ json: [] });
      const b = bodyOf(r);
      saved.push(...(Array.isArray(b) ? b : [b]));
      return r.fulfill({ status: 201, json: [] });
    });
  },
});
try {
  await page.click('[data-tour="nav-lessons"]');
  await page.waitForSelector("[data-lesson-test-open='lecon1']", { timeout: 10000 });
  ck("Lessons has Test on Leçon 1", true);
  const row = await page.$eval("[data-tour-lesson='lecon1']", (el) => ({ h: Math.round(el.getBoundingClientRect().height), count: el.querySelector("[data-lesson-count]")?.textContent, text: el.textContent }));
  ck("the lesson card is one row, under 90px tall", row.h < 90, `${row.h}px`);
  ck("it says 57 cards, not N of M cards in your deck", row.count === "57 cards" && !/in your deck/.test(row.text), row.count);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-lessons.png") });
  await page.click("[data-lesson-test-open='lecon1']");
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 10000 });
  await page.waitForTimeout(800);

  const top = await page.$eval("[data-lesson-test-page]", (el) => el.scrollTop);
  ck("after Start the page is still at its top", top === 0, `scrolled ${top}px`);
  const focused = await page.evaluate(() => document.activeElement?.tagName || "");
  ck("no answer box has the cursor", !/INPUT|TEXTAREA/.test(focused), focused);
  ck("nothing sends you to Cards", (await page.$$("[data-lesson-test-cards]")).length === 0);
  const hints = await page.$$("[data-ex-hint-btn], [data-dialogue-hint-btn]");
  ck("no Hint button anywhere", hints.length === 0, String(hints.length));

  // Owner, 2026-11-28: "Words" is Vocab, Grammar is one section numbered
  // 1, 2, 3… for the test, and the numbers sit on their sentence's line.
  const layout = await page.evaluate(() => {
    const part = (id) => document.querySelector(`[data-lesson-test-part='${id}']`);
    const nums = (sel) => [...part("grammar").querySelectorAll(sel)].map((el) => el.textContent.trim());
    // How far the number's text ends from the end of the item's first words,
    // in pixels: 0 or 1 when they share a line, about 7 when the number
    // floats above it, as it did.
    const textRect = (el) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
      const node = walk.nextNode();
      const r = document.createRange(); r.selectNodeContents(node);
      return r.getClientRects()[0];
    };
    return {
      vocab: part("words")?.querySelector("span")?.textContent,
      titles: [...document.querySelectorAll("[data-lesson-test-part]")].map((el) => el.querySelector("span")?.textContent),
      sentenceNumbers: [...part("text").querySelectorAll("[data-dialogue-number], [data-ex-number]")].map((el) => el.textContent.trim()),
      lines: (part("text").textContent.match(/(\d+) more sentences? after this one/) || [])[1],
      numbers: nums("[data-ex-number]"),
      boxes: [...part("grammar").querySelectorAll("[data-test-exercise]")].filter((el) => getComputedStyle(el).borderTopWidth !== "0px" && getComputedStyle(el).borderLeftWidth !== "0px").length,
      ejercicio: /Ejercicio/i.test(part("grammar").textContent),
      textNumbers: [...part("text").querySelectorAll("[data-dialogue-number]")].map((el) => el.textContent.trim()),
      numberGaps: [...document.querySelectorAll("[data-ex-item]")].map((li) =>
        Math.round(Math.abs(textRect(li.querySelector("[data-ex-number]")).bottom - textRect(li.children[1]).bottom))),
    };
  });
  ck("the first part is called Vocab", layout.vocab === "Vocab", layout.vocab);
  // Leçon 1's test is by kind (owner, 2026-11-28): Grammar is the
  // sheet's 16 être sentences; Sentences the dialogue's lines, then the
  // sheet's sentences to translate, numbered on.
  ck("the sections are Vocab, Grammar and Sentences", layout.titles.join() === "Vocab,Grammar,Sentences", layout.titles.join());
  ck("Grammar is numbered 1 to 16 in order", layout.numbers.join() === Array.from({ length: 16 }, (_, i) => i + 1).join(), layout.numbers.join());
  const firstSheet = Number(layout.sentenceNumbers[1]);
  ck("Sentences: the dialogue's first line is 1, the sheet's sentences numbered on after the dialogue's lines", layout.sentenceNumbers[0] === "1" && firstSheet > 2 && Number(layout.sentenceNumbers[2]) === firstSheet + 1, layout.sentenceNumbers.slice(0, 3).join());
  ck("no \"more sentences after this one\" line", !/more sentences? after this one/.test(await page.textContent("[data-lesson-test-part='text']")));
  ck("with no box and no Ejercicio heading per exercise", layout.boxes === 0 && !layout.ejercicio, `${layout.boxes} boxes`);
  ck("Text is numbered from 1 too", layout.textNumbers[0] === "1", layout.textNumbers.join());
  ck("every Grammar number sits on its first line, not above it", layout.numberGaps.every((d) => d <= 3), layout.numberGaps.join());

  // Owner, 2026-12-09: "one fucking instruction at the fucking top!" The
  // Sentences section has one instruction, above sentence 1, and none
  // between its sentences: not the sheet's, not one for the dialogue's lines.
  const instr = await page.evaluate(() => {
    const part = document.querySelector("[data-lesson-test-part='text']");
    const els = [...part.querySelectorAll("[data-lesson-test-instruction]")];
    const first = part.querySelector("[data-dialogue-number], [data-ex-number]");
    return {
      count: els.length,
      text: els[0]?.textContent,
      above: !!(els[0] && first && (els[0].compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)),
      others: part.querySelectorAll("[data-test-dialogue-instruction], [data-test-exercise]").length,
      sheet: /Traducir|Translate these/.test(part.textContent),
      notes: part.querySelectorAll("[data-ex-note]").length,
    };
  });
  ck("Sentences has one instruction, above sentence 1", instr.count === 1 && instr.text === "Translate each sentence into French, or into English where it is in French." && instr.above, `${instr.count}: ${instr.text}`);
  ck("and no other instruction between its sentences", instr.others === 0 && !instr.sheet && instr.notes === 0, JSON.stringify(instr));

  // Owner, 2026-11-28: "remove the numbers from vocab cards".
  ck("the Vocab card shows no number", (await page.$("[data-lesson-test-part='words'] [data-test-card-number]")) === null);
  const key = await page.getAttribute("[data-test-card]", "data-test-card");
  const [id, dir] = key.split(":");
  const c = byId.get(Number(id));
  const right = (dir === "fr" ? c.back : c.front).split(/[;,(]/)[0].trim();
  await page.fill("[data-test-card-input]", right);
  await page.press("[data-test-card-input]", "Enter");
  await page.waitForSelector("[data-test-card-verdict]", { timeout: 5000 });
  const v1 = await page.getAttribute("[data-test-card-verdict]", "data-test-card-verdict");
  ck("the right answer is marked Correct", v1 === "correct" || v1 === "close", `${v1} for "${right}"`);
  await page.click("[data-test-card-next]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  const key2 = await page.getAttribute("[data-test-card]", "data-test-card");
  ck("Next shows another card", key2 !== key, key2);
  await page.fill("[data-test-card-input]", "zzzz");
  await page.press("[data-test-card-input]", "Enter");
  await page.waitForSelector("[data-test-card-verdict]", { timeout: 5000 });
  const v2 = await page.getAttribute("[data-test-card-verdict]", "data-test-card-verdict");
  ck("a wrong answer is marked wrong", v2 === "wrong", v2);
  ck("and offers My answer should be accepted, as Cards does", (await page.$("[data-test-card-accept]")) !== null);
  ck("the card stays on screen until Next", (await page.getAttribute("[data-test-card]", "data-test-card")) === key2);
  // SHOT=<file>: a picture of the page with the wrong answer marked.
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.click("[data-test-card-next]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  const fig = await page.textContent("[data-lesson-test-figure='words']");
  ck("Vocab counts both answers, one right", /^2 of 20 cards answered · 1 right/.test(fig), fig);
  // Neither card answered today, nor since its last counted answer 30 days
  // ago: both answers count as reviews, and each card's schedule is saved.
  await page.waitForTimeout(800);
  const rows = saved.filter((r) => r && r.card_id != null);
  ck("each test card's answer is saved as a counted review", rows.length === 2 && rows.every((r) => r.counted === true), JSON.stringify(rows.map((r) => [r.card_id, r.counted, r.correct])));
  ck("the right answer right and the wrong one wrong", rows.some((r) => r.correct === true) && rows.some((r) => r.correct === false));
  ck("and each card's new schedule is saved", patched.filter((b) => b && ("stability" in b || "en_stability" in b)).length === 2, String(patched.length));

  // Owner, 2026-12-08: "the test should immediately indicate a fail when you
  // cannot mathematically pass". Vocab has 20 cards and needs 16, so a 5th
  // wrong card ends the test as Not passed, with the rest unanswered.
  for (let i = 0; i < 3; i++) {
    await page.click("[data-test-card-dontknow]");
    await page.click("[data-test-card-next]");
    await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  }
  ck("4 wrong of 20 in Vocab: the test goes on", (await page.$("[data-lesson-test-result]")) === null);
  await page.click("[data-test-card-dontknow]");
  await page.click("[data-test-card-next]");
  // Owner, 2026-12-11: "we need to give the user some notification, not just
  // an abrupt jump". The screen greys out and a Test over card says why, for
  // 5 seconds, before the result.
  await page.waitForSelector("[data-lesson-test-ending='in']", { timeout: 5000 });
  const ending = await page.evaluate(() => {
    const el = document.querySelector("[data-lesson-test-ending]");
    const st = getComputedStyle(el);
    const page = document.querySelector("[data-lesson-test-page] > div");
    return {
      line: document.querySelector("[data-lesson-test-ending-line]")?.textContent,
      fixed: st.position === "fixed" && st.top === "0px" && st.left === "0px",
      covers: el.getBoundingClientRect().width === innerWidth && el.getBoundingClientRect().height === innerHeight,
      inert: page?.inert === true,
      typing: document.activeElement?.matches?.("input, textarea") || false,
      result: !!document.querySelector("[data-lesson-test-result]"),
    };
  });
  ck("the 5th wrong greys out the screen with a Test over card", ending.fixed && ending.covers, JSON.stringify(ending));
  ck("which says why the test is over", ending.line === "That was your fifth wrong card, so you can’t reach the 16 you need.", ending.line);
  ck("the test behind it can't be typed in", ending.inert && !ending.typing, JSON.stringify(ending));
  ck("and the result isn't shown yet", !ending.result);
  await page.waitForTimeout(3000);
  ck("the card is still there 3 seconds later", (await page.getAttribute("[data-lesson-test-ending]", "data-lesson-test-ending").catch(() => null)) === "in");
  await page.waitForSelector("[data-lesson-test-result]", { timeout: 6000 });
  // The card, the grey and the test fade out together, then the result in.
  const gone = await page.evaluate(() => ({ card: !!document.querySelector("[data-lesson-test-ending]"), page: document.querySelector("[data-lesson-test-page] > div")?.inert }));
  ck("then the card goes and the result shows", !gone.card && gone.page === false, JSON.stringify(gone));
  const res = await page.getAttribute("[data-lesson-test-result]", "data-lesson-test-result");
  const why = await page.textContent("[data-lesson-test-stopped]").catch(() => "");
  ck("the 5th wrong ends it at once as Not passed", res === "not-passed", res);
  ck("and says where and why it stopped", why === "The test stopped after 6 of 20 cards in Vocab, because too many were wrong to reach the 16 needed.", why);
  const lines = await page.$$eval("[data-lesson-test-result-part]", (els) => els.map((el) => el.textContent));
  ck("sections never reached say so, not 0 right", lines[1] === "Grammar: not reached, as the test stopped before it." && lines[2] === "Sentences: not reached, as the test stopped before it.", lines.join(" | "));
  ck("no question is left to answer", (await page.$$("[data-test-card-input], [data-lesson-test-part]")).length === 0);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(".png", "-stopped.png") });

  // Owner, 2026-12-09: "stop with the carry on test thing, if we leave the
  // test is done and we have to restart it". A test left half done is ended:
  // Lessons says Test, not Carry on test, and Test shows Start, not the old
  // test. The last result stays.
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 10000 });
  await page.click("[data-test-card-dontknow]");
  await page.click("[data-test-card-next]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  await page.click("[data-lesson-test-back]");
  await page.waitForSelector("[data-lesson-test-open='lecon1']", { timeout: 10000 });
  const label = (await page.textContent("[data-lesson-test-open='lecon1']")).trim();
  ck("after leaving a test, Lessons says Test, not Carry on test", label === "Test", label);
  await page.click("[data-lesson-test-open='lecon1']");
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  ck("and Test shows Start, with no question from the test left", (await page.$$("[data-test-card-input], [data-lesson-test-part]")).length === 0);
  ck("the last result stays as it was", (await page.getAttribute("[data-lesson-test-result]", "data-lesson-test-result")) === "not-passed");
  // A reload of the test page is not leaving it: the test stays, with its
  // answer.
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 10000 });
  await page.click("[data-test-card-dontknow]");
  await page.click("[data-test-card-next]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  await page.waitForTimeout(1000);
  await page.reload();
  await page.waitForSelector("[data-lesson-test-figure='words']", { timeout: 15000 }).catch(() => null);
  const after = await page.textContent("[data-lesson-test-figure='words']").catch(() => "");
  ck("a reload of the test page keeps the test under way, with its answer", /^1 of 20 cards answered/.test(after), after);
} finally {
  await browser.close();
}
ck.done();
