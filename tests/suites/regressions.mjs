// Bugs found by driving the app, each with the check that would have caught
// it. Written from the requirement — what the user should see — not from the
// shape of the fix.
import { openApp, checker, finish, settled, servedDeck, firstBlockItems, sessionCounter, cardBox, tapCard } from "../harness.mjs";

const ck = checker();

// ── Leaving a lesson gives the page its column back ──────────────────────
//
// Enter a lesson, open its notes, then leave the lesson WITHOUT closing them.
// The panel goes (it renders nothing without a lesson) but the page went on
// reserving its 460px: a dead strip down the right with nothing in it, and
// no control left on screen to clear it.
{
  const { browser, page } = await openApp({ width: 1600, height: 900 });
  const padRight = () =>
    page.evaluate(() =>
      parseFloat(getComputedStyle(document.querySelector("main")).paddingRight)
    );
  const panelInDom = () =>
    page.evaluate(() => !!document.querySelector("[data-lesson-panel]"));

  // The lessons drop down from Lessons, so it is opened before picking one.
  const openLessons = async () => {
    await page.evaluate(() => [...document.querySelectorAll("aside button")]
      .find((b) => b.textContent.trim() === "Lessons")?.click());
    await settled(page);
  };

  await openLessons();
  const lesson = page.locator('aside button[title^="Study "]').first();
  if (await lesson.count()) {
    await lesson.click();
    await settled(page);
    await page.locator("[data-lesson-toggle]").click();
    await page.waitForSelector("[data-lesson-panel]", { timeout: 3000 }).catch(() => {});
    await settled(page);
    ck("the notes panel makes room for itself", (await padRight()) > 400,
       `${await padRight()}px`);

    // Leave the lesson with the notes still open. This used to be reachable
    // two ways — the lesson chip's × and the Cards nav item — and the × has
    // since gone: the chip was a label sitting beside the notes toggle looking
    // like a second switch. Cards is now the way back, so it is what this
    // guards. The requirement never changed: no dead strip afterwards.
    await page.evaluate(() => {
      [...document.querySelectorAll("aside button")]
        .find((b) => b.textContent.trim() === "Cards")?.click();
    });
    await settled(page);
    ck("leaving the lesson gives the column back",
       (await padRight()) < 1 && !(await panelInDom()),
       `padding ${await padRight()}px, panel in DOM: ${await panelInDom()}`);

    // And the lesson name is not a control any more — nothing in the bar
    // offers to take you out of the lesson, so nothing can half-do it.
    await openLessons();
    await page.locator('aside button[title^="Study "]').first().click();
    await settled(page);
    const exits = await page.evaluate(() =>
      [...document.querySelectorAll(".chip-row button")]
        .filter((b) => /^(×|✕)$/.test(b.textContent.trim())).length);
    ck("the lesson name in the bar is a label, not an exit", exits === 0,
       `${exits} dismiss controls in the bar`);
  } else {
    ck("a lesson exists to test with", false, "no lesson sub-items in the sidebar");
  }
  await browser.close();
}

// The lesson notes are rendered into <body> like the other two slide-overs,
// rather than in place inside the app shell. There is deliberately NO check
// for that here.
//
// The reasoning for the change was that the shell sets overflow:hidden, and a
// fixed element stops ignoring that the moment an ancestor gains a transform
// or filter. True in general — but measured here, the shell is exactly the
// viewport (1600x900 in a 1600x900 window), so making it the containing block
// moves and clips nothing. A check written for it passed with the change
// reverted, which makes it worse than no check.
//
// The change stands on consistency: three panels, one mechanism. If the shell
// ever stops being viewport-sized, this becomes testable and should get a
// check then.

// ── A missed card's retry stays inside the block ─────────────────────────
//
// Retries used to be appended after the block. With blocks of 50, every miss
// after card 30 landed past the end: a block with 21 misses ran to 71 cards
// and read "Retry 1 of 21" before its checkpoint. The requirement is that the
// block is its own length in answers, retries included — or, when it was
// dealt shorter than the set size, that a retry is added on top and pushes no
// card out (the owner's Lesson 8, 2026-10-27). This block is shorter than the
// set size, so the one miss makes it one answer longer; the serving suite
// checks a block never grows past the set size.
{
  const { browser, page } = await openApp({ width: 1400, height: 900 });
  const counter = () =>
    page.evaluate(() => {
      const m = document.body.innerText.match(/(?:Card|Retry) (\d+) of (\d+)/i);
      return m ? { text: m[0], index: +m[1], total: +m[2] } : null;
    });

  const start = await counter();
  const total = start.total;
  // Each answer is two presses: the first turns the card, the second grades.
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(60);
  await page.keyboard.press("ArrowLeft"); // miss card 1 — the only miss
  await settled(page);
  const afterMiss = await counter();
  ck("a miss in a block with room adds its retry: one answer longer", afterMiss.total === total + 1, `${start.text} → ${afterMiss.text}`);
  let answers = 1;
  while (!(await page.$("[data-checkpoint]")) && answers < total * 3) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(60);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(60);
    answers++;
  }
  ck("the checkpoint comes after every card and the retry", answers === total + 1,
     `${answers} answers for a ${total}-card block`);
  await browser.close();
}

// ── The upload dialog holds all three ways in ────────────────────────────
//
// Paste, a file, and a Google Doc link. The link briefly had a screen of its
// own; the owner wanted it back in the dialog with the other two.
{
  const { browser, page } = await openApp({ width: 1400, height: 900 });
  // Waits for what it needs on screen: a click evaluated before the profile
  // menu has rendered finds nothing and fails silently.
  await page.waitForSelector("aside button", { timeout: 15000 });
  await page.evaluate(() => [...document.querySelectorAll("aside button")].find((b) => b.innerText.trim() === "T")?.click());
  await page.waitForSelector('button:text-is("Upload document")', { timeout: 10000 });
  await page.click('button:text-is("Upload document")');
  await page.waitForSelector('button:text-is("Paste text")', { timeout: 10000 });

  const tabs = await page.evaluate(() =>
    [...document.querySelectorAll("button")].map((b) => b.innerText.trim())
      .filter((t) => ["Paste text", "Upload file", "Google Doc link"].includes(t)));
  ck("all three ways in are offered", ["Paste text", "Upload file", "Google Doc link"].every((t) => tabs.includes(t)), tabs.join(" | "));

  await page.click('button:text-is("Google Doc link")');
  await page.waitForSelector("input[type=url]", { timeout: 10000 }).catch(() => {});
  const linkTab = await page.evaluate(() => {
    const box = [...document.querySelectorAll("input[type=url]")][0];
    return { hasBox: !!box, checkboxes: document.querySelectorAll("input[type=checkbox]").length };
  });
  ck("the doc tab has a box for the link", linkTab.hasBox, JSON.stringify(linkTab));
  // Linking never replaces a deck, so the upload's "Replace my existing deck"
  // box doesn't belong here: it sat on this tab and did nothing (2026-09-29).
  ck("and no Replace box: linking replaces nothing", linkTab.checkboxes === 0, JSON.stringify(linkTab));
  await page.click('button:text-is("Paste text")');
  await page.waitForTimeout(200);
  ck("while an upload still offers it",
     await page.evaluate(() => document.querySelectorAll("input[type=checkbox]").length) === 1);
  // Replace never takes out a card the student has answered (2026-10-07), and
  // the box says so.
  const label = await page.evaluate(() => document.querySelector("input[type=checkbox]")?.closest("label")?.innerText || "");
  ck("  saying that a card you have answered stays", /leave your study, unless you have answered them\./.test(label), label);

  await browser.close();
}

// ── A block is dealt from the deck as it is now, not from an old copy ────────
//
// The browser keeps a copy of the deck so the app appears at once, and that
// copy is only saved when the page loads, so it can be days old. The first
// block was dealt from it, and when the up-to-date deck arrived a moment later
// only the cards' details were updated, not which cards were in the block: on
// 2026-09-23 a block dealt from a five-day-old copy asked 22 cards that weren't
// due and left out 54 that were. Here the saved copy says three cards are
// known and not due and every other card is new, and the deck, which arrives
// late, says most of them are due. (It used to say every card was new, which
// dealt fewer questions than the deck's both ways round; since a word is asked
// one way a day, 2026-10-14, the two counts came out the same.)
{
  const deck = await servedDeck();
  const CAT = { V: "vocab", E: "expr", G: "gram", P: "pron" };
  const later = new Date(Date.now() + 30 * 86400000).toISOString();
  const lately = new Date(Date.now() - 2 * 86400000).toISOString();
  const known = { next_due_at: later, lapses: 0, stability: 30, difficulty: 5, fsrs_state: 2, reps: 3, last_review: lately, last_answer_correct: true,
    en_next_due_at: later, en_lapses: 0, en_stability: 30, en_difficulty: 5, en_fsrs_state: 2, en_reps: 3, en_last_review: lately, en_last_answer_correct: true };
  const stale = deck.map((r, i) => ({
    f: r.front, b: r.back, cat: CAT[r.category] || "vocab", dates: r.dates || [], freq: (r.dates || []).length,
    id: r.front.toLowerCase().trim(), row_id: r.id, flagged: false, batch_id: null, source: r.source || null, created_at: null,
    next_due_at: null, lapses: 0, stability: null, difficulty: null, fsrs_state: 0, reps: 0, last_review: null, last_answer_correct: null,
    en_next_due_at: null, en_lapses: 0, en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_last_review: null, en_last_answer_correct: null,
    ...(i < 3 ? known : {}),
  }));
  const { browser, page } = await openApp({
    route: async (p) => {
      await p.evaluate((cards) => localStorage.setItem(
        "deck-cache:00000000-0000-0000-0000-000000000001", JSON.stringify({ v: 2, cards })), stale);
      await p.route("**/rest/v1/user_cards*", async (r) => {
        if (r.request().method() === "GET") await new Promise((res) => setTimeout(res, 1500));
        await r.continue();
      });
    },
  });
  const staleBlock = firstBlockItems(stale.map((c) => ({ ...c, category: c.cat === "expr" ? "E" : c.cat === "vocab" ? "V" : "G" }))).length;
  const expected = firstBlockItems(deck).length;
  await page.waitForTimeout(4000);
  const counter = await sessionCounter(page);
  ck("the fixture tells the two apart", staleBlock !== expected, `${staleBlock} vs ${expected}`);
  ck("once the deck arrives, the block is the one the deck deals",
     counter?.index === 1 && counter?.total === expected, `card ${counter?.index} of ${counter?.total}, the deck deals ${expected}`);
  await browser.close();
}

// ── A reload, an update, or going to another set and back keeps your place ──
//
// The set lived only in the open page: reloading — which is also how an update
// arrives — or going from a lesson to All and back dealt a new one from card 1,
// and the retries lined up in it were dropped (2026-09-25, the owner's adverb
// lesson). Each set is now kept in the browser for the day.
{
  // The set is dealt in a random order, and four of its cards are answered
  // before Grammar is opened. "vivre → nous" is the only card Grammar holds,
  // so it must not be one of the four, or Grammar is rightly empty (this
  // failed GitHub's run of 2026-12-19).
  const onlyGrammar = (await servedDeck()).find((r) => r.front === "vivre → nous").id;
  const firstFour = (page) => page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("study-place:"));
    return JSON.parse(localStorage.getItem(key)).sets["all|all"].entries.slice(0, 4).map((e) => e.r);
  });
  let { browser, page } = await openApp();
  for (let i = 0; i < 30 && (await firstFour(page)).includes(onlyGrammar); i++) {
    await browser.close();
    ({ browser, page } = await openApp());
  }
  const tap = () => tapCard(page);
  const grade = async (label) => {
    await tap();
    await page.waitForSelector(`button:has-text("${label}")`, { timeout: 5000 });
    await page.click(`button:has-text("${label}")`);
    await page.waitForTimeout(250);
  };
  const where = async () => ({ at: (await sessionCounter(page))?.index, of: (await sessionCounter(page))?.total, card: (await cardBox(page))?.front });
  const reload = async () => {
    await page.reload({ waitUntil: "commit" });
    await page.waitForSelector('button:has-text("Previous card")', { timeout: 20000 });
    await page.waitForTimeout(1200);
  };

  await grade("Got It");
  await grade("Again");
  await grade("Got It");
  const before = await where();
  await reload();
  const after = await where();
  ck("after a reload, the same card of the same set", after.at === before.at && after.of === before.of && after.card === before.card,
     `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  ck("the count carries on rather than going back to 1", after.at === 4, `card ${after.at}`);

  // A card whose answer has been seen comes back blank (owner, 2026-12-08).
  await tap();
  await page.waitForSelector('button:has-text("Got It")', { timeout: 5000 });
  const seenAt = await where();
  await reload();
  const reopened = await where();
  ck("a card whose answer was seen comes back blank, on the same card",
     !(await page.$('button:has-text("Got It")')) && reopened.at === seenAt.at && reopened.card === seenAt.card,
     `${JSON.stringify(seenAt)} → ${JSON.stringify(reopened)}`);
  await tap();
  await page.waitForSelector('button:has-text("Got It")', { timeout: 5000 });
  await page.click('button:has-text("Got It")');
  await page.waitForTimeout(250);
  const inAll = await where();

  // Another set and back: the whole deck keeps its place while Grammar has its own.
  await page.click('button:text-is("Grammar")');
  await page.waitForTimeout(800);
  const grammar = await where();
  ck("another set starts at its own card 1", grammar.at === 1, JSON.stringify(grammar));
  await grade("Got It");
  // Read back rather than assumed: a one-card set is now at its checkpoint.
  const leftGrammar = { ...(await where()), checkpoint: !!(await page.$("[data-checkpoint]")) };
  await page.click('button:text-is("All")');
  await page.waitForTimeout(800);
  const backInAll = await where();
  ck("coming back to the whole deck carries on where it was", backInAll.at === inAll.at && backInAll.card === inAll.card,
     `${JSON.stringify(inAll)} → ${JSON.stringify(backInAll)}`);
  await page.click('button:text-is("Grammar")');
  await page.waitForTimeout(800);
  const backInGrammar = { ...(await where()), checkpoint: !!(await page.$("[data-checkpoint]")) };
  ck("and so does the other set, checkpoint and all", JSON.stringify(backInGrammar) === JSON.stringify(leftGrammar),
     `${JSON.stringify(leftGrammar)} → ${JSON.stringify(backInGrammar)}`);
  await page.click('button:text-is("All")');
  await page.waitForTimeout(500);

  // A set kept from yesterday is not carried on: a new day starts a new set.
  // Done as the next page starts, before the app: the page being left saves
  // its place as it goes, which on a busy machine wrote over an earlier edit.
  await page.addInitScript(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("study-place:"));
    const place = JSON.parse(localStorage.getItem(key));
    for (const set of Object.values(place.sets)) set.day = "2000-01-01";
    localStorage.setItem(key, JSON.stringify(place));
  });
  await reload();
  ck("a set from an earlier day is not carried on", (await where()).at === 1, JSON.stringify(await where()));
  await browser.close();
}

await finish({ close: async () => {} }, ck);
