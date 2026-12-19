// Shared setup for the browser suites.
//
// Every suite drives the real built app in headless Chromium against the mock
// Supabase in tests/mock-supabase.mjs, and asserts on MEASURED values —
// geometry, computed styles, request payloads — not on intent.
//
// Two rules learned the hard way, both from checks that passed while the app
// was wrong (or failed while it was right):
//
//   1. Write the assertion from the REQUIREMENT, not from the implementation.
//      A check derived from the code you just wrote can only confirm that
//      code. "The sidebar shrinks when the panel opens" passed for weeks; the
//      sidebar shrinking WAS the bug.
//   2. Never bake in a magic number that describes fixture data. Read it back
//      from the fixture. A hard-coded deck size silently goes stale and then
//      reports a failure the app didn't cause.

import { chromium } from "playwright-core";

export { checker } from "./check.mjs";

const CHROME =
  process.env.CHROME_PATH || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
export const APP = process.env.APP_URL || "http://localhost:5173";
export const MOCK = process.env.MOCK_URL || "http://127.0.0.1:5999";

// A JWT-shaped token whose payload decodes to the mock user. The app only
// base64-decodes the middle segment, so it needs no signature.
const SESSION = {
  access_token:
    "h.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDEiLCJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20ifQ.s",
  refresh_token: "r",
  token_type: "bearer",
  user: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "test@example.com",
    aud: "authenticated",
  },
};

// studyMode: the app opens in typing mode for a new student and remembers the
// last choice. Suites were written against flip mode, so that is what they get
// unless they ask; pass null to open as a brand-new student with no choice
// stored.
// `app`: another build of the app to open (the statusline suite runs one with
// the test account as admin).
// `tour`: the first-visit tour comes up once for every student. Every suite
// opens as a student who has seen it unless it passes `tour: true`.
// `ready`: what to wait for before handing the page over; a new student's
// Cards page has no "Previous card".
export const TOUR_SEEN_KEY = "tour-shown:00000000-0000-0000-0000-000000000001";
export async function openApp({ width = 1400, height = 900, route, studyMode = "flip", app = APP, tour = false, ready = 'button:has-text("Previous card")' } = {}) {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message.slice(0, 180)));
  page.on("dialog", (d) => d.accept());

  await page.goto(app);
  await page.evaluate(([mode, tour, tourKey]) => {
    if (mode) localStorage.setItem("study-mode", mode);
    else localStorage.removeItem("study-mode");
    if (tour) localStorage.removeItem(tourKey);
    else localStorage.setItem(tourKey, "1");
  }, [studyMode, tour, TOUR_SEEN_KEY]);
  await page.evaluate((s) => {
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({
        ...s,
        expires_at: Math.floor(Date.now() / 1000) + 7200,
        expires_in: 7200,
      })
    );
  }, SESSION);
  // Routes must be registered before the reload that loads the deck.
  if (route) await route(page);
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector(ready, { timeout: 20000 });
  await page.waitForTimeout(600);
  return { browser, page };
}

// One page of rows, as the database serves it. The app reads a deck 1,000
// cards at a time (.range(), sent as offset and limit) until a page comes back
// short; a stand-in that answers every page with the whole deck keeps it
// asking forever once the deck passes 1,000, which every new deck did when
// Laura's Leçons 11 to 20 went in (2026-11-13).
export function pageOf(url, rows) {
  const q = new URL(url).searchParams;
  const offset = Number(q.get("offset") || 0);
  return q.has("limit") ? rows.slice(offset, offset + Number(q.get("limit"))) : rows.slice(offset);
}

// The deck the mock actually served, so suites never hard-code a card count.
export async function servedDeck() {
  const res = await fetch(`${MOCK}/rest/v1/user_cards`);
  return res.json();
}

// What a first block holds, worked out from the serving rules rather than by
// calling the app's own code:
//   • words and phrases are asked both ways, grammar and pronunciation as
//     written; the setting ("fr" | "en" | "mix") picks the ways for words
//   • a way round is dealt if it is due before 4am (the study day ends then,
//     as in the app) or has never been answered; a card put away (its source
//     starts with "archived:") is never dealt
//   • a word is asked one way a day (2026-10-14): of two ways open, a due one
//     before a new one, the one missed last time, else the more overdue
// Only for fixtures smaller than a block, with nothing answered today.
// Returns [{ row, dir }].
const TWO_WAY_DB = new Set(["V", "E"]);
export function firstBlockItems(rows, direction = "mix") {
  // The next 4am, less a millisecond: the end of the student's study day.
  const tonight = new Date();
  if (tonight.getHours() >= 4) tonight.setDate(tonight.getDate() + 1);
  tonight.setHours(4, 0, 0, 0);
  tonight.setTime(tonight.getTime() - 1);
  const out = [];
  for (const row of rows) {
    if (String(row.source || "").startsWith("archived:")) continue;
    const twoWay = TWO_WAY_DB.has(row.category ?? "V");
    const dirs = !twoWay ? ["fr"] : direction === "mix" ? ["fr", "en"] : [direction];
    const col = (d, f) => row[d === "en" ? `en_${f}` : f];
    const isNew = (d) => (col(d, "fsrs_state") ?? 0) === 0;
    const open = dirs.filter((d) => isNew(d) || (col(d, "next_due_at") && new Date(col(d, "next_due_at")) <= tonight));
    const rank = (d) => [isNew(d) ? 1 : 0, col(d, "last_answer_correct") === false ? 0 : 1, Date.parse(col(d, "next_due_at") || 0) || 0];
    const first = [...open].sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    })[0];
    if (first) out.push({ row, dir: first });
  }
  return out;
}

// The answer to a write to the cards: a change (PATCH) gives back the row it
// changed, as the database does, and anything else nothing. The app saves a
// schedule only over one it knows, and takes "no row changed" to mean the card
// was answered in another window.
export const cardsSaved = (r) => r.fulfill({
  status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
  body: r.request().method() === "PATCH" ? '[{"id":1}]' : "[]",
});
// Whether that condition (the request's `or`) lets a write reach `row`.
export function scheduleStands(url, row) {
  const or = new URL(url).searchParams.get("or");
  const m = /(\w*last_review)\.in\.\(([^)]*)\)/.exec(or || "");
  if (!m) return true;
  if (row[m[1]] == null) return or.includes(`${m[1]}.is.null`);
  return m[2].split(",").some((t) => Date.parse(t.replace(/"/g, "")) === Date.parse(row[m[1]]));
}

// user_cards columns the live table declares NOT NULL (read off its schema on
// 2026-09-14). A write setting one to null is refused by Postgres, the whole
// statement with it — which the mock never did, so a reset that sent
// next_due_at: null passed every suite and failed on the live app.
export const USER_CARDS_NOT_NULL = Object.freeze([
  "front", "back", "category", "dates", "flagged_for_review", "box", "next_due_at",
  "lapses", "fsrs_state", "reps", "en_fsrs_state", "en_reps", "en_lapses",
]);
export const nullViolation = (body) =>
  USER_CARDS_NOT_NULL.find((k) => body && k in body && body[k] === null) || null;

export async function finish(browser, ck) {
  // Suites that open a browser per case have already closed theirs and pass
  // null; the tally below is the part they still want.
  if (browser) await browser.close();
  ck.done();
}

// Switch to the Stats view. Clicking the text node alone doesn't navigate —
// the handler is on an ancestor — so walk up until the view actually changes.
export async function gotoStats(page) {
  await page.evaluate(() => {
    const items = [...document.querySelectorAll("aside *")].filter(
      (x) => x.textContent.trim() === "Stats"
    );
    const target = items[items.length - 1];
    for (let el = target; el; el = el.parentElement) {
      el.click();
      if (document.body.innerText.includes("Progress")) return;
    }
  });
  await page.waitForFunction(() => /Progress/.test(document.body.innerText), null, {
    timeout: 8000,
  });
  await page.waitForTimeout(400);
}

// Geometry of the pieces the layout suites care about.
export function layoutProbe(page) {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    const shell = main.parentElement;
    const cs = getComputedStyle(main);
    const aside = document.querySelector("aside");
    // Identified by a marker the component owns. Matching on a line of copy
    // broke when the subtitle was removed; matching on "a fixed panel with a
    // textarea" then matched the tutor as well.
    const sheet = document.querySelector("[data-feedback-sheet]");
    const r = sheet ? sheet.getBoundingClientRect() : null;
    const mainRect = main.getBoundingClientRect();
    const pb = parseFloat(cs.paddingBottom) || 0;
    const account = [...document.querySelectorAll("aside *")].find((n) =>
      /@example\.com/.test(n.textContent || "")
    );
    return {
      padBottom: Math.round(pb),
      padRight: Math.round(parseFloat(cs.paddingRight) || 0),
      boxSizing: cs.boxSizing,
      shellHeight: Math.round(shell.getBoundingClientRect().height),
      mainContentBottom: Math.round(mainRect.bottom - pb),
      sidebarBottom: Math.round(aside.getBoundingClientRect().bottom),
      accountTop: account ? Math.round(account.getBoundingClientRect().top) : null,
      sheet: r
        ? { height: Math.round(r.height), width: Math.round(r.width), top: Math.round(r.top), left: Math.round(r.left) }
        : null,
      // By a marker the component owns, not by its copy. This used to match a
      // line of the tutor's intro paragraph, so deleting that paragraph made
      // every check that asks "is the tutor open" answer no.
      tutorOpen: !!document.querySelector("[data-tutor-panel]"),
      viewport: window.innerHeight,
    };
  });
}

// The flashcard element, found by the property that makes it the card.
export function cardBox(page) {
  return page.evaluate(() => {
    const el = [...document.querySelectorAll("div")].find(
      (d) => getComputedStyle(d).transformStyle === "preserve-3d"
    );
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom),
      width: Math.round(r.width), height: Math.round(r.height),
      centreX: Math.round(r.left + r.width / 2),
      // The prompt, not the instruction line above it ("Present tense, with je").
      front: (() => {
        const face = el.children[0];
        if (!face) return "";
        // Not the lesson's name above a lesson card (.card-badge), nor the instruction line.
        let text = face.innerText;
        for (const skip of [".card-badge", "[data-card-instruction]"]) {
          const t = face.querySelector(skip)?.innerText;
          if (t) text = text.replace(t, "");
        }
        return text.trim().split("\n")[0] || "";
      })(),
      back: el.children[1]?.innerText.split("\n")[0] || "",
    };
  });
}

// Turn the card over by tapping it.
export function tapCard(page) {
  return page.evaluate(() => {
    [...document.querySelectorAll("div")].find((d) => getComputedStyle(d).transformStyle === "preserve-3d")?.click();
  });
}

// Flip mode: the answer buttons are offered once the card is turned. Turn it
// if they aren't there yet, then press the one labelled `label`.
export async function answerCard(page, label) {
  if (!(await page.$(`button:has-text("${label}")`))) { await tapCard(page); await page.waitForTimeout(150); }
  await page.click(`button:has-text("${label}")`);
  await page.waitForTimeout(250);
}

// "CARD 4 OF 75". A retry shows as " · retry" after the same counter.
export function sessionCounter(page) {
  return page.evaluate(() => {
    const m = document.body.innerText.match(/CARD (\d+) OF (\d+)/i);
    return m ? { index: +m[1], total: +m[2] } : null;
  });
}

// Wait until nothing is animating before measuring.
//
// Sampling repeatedly until the value "stops changing" is not good enough: the
// panel easing (cubic-bezier(0.22, 0.61, 0.24, 1)) crawls at the end, so three
// consecutive samples can read identical while the element is still 12px from
// where it lands. Ask the browser instead — getAnimations() knows.
export async function settled(page) {
  await page.waitForFunction(
    () => document.getAnimations().every((a) => a.playState !== "running"),
    null,
    { timeout: 5000 }
  ).catch(() => {});
  await page.waitForTimeout(50);
}

// Turns a switch in the settings menu behind the gear (direction, Type
// answer, Auto-speak, Include lessons, set size), opening it first and
// closing it after.
export async function setting(page, selector) {
  await page.click("[data-settings-toggle]");
  await page.click(`[data-settings-menu] ${selector}`);
  await page.keyboard.press("Escape");
}

export async function enableTypeMode(page) {
  if (!(await page.$('input[placeholder^="Type"]'))) {
    await setting(page, "[data-type-toggle]");
  }
  await page.waitForSelector('input[placeholder^="Type"]', { timeout: 5000 });
}
