// The first load of a visit (owner, 2026-12-03: "it still has the loading
// screens that take several seconds"; "it's mostly when i first load the
// page"). Three waits for the server went on 2026-12-04:
//   - the app opens on the sign-in the browser kept, with the kept deck on
//     screen, while the server renews the sign-in's pass (src/App.jsx);
//   - the question about the account no longer holds up the reads of the
//     cards, scores and answers (src/FlashcardApp.jsx);
//   - Exercises, Dialogues and a lesson's test show the answers the browser
//     kept, without waiting for the server's (src/lib/answersCopy.js).
// And a sign-in the server says has ended still leads to the sign-in page,
// with the browser's copies left as they were.

import { checker } from "../check.mjs";
import { openApp, pageOf, cardsSaved } from "../harness.mjs";
import leccion1 from "../../src/data/lessons/es/leccion1.js";

const ck = checker();
const USER = "00000000-0000-0000-0000-000000000001";

// ── The copy itself, with a stand-in for the browser's storage ───────────
{
  const store = {};
  Object.defineProperties(store, {
    getItem: { value: (k) => (k in store ? store[k] : null) },
    setItem: { value: (k, v) => { store[k] = String(v); } },
    removeItem: { value: (k) => { delete store[k]; } },
  });
  globalThis.localStorage = store;
  const { readAnswersCopy, writeAnswersCopy, clearAnswersCopies, keptAnswer } = await import("../../src/lib/answersCopy.js");
  const answers = [{ key: "a/1/1", typed: "soy", verdict: "right", markedBy: "key", note: "", correct: "", answeredAt: "2026-12-04T10:00:00+00:00" }];
  const accepted = { "a/1/2": new Set(["yo soy", "soy yo"]), "\u0000rejected": { "a/1/3": ["es"] } };
  writeAnswersCopy("exercises", "es", USER, { answers, accepted });
  const back = readAnswersCopy("exercises", "es", USER);
  ck("a copy read back has the same answers", JSON.stringify(back?.answers) === JSON.stringify(answers));
  ck("and the accepted answers as sets of lines", back?.accepted["a/1/2"] instanceof Set && back.accepted["a/1/2"].has("soy yo") && back.accepted["\u0000rejected"]["a/1/3"][0] === "es");
  ck("another course has no copy", readAnswersCopy("exercises", "fr", USER) === null && readAnswersCopy("dialogues", "es", USER) === null);
  writeAnswersCopy("dialogues", "es", USER, { answers, accepted: {} });
  writeAnswersCopy("exercises", "es", "someone-else", { answers, accepted: {} });
  const long = Array.from({ length: 4000 }, (_, i) => ({ ...answers[0], key: `a/1/${i}`, note: "x".repeat(120) }));
  writeAnswersCopy("exercises", "es", USER, { answers: long, accepted: {} });
  ck("a copy too long to keep isn't kept, and the old one goes", readAnswersCopy("exercises", "es", USER) === null);
  writeAnswersCopy("exercises", "es", USER, { answers, accepted });
  clearAnswersCopies(USER);
  ck("signing out clears that person's copies, both kinds", readAnswersCopy("exercises", "es", USER) === null && readAnswersCopy("dialogues", "es", USER) === null);
  ck("and leaves another person's", readAnswersCopy("exercises", "es", "someone-else") !== null);
  store.setItem(`answers-copy:exercises:es:${USER}`, "{not json");
  ck("a copy that can't be read counts as none", readAnswersCopy("exercises", "es", USER) === null);
  ck("an answer is kept without what a page adds to it", JSON.stringify(Object.keys(keptAnswer({ ...answers[0], ticket: 3, unsaved: false, index: 2 }))) === JSON.stringify(Object.keys(answers[0])));
  delete globalThis.localStorage;
}

// ── In the app ───────────────────────────────────────────────────────────
const DAY = 86400000, now = Date.now();
const deck = leccion1.cards.slice(0, 25).map(([front, back, category], i) => ({
  id: 9000 + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: "lesson:leccion1",
  next_due_at: new Date(now + 10 * DAY).toISOString(), lapses: 0, stability: 20, difficulty: 5, fsrs_state: 2, reps: 3,
  last_review: new Date(now - 30 * DAY).toISOString(), last_answer_correct: true,
  en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
}));
const answeredAt = new Date(now - 60000).toISOString();
const row = (item_key) => ({ item_key, typed: "soy", verdict: "right", marked_by: "key", note: "", correct: "", answered_at: answeredAt });

// What has been asked of the server, and what is being held back.
const seen = { cards: 0, answers: 0, token: 0, user: 0 };
const hold = { token: null, user: null, answers: null };
let tokenRefused = false;
let session = null;
const gate = (name) => { let open; hold[name] = new Promise((r) => { open = r; }); return () => { hold[name] = null; open(); }; };
const until = async (test, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { if (test()) return true; await new Promise((r) => setTimeout(r, 40)); } return test(); };

const { browser, page } = await openApp({
  ready: "[data-module]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "es"), USER);
    await p.route("**/rest/v1/es_user_cards*", (r) => {
      if (r.request().method() !== "GET") return cardsSaved(r);
      seen.cards++;
      return r.fulfill({ json: pageOf(r.request().url(), deck) });
    });
    await p.route("**/rest/v1/es_exercise_answers*", async (r) => {
      if (hold.answers) await hold.answers;
      seen.answers++;
      return r.fulfill({ json: [row(/item_key=like\./.test(r.request().url()) ? "dialogo-first-load/1" : "first-load/1/1")] });
    });
    await p.route("**/rest/v1/es_exercise_disputes*", (r) => r.fulfill({ json: [] }));
    await p.route("**/auth/v1/token*", async (r) => {
      seen.token++;
      if (hold.token) await hold.token;
      if (tokenRefused) return r.fulfill({ status: 400, json: { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" } });
      return r.fulfill({ json: { ...session, expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 } });
    });
    // The stand-in server keeps what every suite of a run saved for the
    // account, and es-lesson-test-page, which runs before this one, leaves
    // Lesson 1's test under way: the page then has no Start button (GitHub's
    // run on bdb1a93 failed on that, 2026-12-04). So the account is answered
    // here as a new one, whatever ran before.
    await p.route("**/auth/v1/user*", async (r) => {
      if (r.request().method() !== "GET") return r.continue();
      seen.user++;
      if (hold.user) await hold.user;
      const response = await r.fetch();
      return r.fulfill({ response, json: { ...(await response.json()), user_metadata: {} } });
    });
  },
});
const openTest = async () => {
  await page.click('[data-tour="nav-lessons"]');
  await page.waitForSelector("[data-lesson-test-open='leccion1']", { timeout: 10000 });
  await page.click("[data-lesson-test-open='leccion1']");
  await page.waitForSelector("[data-lesson-test-start]", { timeout: 10000 });
};
const copyOf = (kind) => page.evaluate(([k, u]) => JSON.parse(localStorage.getItem(`answers-copy:${k}:es:${u}`) || "null"), [kind, USER]);
const expirePass = () => page.evaluate(() => {
  const kept = JSON.parse(localStorage.getItem("sb-127-auth-token"));
  localStorage.setItem("sb-127-auth-token", JSON.stringify({ ...kept, expires_at: Math.floor(Date.now() / 1000) - 600 }));
});
try {
  session = await page.evaluate(() => JSON.parse(localStorage.getItem("sb-127-auth-token")));

  // The answers the server sent are kept in the browser.
  await openTest();
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  await until(() => seen.answers >= 2);
  await page.waitForTimeout(300);
  const ex = await copyOf("exercises"), dg = await copyOf("dialogues");
  ck("the exercise answers the server sent are kept in the browser", ex?.answers?.length === 1 && ex.answers[0].key === "first-load/1/1" && ex.answers[0].answeredAt === answeredAt, JSON.stringify(ex)?.slice(0, 120));
  ck("and the dialogue answers", dg?.answers?.length === 1 && dg.answers[0].key === "dialogo-first-load/1", JSON.stringify(dg)?.slice(0, 120));

  // The next visit: a test can start while the server's answers are still on their way.
  let release = gate("answers");
  let before = seen.answers;
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("[data-module]", { timeout: 20000 });
  await openTest();
  const start = await page.$eval("[data-lesson-test-start]", (b) => ({ off: b.disabled, text: b.textContent.trim() }));
  ck("a lesson's test can start before the server has sent the answers", !start.off && !/Loading/.test(start.text) && seen.answers === before, JSON.stringify(start));
  release();
  ck("the server's answers still arrive afterwards", await until(() => seen.answers >= before + 2));

  // The question about the account doesn't hold up the read of the cards.
  release = gate("user");
  before = seen.cards;
  const asked = seen.user;
  await page.reload({ waitUntil: "commit" });
  const read = await until(() => seen.cards > before);
  ck("the cards are read while the account question is still unanswered", read && seen.user > asked && hold.user !== null, `cards ${seen.cards - before}, account ${seen.user - asked}`);
  release();
  await page.waitForSelector("[data-module]", { timeout: 20000 });

  // The pass has run out: the kept deck is on screen while the server renews it.
  await page.waitForTimeout(500);
  await expirePass();
  release = gate("token");
  before = seen.cards;
  const renewals = seen.token;
  await page.reload({ waitUntil: "commit" });
  const shown = await page.waitForSelector("[data-module]", { timeout: 5000 }).then(() => true).catch(() => false);
  const text = await page.evaluate(() => document.body.innerText);
  ck("with the pass run out, the app is on screen before the server has renewed it", shown && seen.token > renewals && hold.token !== null, `renewals asked ${seen.token - renewals}`);
  ck("with no Loading… and from the deck the browser kept", !/Loading…/.test(text) && seen.cards === before, text.slice(0, 60).replace(/\s+/g, " "));
  release();
  ck("once it is renewed, the cards are read from the server", await until(() => seen.cards > before));

  // The server says the sign-in has ended: the sign-in page, and the copies stay.
  await page.waitForTimeout(500);
  await expirePass();
  tokenRefused = true;
  await page.reload({ waitUntil: "commit" });
  const signIn = await page.waitForSelector('input[type="email"]', { timeout: 10000 }).then(() => true).catch(() => false);
  ck("a sign-in the server says has ended leads to the sign-in page", signIn && (await page.$("[data-module]")) === null);
  const left = await page.evaluate((u) => ({ deck: localStorage.getItem(`deck-cache:es:${u}`) !== null, answers: localStorage.getItem(`answers-copy:exercises:es:${u}`) !== null, course: localStorage.getItem(`course:${u}`) }), USER);
  ck("and the browser's copies stay as they were, as before", left.deck && left.answers && left.course === "es", JSON.stringify(left));
} finally {
  await browser.close();
}
ck.done();
