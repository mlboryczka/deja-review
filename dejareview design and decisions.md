# dejareview design and decisions

Déjà Review is a flashcard app for learning French and Spanish with spaced
repetition: a card comes back after a gap that grows each time the student
remembers it. The app is built around the student's class notebook, which the
teacher (Laura) and the student keep in a Google Doc. The French notebook is
the *cahier*, and the Spanish one is the *caderno*. Claude turns each class
into cards. FSRS, a model of memory, decides when each card comes up. The app
also has built-in lessons with notes.

The owner named the app **Déjà Review** on 2026-10-06. The app teaches French
and Spanish, and the Spanish module is open to every signed-in student on both
the students' app and the test app (owner, 2026-11-25; see *Spanish*). The
sign-in page and the browser tab show the name. The repository and the live
address spell it `deja-review` and `dejareview`. Vercel's own addresses, below,
still carry the app's first name, `french-flashcards`.

The students' app is live at `dejareview.vercel.app`. Vercel deploys it from
the `main` branch. The old address, `french-flashcards-nine.vercel.app`, still
shows the same app. The code is in the GitHub repository
`mlboryczka/deja-review`, which was called `french-flashcards` until
2026-10-25. The owner's test app is deployed from the `testing` branch at
`dejareview-mlb.vercel.app` (owner, 2026-10-09). That address is a Vercel
domain tied to the `testing` branch. Vercel's own branch address,
`french-flashcards-git-testing-mlboryczkas-projects.vercel.app`, also works.
See *Working protocol*.

"The owner" is the person who runs the app and studies with it. Their
decisions are marked *(owner, date)*. Don't undo one without asking them.

This document brings a new session up to speed. It has three parts:

- **Reference**, from *Stack* to *The status check and the simulations*,
  describes the app as it is now. Where the reference and History disagree,
  the reference is right.
- **History** has one short entry per working session, oldest first. It
  records why things are the way they are.
- **Open items** lists what is known to be wrong or missing, and what is
  agreed but not built. It is the last section.

Keep the document in that shape. When a change lands, update the reference
section it touches, add a History entry, and update Open items. If the change
touches something the public pages describe, update those too. The public
pages are `README.md` and `docs/`, written for people who read the
repository.

---

## Stack

- **Frontend:** The page is built with Vite, the tool that bundles the app and
  serves it during development, and React 18. It has no router and no CSS
  framework. Styles are inline objects: each component has its own `S`, and
  the theme `T` is in `src/theme.js`. The Podcasts, Exercises, Dialogues and
  lesson test pages are in files of their own (`lazyPage` in
  `src/lib/lazyPage.js`), so they don't hold up the cards. The app downloads
  this course's pages once the cards are on screen (`downloadPages`,
  2026-12-16), and Podcasts for the owner only.
- **Scheduling:** The FSRS library `ts-fsrs` 5.4.2 schedules every answer. The
  server works out each student's own FSRS settings from their answers with
  the official FSRS optimizer, `@open-spaced-repetition/binding` 0.5.0.
- **Data and sign-in:** Supabase runs the database and the sign-in, on its
  free tier. The database is Postgres with row-level security, which means
  rules in the database decide which rows each signed-in student may read and
  write. Students sign in with a magic link, a one-time link sent by email.
  A sign-in link works once. A second click, an older email opened after a
  newer one, or a work email system that opens links to scan them all open it
  again. Supabase then sends the browser back with the reason in the address
  bar, and the sign-in page says "That sign-in link has expired or was already
  used. Send yourself a new one." (`src/Auth.jsx`). Supabase also allows one
  link a minute per email address, and the sign-in page shows Supabase's
  message "you can only request this after N seconds".
- **AI:** Only the serverless functions and the scripts call Claude, through
  `@anthropic-ai/sdk` ^0.124.0. Each route uses its own model (see
  *Serverless functions*). Students bring their own API key. The owner and
  the linked cahier use the server's key (see *Who pays for Claude*).
- **Hosting:** Vercel deploys `main` automatically. Each `api/*.js` file is a
  serverless function, code that Vercel runs on its servers when the app
  calls it. `vercel.json` also sets four cron runs, jobs that Vercel starts
  every day at a set time (see *Serverless functions*). The Hobby plan
  deploys at most 12 functions, and there are 11. The files in `api/_lib/`
  don't count. A 13th function fails the whole deployment, as
  `api/fsrs-fit.js` did on 2026-09-26.

`npm run dev` runs the app on the local machine but doesn't serve `api/`. So
uploading notes, the tutor, disputing a mark, the daily FSRS fit and Podcasts
work only on the deployed site.

A free Supabase project pauses after about a week without use. The app then
says "Couldn't reach the server" after 10 seconds (`App.jsx`). To fix it,
resume the project in the Supabase dashboard.

---

## Working protocol

**Do only what the owner asked.** Propose anything else in one line and wait
for a yes (owner, 2026-09-25).

**Work in the local copy, and push finished work to `main`** (since
2026-09-12). Don't work in a cloud container, and don't edit straight on
GitHub. The local copy is `~/Desktop/Projects/deja-review` on the owner's Mac.
Vercel deploys from `main`, so nothing is live until it is there.

- First run `git fetch`, and fast-forward `main` if it is behind
  `origin/main`.
- If the session was set up on another branch or in a worktree, say so in the
  first reply and use `main`, unless the work is for `testing` (below). The
  owner can't see work pushed anywhere else, and whole sessions were lost
  that way (2026-09-08, 2026-09-09).

**Work the owner is trying out first goes to `testing`** (owner, 2026-10-09:
"segment the updates i am now making between the application i use (and will
be testing) and the app given to others"). Podcasts was the first such work.

- `main` is the students' app, at `dejareview.vercel.app`. `testing` is the
  owner's test app, which Vercel deploys at `dejareview-mlb.vercel.app`.
- On the owner's Mac, `testing` is checked out in the worktree
  `.claude/worktrees/testing`. A worktree is a second working folder of the
  same repository, with its own branch.
- Nothing on `testing` reaches students until the owner says so. Merging
  `testing` into `main` is that release.
- Both apps use the same Supabase database. A sign-in on the test app is the
  owner's real account, with their real cards and progress.
- So every migration made on `testing` must be additive until the release. A
  migration is a script that changes the database's tables. An additive one
  adds tables or columns that `main`'s app never reads, and changes or
  removes nothing that `main`'s app reads.
- GitHub runs the tests on every push to either branch (78a4946).

**Resolve feedback in the session that fixes it.** Run
`node scripts/resolve-feedback.mjs <ids> --note "what was done" --apply`. Run
it also for an entry that needed no change, with a note that says why. In the
app, the owner resolves entries only with Apply or Dismiss under Claude's
review (see *View feedback and Claude's review*). Resolving deletes nothing.

**No change may cost a student their progress** (owner, 2026-09-25). Progress
means four things: the schedules of both ways round of each card (French to
English, and English to French), the record of every answer (`card_reviews`),
the streak, and the student's place in the set they are working through.
Before any change, whether code, a lesson edit or a data script, check that
it can't delete or rewrite these. If it could, say so and wait for a yes.

- Three things have cost progress before. Deleting answered cards deleted
  their answers. Two steps did this until 2026-09-25 and 2026-09-26: the
  lesson sync, which puts each built-in lesson's cards into the student's
  deck, and "Replace my existing deck". A script rewrote schedules in the agreed
  reset of 2026-09-14. Reloads threw away the set on screen until
  2026-09-26.
- To take a card out of study, archive it (`src/lib/archive.js`). Never
  delete an answered card.

**Other sessions edit this working copy at the same time.**

- Check `git status` and `git diff` before editing, and commit only your own
  changes.
- A file you changed may also hold another session's unfinished edits. To
  commit your tested copy of that file without touching the working file,
  stage it with
  `git update-index --cacheinfo 100644,$(git hash-object -w <your copy>),<path>`.
- If another session's half-finished change breaks the app, test on a clean
  copy. Make the copy with `git archive HEAD | tar -x -C <dir>`, copy your
  files in, symlink `node_modules`, and run Vite on its own port.
- Another session's simulations can slow the machine enough to fail a timed
  check. Rerun that suite alone before believing the failure.

**Live data.** The real `.env.local` holds the live project's keys, including
the service key, which can read and write every student's data. The app run
with that file, and every script in `scripts/`, works on live data. If Claude
Code refuses to touch production, give the owner the command to run in their
terminal, not in the Supabase SQL editor.

**Run `npm test` before every push.** It runs the 70 suites in `tests/suites`
in about twenty minutes, so start it early. Of these, 43 need no browser, and
27 run in headless Chromium, a browser with no window. `npm test -- <name>` runs
only the suites whose names contain `<name>`. Don't edit `src/` while browser
suites run, because a save reloads the app under a running test. For a small
change the owner wants the result in minutes. Run the suites that cover the
change, and offer the full run in one line (owner, 2026-09-25).

**On the owner's Mac,** `npm test` runs with the real `.env.local` in place,
so don't move that file. The test runner, `tests/run.mjs`, starts Vite with
all four `VITE_` variables the app reads set in Vite's own environment. So the
live keys in `.env.local` can't reach the tests, and the runner never touches
the file. The runner puts the mock Supabase on port 5999 and the app on port
5173. When another checkout is running its suites at the same time, set
`MOCK_PORT` and `APP_PORT` to free ports.

To run one suite against servers you start yourself, set the same four
variables. Variables set in the environment take priority over `.env.local`.
Use a free port for Vite, because other sessions may be using 5174:

```
node tests/mock-supabase.mjs        # the mock, port 5999
VITE_SUPABASE_URL=http://127.0.0.1:5999 VITE_SUPABASE_ANON_KEY=test.key VITE_ADMIN_EMAIL= VITE_API_BASE= npx vite --port 5174 --strictPort
APP_URL=http://localhost:5174 NO_PROXY='*' node tests/suites/<name>.mjs
```

Set `CHROME_PATH` to Playwright's Chromium,
`~/Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`.
The default in `tests/harness.mjs` is the path in the Linux container.

**`reflow` fails on and off on the Mac.** Its first check, "the tutor reflow
actually ran", fails there on unchanged code (see *Open items*). The runner
gives every browser suite that fails one more try. A suite that passes on the
second try is listed under "Passed on a second try" and doesn't fail the run,
so `reflow` usually ends up there. A suite that fails twice fails the run. A
new failure in any suite other than `reflow` is real.

---

## How a session is built

`buildSession(cards, opts)` in `src/lib/sessionQueue.js` deals a block of up
to 50 cards (`BLOCK_SIZE`). The student can choose 20, 30 or 100 instead under
"Cards in a set" (below). The student sees a block as a set, and newer code
calls it a set too. FSRS decides when a card already seen comes back. The
app's own rules decide which cards make a block and which new card comes next
(owner, 2026-09-12). The cards come from the whole deck, or from one lesson or
type when the student narrows it. On Cards, "the whole deck" means the
student's own cards and the lessons they have switched on. Under My cahier, it
means only the student's own cards. See *Which lessons come up on Cards*.

**A block is made of questions, and a question is a card asked one way
round.** Since 2026-09-14 (migration_010), a word or phrase card has two FSRS
states. The `fr` state is for "la pomme → ?" and uses the original columns.
The `en` state is for "apple → ?" and uses the same eight columns with the
prefix `en_`. Grammar and pronunciation cards are asked as written, and have
only `fr`. Every rule reads the question's own way round, through
`sideOf(card, dir)` and `sideColumns(fields, dir)` in `src/lib/directions.js`.
Each entry in a block is the card plus `shownDir`, `flippable` and `_bucket`.
A card can be in a block both ways round, so entries are told apart by
`itemKey`, which combines the card and the way round.

The owner's decisions on the two ways round (2026-09-14):

- The direction setting is a filter. FR→EN asks words and phrases in French,
  EN→FR asks them in English, and Mixed asks both. Grammar and pronunciation
  cards come up in every setting.
- Neither way waits for the other, and both questions of a new word are new
  from the start. The owner rejected any gate between the two ways, because
  which way is harder differs per student and per card. Don't reintroduce a
  gate in any form.
- Both ways of a word may come up on the same day, even in the same block.
  The app does no sibling burying, which would hide a card's other way round
  for the rest of the day.
- A word's two first meetings are kept apart. Once a card is answered for the
  first time one way, the other way waits for a later day. A block never deals
  both new questions of one card, because the second would come just after
  the student saw the answer. The owner accepted this because it only decides
  when a question is first shown, and FSRS has no say in that.

**What goes in a block, in order of priority:** first, cards missed last time
and due today; then other cards due today, most overdue first; then new
cards, only once the due cards run out. Inside a lesson, that is the whole
order. On Cards, on the test app since 2026-12-30, it is the order of the older
cards, after the places kept for recent ones.

**Places kept for recent cards** (`recentPlaces` and `isRecentCard`; owner,
2026-12-30, "Build with a month"; test app only). The owner kept getting the
backlog instead of the corrections from recent classes and the phrases saved
from social media. In French and Spanish alike, a block of 50 keeps 30 places
for recent cards, at least 10 of them for cards never asked, and gives 20 to
the older ones. The other sizes keep the same shares.

- A card is recent when its latest class, or the day the student added it, was
  in the last 30 days (`RECENT_DAYS`). Once asked, it stays recent until it is
  Mastered (`isMastered` in `src/lib/mastered.js`), however old it gets. That
  holds for cards whose latest class was on 2026-11-30 or after
  (`RECENT_KEPT_SINCE`). The deck doesn't record when a card was first asked,
  and without that date the older cards already started, which are the backlog,
  would all count as recent.
- The cards in these places are marked `_recent`. The mark is kept with the set
  (`src/lib/studyPlace.js`) and logged with the deal as `rec`
  (`src/lib/dealLog.js`). It replaced the mark of the 10 places Spanish blocks
  kept from 2026-12-08 for new cards from recent classes, which these places
  replaced.
- A repeat after a miss pushes out an older card before a recent one
  (`placeRetry`).
- Stats didn't change: its row is still "Last two weeks of class"
  (`RECENT_CLASS_DAYS`).

The replay behind these numbers is in
[docs/scheduling.md](docs/scheduling.md#places-kept-for-recent-cards).

- Due today means due before the student's day ends (`endOfLocalDay`), so the
  day's work doesn't grow while they study. The day runs from 4am to 4am
  (`DAY_STARTS_AT_HOUR` in `src/lib/studyDay.js`, since 2026-09-26), so a
  session past midnight counts as one day. The streak, the rule of one
  counted answer a day and the kept set all follow this day.
- There is no other limit on new cards: no daily number, forecast or time
  setting. A backlog is exactly when new cards should wait (owner,
  2026-09-12). Since 2026-12-30 that holds for the older cards only.
- There are no spot-checks: a card is dealt only when due. The two well-known
  cards that each block carried were dropped on 2026-09-26, because in a
  simulation they cost study time and taught nothing.

**New cards come in this order** (`orderNewCards`). Inside a lesson, they
follow the lesson's `teachingOrder` of sections, then each card's place in the
lesson (`lessonRank`). Everywhere else, the order is:

1. Recent cards (above). The other way round of a card already asked one way
   comes first. Then come cards never asked: the ones from more than one class
   first, then the newest class. One card the student added comes after every
   two from class. On the students' app, this group is the cards from classes
   in the last 14 days, newest class first.
2. *Older classes*, most said first (owner, 2026-10-14). A card's `said` is
   how often its French is said, as a whole phrase, per million words of
   French film and TV subtitles (`scripts/count-phrases.mjs`,
   migration_019). The underlying order puts the words from the most classes
   first (`dates.length`), and the older class first on a tie. A card without
   a count keeps its place in that order. Most full sentences, grammar drills
   and cards not counted yet have no count. The cards with a count fill the
   places that order gives them, most said first.
3. Undated cards.
4. Unseen lesson cards, lesson by lesson. The order is `meetingOrder` in
   `src/data/lessons/index.js`, which `src/data/lessons/catalogue.js` turns
   into `MEETING_ORDER`. It runs L'impératif, the adverbs, then Leçons 1 to 20
   in number order, though Leçon 1 was added after Leçons 2 to 5 (owner,
   2026-10-06). A lesson the list doesn't name comes after, in catalogue
   order.

A card the student added themselves is dated by the day it was added, its
`created_at` (`addedByStudent` and `classDaysOf` in `src/lib/sessionQueue.js`).
Such a card comes from the tutor, or from "Add to my cards" in Podcasts (since
2026-10-09). Cards still tied after all this come in random order.

**Then the block is shuffled.** A run of cards of one kind is blocked
practice, and blocked practice gives worse test results than mixed practice.
A lesson's block is shuffled too (owner, 2026-09-25). The `serving` test suite
checks this.

**Each deal is recorded** in `dealt_sets` (`recordDeal` in
`src/lib/dealLog.js`; migration_013, run 2026-09-28). The record holds what
the app believed about each card at the time, for the status check. The app
never waits for this write. The record's `scope` is the set's key. On Cards,
the scope also names the lessons switched off, as "|off=a,b"
(`dealScopeOf`). The status check reads the scope to rebuild the cards the
set could have been dealt from.

**A block never holds more answers than the set size, retries included**
(`placeRetry`). A retry is a missed card asked again later in the same block.

- A missed card comes back 20 cards later (`RE_QUEUE_OFFSET`), or at the end
  of the block if fewer than 20 cards are left.
- While the block is shorter than the set size, the retry is added and the
  block grows by one. No card makes way. Such a retry is marked `_added`, and
  the mark is kept across a reload. If the miss is changed to right, the
  retry is taken out and no card is put back. Before 2026-10-27, a retry
  always took the place of the block's last card not yet shown. In the
  owner's Lesson 8, 52 cards were dealt into a set of 100, and 14 misses
  pushed 14 of those cards into a second set.
- Once the block reaches the set size, a retry takes the place of the block's
  last card not yet shown. That card moves to a later block, so the block
  grows no further.
- A miss gets no retry when it is the last card. In a full block, a miss also
  gets no retry when it is one of the last two cards, or when only retries
  are left to come. The miss is still recorded, and the card comes first on
  the day it is next due.
- FSRS counts a retry when that way round's last counted answer that day was
  a miss (since 2026-10-14; `countsAnswer` in `src/lib/sessionQueue.js`). FSRS
  scores the retry with its own rule for a second answer on the same day.
- When the student uses Previous card to change a miss to right, the app
  withdraws the miss's retry (`withdrawRetry`). It puts the card that the
  retry replaced (`_displaced`) back at the end of the block.
- **Mark for review** appears under a typed answer the app accepted, and
  saves that answer as a miss (`markForReview`). The app moves on to the next
  card at once. So for six seconds a red banner over the next card says that
  the marked card now counts as wrong and when it comes back: "Marked for
  review: counted as wrong, back later in this set" (owner, 2026-10-05 and
  2026-10-06). When the marked card was the last of the set, the banner shows
  over the end-of-set screen (`data-review-mark`). The banner is over the
  card because small print in the top bar went unseen (feedback #62, owner,
  2026-11-18: "just moves to the next card without indicating anything was
  marked"). When there is no room for a retry, the message ends with when the
  card is next due instead: "back in your next set" if it is due today, "back
  tomorrow", or "back on" followed by the weekday and date. The message names
  no card, because a long card front pushed the message off the top bar.
- The counter reads "Card N of 50", or N of the set size chosen. On a retry
  it adds "· retry". On any other card it adds the block's current counts of
  relearning, review and new cards (`countBuckets`). Then comes "· N retries
  to come".

**Cards in a set** (since 2026-10-04) offers 20, 30, 50 or 100 cards, in the
Settings menu behind the gear icon. The browser keeps the choice
(`localStorage` key `set-size`; `SET_SIZES` in `FlashcardApp.jsx`). A new size
changes the set on screen as well as the next one (since 2026-10-06). The
cards not yet reached are dealt again to the new length (`redealRest`). The
card on screen, every answer and the retries lined up all stay. A size below
the position of the card on screen ends the set on that card. A size chosen at
the end of a set applies to the next set. The size is kept with the set
(`study-place:`), so it is still there after a reload or a trip into a lesson
and back. A set that came out short because the deck ran out isn't topped up
unless the size changed. The `set-size` suite checks this.

**Auto-speak** is a switch in the same Settings menu, shown only when the
browser can speak text aloud (`TTS_AVAILABLE`). It is off until the student
turns it on, and the browser keeps the choice (`localStorage` key
`auto-speak`). When it is on, the app reads aloud the side in the language
being learned each time that side comes into view on a card.

**An answer** (`answer()` in `FlashcardApp.jsx`) writes four things:

- It writes the schedule of the way round shown, if FSRS counts the answer.
- It writes a record in `card_reviews`.
- It writes the streak's day in `user_review_dates`.
- It adds to the old running tally in `card_progress`.

`applyAnswer(card, got, now, dir)` returns that way round's columns, and the
app uses them for both the database and the deck in memory. Right is FSRS's
`Good` grade and wrong is `Again`. The right-or-wrong check is the grade, so
there is no Hard or Easy.

**FSRS counts the first answer per card per way round per day, and the
retry after a miss** (`countsAnswer`). A retry counts when that way round's
last counted answer that day was wrong (since 2026-10-14). Any other answer
when `reviewedToday(sideOf(card, dir).last_review)` is true is graded on
screen but not scheduled. This rule covers Previous card, reloads and second
devices. An answer given just after seeing the correct answer says nothing
about memory across days. So FSRS scores the counted retry with its own rule
for a second answer on the same day. A card's lapse count is the number of
times it was forgotten. Lapse counts from before 2026-09-12 still include
answers given just after seeing the correct answer.

### The checkpoint

After a block's last card, the checkpoint (`data-checkpoint`) replaces the
card. The checkpoint says how the block went, such as "50 answers, 43 right
first time". Answers include retries. "Right first time" counts first
answers only: each card's first answer of the day that FSRS counted, flipped
or typed. A retry is never a first answer, even when FSRS counts it. In a
lesson gone through again, where nothing counts, a first answer is each
card's first answer in the set. The checkpoint shows how each area's progress moved
(`progressChanges`). Below that comes Continue, or "You're all caught up"
when nothing is due or new. The owner had three things removed. The
headline's full stop and a "reviews only" message went on 2026-09-14. Inside
a lesson, the line saying how many cards elsewhere were due went on
2026-10-27. That line read "9 cards from the rest of your deck are due. They
come first when you go back to all cards."

**Continue deals from the deck in memory, never from a refetch.** Straight
after the last answer, a refetch can return that card's old state and deal
the card again. `patch()` in `useUserDeck` applies each answer to the deck in
memory. Continue then runs `checkElsewhere` (below). The `session` suite
checks this.

**A new block starts at card 1.** If the card on screen is in the new block,
that card moves to the front. The card on screen is known by its row id and
its way round (`itemKey`), and not by its `id`, which is made from the French
text and changes when the French is edited.

### Going through a lesson again

The owner, 2026-10-27: "should be able to reset after getting through all
cards", then "and should reload automatically when you navigate away from the
lesson". Inside a lesson, when the checkpoint says "You're all caught up", a
"Go through the lesson again" button (`data-go-again`) deals every card of
the lesson once more (`practiceSession` in `src/lib/sessionQueue.js`). It
deals them whatever FSRS says about when each card is due. The counter then
reads "Card 1 of 30 · practice".

- **Practice is never counted.** Each entry is `_bucket: "practice"`, and so
  is its retry. `answer()` records the answer in `card_reviews` with
  `counted: false`, and writes no schedule. So going through again neither
  undoes nor speeds up any card. If FSRS counted these answers, it would take
  answers to cards that weren't due, and the status check "Nothing was asked
  before it was due" would rightly fail. The checks know a set was practice
  from the set's record in `dealt_sets`, where each item has
  `b: "practice"`. The `kind` column's constraint allows only new, rest and
  direction. So the bucket carries the practice mark, and no database change
  was needed.
- **Each card is asked one way round.** It is the way the direction setting
  asks. Under Mixed, it is the way last answered, which is the way the
  student has just been learning. The card answered last never comes first,
  so the same word doesn't come up twice in a row.
- **The lesson is gone through a set at a time.** A lesson bigger than the
  set size is gone through one set at a time, as it was the first time. The
  checkpoint offers Continue while cards of this round are left
  (`practiceLeft`), and then the button again. Only the page keeps track of
  which cards have been gone through (`practicedRef`), so a reload starts
  from the top.
- **The lesson starts again on the way back.** A lesson's finished set is
  never brought back (`finishedLesson` in the deck-build effect, the code in
  `FlashcardApp.jsx` that deals a set). Coming back to the lesson from another
  lesson or from Cards deals the lesson's next set, and so does opening the
  app on the lesson. Leaving the lesson for another page, such as Stats,
  Lessons or Exercises, deals the next set on the way out (the effect on
  `mode`). A lesson with nothing due and nothing new deals its cards as
  practice at once. So inside a lesson, "You're all caught up ... Check
  again" shows only when the lesson has no cards. A set under way, including
  a practice set, carries on as before. None of this applies to Cards.

The `practice`, `serving` and `status` suites check this.

### The deck a block is dealt from

The deck in memory can be out of date, for two reasons. First, on opening the
app the deck is the copy saved in the browser (`deck-cache:`). The app writes
that copy only when a fetch lands, so it can be days old. A deck over 2.5 MB
isn't saved, and the owner's deck was over that size on 2026-09-25. Second,
an open page misses answers given on another device. So the deck-build
effect in `FlashcardApp.jsx` deals again in three cases (`dealtSeqRef`,
`dealtDayRef`):

- **A fetch lands after the block was dealt** (`freshSeq`). A block not yet
  started, with nothing answered or seen, is dealt again. A block under way
  keeps every card shown, answered or waiting as a retry, and the rest of the
  block is dealt again (`redealRest`, which calls `buildSession` with
  `inBlock`).
- **The student's day turns.** The app deals a new block, whatever state the
  last one was in (owner, 2026-09-26).
- **The student returns to the tab, or presses Continue.** `checkElsewhere`
  asks for the ids of `card_reviews` rows written since ten minutes before
  the deck was fetched. It asks at most every 15 seconds. An id this page
  didn't write means another device answered, and the app reads the deck
  again.

**The deck is read 1,000 rows at a time,** because Supabase returns at most
1,000 rows per request. The old running tally in `card_progress` is read the
same way. Each read asks for its rows in a fixed order: the cards by their
row id, and the tally by `card_id`. Without an order, a write made between
two pages could move a row from one page to the other. A card would then be
read twice or not at all, and a card that isn't read isn't scheduled.

**The tally is saved in the browser too** (`progress-cache:<user>`,
`src/useProgress.js`), like the deck. The app shows no card until both the
deck and the tally have arrived. So the saved copy lets the first screen
appear without waiting for a fetch. The fetch still runs, and its result
replaces the copy.

**The app opens on the sign-in the browser kept** (2026-12-04,
`keptSession` in `src/App.jsx`). The sign-in's pass lasts an hour. On the
first visit after that, the sign-in software asks the server for a new pass
before it hands the sign-in over, and the app used to show nothing, then
"Loading…", until it had: 1.0 s when measured on 2026-12-04. The app now
reads the kept sign-in from the browser itself and shows the saved deck at
once, while the pass is renewed. Everything sent to the server waits for the
new pass by itself. If the server says the sign-in has ended, the sign-in
page takes over and the browser's copies stay, as before. If the server
hasn't answered after ten seconds, the app gives way to "Couldn't reach the
server", and comes back by itself once the server answers.

**The question about the account doesn't hold up the reads** (2026-12-04,
`src/FlashcardApp.jsx`). On opening, the app asks the server for the
account's details: the lesson switches, the lesson tests and whether the tour
was shown. Asked the usual way, that question kept the sign-in software to
itself until the server answered, and every read of the cards, scores and
answers waited behind it, 0.3 to 1.1 s on each visit. It is now asked with the
pass in hand, so the question and the reads go out together.

**Exercise and dialogue answers are saved in the browser too** (2026-12-04,
`answers-copy:<kind>:<course>:<user>`, `src/lib/answersCopy.js`). Exercises,
Dialogues and a lesson's test used to show none of the student's earlier
answers until the server had sent them: about 1.3 s on an ordinary visit and
about 3 s on the first of a day. The pages now show the copy at once, and the
server's answers replace it when they arrive. The copy holds the answers as
the server keeps them, so they are marked under today's rules when read
back. An answer the server saves on the page goes into the copy at once. A
copy longer than 400,000 characters isn't kept, so the copies can't crowd
the deck's copy out of the browser's storage. Signing out clears them.

**The record of card answers is saved in the browser too** (2026-12-15,
`src/lib/historyCopy.js`). The owner asked why the graph on Stats "always
take[s] a second to load". It is worked out from every answer ever given, and
the app asked the server for them only when Stats opened, 1,000 per request:
1.2 to 1.4 s for the owner's 2,373 Spanish answers, and longer with every
answer given. Stats now draws the graph from the browser's copy at once, then
asks only for the answers saved since the last one the server sent. Each
answer given goes into the copy as it is given, so today's figures are right
before the server has answered. Once a day the whole record is read again
behind the graph, because reading only newer answers misses one saved late by
a phone that was offline. The first visit in a browser still waits for the
server. The copy is in IndexedDB, the browser's larger store, because
`localStorage` holds about 5 million characters and this record only grows.
Signing out clears it.

**Three more waits removed** (2026-12-16). The owner asked whether other
pages could open faster the same way, saw each wait measured in his Chrome,
and said "Yes, build all three".

- **Podcasts.** After a refresh, the list of episodes took 0.6 s or more. The
  podcasts followed, the episode lists and the answers are now kept in the
  browser (`readCopy` in `src/usePodcasts.js`), shown at once, and replaced by
  what the server sends. Opening Podcasts also froze the page for 0.2 s,
  because it went through all 6,717 of the owner's French cards to know which
  words are in the deck. It now does that when the first "Add to my cards"
  button needs it, once per deck (`deckLookup` in `src/PodcastsPage.jsx`).
- **Lesson notes.** A lesson's PDF took 1.2 s the first time after each
  refresh. It is now downloaded when the lesson opens, on Flashcards,
  Exercises or Dialogues, and kept in the browser (`src/lib/lessonPdfs.js`).
  One kept for over a day is shown as it is and downloaded again behind it,
  so a PDF Laura replaces is there the next time after that.
- **The other pages after a release.** Every release gives each page a new
  file, so its first opening showed nothing for 0.4 to 1 s. The files are now
  downloaded once the cards are on screen. That is about 140 KB in French and
  185 KB in Spanish after a release, beside the 480 KB of the app itself. A
  background download that fails does nothing, and the page asks again when
  it is opened.

The first two use one small store in IndexedDB (`src/lib/keptStore.js`).
Signing out clears both.

**Opening the app, or coming back to its tab, shows no "Loading…" frame.**
While the app reads the sign-in from the browser, it paints its own
background with no text. It writes "Loading…" only after 450 ms
(`SLOW_AFTER_MS` in `src/App.jsx`). Only a real sign-out (`SIGNED_OUT`)
clears the session. Coming back to a tab makes Supabase check the sign-in
token again, and that check can report no session for a moment. If the app
treated that moment as a sign-out, it would swap itself for the sign-in page
and back, and come back with its deck unloaded, behind "Loading…".

**Signing out removes everything this browser kept for the person**
(`wipeLocalCopies` in `src/App.jsx`). That covers the copies of the French
and Spanish decks and tallies, the kept sets, the tutor thread, the Podcasts
place, lists and unsent answers, Laura's lesson PDFs, the language choice and
the person's Anthropic key. The saved copies are stored under the person's id, so without
this step the next person to use the browser would find the deck, the scores
and the Anthropic key still stored. A sign-out made in another tab clears
them in every open tab too. A sign-out that fails shows "Couldn't sign out.
Check your connection and try again.", and the language, the place and the
saved copies stay as they were.

**A card that leaves the deck during a set.** A card can be removed in the
editor, by the tutor or on another device while a set is under way. The set
then keeps the card on screen, and the place moves back one for each card
dropped before it. If the removed card is the one on screen, the next card
takes its place unanswered: nothing typed, no verdict, and its question
showing. Remove card in the edit dialog clears the typed answer and the
verdict at once too (`deleteCard`). Otherwise the next card would slide in
under the answer already typed, and Continue would save that answer to it.
The set finds its cards in the fetched deck by row id, so a card whose
French was edited keeps its place.

**A fetch never undoes an answer the page has given.** A fetch can read a row
before the answer's save lands. So `useUserDeck` keeps what each answer wrote
for an hour. It lays that over any fetched card whose `last_review` for that
way round is older (`withLocalAnswers`). Reset all progress clears these
kept answers.

The lesson sync also waits for the fetched deck, because in the saved copy a
card answered since looks unanswered. The `regressions` and `serving` suites
check this.

### Where the student is: the set on screen, kept

The browser keeps each set as it changes (`src/lib/studyPlace.js`, key
`study-place:<user>`). It keeps one set per filter. The filter's key is
`typeFilter|lessonFilter`, or `typeFilter|all|cahier` for My cahier
(`setKeyOf`). Every update to the app arrives by a reload. A reload puts the
student back on the same card, with the same count and retries.

- The kept set holds the cards and their ways round, and the app reads the
  cards' details from the deck again. It also holds the retries and the cards
  they replaced, the position, the score, the checkpoint, and the answers
  given, which Previous card needs. It holds the progress figures the
  checkpoint compares against. It holds the lesson, type and direction, which
  decide where the app opens.
- The card on screen always comes back blank, even if its answer was seen
  before the student left, because the owner did not want a lesson to open
  on a card already marked (owner, 2026-12-08). The answer is saved only on
  Continue, so nothing is lost. Until then a seen answer came back showing.
- Going to another set and back brings the first set back, if it was dealt
  today. Its cards not yet reached are dealt again from the deck as it is
  now, unless nothing has changed. A lesson's finished set is the exception:
  the lesson starts again (see *Going through a lesson again*, 2026-10-27).
- A set lasts for the day it was dealt, in that browser. Each browser keeps
  its own place, for now (owner, 2026-09-26).
- Signing out clears the kept sets. Reset all progress clears the sets but
  keeps the lesson, type and direction.
- The set is saved 400 ms after a change, and at once when the page is
  hidden, so a flip never waits on storage.
- `scheduledRef` stops the deck-build effect from dealing twice before its
  deck lands. React's strict mode runs the effect twice when the page first
  loads.

The `regressions` suite checks this.

**A reload opens the page the student was on** (owner, 2026-11-28: "when i
reload the app, make it reload on the same page i'm already on"; "it keeps
shifting to the vocab cards when i reload"). The page is Cards, Lessons,
Stats, a lesson's test, Exercises, Dialogues or Podcasts. The app keeps it,
with a test's lesson, for this tab only (`sessionStorage` key
`page:<user>:<course>`). So a reload comes back to it, and a new visit opens
as it always has.

### Flipping and typing

Typing is the default for a new student, and the browser remembers the last
choice (`localStorage` key `study-mode`). Tests open in flip mode unless they
ask for typing (`openApp({ studyMode })`).

**How a typed answer is marked** (owner, 2026-12-21: one standard for every
place that marks). Flashcards, Exercises, Dialogues and lesson tests all give
Right, Almost or Wrong. Podcasts give Right, Partly or Wrong. The rules are
written once, in `src/lib/markingRules.js`, and everything Claude is told
about marking is built from that list.

- **Right**: the answer is right apart from capitals, punctuation and accents
  that change nothing.
- **Almost**: the only mistakes are misspellings that make no other real word
  or form, one word written as two or two as one, or the wrong vowel in an
  infinitive's ending. There may be any number of them. Almost counts as
  right and moves a card's date as Right does. Stats says how many of today's
  flashcard answers were Almost.
- **Wrong**: another real word, the wrong gender or number, another form of
  the verb, an accent that changes the tense, a made-up form, a wrong
  article, a word left out or added, or another meaning.
- **The key marks first**, at once and at no cost (`src/lib/cardMarking.js`
  for a card). On a card it is `matchAnswer` for the alternatives below, then
  the Exercises key word by word.
- **Claude marks what the key can't settle**: an answer near one of the
  card's answers that may be a misspelling or another word
  (`api/_lib/cardMark.js`, owner: "Send them to Claude"). The server first
  tries the key again with full lists of real words, then an earlier decision
  of the owner's, then Claude's own earlier verdict on the same question and
  answer. So the same answer always gets the same verdict. The card shows
  "Claude is marking your answer" meanwhile. If the call fails, the card says
  why, keeps what was typed and records nothing.
- **An answer near none of the card's answers is Wrong at once.** It goes to
  Claude only when the student presses "My answer should be accepted". That
  button can raise a verdict and never lowers one. An answer accepted with a
  misspelling in it stays Almost.
- **A student without a Claude account of their own** gets Almost for an
  answer only Claude could settle (owner: "Mark them Almost").
- **Why?** answers at once, at no cost, where the key marked the answer or
  Claude already said why. Otherwise Claude is asked.
- **Every typed answer is kept** in `card_answers` (migration_042) with its
  verdict, who marked it and by which rule. Until the migration is run, the
  marking is the same and nothing is kept.

The lists of real words are `src/data/lessons/cardWords/` for the cards and
the two `nearWords.js` files for Exercises and Dialogues.
`scripts/near-words.mjs` makes them with the Mac's own spelling dictionaries.
They are large, so the page the app opens with never loads them:
`src/lib/markingKey.js` and `frenchKey.js` hold the key, and
`exerciseMarking.js` and `frenchMarking.js` add the lists.

**Typing.** What the key does with a card's answers:

- Show answer counts as wrong.
  Tapping the card with an answer typed checks the answer. Tapping it with
  nothing typed shows the answer, as Show answer does, so it counts as wrong.
  Escape only clears the box.
- The box says which language to type (`answerLang`). It asks for French, or
  Spanish in the Spanish module, when the English is shown or the card's
  front has a `→`, and for English otherwise. Until the answer is checked,
  the card's hint reads "Tap to check your answer" once something is typed,
  and "Tap to show answer" before.
- Once a result shows, Enter, Space or the right arrow records the matcher's
  verdict and moves on.
- **Which answers are tried.** The expected answer and every accepted answer
  are split into alternatives once their brackets are removed (see
  *Card-quality machinery*). A "/" always separates alternatives. Inside each
  part between slashes, a comma, a semicolon or a "|" separates alternatives
  only when every piece is under 4 words and under 20 characters. Otherwise
  the part stays whole, so a sentence typed right but for one wrong word
  can't match one of its clauses. Each part is also tried whole before its
  pieces, so typing all of a list is Right and not Almost.
- **A list of meanings.** When the French of a word or short phrase is shown,
  its English may be a list of meanings, and any one of them is right,
  however long. This holds only when the French shown is at most 4 words,
  with no comma, semicolon or `→` (`hasMeaningList`). The card must also be a
  word or phrase card, or have English that is a ";" list. A sentence's
  English is one answer, so "I stay at home" isn't right for "Quand il pleut,
  je reste à la maison" (When it rains, I stay at home).
- **Articles.** A leading article may be left off. In French answers, an
  elided l', as in "l'eau", is an article like le and la. A leading "à" is
  never taken for the English article "a", so "maison" isn't right for "à la
  maison". An article of the wrong gender is Wrong, but only after
  every alternative has been tried. So an answer accepted once with the other
  article, such as "une enfant" for "un enfant", stays right.
- A conjugation drill or lesson card answered in French must have every form
  right. A misspelling that makes no real form is Almost since 2026-12-21,
  and an accent that changes the tense counts. Such a card has a `→` in
  its front and is shown in French. A looser rule accepted the very mistakes
  being drilled, such as "je vend" for je vends.
- An exact answer still allows for how it is written (`drillAlternates`). An
  `il/elle` drill takes either pronoun. A subjunctive is right with or
  without its que. The pronoun the instruction line asks for is right, and so
  is the lesson's current answer (`lessonBackFor`). Only "/" separates exact
  answers, and a comma is part of an answer.
- On every card, œ may be typed as oe, a curly ’ counts as an apostrophe, and
  … counts as punctuation.
- "LA" or "L.A." typed in capitals counts as Los Ángeles when the expected
  answer or an accepted answer says Los Ángeles (`spellOutLA`). The app reads
  it as that answer spells the name, so a missing accent never makes it
  wrong. A lower-case "la" stays the Spanish article (feedback #59, owner,
  2026-10-30: "LA always means los angeles").

**"My answer should be accepted"** asks Claude to look at the answer again
(`/api/review-answer`). After a refusal, "Accept anyway" accepts the answer.
An accepted answer is saved to `card_alternates` for next time. It is
recorded as right, counted as right first time, and shown in green (owner,
2026-09-27). The student may move on before Claude's check comes back, with
Continue, Enter or Previous card. Then the first mark, wrong, stands, and the
late result changes nothing on screen (`disputeRef`; owner, 2026-09-27). An
acceptance is kept with the set, so it survives a reload before Continue.

**Flipping.** The student turns the card and grades themselves. Got It and
Again appear only once the answer has been seen, with the line "Only press
Got It if you knew it before turning the card." Before that, the grading keys
turn the card. Turning a card records nothing. Space turns the card. Once the
answer has been seen, the left arrow is Again, and the right arrow or Enter is
Got It. In flip mode, the card's hint reads "Tap to reveal the answer".

**Previous card corrects a grade.** If the corrected answer was the one FSRS
counted, the app works out the schedule again from the card's state before
that answer (`blockAnswersRef`, kept with the set). The count of answers
doesn't change, and answering a retry is never a correction. A right answer
changed to a miss gets a retry if none is coming.

**A failed save is shown and retried** (`save`). The counter shows "1 answer
not saved yet", followed by "retrying". The app retries after 3 seconds at
first, and waits longer each time, up to 60 seconds. It warns the student
before they leave the page. A newer write replaces an older one waiting under
the same key. For a schedule the key is the card and the way round, so an
English-side answer never replaces a French-side one. For a record the key is
the record's id.

**Every answer is kept** in `card_reviews` (`src/lib/reviewLog.js`). The
record holds the card, the way round, the time, and right or wrong. It holds
whether FSRS counted the answer. Second answers of the day don't count,
except the retry after a counted miss. It holds that way round's state
before and after the answer. A counted answer also saves the target, weights and time zone it was scheduled with,
and the card's counts before it (migration_013, run 2026-09-28). The browser
makes the record's id, so a retried save or a correction rewrites its own
row.

- `card_reviews` is read by `checkElsewhere`, by Stats "Today" (every
  answer, retries included), by `api/fsrs-fit.js` and by the status check.
  "Replace my existing deck" doesn't read it. Replace tells an answered card
  by the card's own schedule columns, and leaves every answered card in study
  (`src/lib/replaceDeck.js`; see *Serverless functions*).
- Reset all progress leaves `card_reviews` alone. Deleting a card deletes its
  answers.

**Changing direction deals the rest of the block again** (the effect on
`dir`). Answered cards stay. The card on screen stays if its answer was seen,
and so do later cards the new setting still asks. The rest are replaced by
`buildSession(…, { inBlock })`, which deals nothing already in the block and
no second first meeting of a word. The block keeps its count and its
retries.

**Switching between flipping and typing waits once the answer has been
seen** (`pendingTypeMode`). The card is graded the way it was started, and
the switch applies from the next card. So an answer seen one way can't be
given the other way. The `session` suite checks this.

### FSRS configuration

`scheduleAnswer` in `src/lib/spacedRepetition.js` schedules every answer with
the module's `scheduler`. `useFsrsSettings` replaces that scheduler with one
built from the student's own settings (`applySettings`). Everything that
schedules or estimates recall reads the scheduler, for both ways round of a
card, each from its own state. `toFsrsCard` and `fromFsrsCard` convert one way
round at a time.

**Some settings are the same for everyone** (`FSRS_CONFIG`). There are no
short-term steps, the longest gap is ten years (3650 days), and fuzz is on.
Short-term steps would bring a new or missed card back within the same day,
and fuzz
moves each due date by a small random amount so cards learned together don't
all come back on the same day. With no short-term steps, FSRS never marks a
card as relearning. So a miss is stored as `last_answer_correct = false`, and
`buildSession` reads that.

**Each student has their own target and weights** (owner, 2026-09-26), kept
in `fsrs_settings` (migration_012, run 2026-09-27):

- **The target** (`request_retention`) is how likely a card should be
  remembered when it comes back. The student picks it under "How much to
  remember" in the profile menu: Automatic (the default), Lighter load (85%),
  Standard (90%) or Remember more (95%).
- **Automatic** starts at 90%. Each study day, the app notes whether the day
  began with due cards left over. When 5 of the last 7 study days did, the
  target drops 2 percentage points, but not below 85%. When 5 of the last 7
  didn't, the target rises 2 points, but not above 90%. It moves at most once
  a week.
- **The weights** are FSRS's 21 numbers for how the student forgets.
  Everyone starts on `STARTING_WEIGHTS` (`src/lib/fsrsSettings.js`). These
  were fitted to right-or-wrong answers from the FSRS team's open data,
  because ts-fsrs's defaults assume four grading buttons. Changing the
  starting weights needs a new `STARTING_VERSION`, because the new version is
  what makes the server recompute stored estimates.
- **A student's own weights** come from `api/fsrs-fit.js`, which the app
  calls once a study day. The first fit is tried at 350 counted answers
  (`FIRST_FIT`). After that, a fit is tried again once there are 50 more
  answers and 7 days have passed (`REFIT_ANSWERS`, `REFIT_DAYS`). The fit is
  made on the older 80% of the answers and tested on the newest 20%. When the
  weights in use are themselves a fit, the test answers are the newest fifth
  of the answers given after that fit.
- Two kinds of weights are tested (owner, 2026-10-14). The "own" kind fits
  all 21 numbers to the student. The "first-gaps" kind keeps the starting
  weights and fits only the numbers for how long a word lasts after its first
  answer, right or wrong. The better kind is adopted only if it predicts the
  test answers better than the weights in use. A tie between the two kinds
  goes to "first-gaps". The adopted kind is then fitted again on all the
  answers. The optimizer loads only when a fit is due. If the fit fails, the
  student keeps their weights.
- **When the weights in use change,** the server recomputes each card's
  stability and difficulty, FSRS's two estimates of how well the card is
  known, from its counted answers (`apply_memory_estimates`). Due dates don't move, and a card answered
  meanwhile is left alone.
- A new target or new weights never move a due date. They apply from each
  card's next answer. Without the `fsrs_settings` table, the app uses the
  starting weights and 90%, and writes nothing.

**Days are the student's days.** ts-fsrs counts days by UTC date, which
changes at 8pm in New York. So answers at 9pm and the next morning were
"0 days apart". `toFsrsTime` and `fromFsrsTime` give ts-fsrs times whose UTC
date is the student's day. The server does the same in the student's time
zone.

**The gap after an answer comes from the card's own estimate.** The card is
due on the day its chance of being remembered falls to the target
(`next_interval`), plus fuzz. Before 2026-09-26, ts-fsrs ordered the gaps of
four grading buttons, and that made every right answer wait at least three
days, because this app has no Hard button.

---

## The linked cahier

Laura and each student keep the real cahier in a Google Doc. The doc has one
block per class, and each block starts with a date line such as "Le 24
septembre 2026". A class held over two days is one class, dated its first day
(2026-10-07). "Le 28 et 29 septembre 2026", "Les 28 et 29 septembre 2026" and
"Le 28 & 29 septembre 2026" all date the class 28 September. The owner's
notes have such a class. Until 2026-10-07, its lines were taken as the end of
the class above and cut off with that class's homework, so no card was ever
made from them.

A student links their doc once, in the upload dialog's third tab, "Google Doc
link" (owner, 2026-09-25; `src/CahierUpload.jsx`). Each new class then
becomes cards on its own. There is no tick box, because linking is what keeps
the deck up to date. Once a doc is linked, the tab says when the app last
checked it, as in "Last checked 2 hours ago". It also says what the last check
added, as in "Last added 12 cards from 2 classes", along with any error. The
tab offers two buttons, Check now and Unlink (`data-cahier-linked`).
Unlinking removes only the link.

**The owner's rules** (2026-09-24, and the plan approved on 2026-10-06:
"there should be NO duplicates from reuploading an updated cahier"):

- New classes become cards at once, with no review step.
- Each line of the notes is read once. A line added to an old class, or a
  corrected line, is read once on its own (since 2026-10-06). Before that
  date, the whole class was left alone. Deleting a line changes nothing.
- A word taught again keeps its card and gains only the class date. Neither
  the sync nor an upload rewrites a card's French, English, category,
  schedule or answers, or whether the card is in study. The upload rewrote
  them until 2026-10-06.
- Nothing is ever deleted.
- The owner of the deployment pays for Claude's reading of the notes,
  through the server's `ANTHROPIC_API_KEY`. The student doesn't pay.

**What has been read** (since 2026-10-06). One record per student,
`notes_read` (migration_016), keeps a fingerprint of every line already read,
grouped by class date (`src/lib/notesLines.js`). A fingerprint is a short
code worked out from a text, so the same text always gives the same code.
Every way of reading notes shares this record: the upload (pasted text or a
file, added or with Replace), the linked doc, the daily check, Check now,
relinking and a copy of the doc. Unlink doesn't touch the record.

A run reads only classes with a line not read before. It sends Claude the
whole class for context, and tells Claude to make cards from the new lines
only (`NEW_LINES_NOTE`, `api/parse-cahier.js`). So an unchanged re-upload
asks Claude nothing and adds nothing. Lines are compared with spacing,
quotes, dashes, capitals, a list bullet and a final full stop set aside. A
file can break the notes into lines differently, as a .pdf can. Then those
lines are read again, and the matching rule below keeps their cards to one
each. This is reasoned from the code and not tested on a real file.

A class whose date line was retyped is known by its lines, and makes no
card. The test is that at least 80% of the class's lines, and at least 2
lines, are left over in the record under one date. Left over means recorded
under that date and in no class that still has that date. The test covers a
class moved onto a date another class already has. It also covers a
correction to one of two classes that share a date. The owner's linked notes
have "Le 27 octobre 2025" twice, and the first was almost certainly meant for
the 28th. Until 2026-10-06, only a date gone from the notes counted, and the
corrected class was read again from scratch.

Where the record has no lines for a class, the class counts as read if its
date is on any card, archived cards included, or if the link read it. That is
how the record fills itself the first time, without reading anything. There
is one exception (2026-10-07). The link keeps a fingerprint of each class as
it read it. Where that fingerprint no longer matches the class's text, only
the class's lines that are on one of the student's cards count as read, and
the rest are read once (`seedingFrom` in `api/_lib/notesReading.js`,
`lineMatcher` in `src/lib/notesLines.js`). The owner's 2 October class was
read when it had 4 lines. It has 16 lines, and the other 12 would otherwise
never have become cards. They include "se moucher", "j'ai le nez bouché",
"corriger une erreur" and "à partir de lundi".

The class fingerprint is of the class as the Google Doc's export gives it.
So only the sync and an upload of the doc's link compare it. Pasted text or a
file never matches it byte for byte, because a .docx, for example, has a
blank line after every paragraph. On the owner's notes, every one of the 50
fingerprinted classes looked changed in such an upload, so 21 lines read
before would have been read again. So an upload of pasted text or a file
counts such a class as read and records none of its lines. The next sync
reads the doc's own text and reads the lines that are on no card
(2026-10-07). This was tried on a read-only copy of the owner's deck and
notes. Their first run after the migration, or the first sync after an
upload of any kind, reads exactly those 12 lines and the 6 lines of the
28/29 September class, and nothing else.

Linking marks the classes already on cards with "already in your deck"
instead of a fingerprint. A line added to such a class before its first run
still can't be told apart. Before migration_016, a class is known by its
date only, in `cahier_links.classes` (migration_011). A class Claude fails on
is retried on the next run.

**One run at a time per student.** A run takes the student's turn
(`claim_notes_reading`) and gives the turn back when it saves. Another run in
the meantime says "your notes are being read already" and reads nothing. An
upload in that case is told to try again in a few minutes. Linking in that
case says the new classes come on the next check. A turn not given back runs
out after six minutes for the sync, and after twenty minutes for an upload,
which spans several requests. An upload renews only its own turn. If the
upload's turn ran out and another reading took it, even one that has
finished since, the upload saves nothing and says to upload again. The
record may have changed in the meantime.

**Saving is one step** (`save_notes_reading`, migration_016). The new cards,
the dates added to the student's cards, Replace's changes, Claude's verdicts
and the record of lines read are saved together or not at all. They used to
be separate writes. A failure between them left cards saved and the class
unread, so the next run added Claude's new spellings of the same words beside
them. The database may refuse a card, for example when its French side is too
long for the database index. That card is left out inside the same step and
named in the reply, and the rest is saved. Its line counts as read, so the
message tells the student to change the line.

**A word written another way** gets the date on the card the student has.
Every path that writes a card from notes uses one rule for this
(`src/lib/sameCard.js`, `src/lib/cardMatch.js`). The rule has two steps.

1. **The sure rule** joins two cards when their French is the same and their
   English agrees. The French counts as the same when it differs only in
   capitals, spacing, hyphens, a final full stop, "?" or "…", an article of
   the same gender, (e)/(s) markers, or braces like {fiss}. The labels (adj),
   (adv), (subj), (imparfait), (m), (f) and (pl) are set aside too. œ may be
   written oe, and "…" may be written "...". A bracket that repeats the
   card's own English is set aside when the other card's English has one of
   the bracket's words too. In drills, "il" may stand for "il/elle", and
   "que je" for "je". The English agrees when the two share a word of
   substance, or are word for word the same, as with "so" or "to go".
   Filler words such as "quite", "was", "not" or "how" are not words of
   substance. A final "!" counts only when the English has the same words.
   So "Je pense !" (I think so!) is a different card from "je pense" (I
   think).

   The bracket and filler rules date from 2026-10-06. Before them,
   demarajackson's "pas mal" (not bad; quite good) and "pas mal (quite a
   lot;)" (quite a lot; a good deal) were joined through the shared word
   "quite". Her "ça allait" (it was okay) and "ça allait ?" (how was it
   going?) were joined through "was". Both pairs are near look-alikes under
   the current rule.

   A card that is one item of another card's list is the same card as the
   list card (owner, 2026-10-07: "à l'heure" beside "à temps / à l'heure" is
   one card twice). The sure rule joins them when the item is the card's
   French by the rule above, and every word of the list card's English is in
   the card's English (`isListPart`). Examples are "épais" and "épais,
   épaisse", "des yeux" and "un œil, des yeux", and "Allons-y !" and "On y va
   / Allons-y". The English test keeps apart three kinds of pair that a list
   only seems to hold. The first is a word inside a sentence with a comma,
   such as "en fait" and "En fait, ça veut dire que". The second is different
   words grouped on one card, such as "amener" and "se lever, acheter,
   amener". The third is another meaning of the same spelling, such as "fin"
   (the end) and "fin, fine" (thin; fine). An item whose English is worded
   differently, such as "après" (after) and "ensuite / après" (then /
   afterwards), is a near look-alike. Claude's question says that an item of
   a list is the same card, and names those three kinds as different. Inside
   one reading, the list card is the one kept, and it takes in every item of
   it read before it. On the read-only snapshot, the rule names 6 such pairs
   in the owner's deck, 9 in demarajackson's, 5 in foisydm's and 1 in
   nguyen's.

   A new card joins a card the student has in one direction only
   (2026-10-07). A new item joins the student's list card, but a new list
   card is never joined to one of its items. Instead, the item the student
   has gains the class date, and each other word of the list becomes a card.
   A word of the list doesn't become a card if the student has a card for it
   too. It also doesn't become a card if it is only the feminine, plural or
   number of the item the student has (`formsOfOneWord`). For example, "bon,
   bonne" beside "bon" only adds a date. The owner's "taper" (to hit, to
   strike) was made on 15 April. "frapper, taper" on 4 September only added
   a date to it, so the owner's one "frapper" was lost. The live decks have
   31 pairs where the list card came after its item. In 25 of them, the list
   holds forms of one word, which still only add a date. In 2, the student
   already had the list card. In 4, a word was lost, and that word would now
   become a card: the owner's "frapper" and "une connasse", and
   demarajackson's "célèbre" and "un(e) colocataire". The same happens when
   Claude calls a new list card the same as one of its items: "après" gains
   the date and "ensuite" becomes a card.
2. **Near look-alikes** go to Claude. Two cards are near look-alikes when
   they match with accents, "ne", articles or brackets set aside. They are
   also near look-alikes when one is half of a list card, or when they have
   the same words or list parts in another order, such as foisydm's "amener
   / apporter" and "apporter, amener (ici)". The same holds for "il/elle" in
   place of "il", as in nguyen's "ils/elles veulent" and "ils veulent". It
   holds for one word more or fewer, a number written in digits, and a typo
   of one or two letters. Near look-alikes are put to Claude as one question
   per run: "the same card to learn, or different"
   (`api/_lib/sameCardQuestion.js`, `claude-opus-5-5`). The question has a
   version number, like the answer checks. Claude is told what stays apart:
   ou/où, la poste/le poste, fin/fin (adj), un état/l'État, a (fam) meaning,
   masculine and feminine on their own, and singular and plural.

   The pairs go 50 to a call, four calls at a time. No call runs past a time
   limit, which is three minutes into an upload's save and four minutes into
   a sync. So the run can still save within the function's five minutes. A
   first upload of the owner's whole notebook would ask about 890 pairs. If
   the question fails or runs out of time, those cards wait and their
   classes stay unread. Nothing is added on a guess. A card gets a label in
   brackets, such as "voler (to fly)", only when Claude says it differs from
   a card with the same French.

The same rule and question judge the deck itself every morning, in the
status check "No card is in your deck twice" (see *The status check and the
simulations*).

A new card is compared with every card the student has: cards in study,
archived cards, removed cards and lesson cards. A match only adds the class
date, and never brings an archived or removed card back. Inside one reading,
the same rule merges a word taught in two classes. The owner's deck had 63
groups of repeated cards. The two steps reached all 63, and the sure rule
joined no pair outside them.

**When it runs.** The sync runs on opening the app, at most once an hour per
browser (`src/useCahierSync.js`). It also runs on linking, on Check now, and
every day at 13:00 UTC by a Vercel cron run (`api/cahier-daily.js`). The
daily run reads the linked Spanish cadernos first and then the French
cahiers, up to 40 students per language, least recently checked first (see
*Spanish*). It refuses to run without `CRON_SECRET`. The same file runs the
other three daily cron jobs, each when it is due: the status check at 14:00
UTC, the test of Claude's verdicts on disputed answers at 15:00 UTC, and the
test of Claude reading class notes at 16:00 UTC (see *Serverless
functions*).

Reading a doc is free, and reading a class with Claude costs money. A run the
app starts reads at most 12 classes, and the app repeats the run until none
are left. The daily run reads at most 10 classes per student. The check on
opening is skipped if the doc was checked in the last 30 seconds. Since
migration_016, two overlapping runs can't both read a class, because the
second is told the notes are being read. A daily check that finds every
class in the record doesn't read the deck at all. The daily run starts no
student's sync after 200 seconds, and stops their questions to Claude at 265
seconds, so it ends within its five minutes. Students it didn't reach come
first the next day.

**What the student sees.** A notice appears under the top bar
(`data-cahier-notice`) when a check the app made added cards. Cards the daily
run adds show only in the link tab. The notice goes when the student
dismisses it or answers the first card (`answer` calls `dismissArrived`). Left
up, the notice took 42 px of height from the card on every card after. A
failed link shows the server's reason, because `sync` returns
`{ ok, error }` and the dialog reads that instead of the hook's state.

**The link row** (`api/cahier-sync.js`) is created only by linking, which
writes the whole row in one upsert (`linkDoc`). An upsert inserts a row, or
updates the row if it already exists. Every later write is a plain update
(`updateLink`). Don't merge the two. Postgres checks an upsert's insert row
first, and `doc_id` and `doc_url` are NOT NULL.

**The doc must be shared as "anyone with the link can view"**, because the
app reads it without signing in to Google.

**What becomes a card** is only what can be answered by typing (owner,
2026-09-24; the same for upload and sync). A conjugation table becomes one
drill per form, and the table card is dropped. A single form becomes a drill.
A real word, phrase or example sentence becomes a `V` card, a vocabulary
card. A rule or pronunciation note makes no card.

The prompt block that says this is `WHAT_BECOMES_A_CARD`
(`api/parse-cahier.js`), in both the sync's and the upload's prompts.
`keepAnswerable` enforces the rule in code on every path. A `G` card, a
grammar card, that isn't a drill is dropped if it reads as a rule, a sound
(`isGrammarCard`) or a whole conjugation table. Otherwise it becomes a `V`
card. A drill counts only if `parseDrill` (`src/lib/cardInstruction.js`)
recognises it, and a drill it can't read is dropped.

No two new cards may have the same front. The deck holds one card per front,
and a save holding two is refused whole. When a card's French is taken by a
different card, the matcher gives the card a label from its English.

---

## Card types: grammar / vocab / phrase

The function `classifyCard` (`src/lib/cardTypes.js`) sorts cards into three
types: grammar, vocab and phrase. Three parts of the app use it:

- The type filter on the Cards page uses it.
- The status checks (`src/lib/statusChecks.js`) use it.
- The label on each entry in View feedback uses it.

These three types are different from the four category codes stored with each
card (`V`, `E`, `G` and `P`, for vocab, expr, gram and pron).

A French card is sorted by its shape:

- **grammar**: the card is about French, judged by its shape
  (`isGrammarCard`) and not by its stored category. The front has `→`, a
  grammar term, a formula (`+`, `=` or `vs`) or a `{respelling}`, or the back
  explains something instead of translating it. A front with an English aside
  in brackets, such as "en 10 minutes (within)", is grammar too
  (`ENGLISH_ASIDE`), and so is a back with " + " in it.
- **vocab**: the card is one word or one concept, such as
  `le chemin de fer`. It has no clause, and it has at most three words besides
  articles and linking words such as `de`. A masculine and feminine pair counts
  as one word.
- **phrase**: the card is an `expr` card, has a subject pronoun or a clause
  word (such as `que` or `ne`), or has more than three words.

A Spanish card is sorted by its stored category: `gram` and `pron` are
grammar, `expr` is phrase, and everything else is vocab. The Spanish Cards page
has no Grammar button in the type filter, because Spanish flashcards are words
and phrases only (owner, 2026-11-29: "get rid of the grammar section").

`classifyCard` caches its answer for each card object. To change a card,
replace the card object instead of changing it in place.

The type filter exists at the owner's request (2026-09-06). It is set to All
by default, because studying one type at a time is blocked practice (practice
of one kind of item at a time, which is remembered less well than mixed
practice).

**A grammar card is a drill, or it isn't a card** (owner, 2026-09-24). Every
card must be answerable by typing, so the app has no rule cards and no
pronunciation cards. New `G` cards come from only three places: drills from
the notes reader, arrow cards from the tutor, and lesson cards.
`scripts/sort-grammar-cards.mjs` sorts the cards in older decks.

**Every grammar card says what to type** in one short italic line above the
prompt (owner, 2026-09-26). The line is in English (owner, 2026-09-24). It
comes from `cardInstructionFor`, which is defined in
`src/data/lessons/catalogue.js` and exported from `src/data/lessons/index.js`.
The line's test marker is `data-card-instruction`.

- A drill's line is built from the drill's shape (`src/lib/cardInstruction.js`).
  It names the tense and the pronoun, as in "Present tense, with je". A drill
  with no tense is in the present.
- A French imperative drill's line names the form, as in "Imperative, tu
  form", because the imperative is typed without a subject pronoun. A
  participle drill's line reads "Past participle".
- Other lesson cards use their section's line (`LESSON.instructions`).
- Word and phrase cards get no line. A tutor grammar card that isn't a drill
  gets none either.

The line depends on the stored category (`gram` or `pron`). For example, the
adverb lesson's false friends are stored as `G`, so they get "Translate into
English".

---

## Card-quality machinery

A bad card is worse than no card. FSRS (the scheduling method that decides
when each card comes back) records a recall that never happened.

### 1. English gloss on the French side

A card's front read from class notes can keep its English gloss (the English
meaning in brackets), which gives the answer away, as in `je suis allé (I went
(passé)`. The function `cleanFrenchPrompt` (`src/lib/cardText.js`) removes a
bracket from the French when the bracket repeats a word of the English.
Grammar tags such as `(adj)` stay. The function runs at display time wherever
the French is the question, so stored cards need no migration (a script that
changes the database). The notes reader in `api/parse-cahier.js` cleans the
fronts it stores with the same function. It imports `cleanFrenchPrompt` under
the name `cleanFrenchFront`, so there is one copy of the code.

Two more functions in `cardText.js` also run at display time:

- `cleanEnglishPrompt` removes a past-participle note with a colon from
  English shown as the question, as in `to re-elect (past participle: réélu)`.
  Other notes stay.
- `dropFinalPeriod` removes the full stop at the end of either face. This is
  done at display time because changing a lesson card's front changes which
  card it is.

The answer matcher (`matchAnswer`, `src/FlashcardApp.jsx`) removes brackets
from the expected answer **before** it splits the answer into alternatives.
Otherwise `seul (only; sole)` would split inside its gloss, and the answer
`seul` would be marked wrong.

### 2. One card teaching two different words

`les frais` (costs) and `frais` (fresh) can end up as one card, `the costs;
the expenses; fresh`, with no single right answer. The fix is a script run in
the terminal, `scripts/fix-multi-sense.mjs`. It only shows what it would do
unless it is given `--apply`. The app has no screen for it. The script works
in three steps:

1. **Scan:** `src/lib/multiSense.js` makes a shortlist of possible cases with
   text rules that cost nothing to run.
2. **Check:** Claude decides whether to split or keep each card, and writes
   the front of each meaning. A noun keeps its article (`les frais`), an
   adjective is tagged (`frais (adj)`), and a verb is in the infinitive. Claude
   keeps the card when unsure. The prompt, tool and model are imported from
   `api/_lib/splitSenses.js`.
3. **Apply:** the original card becomes the first meaning and keeps its
   history. The other meanings become new cards. A split that is badly formed
   is refused.

The script writes to the database itself, without using
`api/_lib/applySplits.js`. It follows five rules:

- It skips archived cards and lesson cards.
- It never overwrites a card. It looks for each meaning among all the
  student's cards, archived and lesson cards included, with the app's own
  sure rule (`src/lib/sameCard.js`, through `holderOf` in
  `scripts/lib/multiSenseWrites.mjs`). So "frais (adj)" is found beside
  "frais", and "un fils" beside "le fils". A meaning the student already has
  is not added. A split whose first meaning is already another card is
  refused. New meanings are added as new rows only.
- It gives new meanings the original card's class dates.
- It backs up the cards it rewrites.
- It adds the new meanings first, and rewrites the original card second, only
  while that card still has the front it had when the script read the deck.
  If adding fails, nothing changes on that card. If the rewrite fails, or the
  card changed meanwhile, the script reports the split as "HALF DONE": the
  other meanings were added, and the original card still has all its
  meanings.

`splitSenses.js` and `applySplits.js` were routes (`/api/split-senses` and
`/api/apply-splits`) until nothing in the app called them. They moved to
`api/_lib/` on 2026-10-07 to free two of the twelve route slots.

The prompt that reads class notes forbids such cards (rule 8c in
`parse-cahier.js`). The upload dialog (`cahier-parse.js`) and the linked
cahier (`cahier-sync.js`) import that prompt, so both follow rule 8c. The
tutor's prompt forbids such cards too.

---

## Serverless functions (`api/`)

The `api/` folder holds the serverless functions: small programs that Vercel
(the hosting service) runs on demand, one for each address under `/api/`.
Each address is called a route. There are eleven routes, one for each file.
Vercel's Hobby plan deploys at most twelve, and a thirteenth makes the whole
deployment fail. So one more route fits, and after that a new route means
retiring or merging an existing one. `api/_lib/` holds code shared by the
routes, and is not a route.

| File | What it does |
|---|---|
| `parse-cahier.js` | It runs the upload of class notes in three steps. The `slice` step splits a notebook into dated classes. The `plan` step says which lines are new and takes the student's turn to read them. The `commit` step compares the new cards with the deck and saves them, together with the lines read. The upload dialog's steps are in `src/lib/uploadRun.js`. The `commit` step also writes how many cards the upload added onto the upload's own row in `upload_batches`, for every student. A failure there never stops the upload. |
| `cahier-parse.js` | It reads the classes that have new lines during an upload, exactly as the linked cahier does (`extractCardsFromBlock`). |
| `cahier-sync.js` | It turns the unread classes of a student's linked cahier (a Google Doc of class notes) into cards. With `course: "es"`, it reads the Spanish caderno instead (see *Spanish*). A request body with `notesChecks` is the owner's test of how Claude reads a class (`api/_lib/notesChecks.js`). |
| `cahier-daily.js` | It runs on four daily schedules, and Vercel's `x-vercel-cron-schedule` header says which schedule called it. At 13:00 UTC it reads the linked notes of up to 40 students, with up to 10 classes each: French cahiers and Spanish cadernos. At 14:00 UTC it runs the status check on every student (`api/_lib/statusDaily.js`). Before that check, it asks Claude about look-alike cards in study that Claude hasn't judged yet, up to 200 cards for each student each day. At 15:00 and 16:00 UTC it runs the tests of Claude's work, one test per run, and only a test that is due (`api/_lib/evalRuns.js`). At 15:00 UTC it tries the test of Claude's verdicts on disputed answers, then the test of the app's marking, then the test of the same-or-different question (`api/_lib/repeatsChecks.js`), and runs the first one due. At 16:00 UTC it tries the test of Claude's reading of class notes, then the same two tests in the same order. |
| `chat.js` | It runs the tutor. The tutor gives hints, and not the answer, until the card's answer is shown. It never writes cards. A card the student adds from the tutor is written by the browser (`src/ChatPanel.jsx`) with no class dates, because a card's dates are the classes its word came up in. |
| `review-answer.js` | It handles "My answer should be accepted", and saves an accepted answer for that student only. "Accept anyway" skips Claude. Every verdict is saved to `answer_reviews` (migration_015). This route also takes three other kinds of request, because of the 12-route limit. A body with `feedback` is Claude's review of a piece of feedback, or the owner's Apply or Dismiss (`api/_lib/feedbackReview.js`). A body with `answerChecks` is the owner's list of verdicts and the test made from them (`api/_lib/answerChecks.js`). A body with `exercise` is an answer to the Exercises, which the route marks and keeps (`api/_lib/exercises.js`, see *Spanish*). That answer is Spanish unless the body says `course: "fr"`. |
| `fsrs-fit.js` | Once a day for each student, it fits the student's own FSRS settings when they are due. It recomputes the memory estimates when the settings change. |
| `admin-update-card.js` | It saves a card edit for any student's own cards, despite its name. It uses the service role key (the server's key that bypasses the database's access rules), because edits sent from the browser under those rules silently did nothing. A body with `action: "remove"` is a student removing a card. The card is archived with the reason "removed", and its answers are kept (`api/_lib/removeCard.js`). The route finds the card by its row id, and by its original French side only when the row id is missing or finds no card. An edit to a French side the student already has, in study or among the cards they removed, is refused with the error 409 and a plain message saying so. When an edit changes the French side, the English answers the student had accepted for the card move to the new French side, so they aren't marked wrong again. A failure in that move never fails the edit. |
| `admin-users.js` | It is for the admin only, and lists every account and its activity. Deck, Studied and Mastered are counted for French and for Spanish separately. Deck leaves out cards taken out of study. Studied and Mastered count only progress rows whose card is still in study, so they match what the student sees. If any part of the list can't be read, the route returns an error instead of short figures. Last active is the person's latest answer, French or Spanish. A person who never answered shows their last sign-in, marked "login only". `?view=status` gives the latest status check on every student, and adding `&run=1` checks them all now. |
| `parse-corrections.js` | It is for the admin only, and logs the owner's corrections of cards in `parse_corrections` (migration_002). Reading class notes doesn't use the log. The owner reads it, and so do the status check and the test of Claude's reading of class notes. |
| `podcasts.js` | It runs Podcasts, which is the owner's alone on both apps (owner, 2026-11-25: "Podcasts mine only"). Anyone else gets the error 403 "Admin only". Every action is in this one route because of the 12-route limit, and the request body's `action` names it. `follow` follows a podcast from a Spotify link or the podcast's slug (its short name in addresses). `refresh` reads the feeds of the followed podcasts. `episode` gets RFI's transcript and the episode's questions, which are written once. `timing` gets RFI's time for each word of the transcript, or nothing when the times don't match the transcript. `mark` has Claude mark one answer. `add-card` adds a word from a passage to the caller's cards. The work is done in `api/_lib/podcasts.js` (see *Podcasts*). |

- Every route checks the caller's Supabase session, except `cahier-daily`,
  which checks `CRON_SECRET`. The service role key bypasses RLS (row-level
  security, the database rules that limit each student to their own rows), so
  a route that uses this key must check who owns the data itself.
- The rules for what counts as a card, and the code that enforces them, are in
  `parse-cahier.js`. `cahier-parse.js` and `cahier-sync.js` import them
  instead of copying them.
- "Replace my existing deck" works by class and deletes nothing
  (`src/lib/replaceDeck.js`, since 2026-10-06). It follows these rules:
  - A card with none of its classes in the upload leaves study and is marked
    "replaced".
  - A later Replace that includes the card's class brings the card back. If
    the same card is already in study by then (for example, a lesson's copy),
    that card gets the class dates instead.
  - Lesson cards are left alone. Cards the student added from the tutor or
    from a podcast passage are left alone too.
  - The Replace works even when the database refuses to save one of the
    cards. It does not fall back to an ordinary add.
  - A card the student has answered, in either direction, never leaves study,
    whatever the classes say (2026-10-07). The message after the upload says
    how many cards stayed and why. `save_notes_reading` refuses to take such a
    card out too.

  The answered-card rule exists because of a real case. A Replace with the
  owner's real notes would have taken out "pas grand chose à dire", which had
  been answered five times, because its class's date line wasn't read.
- Before migration_016 is run, Replace takes nothing out, and the upload says
  so. The reason is that a card taken out without that migration could never
  record that a Replace took it out, so it would never come back.

### Which model each route runs

"Effort" is the setting that tells the model how much to think before it
answers. "Anthropic's fallback model" is the model Anthropic answers with when
the first model declines a request. Times are the most a call may take, in
seconds (s), and reply sizes are in tokens (the units a model's text is
counted in).

| Route or file, and the job | Model |
|---|---|
| `chat.js`: the tutor | The tutor uses `claude-sonnet-5` at effort `low`. |
| `review-answer.js`, and `_lib/splitSenses.js` (the multi-sense script) | Both use `claude-opus-5`. |
| `review-answer.js`: reviewing feedback | It uses `claude-opus-5-5` at effort `medium`, with Anthropic's fallback model if the first model declines. |
| `parse-cahier.js`, `cahier-parse.js`, `cahier-sync.js` and `cahier-daily.js`: reading French class notes | They use `claude-haiku-5-5`. |
| `cahier-sync.js` and `cahier-daily.js`: reading the Spanish caderno (`api/_lib/caderno.js`) | They use `claude-sonnet-5-5`. |
| `parse-cahier.js` (`commit`), `cahier-sync.js`, `cahier-daily.js` (the status run, and the test of the question) and `podcasts.js` (`add-card`): asking whether two cards are the same card or different | They use `claude-opus-5-5` at effort `medium`, with the fallback model. |
| `podcasts.js` (`episode`, `_lib/podcastQuestions.js`): writing an episode's questions, once | It uses `claude-opus-5-5` at effort `medium`, with the fallback model. A call may take 150 s, and the reply is at most 16,000 tokens. |
| `podcasts.js` (`mark`, `_lib/podcastQuestions.js`): marking one answer | It uses `claude-opus-5-5` at effort `low`, with the fallback model. A call may take 45 s, and the reply is at most 2,000 tokens. |
| `review-answer.js` (`exercise`, `_lib/exercises.js`): marking one Spanish or French exercise answer that the answer key doesn't have | It uses `claude-opus-5-5` at effort `low`, with the fallback model. A call may take 40 s, and the reply is at most 2,000 tokens. |

No other route calls a model. The tutor's effort is set in the code, because
when it was left unset the model thought at high effort and the tutor was
slow.

### Environment variables

Environment variables are settings kept outside the code, such as keys and
addresses.

- The server's variables are set in Vercel:
  - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` connect the server to the
    database.
  - `ADMIN_EMAIL` is the real admin check. If it is empty, the server uses
    `VITE_ADMIN_EMAIL`.
  - `ANTHROPIC_API_KEY` is the owner's key for Claude. The linked cahier won't
    run without it.
  - `CRON_SECRET` lets the daily schedule call `cahier-daily`. Without it,
    `cahier-daily` refuses every caller, the schedule included.
- The browser's variables are `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
  and `VITE_ADMIN_EMAIL`. Anyone can read them, so they can't protect
  anything. `VITE_ADMIN_EMAIL` only decides whether the browser draws the
  admin menu items and the Podcasts tab.
- Podcasts needs no extra variable, because RFI's feeds and pages,
  Spotify's oEmbed (its public service for a link's details), ¡Cuéntame!'s
  feed on anchor.fm and its transcripts on Google Docs are read without
  a key.
- `.env.example` lists all the variables.

---

## Who pays for Claude

- Each caller pays with their own Anthropic key, which the browser sends in an
  `x-anthropic-key` header. Without a key, the route answers with the error
  402, and the tutor panel offers "Connect Claude account". When the key is
  rejected, the server sends the code `bad_key`. The tutor, Exercises,
  Dialogues and Podcasts then offer "Update your key", which opens the key
  dialog that "Connect Claude account" opens. The server rejects a key that
  doesn't have the shape of an Anthropic key before calling Claude. The
  tutor's route also sends `bad_key` when Anthropic rejects the key. When the
  key's Anthropic account has no credit or a billing problem, the tutor offers
  "Check your key", which opens the same key dialog.
- The admin (`ADMIN_EMAIL`) is an exception. When the admin's browser sends no
  key, the server's `ANTHROPIC_API_KEY` pays.
- A short list of named accounts in `src/lib/testApp.js` is a second
  exception, on the test app only. When one of those accounts sends no key,
  the server's key pays (owner, 2026-10-19: "she can just use mine ... only
  laura and I have access"). The list names accounts by their id, not their
  email, because the repository is public.
- The linked cahier always uses the server's key, so the owner pays for it and
  the students don't (owner, 2026-09-24).
- Claude's review of feedback also uses the server's key, because the reviews
  are for the owner (owner, 2026-10-04). A student's browser can ask for one
  review of each piece of feedback it sent in the last 10 minutes, and
  nothing more. Each sender other
  than the owner gets at most 5 reviews a day on the server's key
  (`SENDER_DAILY_REVIEWS` in `api/_lib/feedbackReview.js`).
- Podcasts is the owner's alone (owner, 2026-11-25: "Podcasts mine only"), so
  the owner pays for all of it by the usual rule. The owner's own key pays if
  the browser sends one, and otherwise the server's `ANTHROPIC_API_KEY` pays.
  Three things in Podcasts call Claude:
  - writing an episode's questions, the first time anyone opens the episode;
  - marking an answer;
  - asking whether a word being added is the same card as one the student
    has.

  Following a podcast, or opening an episode whose questions already exist,
  calls nothing.
- Before students get Podcasts, two things must be decided:
  - Who pays for an episode's questions, which are written once and shared by
    every student. It could be the owner, as for the linked cahier, or the
    student who opens the episode first. As built, every call in Podcasts uses
    the caller's key, as every route does, so the first student to open an
    episode would pay for its questions.
  - Whether the server checks that the caller follows an episode's podcast
    before it writes the episode's questions, marks an answer or adds a card.
    The server doesn't check this yet (see *Open items*).
- The student's key is kept only in the student's browser
  (`src/lib/anthropicKey.js`). The student enters it from the profile menu, at
  "Connect Claude account" (`src/ApiKeyModal.jsx`). The key is never stored on
  the server, so the app holds nobody's credentials. Signing out removes the
  key from the browser (`clearKey`).
- `api/_lib/auth.js` verifies the Supabase sign-in token (`auth.getUser`)
  instead of only decoding it, because a decoded token can be forged.
- Always `await` `requireUser` and `requireAdmin`. A promise that isn't
  awaited counts as true, and lets everyone in.
- `tests/suites/auth.mjs` checks that a caller with no session causes no
  request to Anthropic. The test counts requests at a stand-in server, because
  the Anthropic SDK (the code library the routes use to call Claude) doesn't
  use `globalThis.fetch`.

---

## Maintenance scripts (`scripts/`)

The scripts are run by hand on the owner's Mac. There are two kinds.

### Scripts that work on the live database

Each of these scripts reads `.env.local` itself and talks to Supabase and
Anthropic directly. A script imports any prompt it shares with a route. A
script writes to the database only when it is given `--apply`, with two
exceptions: `answer-decisions.mjs --decide` and `class-check.mjs save`. The
scripts that rewrite cards first back up the rows to `backups/`. Git ignores
that folder, because it holds other students' cards.

| Script | What it does |
|---|---|
| `status-check.mjs` | It runs the fourteen status checks on a student's live record, and only reads. It never asks Claude anything. It checks the admin unless `--email` names someone else. `--from YYYY-MM-DD` judges answers from an earlier day, `--tz` sets the time zone for answers saved without one, and `--all` shows every detail. `--rules-from YYYY-MM-DD` applies the newer rules (from 2026-10-14) only to answers from that day on, for the tests' simulated students. `--everyone` is the flashcards check. It covers every student who has answered, what the server's daily run last asked Claude about look-alike cards, and the four tests of Claude's work, with any mistake named. `--caderno` shows, for each linked Spanish caderno, when it last synced, what came in and any error. `--test-app`, run from the test app's copy of the script, runs the test app's own version of the checks. See the next paragraph for how it reports problems. |
| `answer-decisions.mjs` | It handles the owner's decided answers, which count for every student (migration_039). With no option, it only reads, and counts the owner's earlier calls and the students' answers waiting on the owner. `--unsettled --json` lists the answers waiting on the owner, for the Daily Review page. `--apply` writes the owner's earlier calls as decisions for every student. `--decide <id> accept` or `reject` writes the owner's answer on one Daily Review card. |
| `class-check.mjs` | It keeps the exercises and dialogue sentences the owner says in live Spanish classes with Laura (the teacher), recorded in Wispr, as answers that count on Spanish Stats (owner, 2026-11-25). `items` lists a lesson's exercise items with their keys. `check` runs the app's own marking on every sentence Laura accepted. `save` writes the answers to the database, unless it is given `--dry-run`. |
| `count-phrases.mjs` | It counts how often each of a student's cards is said as a whole phrase in French film and TV subtitles, and saves the number with the card (migration_019) when given `--apply`. `count-phrases-worker.mjs` is one of its helpers, and `phrases.mjs` holds the counting itself, with no files and no database. |
| `record-cleanup-reasons.mjs` | It is a one-off script. It writes onto the 85 cards that the 2026-10-06 clean-up put away the reason they were put away. A repeated card gets `archived_reason` 'duplicate', with `merged_into` set to the card it repeats. For a list card whose words each kept a card of their own, `merged_into` is the card that the card-writers' rule finds closest. "Naza" and the registers card get 'removed'. Every card gets `archived_at`, the time the script ran. The script works from the clean-up's plan (`--plan`, its `cleanup-plan.json`) and backup (`--backup`). It needs migration_016. It touches only those three columns, and only on cards still out of study with no reason. It backs them up first, and a second run writes nothing. It has not been run yet. |
| `resolve-feedback.mjs` | It lists open feedback. `<ids> --note "…" --apply` marks entries as resolved. It never deletes anything. |
| `resolve-disputes.mjs` | It settles old disputed marks in `feedback_submissions`, and leaves the `uncertain` ones alone. A machine that can't decide shouldn't close a complaint about its own marking. |
| `fix-multi-sense.mjs` | It splits cards that teach two words (see *Card-quality machinery*). It has never been run on the live deck. It leaves archived cards and lesson cards alone and never overwrites a card, so a meaning the student already has, by the app's sure rule, isn't added. It gives new meanings the original card's class dates, and backs up before writing. |
| `sort-grammar-cards.mjs` | It sorted every live deck's rule and pronunciation cards on 2026-09-24, following the owner's sort by hand (`scripts/data/grammar-sort-decisions.json`). `--apply <proposal>` applies exactly what the dry run (the run that only shows what it would do) wrote. |
| `merge-duplicates.mjs` | It takes `<verdicts.json> <email> [--apply]` and merges cards that were already judged, one by one, to be the same card. For example, "la poste" and "le poste" are not the same card. It keeps the answered card and archives the rest. It was used on the owner's deck on 2026-09-25 and 2026-09-26. |
| `reset-fsrs-seed.mjs` | On 2026-09-14 it set the cards that still held `migration_007`'s guessed state back to not yet seen, in every deck. A dry run since then finds none. |

`status-check.mjs` marks each problem as new or raised before, from a list
kept on the Mac outside the repository
(`~/Desktop/Projects/daily-review/checks/flashcards/raised.json`).
`--everyone --record` saves that list, and `--test-app --record` saves the
test app's own list. A daily run that couldn't ask Claude is a problem too.
That problem keeps one line whatever its error says, and the error is printed
beneath it. The reason is that the error's count of pairs and an API error's
request id change every morning, and a problem whose line changes is raised as
new each day. The last line of the report is "All clear.", "Nothing new: …" or
"Something new needs looking at.", and only the last one exits with code 1.
Claude runs the script on the owner's Mac under the rule in
`.claude/settings.local.json`. Without that rule, Claude Code's auto mode
blocks it from reading the live database. The owner's `.env.local` leaves both
admin addresses blank, so pass `--email`.

### Scripts that write the app's own files

These scripts don't touch the database.

| Script | What it does |
|---|---|
| `release-lesson-cards.mjs` | It records new lesson cards in `tests/released-lesson-cards.json`. Run it after adding lesson cards, or the `logic` test suite fails. |
| `es-lessons-index.mjs` | It writes `src/data/lessons/es/index.js`, the list of Spanish lessons in course order, from the lesson files in that folder. Run it after adding a Spanish lesson file. |
| `es-exercise-texts.mjs` | It writes `src/data/exercises/es/texts.js`: each Spanish lesson's text (its dialogue, story or profile), for the tutor and for Claude's marking. |
| `es-dialogues.mjs` | It writes `src/data/exercises/es/dialogueTexts.js`: each Spanish lesson's text with the lesson sheet's own English, sentence by sentence, for the Dialogues module (owner, 2026-11-07). |
| `fr-dialogues.mjs` | It writes the French Dialogues module's data from the texts of the lesson sheets (owner, 2026-11-25: "extend the spanish dialogue and exercises modules to french"). |
| `verb-forms.mjs` | It writes `src/data/lessons/es/verbForms.js`. For every verb form in the answers of the Spanish exercises and dialogues, the file lists the other forms of the same verb that differ by one letter. The answer key reads it. |
| `fr-verb-forms.mjs` | It writes `src/data/exercises/fr/verbForms.js`, which does the same job for the French Exercises and Dialogues. |
| `tense-accents.mjs` | It writes `src/data/lessons/es/tenseAccents.js`: the Spanish words whose accent counts when an answer is marked. |

`package.json` also has these commands:

- `npm run dev` starts Vite (the development server) on port 5173, without the
  `api/` routes.
- `npm run build` and `npm run preview` build the app and show the build.
- `npm test` runs the tests (see *Testing*).
- `npm run simulate` and `npm run simulate:compare` run the simulations (see
  *The status check and the simulations*). Run `simulate` before changing
  scheduling.

---

## Migrations

A migration is a SQL file in `migrations/` that changes the database, such as
adding a table or a column.

- The owner runs the migrations in the Supabase SQL editor, in number order.
  On a new project, the owner runs `supabase/schema.sql` first.
- The live database has all the migrations up to 017. The recorded run dates
  are 2026-09-27 for 012, 2026-09-28 for 013, 2026-10-04 for 014, 2026-10-06
  for 015, 2026-10-07 for 016 and 2026-10-09 for 017. Run dates for later
  migrations are given in their entries below where they are known. The code
  doesn't show which later migrations the live database has.
- The test app on the `testing` branch shares the live database with the
  students' app on `main`. So a migration made on `testing` must leave
  `main`'s app working: it may only add things, until `testing` is released
  into `main` (see *Working protocol*).
- `schema.sql`, 002, 003 and 009 write the admin's email into the database's
  access rules. Change the email for another project.
- Any migration can be run again except two. Running 004 again would blank
  `card_id` on every logged correction. Running 007 again would overwrite
  every answered card's French-side schedule with a guess, and make all those
  cards due at once. For that reason, 007 stops with an error when the
  database already holds answers.

The files:

- `002_parse_corrections`: upload batches, the corrections log, and
  `user_cards.batch_id`.
- `003_user_cards_rls`: access rules on `user_cards` for each card's owner
  and for the admin. Without a rule that allows updates, an update
  "succeeds" and changes nothing.
- `004_parse_corrections_card_id_bigint`: the log's `card_id` becomes a
  bigint (a large whole number), like `user_cards.id`.
- `005_spaced_repetition`: the Leitner `box`, which the app doesn't use, and
  `next_due_at` and `lapses`, which FSRS uses. `next_due_at` can't be empty.
- `006_fsrs`: the French-side FSRS columns.
- `007_fsrs_reseed`: it filled in the FSRS columns on 2026-09-05. A card's
  `dates` are the classes the word appeared in, and are not reviews. An early
  version of 006 took them for reviews.
- `008_card_alternates_per_user`: it gives each accepted answer an owner. It
  deleted the old accepted answers, because one student's accepted answer had
  loosened everyone's marking.
- `009_beta_feedback_resolved`: feedback can be marked resolved.
- `010_two_directions`: the English → French schedule (the `en_` columns),
  and `card_reviews`, one row per answer, with no delete policy.
- `011_cahier_link`: `cahier_links`, each student's linked doc and the
  classes already read.
- `012_fsrs_settings`: `fsrs_settings`, each student's own FSRS weights and
  target, and `apply_memory_estimates()`, which only the server may call.
- `013_answer_settings_and_sets`: the settings each answer was scheduled
  with, on `card_reviews`, and `dealt_sets`, one row per set of cards dealt.
- `014_feedback_review`: Claude's review of each piece of feedback, on
  `beta_feedback`.
- `015_checks`: `answer_reviews`, every verdict on a disputed answer (the
  accepted answers kept before then copied in as `kept`); `eval_runs`, each
  run of a test of Claude's work; and `status_reports`, the morning status
  check, one row a student.
- `016_notes_read_once` adds five things:
  - `notes_read`, each student's record of the lines of their notes already
    read, and of whose turn it is to read them;
  - `claim_notes_reading` and `save_notes_reading`, which only the server may
    call;
  - on `user_cards`, the columns `archived_reason` ('removed', 'replaced' or
    'duplicate'), `archived_at` and `merged_into`. A trigger (a rule the
    database runs by itself) clears `archived_reason` and `archived_at` when a
    card comes back into study;
  - `card_pairs`, every verdict Claude gave on whether two look-alike cards are
    the same card, with the version of the question. A verdict comes from an
    upload, the linked cahier or the flashcards check (`source` 'check');
  - the value 'repeats' for `eval_runs.kind`, which marks the test of that
    question.

  The migration only adds things, and it can be run again. The app works
  without it, and then knows classes by date only. The two checks of the deck
  wait for it.
- `017_podcasts`: the three tables of Podcasts (see *Podcasts*).
  - `podcast_episodes` is shared. Only the server writes it, and it was the
    first table that any signed-in user may read.
  - `podcast_follows` belongs to each student, who may read, add and remove
    their own rows.
  - `podcast_answers` is a record like `card_reviews`. The server writes it,
    each student reads their own rows, and no access rule lets anyone change
    or delete a row. An episode that has answers can't be deleted, because
    the delete doesn't carry through to the answers.

  No access rule names an email. The migration adds three new, empty tables
  and nothing else, and it can be run again. Flashcards works the same before
  and after it. Until it is run, the Podcasts pages say "Podcasts need a
  database update first". Podcasts is the owner's alone on both apps.
- `018_plan_usage`: how much of Supabase's free plan the app uses
  (2026-10-14).
- `019_said_per_million`: how often each card's French is said, saved with
  the card (2026-10-14). `scripts/count-phrases.mjs` fills it in.
- `020_spanish` (run by the owner on 2026-10-22): the Spanish deck's six
  tables, `es_user_cards` and the others, made with the same columns as the
  French tables (see *Spanish*). It only adds tables. It was tried on a
  throwaway Postgres database: it runs, and running it again does no harm.
- `021_spanish_logs` (written 2026-10-22): `es_answer_reviews` and
  `es_parse_corrections`, made like the French logs, for the Spanish module's
  verdicts and corrections (see *Spanish*). As with the French logs, only the
  server's service role key can use them. It only adds tables. Until it is
  run, Spanish verdicts and corrections aren't kept, and the app works the
  same.
- `022_spanish_exercises` (written 2026-10-24): `es_exercise_answers`, every
  answer to the Spanish Exercises (see *Spanish*). The server writes it, and
  each student reads their own rows. It only adds a table. Until it is run,
  answers are marked but not kept.
- `023_spanish_caderno` (written 2026-11-02, run by the owner on 2026-11-07):
  `es_cahier_links` and `es_notes_read`, made like `cahier_links` and
  `notes_read`. It also adds `claim_es_notes_reading` and
  `save_es_notes_reading`, which are migration_016's two functions for the
  Spanish tables, without keeping verdicts (see *Spanish*, "The caderno"). It
  only adds things. Until it is run, linking the caderno says this migration
  is needed. It was tried on a throwaway Postgres database (the `caderno` test
  suite runs it): it runs, and running it again does no harm.
- `024_spanish_caderno_dates` (run by the owner on 2026-11-07): it replaces
  `save_es_notes_reading` so that it saves `dates` as `text[]`, which is the
  column type the live deck has. Migration_016's French save had the same
  fault on the live database (see *Spanish*, "The caderno").
- `025_notes_save_dates` (run by the owner on 2026-11-07, who said "yes fix
  both"): it replaces `save_notes_reading` so that it saves `dates` as
  `text[]`, and changes nothing else. It serves the students' app too, because
  the database is shared. `supabase/schema.sql` also says `text[]`, so the
  tests on a throwaway Postgres database run on the same column type as the
  live one.
- `026_exercise_hints`: how much of the hint showed, kept with each Spanish
  exercise answer (2026-11-07).
- `027_exercise_disputes`: "My answer should be accepted" on the Spanish
  exercises and dialogues (2026-11-07).
- `028_feedback_own_name`: feedback is accepted only in the name of the
  account that sends it (2026-11-14).
- `029_archived_by`: records which put-away repeated cards the daily run put
  away itself (2026-11-25).
- `030_class_answers`: Spanish answers from the owner's live classes with
  Laura (2026-11-25).
- `031_script_verdicts`: lets the script for old disputes save Claude's
  verdicts (2026-11-25).
- `032_guard_archive_columns`: only the server may mark a card as a repeat
  (2026-11-25).
- `033_card_alternates_lookup`: drops a database lookup that nothing uses
  (2026-11-25).
- `034_es_parse_corrections_user`: links Spanish card corrections to
  accounts (2026-11-25).
- `035_lesson18_tu_ustedes`: Spanish Lesson 18's ten verb-form cards say
  (tú) and (ustedes) (2026-11-25).
- `036_french_exercises`: every answer to the French Exercises and Dialogues
  (2026-11-25).
- `037_marking_test`: the test of how the app marks the owner's Spanish
  answers (2026-11-26).
- `038_lesson_pdfs`: signed-in users may open Laura's lesson PDFs
  (2026-11-29).
- `039_answer_decisions`: the owner's decided answers count for every student
  (2026-11-29). `scripts/answer-decisions.mjs` writes them.
- `040_spanish_daily_checks`: the daily checks for every Spanish deck
  (2026-12-01).
- `041_spanish_fsrs_settings`: Spanish FSRS settings of their own
  (2026-12-01).
- `042_card_answers`: every typed flashcard answer with its verdict, and the
  rule behind a verdict of Claude's in Exercises and Dialogues (2026-12-21).

---

## UI layout notes

Styles are inline objects: `S` at the end of `src/FlashcardApp.jsx`, with the
colours and fonts in `T` (`src/theme.js`). `src/styles.css` holds the fonts,
the base styles, `.chip-row` and the keyframes (the steps of each animation).
It also holds the two things inline styles can't do: the rules for a short
card and `.study-column`, both described below. `styles.css` repeats some
colours as CSS variables, so keep those in step with `T`.

On 2026-12-11 the owner approved a polish of the study screen from the unslop
design skill, after seeing the screen before and after side by side. The
study screen keeps its navy, terracotta and paper colours and its fonts, and
it now follows these rules. Nothing is blurred behind the card. Sidebar
labels and the card counter are in sentence case ("Cards", "Card 1 of 15"),
never capitals with wide letter spacing. The main buttons (Show answer, Got
It) are plain navy with no shadow, and button text is weight 600 at most.
The speaker, microphone and edit buttons are line icons drawn like the
sidebar's, never emoji. Spacing is in steps of 4px. The tap hint is 12px at
75% opacity, so it is readable. Transitions name their properties (colour,
background, border colour) instead of `all`.

Later on 2026-12-11 the owner had the same rules applied to every other
screen: Lessons, lesson notes, Stats, the tutor, Exercises, Dialogues, the
lesson test, Podcasts, settings, sign-in, feedback, the tour and uploads.
The theme's ink gradient (`T.gradient.ink`) is now plain navy and its button
shadow (`T.shadow.button`) is none, so every main button is flat navy. Text
sizes are whole pixels (12.5px became 13px), small labels are at least 12px,
and the sign-in page uses the app's navy and paper instead of green and a
gradient. The streak's fire, the sign-in envelope and the upload page icon
are line icons. The typing box, the Check button and the verdict boxes keep
their old padding (11px and 13px), because the space under the card is sized
to their height and any change moves the card.

The same day the rest of the unslop passes were applied across the app. All
motion uses one easing curve, `cubic-bezier(0.22, 1, 0.36, 1)`, including the
side panels (`PANEL_EASING` in `src/lib/motion.js`). The card turns over in
450ms. No transition uses `all`, and nothing animates a shadow or a position:
the Daily switch's knob slides with a transform. The sticky top bar is solid
paper and dimmed overlays are plain, with no frosted blur. No text is in
italic. Big figures (Stats, the streak, scores) use tabular figures so digits
line up. The first-day screen's headline is "Your class notes, as flashcards"
instead of the greeting "Welcome.".

There was no phone layout from 2026-09-29 until 2026-10-27. On 2026-10-27
the owner asked for an iPhone app in the App Store ("i want it to be a proper
application"). The phone layout was made for that app. The same layout works
in a phone's browser, as *Using the app on a phone*, below, describes. On
2026-12-03 the owner had the iPhone app's documentation removed.

### Using the app on a phone

- **The phone layout.** In a window narrower than 600px, `phone` is true in
  FlashcardApp and `<html>` has the class `phone`. A bar across the top holds a
  menu button. The sidebar is a drawer over the page, always at full width,
  because the rail of icons is a computer setting. Going to any page from the
  drawer closes it. Feedback opens inside the sidebar, so opening feedback
  opens the drawer. The pages keep their layout, with 16px side margins
  (`styles.css`), and the tutor and the lesson notes cover the whole phone
  screen. The limit is 600px because no computer's window is narrower in
  practice, so the computer layout never changes.
- **The first-visit tour doesn't run on a phone.** Its steps point at the
  computer's sidebar. The phone doesn't mark the tour as shown, so the tour
  runs the first time the student opens the app on a computer.
- **Chrome** is the owner's browser, on the computer and on the phone. The
  page tells Chrome not to translate it (`index.html`), because the French is
  the exercise. The answer boxes switch off autocomplete, autocorrect,
  automatic capitals and spellcheck, so neither Chrome nor the phone keyboard
  changes an answer or hints at one. Chrome on an iPhone draws pages with
  Apple's engine, WebKit, as Safari does. On an iPhone, pulling down at the top
  of the page reloads it, and no page setting stops this (WebKit bug 275947).

Each rule in the sections below stops a bug that really happened. The card's
size, the space above and below the card, and the panel animation work
together, so changing one moves the others. Read the first two groups of rules
together before changing any of them. Measure layout changes in a real
browser, at several window sizes, and frame by frame if they animate. The
`layout`, `reflow`, `motion`, `panels` and `sidebar` test suites do this.
Several of these rules were "fixed" against an assumption and released broken.

### The card and the space around it

- **The page on a computer is one window tall** (`shell`: `height: 100vh`,
  `overflow: hidden`). The card gets the height that is left, so the card and
  its buttons are always on screen together. The Stats and Lessons pages
  scroll inside `main` (`mainInnerScroll`). `minHeight: 0` on `main` and on
  `mainInner` lets them shrink. Without it, the buttons are pushed off the
  bottom of the window.
- **The study view has a smallest size, and scrolls below it.** `cardArea`
  stops shrinking at 300px (`minHeight: 300`). That is the card's 170px
  minimum height, its 20px margin and the 110px well (the space under the
  card, described below). The whole study view is then 460px tall while the
  class notice is showing. With no minimum, the answer box ran off the bottom
  of a short window with no way to scroll to it, because `cardArea`'s
  container type draws overflowing content where no scroll bar reaches. In a
  window 460px tall or less, `mainInner` scrolls up and down (`.study-column`
  in `styles.css`), and sideways scrolling is hidden. It scrolls only in such
  short windows. The reason was that a scrolling column cut off the blurred
  shapes behind the card, and those shapes were removed on 2026-12-11.
- **The card is sized by its height, with a minimum and a maximum:**
  `height: 100%`, `minHeight: 170`, `maxHeight: min(375px, 62.5cqw)` and
  `aspectRatio: 1.6 / 1`. So the card is 600×375px at most. Without the
  minimum, the card collapsed when a panel opened.
- **The maximum height follows the column's width.** 62.5 is 100 divided by
  1.6, so the card keeps its 1.6:1 shape when the column's width is what limits
  it. Without this, the card went nearly square in an 800px window. The
  element that measures the width is `cardArea` (`container-type:
  inline-size`, never `size`), because `cardWrap` can't measure itself.
- **`cardWrap`'s flex basis (its starting height) is fixed and equal to the
  card's maximum height** (`flex: 0 1 min(375px, 62.5cqw)`, with the same
  `maxHeight`). A wrapper that could grow, or be taller than the card, used up
  its spare room first. So opening a panel slid the card and then shrank it,
  with a jolt in between. An `auto` basis collapses the card to 170px.
- **`cardTopSpacer` puts the middle of the card on the middle of the
  window.** The spacer is 46px tall. That is the space under the card (the
  110px well, `cardWrap`'s 20px margin and `mainInner`'s 16px bottom padding)
  minus the ~100px of bars above `cardArea`. Without the spacer, the card sat
  118px too high. `cardArea` has no bottom padding, and must not get one. The
  spacer shrinks at a flex factor of 2 (`flex: 0 2 46px`). At that factor it
  gives up its space before the card does, and it doesn't reach 0px in the
  middle of an animation. At factors of 4 or 8 it did reach 0px, and the card
  changed speed in the middle of its move. Factor 2 was measured when the
  spacer was 106px tall. At 46px its share of any squeeze is smaller, so it
  reaches 0px later, and the `reflow` and `motion` suites still pass.
- **`cardArea`, `cardWrap` and the card's front face use `safe center`.**
  When there isn't room, plain `center` spills content upward over the counter
  and Previous card, or cuts off the top of a long prompt. `safe center` puts
  the content at the top instead.
- **Everything under the card sits in `belowCard`, a well at least 110px
  tall.** `cardArea` centres its contents, so controls that change height move
  the card. The card once jumped 45px when an answer was graded. 110px is a
  minimum, and anything taller grows the well and moves the card. The well was
  170px until 2026-09-30, sized for a graded answer stacked three rows deep.
  In a short window, those 170px came off the card. The tallest common states
  are the answer box with Show answer (~82px), and a graded answer whose links
  wrap to two lines (~107px). Flip mode keeps one row of buttons: Show answer,
  then Again and Got It in the same place. The `layout` suite checks that the
  card stays in place.
- **In type mode, a graded answer fills one 420px column** (`S.typeFeedback`,
  the width of Again and Got It), laid out as a grid. The first row holds the
  result banner and Continue side by side, with Continue at its own size. The
  second row is one centred row of 12px links across both columns, 32px apart:
  "My answer should be accepted", "Mark for review" and "Why?". Each link
  shows only where it applies. The two rows are about 80px tall, inside the
  well. After a dispute, a reason and "Accept anyway" replace the links.
  "Why?" shows Claude's reason for the miss in a box under the links: what is
  wrong, why, and the right word, as the Exercises' "Why?" says it
  (`api/_lib/cardWhy.js`, through `/api/review-answer` with `why`; nothing is
  saved and the marking doesn't change). Until 2026-12-07 it opened the tutor
  instead, which answered nothing until one of its questions was pressed
  (owner: "clicking why shouldn't open the tutor, it should provide the reason
  below"). These states haven't been measured, and a long reason grows the
  well and moves the card. A correct answer gets a green banner.
- **Card text is sized to the card, not to the window.** The two faces of the
  card are the elements that measure (`container-type: size`). The prompt
  (`clamp(19px, 10.7cqh, 40px)`), the answer and the instruction line scale
  with them. Full containment stays off the turning card (`S.card`) and
  anything that contains it, because it can flatten the 3D flip. This is a
  precaution: the flip measured fine either way (2026-09-06), whatever the
  comment on `S.card` says.
- **A short card makes room instead of letting its contents overlap.** The
  fonts stop at their minimum sizes, and the lesson label and the tap hint are
  pinned to the card's edges. So a lesson card 170px tall, with a label, a
  two-line instruction, a prompt and a speaker button, needed ~140px of content
  in 114px of space. The label sat on the instruction, and the speaker sat on
  the hint. Container queries in `styles.css` (rules that depend on an
  element's size) ask each face for its height, which is the card's height
  minus 56px of padding. They make three changes:
  - On a card shorter than 270px, the label moves into the top padding
    (`.card-badge`), the gap above the instruction tightens, and the speaker
    button shrinks from 52px to 36px (`.card-audio`).
  - On a card shorter than 206px, the tap hint is hidden (`.card-hint`).
    Clicking still turns the card.
  - These rules use `!important`, because the rest of each element's style is
    inline.

  Nothing outside the card moves, and a panel opening never takes the card
  across these heights.
- **The corner controls are matching 30px circles, 14px in from the card's
  edges.** The pencil is at the top right on the answer side. The turn-back
  arrow is at the top left once the answer has been seen, and never before,
  because it would be a way to peek. The flag is at the bottom right. In flip
  mode it moves left (`right: 50`) on the question side, to sit beside the ⓘ,
  and it is hidden while the feedback panel is open. Each control stops its
  own click, so a click on it never turns, continues or grades the card.
- **The pencil opens Edit card.** Edit card labels the two sides "French"
  (or "Spanish") and "English" on a word or phrase card. On any other card,
  such as a drill whose two sides are both French, it labels them "Question"
  and "Answer" (`isTwoWay`).
- **A lesson card shows the lesson label: the lesson's title in a small
  outlined badge at the top right** (`S.cardBadge`). A card from the
  student's own notes has none. The badge sits 23px from the top and 70px
  from the right edge on both faces, so it clears the pencil and doesn't move
  sideways while the card turns. Apart from the badge, and the line that says
  what to type on a grammar card, nothing sits above the prompt. The card
  shows neither its category nor how often the word came up in class, because
  the category is already a filter in the toolbar.
- **Only the face the student can see takes clicks.** The face turned away
  has `pointer-events: none`, so its controls, such as the pencil on the
  answer side, can't be clicked through the card.

### The side panels and the page

- **Three panels, one at a time.** Opening the tutor, the lesson notes or the
  feedback panel closes the other two (`openChat`, `toggleChat`,
  `openFeedback`, `toggleLessonPanel`).
- **The tutor and the notes make room with `padding-right` on `main`**, and
  never on the shell, because padding on the shell squeezed the sidebar too.
  Both panels are 460px wide (`CHAT_PANEL_WIDTH` and `LESSON_PANEL_WIDTH`,
  exported so that the page and the panel use the same number). Both move the
  page the same way, though the `reflow` suite's frame-by-frame checks open
  only the tutor. `main` has no `padding-bottom`.
- **The tutor and the notes sit beside the page only if 360px of column is
  left** (`MIN_REFLOW_CONTENT`). The owner asked more than once for the page
  to make room instead of being covered (2026-11-01: "REFLOW THE PAGE WHEN THE
  SIDE PANE IS OPEN!"), so 360px is the narrowest column anything still reads
  in. `roomToReflow` uses the sidebar's current width. So the panels sit
  beside the page in a window at least 1,076px wide with the full sidebar
  (256px sidebar, 460px panel and 360px column), or at least 884px wide with
  the 64px rail. In a narrower window, a panel covers the app with a scrim (a
  dimmed layer over the page). Below a 680px column the card turns portrait
  (taller than wide), for example 404×375px in a 484px column. Resizing the
  window across the limit must switch cleanly between two states: room kept
  and no scrim, or a scrim and no room kept (`reflow` checks this).
- **A panel keeps its mode, beside or covering, until it has finished
  closing** (`reflowRef`). Otherwise the scrim flashes over the app while the
  panel closes.
- **The scrim of the tutor and the notes starts at the sidebar's right
  edge**, so the sidebar stays usable while a panel covers the page. When the
  scrim covered the sidebar, every press on the sidebar was lost. While the
  scrim fades out after the ✕, it lets clicks through, so it can't catch the
  next click during its 420ms fade.
- **In a window too narrow for the notes beside the cards, a copy of the
  "Lesson notes" button sits above the scrim**, on top of the real button
  (`data-lesson-toggle-copy`). So pressing "Lesson notes" still closes the
  notes.
- **Everything that moves the page uses one duration and one curve:** 420ms
  and `cubic-bezier(0.22, 0.61, 0.24, 1)` (`PANEL_ANIM_MS` and `PANEL_EASING`
  in `src/lib/motion.js`). This covers the panels, `main`'s padding and the
  sidebar's width. The movement reported as "jerky" turned out to be
  three different timings running at once.
- **Panels animate out as well as in** (`mounted` and `entered`). The tutor
  and the notes start moving two animation frames after they are added to the
  page. Otherwise they just appear.
- **The tutor and the notes are drawn inside `<body>`** (`createPortal`). So
  the shell's `overflow: hidden` can't cut them off if anything containing
  them ever gets a transform or a filter. Their full-window wrapper has
  `pointer-events: none`, so the app beside them stays clickable.
- **The tutor and the notes never close on a click outside them or on
  Escape.** Clicking the card, or pressing Escape to clear the answer box,
  used to close them while the student was reading. The tutor closes from its
  ✕ and from the Tutor nav item. The notes close from their ✕ and from the
  "Lesson notes" chip.
- **Leaving the lesson page closes the notes** (any change of `mode` or
  `lessonFilter`). Otherwise the notes vanish while `main` keeps its 460px of
  padding, which leaves an empty strip with no way to clear it (checked by the
  `regressions` suite).
- **The study keys work beside a panel, and never through one.** Anything
  that covers the card is listed in `overlayOpen`, which blocks Space, Enter
  and the arrow keys. A panel beside the card doesn't count. The tutor takes
  the keys only while focus is in it or the last click was in it
  (`pointerInTutorRef`). That flag is set on `click` as well as on
  `pointerdown`, because a click made with the keyboard or by a script has no
  pointer event. When the rule used focus alone, a click on a blank part of
  the tutor let Enter grade the card. The notes take a key only when it is
  pressed on one of their buttons reached with Tab (`notesHaveKeyboard`),
  because Chrome leaves focus on a tab that was clicked.
- **Podcasts' pages sit inside `main` like every other page**, so the tutor
  makes room for them the same way. An episode's play bar stays in view inside
  the page's own scroll, and is never fixed to the window, where it would end
  up under the tutor. Podcasts adds no key handler to the window. Cmd+Enter or
  Ctrl+Enter checks an answer from the answer's own box. The study keys stay
  off, because they work only while `mode` is "study".

### The feedback panel

- **The feedback panel sits in the sidebar and moves nothing**, because
  nothing may cover the card. The bottom sheet it replaced took ~140px from the
  card. The panel is an inset card, 16px in from each edge (~223px wide), at
  the bottom of `data-feedback-dock`, the space between the nav and the
  account block. The dock's 24px top padding keeps the panel clear of Tutor.
  While the panel is open, the dock keeps 244px of height and never shrinks.
  At full width, the nav scrolls on its own, so the account, Send feedback and
  the open panel stay in view however long the nav is (owner, 2026-10-25:
  "usernamef/feedback should always been in view (and feedback card should be
  in full view when it loads)"). The 27 lessons of the Spanish Exercises had
  pushed them below the window. The whole sidebar scrolls only in a window too
  short for the panel and the account. The panel's test marker is still
  `data-feedback-sheet`.
- **The panel fades and rises over 200ms.** A `useLayoutEffect` that forces
  layout starts this animation. The tutor's method of waiting two animation
  frames left this panel open but invisible wherever the browser slows down
  frames, such as headless browsers or background tabs.
- **The panel has three rows lined up on two shared edges**, ~278px tall in
  all. The first row is a 13.5px serif title with the ✕. The second is the
  message box. The third is a 30px row with an "Attach card" checkbox on the
  left, and the paperclip and Send on the right. The title, the box and the
  checkbox share the left edge. The box, Send and the ✕ symbol share the right
  edge, and the ✕ is moved 4px right for that. The `panels` suite checks both
  edges. The label "Attach current card" didn't fit. Pasting and dropping work
  anywhere on the panel.
- **The message box starts 180px tall.** The owner asked for this after a
  clean-up cut it to 112px, and the `panels` suite fails below 175px. The box
  grows to a 240px text area before it scrolls. A screenshot sits inside the
  box, at the bottom left. The text area's minimum height drops from 160px to
  120px to make room, so nothing below the box moves.
- **The panel takes only image files of 5 MB or less.** Any other file is
  refused, and the error line says "Not an image file" or "Image too large
  (max 5MB)".
- **Anything can be sent**, even one word or only a screenshot. Sending an
  empty message outlines the box in red instead of adding an error line,
  because the error line made the panel taller. The error line appears only
  for a failed send or a refused file.
- **Closing the panel never loses the draft. Only sending clears it.** The ✕,
  Escape, a click outside, the "Send feedback" link (which opens and closes the
  panel) and opening another panel all keep the draft. A dot on the link shows
  that a draft is waiting. A sent message closes the panel and shows a toast (a
  short message on screen) in its place (`data-feedback-toast`). The toast
  goes by itself after 5 seconds, even while the pointer is over it. The
  toast appears where Send was pressed, so the pointer is usually on it. When
  the toast waited for the pointer to leave, it stayed up for as long as the
  mouse sat still. A failed send keeps
  the panel open with an error. If the panel was closed in the meantime, a
  toast shows the error and stays until the student dismisses it.
- **The flag on the card opens the panel about that card**, with "Attach
  card" ticked even if the draft had it unticked. The attached card carries
  its row id, so Claude's review finds the card even after it has been
  edited. Pointing at "Attach card" names the card by its prompt as the card
  shows it (`cleanFrenchPrompt`), then its answer. So the label never shows
  a gloss (an English aside stored in the front) that the card hides. The
  note still carries the card's stored front and back.

### View feedback and Claude's review

View feedback is the pane where the owner reads every piece of feedback,
together with Claude's review of it. The owner asked for it on 2026-10-04,
with the owner's own feedback shown apart from other students' feedback.
Nothing changes until the owner presses a button.

- **Claude reviews each piece of feedback when it is sent.** The sender's
  browser asks for the review once the note is saved. When View feedback
  opens, it asks for a review of every open entry that doesn't have one yet,
  three at a time. Claude reads the note, the card as it is now in the
  sender's deck, and any screenshot. Claude then saves one of four verdicts on
  the feedback's row (migration_014): a corrected card, removing the card, an
  app problem with a brief (written instructions) for a coding session, or no
  change needed. Each verdict comes with 1–3 sentences that say whether the
  sender is right and why. Some reviews were made before Claude could suggest
  removing a card. View feedback asks for those reviews again when it opens
  (`src/lib/feedbackReviewVersion.js`).
- **Each sender other than the owner gets 5 reviews a day**
  (`SENDER_DAILY_REVIEWS` in `api/_lib/feedbackReview.js`), because the
  server's key pays for them. The count covers reviews asked for by the
  sender's browser and by View feedback opening. Over the limit, an entry
  keeps what it had and waits as "Not reviewed yet". The owner's Ask Claude
  and Review again buttons always review, and so does any request about the
  owner's own feedback. Each entry is claimed before Claude is asked, so it is
  reviewed once even when several requests ask at the same moment.
- **View feedback has two sections**: "Your feedback" and "Other students".
  Each entry keeps the number that `resolve-feedback.mjs` uses for it. The
  numbers run newest first across the whole list, so the numbers in one
  section fall between the numbers in the other.
- **Each entry shows the message first**, then the sender's email and the
  time to the minute. Under that, the attached card takes two lines: its type
  and which side was shown first, then the front and back at 16px. Beside the
  card, a screenshot thumbnail 120px wide is stretched to the card's height.
  A click on the thumbnail shows the screenshot full size. The full-size view
  keeps the screenshot's shape, at most 560px wide and 420px tall, and
  smaller in a narrower window such as a phone's. A click or Escape closes
  it.
- **Apply** writes the corrected card over the old card, in the sender's deck
  only. The card stays the same row, so it keeps its schedule, its answers and
  its place in any set. Apply is refused in two cases. The first is when the
  card has changed since Claude reviewed it, and then a "Review again" button
  appears. The second is when the deck already has a card with the new front.
  Applying a fix to one of the owner's own cards reloads the deck on screen.
- **"Remove card"** archives the card: the card's `source` gets the prefix
  `archived:`. Where the database has migration_016, the row also gets the
  archive reason "removed", as a student's own Remove gives, so a lesson
  update doesn't bring the card back. The card leaves study and keeps its
  answers, and it is never deleted. Claude suggests removing a card that
  shouldn't be in the deck, such as "estar", which is a Spanish word.
- **Revert** puts the card back as it was and reopens the entry. Revert
  appears after Apply or Remove card, while the pane stays open. It is refused
  if the card has been edited since.
- **"Copy for Claude"** appears on an entry that Claude judged an app problem.
  It copies the note, the card, Claude's review and brief, and the command
  that resolves the entry. The owner pastes these into a coding session, which
  fixes the problem and resolves the entry.
- **Dismiss** resolves any entry, and keeps Claude's reasoning in the note
  that resolves it.
- **A database without migration_014 shows the list without reviews**, with a
  line that says to run the migration.

### The sidebar

- **The sidebar minimizes to a 64px rail of icons.** The button that does this
  is marked `data-sidebar-toggle`. The browser remembers the choice in its
  local storage (`localStorage["sidebar:minimized"]`). On the rail, that
  button is the first item. It is styled as a nav item, so it lines up with
  the icons. Each icon on the rail has its page's name as its title, which
  shows when the pointer rests on the icon. The rail
  doesn't list the lessons under Lessons. It shows the avatar, with the
  feedback icon beneath the avatar.
- **Opening feedback widens a minimized sidebar** until the feedback panel
  closes. The saved choice stays as it was. A press elsewhere in the sidebar
  closes the panel when the mouse button is released, not when it is
  pressed. Closing puts a minimized sidebar back on its rail, which moves
  everything under the pointer, so a close on the press made the click land
  on nothing.
- **The rail doesn't scroll** (`overflowY: visible`). The full sidebar scrolls
  with `overflowY: auto`, and that setting also cuts off content sideways. On
  the rail, it would cut off the profile menu, which is 200px wide. The
  `sidebar` test suite checks all of these rail rules.
- **Exactly one nav item is marked as the current page** (`navActive`).
  Inside a lesson, the lesson's item is marked instead of Cards.
- **The lessons are listed under the Lessons nav item** (`lessonsOpen`). The
  list is open on the Lessons page and inside a lesson, and folded away on
  Cards and Stats. An arrow on Lessons points down or up to show whether the
  list is open. Clicking Lessons opens the Lessons page and the list together
  (owner, 2026-09-30). On the Lessons page, a click on Lessons folds the list
  away, and a second click opens it again. The list is open again whenever
  the page or the lesson changes.
- **The lesson list lines up with the nav labels.** A stage heading is
  indented 64px, where the labels' text starts (the nav item's 32px padding,
  its 18px icon and a 14px gap). A lesson under a stage heading is one step
  further in, at 80px, and a part of a lesson is at 96px. The list uses the
  labels' 13px type size, so the first letters line up too. The lesson the
  student is in is marked by the same 4px bar on its right edge that marks a
  nav item.
- **Every arrow in the sidebar is 12px, with its middle 42px in from the
  sidebar's right edge**, so the arrows form one column. Before 2026-11-12,
  the arrows sat 34, 38 and 42px in, and some were 14px.
- **Sidebar buttons shade faintly under the pointer, and darker while
  pressed** (`.side-btn` in `styles.css`). So every press shows, even one that
  does nothing, such as Cards while on Cards. The current page keeps its own
  shade under the pointer.
- **Every nav item style declares all four border sides, as longhands**, never
  the `borderRight` shorthand. React updates style properties one at a time,
  so a shorthand plus an override left a stale marker (`layout` checks this).
- **The sidebar starts with a switch between modules** (`data-module-switch`),
  the parts of the app a student can move between. Every signed-in student
  sees Flashcards, Exercises and Dialogues. The owner also sees Podcasts
  (owner, 2026-11-25: "Podcasts mine only"), in French and, since 2026-12-08
  on the test app, in Spanish (owner: "add the podcast module to the spanish
  app and link the cuentame podcast"). Each language lists its own podcasts,
  set in `src/lib/podcastCatalogue.js`: RFI's three for French, ¡Cuéntame! for
  Spanish. A Spanish passage has no Listen button, because ¡Cuéntame!'s
  transcript covers only part of its recording; the play bar plays the whole
  recording. A word added from a Spanish episode goes to the Spanish cards.
  No database update was needed: the tables keep only a podcast's name, and
  the catalogue says which language it is. The switch sits at
  the top of the nav, below the rail's expand button, and the tab showing is
  white. Three tabs fit in one row. Four tabs don't fit, so they sit in two
  rows of two (owner, 2026-11-26: "fix this"). On the rail, the tabs stack as
  one icon each, titled with the tab's name.
- **The switch is never a marked item.** Its tabs say which one is showing
  with `aria-pressed`, and their borders are transparent, so nothing that
  reads the nav's marker counts one of them.
- **Each tab has its own nav items.** Flashcards shows Cards, Lessons, Stats
  and Tutor. Exercises and Dialogues each show their own page's item, then
  Lessons, Stats and Tutor. Podcasts shows My podcasts, with All episodes and
  each followed podcast listed under it (`data-pod-nav`, `data-pod-follow`),
  then Lessons, Stats and Tutor (owner, 2026-11-26: "my podcasts and episodes
  should all just be under my podcasts"). The rail leaves out the items listed
  under My podcasts, as it leaves out the lessons.
- **Exactly one item is marked in every tab.** On a podcast's page, or on one
  of its episodes, the podcast under My podcasts is marked. On the rail, or
  while that podcast isn't listed yet, My podcasts is marked instead.
- **The switch's styles follow the longhand rule too.** Every variant of the
  switch (on the rail or at full width, showing or not) declares the same
  style properties, as longhands. A property that one variant lacks is left
  behind when the switch changes back (the bug fixed in commit 24b55b7). The
  `podcasts` test suite switches it both ways: from the rail to Podcasts,
  expand, back to Flashcards, minimise and expand, and checks that nothing is
  left under the minimise button.
- **Switching module never touches the cards.** Back on Flashcards, the same
  page opens (Lessons or Stats, if that is where the student was), with the
  same card, counter, typed answer and retries. Nothing is written. The
  owner's browser keeps which module and which Podcasts page were showing in
  `localStorage["podcasts-place:<user id>"]`, and drops it on sign-out. "Take
  the tour again" switches to Flashcards first.

### The toolbar and chip rows

- **The top bar and the sub-toolbar are single rows that scroll sideways and
  never wrap onto a second line** (`.chip-row` in `src/styles.css`). A row
  that wraps grows by a whole line at once. When a panel opened, it narrowed
  the column past the width where a row wrapped, and the card area dropped
  39px in one frame. `MIN_REFLOW_CONTENT` can't prevent this, because it
  checks only the column's width after the panel has opened. The scroll bar
  is hidden, because a scroll bar also changes the row's height. Anything
  added to these rows must not wrap within itself either (`nowrap`).
- **"Previous card" keeps its shape when it can't be used** (`backBtnOff`), so
  nothing else in the row moves.
- **Inside a lesson, the lesson's name is a plain title.** It has no pill (a
  small rounded button) around it, because a pill with an × beside the
  "Lesson notes" chip looked like a second switch. The student leaves the
  lesson by clicking Cards.
- **The choice between every card and only the student's own cards is the
  "Include lessons" switch in the settings menu** (`data-scope`). On means
  every card, and off means only the cards from the student's own notes
  (`src/lib/lessonChoice.js`). The switch is hidden inside a lesson, where it
  means nothing, and in Spanish. Unlike the type filter, it is not cleared on
  entering a lesson, so Cards comes back as the student left it.
- **The settings menu, the profile menu and the language menu close on a
  click outside them and on Escape** (`useCloseOnOutside`). The language menu
  is the flag that switches between French and Spanish. The menus close on
  the mouse press, so a menu is gone before whatever was under it reacts.

### The first-visit tour

The first-visit tour walks a new student through the app one part at a time.
Everything except that part is dimmed, and a caption beside the part says
what to do there. The owner asked for the tour on 2026-10-06. It was designed
first in a clickable mockup (`.claude/mockups/walkthrough.html`), which is on
the owner's Mac only and not in the repository.

- **The tour appears once for every student, new or not** (owner,
  2026-10-06). It appears the next time the student opens the app, after the
  deck has loaded from the server and the lesson sync has added Lesson 1's
  cards to it. Students who have answered cards see the tour too. The app
  ignores the older `tour_seen` marker. The tour's first version showed the
  tour only to students with nothing answered, and set `tour_seen` on every
  other student without showing them the tour.
- **The app records that the tour was shown in two places.** One record is on
  the account (`user_metadata.tour_shown`). It is saved the same way as the
  lesson switches, and read from the server when the app opens. The other
  record is in the browser (`localStorage["tour-shown:<user id>"]`). With both
  records, the tour doesn't come back on another computer or after a save
  fails. The tour counts as shown as soon as it appears, even when the student
  presses "Not now" or "Skip tour". "Take the tour again" in the profile menu
  opens the tour at any time. That menu item comes after "How much to
  remember", and it is hidden in Spanish and on a phone.
- **The steps are in `src/lib/tourSteps.js`.** In order, they cover:
  - the welcome;
  - Lessons;
  - Study on Lesson 1;
  - answering a card;
  - the result and Continue;
  - Show answer;
  - how cards come back;
  - Lesson notes;
  - the open notes;
  - Settings;
  - the lesson's "In my daily cards" switch on the Lessons page;
  - Cards ("Come back every day");
  - Stats;
  - the Tutor;
  - uploading class notes from the menu under the user icon;
  - Send feedback;
  - "You're ready", which puts the student back in Lesson 1.

  Each caption says one thing plainly and names the card or button it is
  about. The captions use the owner's wording, which the owner approved in
  the mockup. The Stats step opens the Stats page. The Tutor step opens the
  tutor, and closes it when the tour moves on.

  The Tutor step and the upload step each add a note for a student who pays
  for their own Claude use. The note says to click **Connect Claude account**
  in the menu under the user icon first. It says the student needs an API
  key from console.anthropic.com, "paid for separately from a Claude
  subscription". The admin and the accounts the server pays for on the test
  app don't see the note (`serverPays` in `FlashcardApp.jsx`).
- **Some steps ask the student to do something** (`until`). These steps ask
  the student to click Lessons, press Study, answer the card, press Continue,
  press Show answer and open Lesson notes. The thing to press gets a pulsing
  outline. The tour moves on by itself once the app's state shows that the
  student did it. Next still skips such a step. Going Back to a step that is
  already done keeps the tour on that step, and the tour doesn't move on again
  by itself. A step that doesn't apply once the page has settled is passed
  over, in the direction the student was going. One example is the result
  step when no card was answered. Another is a card step when the lesson has
  no card to deal. The result step keeps the answer it is about, so its
  caption doesn't change when Continue brings the next card.
- **Highlights appear in place and never slide** (owner, 2026-10-06:
  "highlights shouldn't fly in"). Between steps, everything stays dimmed and
  nothing is lit. Then the highlight and the caption appear together in their
  places. The exception is two steps in a row that light the same part, such
  as the card from answering it to its result. That part stays lit through
  the change and only the caption fades, so the card doesn't go dark and
  light again. A step whose page is still moving waits for the movement to
  end (`settle`). Examples are the notes sliding in, and the notes sliding out
  before the Settings step. Once shown, the highlight follows its part in
  every frame. So the highlight stays on its part when a panel makes the page
  narrower or when the window is resized.
- **The dimmed part of the page takes no clicks.** A click there only shakes
  the caption, and nothing outside the tour receives the click. So a menu that
  a step has opened stays open. On a step that asks the student to do
  something, the lit part works as usual. On a step that only explains, the
  lit part is only to look at, and a click on it shakes the caption too. So
  the tutor or the upload window can't open under the dimming. The settings,
  the notes and the lesson switch stay usable on the steps that explain them
  (`touch`).
- **The Show answer step appears only on a card that has never been answered
  in that direction.** So a student who takes the tour again isn't led to
  record a miss on a card they know. Going Back past an answered card goes to
  the lesson, instead of to a caption that asks for an answer the student
  already gave.
- **Taking the tour again, the lesson can open on a card typed and checked
  before and still waiting for Continue.** The tour presses Continue for the
  student, which records that answer as it stands, so there is a fresh card
  to type. Once the student has answered during the tour, Back and Next pass
  the answering step by and go to the result.
- **Keys reach the app only on the steps where the student works the card**:
  answering, the result and Show answer. On every other step, the tour takes
  the keys and the app gets none. Enter or → goes to the next step, ← goes
  back, and Escape closes the tour. So a key pressed to move the tour on can't
  turn or grade the card behind the dimming. For example, Enter means Got It
  for a student in flip mode. A key pressed on one of the caption's own
  buttons presses that button.
- **In a window too narrow for the notes to sit beside the card**, the notes
  cover the card (see *The side panels and the page*). So the captions of the
  two steps about the notes say that the notes cover the cards, instead of
  saying "beside your cards".
- **The caption goes beside the lit part, on the first side that has room.**
  Each step names the sides it prefers. An arrow points from the caption to
  the lit part. When no side has room, the caption overlaps the lit part on
  the side with the most room, and has no arrow. The caption sits above every
  panel and every modal (a window that opens over the page), at `zIndex`
  20000. It is drawn inside `<body>`
  (`src/Tour.jsx`).
- **The tour finds each part it points at by a marker on the element.** The
  markers are:
  - the `data-tour` markers, such as `nav-cards`, `card`, `well`,
    `answer-row`, `continue`, `notes`, `avatar` and `upload`;
  - `data-tour-lesson`, `data-tour-study` and `data-tour-include` on the
    Lessons page;
  - four markers that aren't specific to the tour: `data-lesson-toggle`,
    `data-settings-toggle`, `data-settings-menu` and `data-feedback-toggle`.

  An element with one of these markers must keep its marker when it changes.

---

## Testing

A suite is one file of tests in `tests/suites`. `npm test` runs every suite,
and `npm test -- layout` runs only the suites whose name contains "layout".
`tests/README.md` describes the suites and lists the `data-` markers that the
suites use to find elements on the page. `npm run simulate` and
`npm run simulate:compare` are separate commands (see *The status check and
the simulations*). For running the suites on the owner's Mac, see *Working
protocol*.

- `tests/run.mjs` is the test runner. It runs each suite as its own process,
  and it runs the suites that need no browser first. A suite needs a browser
  exactly when it imports the browser harness, `tests/harness.mjs`. The
  runner's `NEEDS_BROWSER` rule reads this from the suite's file, so a new
  suite needs no list entry.
- For the browser suites, the runner starts the mock Supabase on port 5999
  and the Vite dev server, which serves the app, on port 5173. The `MOCK_PORT`
  and `APP_PORT` environment variables set other ports, so two checkouts can
  run the suites at the same time.
- The runner points the app at the mock through the four `VITE_` environment
  variables the app reads, and it writes no settings file. A checkout's own
  `.env.local` is never touched, and nothing is left behind if the run is
  stopped. At the end, the runner stops both servers.
- `tests/mock-supabase.mjs` is the mock Supabase, a stand-in for the app's
  database server. It serves a fixed deck of 15 cards and keeps no card
  writes. Every write gets an empty success, except a PATCH that sets a NOT
  NULL column to null. A PATCH is a request that changes an existing row, and
  a NOT NULL column is one that must always hold a value. The mock refuses
  that write, as the live table does. Suites that need their writes to stay
  serve their own store through `page.route`.
- The mock also answers `/auth/v1/user` with the test user. It keeps what the
  app saves in that user's `user_metadata`, because an answer of a bare `{}`
  would replace the signed-in user.
- On Cards, a deck that holds only unstarted lesson cards shows no card, so
  `openApp()` would wait for a card that never appears. A suite with such a
  deck serves `/auth/v1/user` with the lesson switched on. The `lessons` and
  `lesson-sync` suites do this.
- `tests/harness.mjs` opens the real app in headless Chromium, a browser that
  runs without a window. The app is signed in with a fake token. `openApp()`
  starts in flip mode unless it is given `studyMode`. A `studyMode` of `null`
  means a new student, who gets typing mode. `APP_URL`, `MOCK_URL` and
  `CHROME_PATH` override the harness's default addresses and browser path.
- Browser suites check measured values: positions and sizes, computed styles,
  and what was written to the database. They don't check what the code
  intends.

### The suites

Forty-three of the 70 suites need no browser:

- `logic` tests the app's pure rules, which need no browser or database. They
  include card types, prompt cleaning, `reconcileLessons` and the list of
  released lesson cards.
- `apply-splits` tests `scripts/lib/multiSenseWrites.mjs`, the part of the
  card-splitting script that writes to the database. The card-splitting
  script splits a card that teaches two different words into one card for
  each word. The suite checks the kind saved for each card, and that the new
  cards are written before the original card changes. The new cards take no
  answer history, so the original card keeps its schedule. The suite also
  checks a split left half done, and a card the deck already has.
  Separately, it checks that the corrections log saves a correction.
- `auth` checks that no endpoint that spends money reaches Anthropic without a
  verified session. An endpoint is an address on the app's server that the
  app calls.
- `dates` tests the student's day, which runs from 4am to 4am, and checks that
  FSRS counts days the same way. It runs in a fixed time zone.
- `adaptive` tests a student's own FSRS settings and `api/fsrs-fit.js`, the
  server code that fits those settings, on a simulated student.
- `serving` tests which cards make up a set of 50 cards, and in what order
  they come.
- `cahier-sync` tests the linked cahier with a stand-in database, Google Doc
  and Claude. A stand-in is a fake version of a service that answers the way
  the suite needs and sends nothing outside the machine.
- `progress` tests the figures "seen", "about N remembered" and "not yet
  seen".
- `instructions` tests the line that says what to type. It also checks that
  lesson cards never replace a student's own cards.
- `grammar-sort` tests `scripts/sort-grammar-cards.mjs` with stand-ins.
- `status` runs the status check on a simulated student. A clean record
  passes, and each fault planted in the record fails its check. The planted
  faults include a card in the deck twice, and a deleted or corrected card
  that is back among the cards.
- `status-script` runs `scripts/status-check.mjs` against a stand-in Supabase.
  The script sends only GET requests, which read data and change nothing. The
  suite checks what the script reads for each check, and the flashcards
  check (`--everyone`).
- `feedback-review` tests Claude's review of student feedback and the Apply
  and Dismiss buttons, with a stand-in store and a stand-in Claude. It checks
  who may ask for a review, and that Apply changes only the card's text. It
  also checks that Apply refuses a card that changed after the review.
- `status-daily` runs the status check on every student, against a stand-in
  Supabase with three accounts. Each account is judged on its own record.
- `answer-checks` tests Claude's marking of disputed answers, with a stand-in
  for Anthropic. What Claude should have said is taken from what the owner
  did. The suite also checks when the test is due and when the red dot
  lights.
- `notes-checks` tests Claude's reading of class notes against the owner's
  corrections, with a stand-in store, notebook and reading.
- `repeats` tests that the app never makes the same card twice from the same
  notes. It uses a stand-in Claude and the stand-in database
  `tests/fake-supabase.mjs`. That stand-in runs migration_016's two functions
  and refuses what Postgres refuses.
  - A deck already in use gets an updated notebook in each of these ways: by
    upload, by Replace, by the sync, by upload then link, by unlink and
    relink, and by a copy of the doc. The suite also tries two runs at once,
    an upload that loses its turn to the daily check, a failed or lost save,
    a refused card and a failed question.
  - Every time, exactly the new words arrive and no unchanged class is read.
    Every old card keeps its id, text, schedule and answers, and gains its
    dates. The same notes a second time ask Claude nothing.
  - The stand-in Claude adds "(fam)" to a line of any class it reads a second
    time. The matching rule can't join that line to the existing card, so any
    second reading of a line shows up as an extra card. Every path also checks
    that a class with one line added went to Claude with that line only.
  - The suite checks the keep-apart pairs, among them "pas mal" and "pas mal
    (quite a lot)". It checks that the same words in another order are put
    to Claude. It checks Replace by class, and Replace beside a lesson's copy
    of a card.
  - It checks a class Claude couldn't read, on the upload and on the sync.
    None of that class's words are added and none of its lines are recorded,
    so the class is read on its own next time. It also checks a run in which
    every class fails.
  - It checks a class moved onto a date that another class has. It checks
    the first run after the fix, in which what the deck already holds counts
    as read. It checks that the question to Claude sends its calls side by
    side and has a time limit.
  - It checks that the lesson sync leaves removed cards out, and that it
    keeps a dropped lesson card that a class landed on. It checks Remove card
    through its route, View feedback's Remove card, and the message an upload
    shows.
  - It checks the app before migration_016, when Replace takes nothing out.
  - Since 2026-10-07 it also checks a new list card beside one of its items:
    the other words become cards, and forms of the item are joined. It checks
    a list card read after two of its items. It checks an upload of pasted
    text or a .docx against the link's fingerprints.
  - It checks migration_016's own refusal of a Replace of an answered card.
    The suite reads that SQL as written. Where the machine has Postgres, the
    suite also runs the SQL on a throwaway database built from the schema and
    every migration (`tests/local-postgres.mjs`). The owner's Mac has
    Postgres (Homebrew's postgresql@16), and GitHub's runner does not.
- `repeat-checks` tests the checks for repeated cards.
  - In the flashcards check, Claude is asked about look-alike cards. The
    suite checks the cap on how many pairs are asked, and that the newest
    pairs come first. It checks that verdicts are kept and used in later
    judging, and that a failed call's pairs are left for the next day.
    Nothing is asked before migration_016, or by the read-only check.
  - It checks the test of the same-or-different question, the schedule that
    runs that test, and the red dot's rule for it.
  - Drills of different verbs are not look-alikes, and the same words in
    another order are look-alikes. "pas mal" and "pas mal (quite a lot;)"
    are not called one card.
  - It also tests `scripts/record-cleanup-reasons.mjs`, which records why the
    2026-10-06 clean-up put each card away.
- `podcast-feed` tests how Podcasts reads RFI and Spotify
  (`api/_lib/podcastSource.js`), and the times Listen uses
  (`src/lib/podcastTiming.js`). It runs on short synthetic French in RFI's
  own markup (`tests/fixtures/podcasts`).
  - It checks a feed's episodes, an episode page's transcript and stories,
    and every form of Spotify link a student copies.
  - A title, even one cut short, finds its podcast and episode. Only the two
    sites are read.
  - Where the machine has Postgres, `migration_017` runs twice after every
    migration.
- `es-exercises` tests the Spanish Exercises (`src/lib/exerciseMarking.js`,
  `api/_lib/exercises.js` and `src/data/exercises/es/`).
  - Every sheet loads, and every item can be answered. Each item's answer key
    marks the key's own answers right.
  - The key sets punctuation aside, and it counts an accent only when the
    accent changes a verb's tense. "sólo" is allowed. A saved Almost whose
    accent no longer counts is shown as Right. A true-or-false item pressed
    the wrong way is Wrong without asking Claude.
  - The hint shows the first letters, and one more letter with each press. On
    every item, the last hint is the whole first answer.
  - The key's "Why?" names, word by word, every miss for a tense accent, and
    it explains a true-or-false item pressed the wrong way.
  - On the server, the key decides without Claude when it can. Claude gets
    the sheet's instruction and the typed answer. Every answer is kept for
    its student. With no key, nothing is asked or kept. An unreadable reply
    keeps nothing. Before migration_022, the page is told.
- `caderno` tests the link to the Spanish caderno (`api/_lib/caderno.js`, and
  `syncUser` with `course: "es"`). The caderno is the Spanish class notebook.
  The suite uses the stand-in database, doc and Claude.
  - It reads the caderno's date lines: a date with no year, a class over two
    days, and a French date line, which is ignored. The homework is cut off.
  - Linking before migration_023 is refused, and the refusal names the
    migration.
  - The classes put in by hand are read only for lines that are on no card.
    A new class is made into Spanish cards.
  - A class has "la niña" and a lesson already has "una niña". Claude is
    asked about the pair in Spanish, and "una niña" only gains the class
    date.
  - A line is read once, and nothing French is touched.
  - migration_023's two functions run on a throwaway Postgres database.
- `podcast-marking` tests the Podcasts server (`api/_lib/podcasts.js` and
  `podcastQuestions.js`). Its stand-in Claude counts every call that reaches
  it.
  - An episode's questions are written once and checked against the
    transcript.
  - "Right" is given only when the answer catches every idea. No answer is
    given a date to come back.
  - A failure is kept as a short code. Anyone but the owner is refused.
  - Add to my cards inserts one new card and touches no other.
  - Every action is also checked before `migration_017`.
- `answer-decisions` tests that the owner's decision on an answer counts for
  every student (`src/lib/answerDecisions.js`,
  `scripts/answer-decisions.mjs` and migration_039). It uses no database.
- `marking-checks` tests how the app marks the owner's Spanish and French
  answers (`api/_lib/markingChecks.js`), with an in-memory store and a
  stand-in Claude. What counts as right is taken from what the owner already
  did. Each answer is marked again the app's way: the answer key first, and
  Claude three times only where the key can't settle it. Nothing is asked or
  kept before migration_037.
- `es-dialogues` tests the Spanish Dialogues. A dialogue shows a lesson's
  text in the sheet's English one sentence at a time, and the student types
  it back in Spanish. The suite checks that no word of the text is lost when
  the text is cut into sentences. It checks that the sentences keep their
  places, because each answer is kept under its sentence's place. It also
  checks how the answer key marks a sentence, and how a round is worked out
  from the answers.
- `fr-exercises` tests the French Exercises and Dialogues, made from the
  written exercises and texts of Laura Caufour's French sheets. Every sheet
  must be complete and answerable. The answer key marks as the Spanish one
  does, with French words.
- `es-lesson-test` tests the Spanish lesson test. The test asks a sample of a
  lesson's cards, exercise items and dialogue sentences, up to 20 of each
  part. Passing needs 16 of 20 (80%) in every part. A passed lesson's cards
  that were answered right are scheduled about 3.5 times later.
- `es-lesson-test-sentences` tests the test of sentences alone (every
  Spanish lesson, 2026-12-12): the banks' coverage, 20 sentences that use
  every word card, a different 20 each time, 16 to pass, the cards of missed
  sentences kept in the daily cards on a pass, the one Stats row, and the
  results passed before kept. `es-lesson-test-sentences-page` checks it in
  the browser. `es-lesson-test-page` checks the test by kind on French
  Leçon 1.
- `fr-lesson-test` tests a French lesson's test and French Stats by part. A
  French test has only the sections its lesson has, with up to 20 questions
  each. Passing needs 80% in each section.
- `es-mastery` tests how well each Spanish lesson is known. Its Grammar and
  Text figures come from the Exercises and Dialogues answers. The lesson's
  rating is Not started, Learning or Learned, and Learned needs 80% or more
  in every part.
- `phrases` tests how often a card's French is said, counted as a whole
  phrase (`scripts/phrases.mjs`). It uses a few lines of Lexique, the French
  word database at lexique.org, and of subtitles written for the test.
- `code-review-1` tests the first fixes from the code review of
  3 December 2026. The twelve `code-check-` suites, numbered from 5 to 19,
  test the fixes from the code check of 7 November 2026, one group of
  problems each. Most of them run what can be run as a function, and check
  the source of a page for the rule a fix put there.

Twenty-seven suites drive the app in a browser. `openApp` opens each of them
as a student who has already seen the first-visit tour, unless the suite
passes `tour: true`. When a page has no "Previous card" button, the suite's
`ready` option says what to wait for instead.

- `layout` checks that the card fits the window. It also checks that the
  tutor moves the content column and leaves the sidebar where it is.
- `panels` tests the tutor and feedback panels. Only one of them is open at a
  time. The suite checks what closes each panel, and the draft kept in the
  feedback panel.
- `sidebar` tests the sidebar minimized to a rail 64px wide.
- `sidebar-tabs` tests the sidebar in each tab: Flashcards, Exercises,
  Dialogues and Podcasts. It checks which items each tab has. It also checks
  that a lesson picked under Lessons opens in the tab the student is in.
- `motion` checks that the page holds still while the feedback panel opens
  and closes. It also checks that the tutor moves at the same pace as the
  page.
- `reflow` checks, on every frame, that nothing jumps while a panel opens or
  closes. Start here when a panel looks wrong.
- `cards` checks that the prompt hides its English gloss, and that the banner
  shows what the student typed. Among other things, it checks that Remove
  card posts `{ action: "remove", row_id }` and never deletes the row. It
  also checks that Remove card asks a student only a plain yes or no.
- `lesson-sync` uses a working in-memory `user_cards` table. It checks that
  new and existing decks get every lesson and keep their own cards. A lesson
  card the student removed stays out, and a lesson card that a lesson dropped
  comes back. A dropped lesson card that a class of the notes landed on stays
  as the student's own card. Before migration_016, whose column the deck load
  asks for, the deck still loads.
- `lessons` tests L'impératif's notes panel, the lesson's set starting at
  card 1, and the lesson's figure in the top bar.
- `regressions` holds bugs found by driving the app, each with the check that
  would have caught it.
- `answering` tests answers off the usual path: accepted answers, Previous
  card, failed saves, the direction a card is asked in, Reset, and Mark for
  review. It judges each answer by what was written.
- `session` works a set through to its checkpoint, the screen shown at the end
  of a set. It tests Continue, the keyboard, and one FSRS answer per card per
  day.
- `set-size` checks that a new "Cards in a set" value changes the set on
  screen. It uses a deck of 160 cards that the suite serves itself, because
  the stand-in deck is too small for a set of 30 cards.
- `practice` goes through a lesson again once the lesson is caught up. It
  uses a lesson of eight cards that the suite serves itself. Every card is
  dealt as practice, and nothing is written to a schedule. When the student
  comes back to the lesson from Stats or Cards, or after a reload, the
  lesson starts again instead of showing the finished set.
- `stats` checks every figure on the Stats page, counted from the suite's own
  fixture.
- `types` tests the Grammar / Vocab / Phrases filter. It also checks that
  Stats has no By type panel.
- `statusline` checks the records the status check reads, as the app writes
  them. The status check runs each morning outside the app. So the suite
  also checks that no one, the admin included, has a Status line in the
  profile menu or an alert on the avatar. It runs a second Vite on port 5176,
  with the test account as admin.
- `settings` tests "How much to remember", including before `migration_012`.
- `tutor` tests the answer streaming in, the deck context sent with a
  question, and editing a proposed card.
- `tutor-image` tests pictures added to the tutor's box. A picture can be
  pasted, added with the paperclip or dropped on the page, up to three
  pictures to a question.
- `lazy-page` checks what happens when a page loaded on demand can't be
  fetched, as after a release. The app reloads instead of going blank
  (`src/lib/lazyPage.js`).
- `ready-pages` checks that the other pages' code is downloaded before they
  are opened, and a lesson's PDF before its notes are.
- `tour` tests the first-visit tour as a brand-new student, whose empty deck
  the lesson sync fills.
  - The tour comes up by itself and is saved as shown.
  - Every step lights up and outlines the right part of the page. The steps
    where the student does something move on once it is done.
  - Highlights appear in place, sampled every frame. Clicks on the dimmed
    part of the page do nothing.
  - Enter on a step that only explains leaves the card alone. Finish lands in
    Lesson 1.
  - The tour never comes up again after a reload, on another computer, or
    for a student with answers. "Take the tour again" in the profile menu
    shows it again.
- `podcasts` tests the Podcasts pages on their own Vite, on port 5191, with
  the test account as admin. The podcast tables and `/api/podcasts` are
  stood in.
  - Only the owner gets the switch to Podcasts. A student gets no switch.
  - A round trip to Podcasts and back, in both directions, returns to the
    same card and writes no card.
  - It checks Episodes, and that a passage missed before 2026-10-19 stays
    answered. It checks an episode's tabs, and that Listen starts
    `LISTEN_LEAD_S` seconds early.
  - It checks answering, and that Add to my cards sends one request, with no
    card written from the browser.
  - After a refresh, the episodes are listed before the server has answered.
  - The tutor is told about the episode. Before `migration_017`, the page
    shows its message.
- `es-type-bar` checks that the card-type bar on Spanish flashcards is All,
  Vocab and Phrases, with no Grammar button. In French the bar keeps
  Grammar.
- `es-lesson-test-page` tests the lesson test by kind in the browser, on
  French Leçon 1 (Spanish lessons have the test of sentences alone). The
  student answers everything on the test page itself, flashcards included.
  Opening the test leaves the page at its top. There is no button to Cards,
  and no Hint.
- `fr-lesson-test-page` tests a French lesson's test in the browser, and
  French Stats by part. Leçon 8 has no grammar exercise, so it says so before
  Start, and its test has only Vocab and Sentences.
- `fr-pages` tests the French Exercises and Dialogues pages. The switch opens
  them, and the lists show Laura's lessons in her stages. A typed answer is
  marked by the answer key at once, even when the page's own server calls
  fail. Spanish keeps its own pages.

### Rules for writing checks

These rules come from `tests/README.md`. Each was learned from a check that
misled:

- Write the check from the requirement, not from the code you just wrote.
- Don't hard-code a number about the fixture. Read it back with
  `servedDeck()`. A word is asked both ways, so for a first set use
  `firstBlockItems()`.
- Don't assume a figure on screen counts the way you would. Compare the
  figure's own text before and after the action.
- Judge a movement against the move it belongs to, not against a fixed
  number. Judge the typical frame, not the worst of noisy samples.

These rules come from this project's history:

- Judge an answer by what was written, and check the columns. An answer on
  the French side writes only the plain columns, and an answer on the English
  side writes only the `en_` columns.
- A stand-in database must refuse what the live one refuses
  (`USER_CARDS_NOT_NULL` in the harness, `REQUIRED` in `cahier-sync`). Twice,
  a stand-in that allowed too much passed a write that then failed on the
  live app.
- Find elements by a `data-` marker that the component owns, never by their
  text or their place in the page.
- Leave the app in a known state between sections. If a panel is left open,
  the next click closes it instead of doing what the check intended.
- A reload brings back the set on screen. For a fresh set, clear
  `study-place:` from the browser's local storage after the last save, which
  happens 400ms after the last change.
- Measure after `settled(page)`, which waits until every animation on the
  page has finished (`getAnimations()`).
- If you change layout, measure it in a browser.

---

## Lessons

A lesson is a fixed set of cards made from a teacher's materials, and it is
the same for every student. Lessons are in `src/data/lessons/`, and `LESSONS`
in `index.js` is the catalogue. There are thirty-four lessons.

- Thirteen are topic lessons from Laura Caufour's LFL METHOD sheets:
  L'impératif (95 cards), Le gérondif (41 cards), Le plus-que-parfait
  (49 cards), La voie passive (29 cards), Les pronoms relatifs (40 cards),
  Le subjonctif présent (52 cards), Le subjonctif passé (35 cards),
  La condition (35 cards), Communication (48 cards), Les démonstratifs
  (43 cards), La négation (43 cards), Le pronom EN (38 cards) and
  Les pronoms (34 cards).
- One, Adjectif ou adverbe ? (81 cards), was written for the app.
- Twenty are her beginner Leçons 1 to 20, which the app titles in English
  (owner, 2026-10-06): Lesson 1 · Être (57 cards), Lesson 2 · Aller
  (63 cards), Lesson 3 · Avoir (62 cards), Lesson 4 · -er verbs (78 cards),
  Lesson 5 · Vouloir and pouvoir (58 cards), Lesson 6 · Adjectives
  (112 cards), Lesson 7 · The passé composé (78 cards), Lesson 8 · On and
  faire (71 cards), Lesson 9 · Voir and venir (76 cards), Lesson 10 · Dire
  and devoir (85 cards), Lesson 11 · Verbs with se (112 cards), Lesson 12 ·
  Connaître and mettre (90 cards), Lesson 13 · The imperfect (75 cards),
  Lesson 14 · Asking questions (67 cards), Lesson 15 · Imparfait or passé
  composé (92 cards), Lesson 16 · Recevoir and entendre (102 cards),
  Lesson 17 · Sortir and boire (85 cards), Lesson 18 · Répondre and partir
  (68 cards), Lesson 19 · The conditional (90 cards) and Lesson 20 · Lire and
  écrire (91 cards).

The meeting order (`meetingOrder` in `index.js`) is the order in which a
student meets the lessons' new cards on Cards. It names L'impératif, the
adverbs lesson and Leçons 1 to 20. Lessons it doesn't name come after them,
in `LESSONS` order.

- **The Lessons page, the sidebar and Stats show `LESSON_GROUPS`**, not
  `LESSONS`. Lessons 1 to 20 come first, in number order (owner,
  2026-10-06), although Lesson 1 was added after Lessons 2 to 5.
  - Since 2026-11-13 (owner: "great do it"), Lessons 1 to 20 are in four
    stages of five lessons, as the Spanish lessons are
    (`src/data/lessons/stages.js`). The stages are Lessons 1–5 · The present,
    Lessons 6–10 · Describing and the past, Lessons 11–15 · Se verbs and the
    imperfect, and Lessons 16–20 · Pronouns to the conditional. Before that
    date, they were all under "Basic Lessons".
  - In the sidebar, a stage opens and closes as the Spanish stages do. The
    stage that holds the lesson you're on is open, and opening another stage
    closes it. A closed stage still shows the lesson you're in. On the
    Lessons page and in Progress by Lesson, each stage folds on its own.
  - The other lessons each cover their own subject (owner, 2026-11-13). They
    follow the stages one by one, under "More lessons" on the Lessons page
    and on Stats. In the sidebar, since 2026-11-25 (owner: "More lessons,
    build it"), "More lessons" is one more stage after the four, and it opens
    and closes as they do. So the fourteen other lessons don't run on below
    Lesson 20 at the same indent.
  - A grouping by subject, such as verb forms or pronouns, was considered and
    dropped, because Lessons 1–20 teach those subjects too.
  - `LESSONS` keeps the order in which lessons were added. For a lesson the
    meeting order doesn't name, its place in `LESSONS` is part of the rank of
    every one of its cards.

- A card is a list of five values: `[front, back, category, section,
  previousFront?]`. The fifth, `previousFront`, is optional. The front is
  always the French, because the app reads the front aloud and cleans it as
  French.
- A lesson also has `notes`, `teachingOrder` and `instructions`.
  `teachingOrder` lists the lesson's sections in the order the student meets
  them. `instructions` holds one line per section that says what to type.
- Every lesson is in every deck. On each page load, `reconcileLessons`
  (`src/lib/lessonSync.js`) compares the lessons with the deck as fetched
  from the server, never with the browser's saved copy. It writes only the
  difference.
- The lesson decides what the deck holds. Cards missing from the deck are
  added, and cards the lesson no longer has are taken out.
- A lesson card's row has `source = "lesson:<id>#<key>"`. The key is a hash,
  a short code computed from the card's first front (`lessonCardKey` in
  `src/lib/lessonSource.js`). The key is the card's identity.
- Rows from before keys existed are matched by front and given a key. An
  unkeyed row that matches nothing is left alone, because it may be one the
  student edited.
- A card the lesson dropped is deleted only if it was never answered in
  either direction, and the delete checks this again in the database. An
  answered card is archived with its answers. It comes back with its history
  if the lesson brings it back with the same front (owner, 2026-09-25). A
  card that Reset all progress put back to new counts as never answered; see
  *Open items*.
- A lesson card is not added if the student already has it as their own card
  (`taken`), because the upsert on `(user_id, front)` would overwrite their
  card. An upsert is a database write that inserts a row, or updates the row
  if one with the same key exists.
  - Since 2026-10-06, "already has" uses the matching rule
    (`src/lib/sameCard.js`), not only the exact front.
  - Since 2026-10-07, it counts every card of the student's own: in study or
    out of it, whatever took it out, and whether or not the row says why.
  - A rewording follows the same rule. When a lesson rewords a card to a
    front the deck already has, or to a card the student already has by the
    matching rule, that card is skipped and keeps its old wording (`taken`).
    The database allows one card per front, so the rename would be refused
    and stop the whole update.
  - Before migration_016, no row says why. In that state, Leçon 2's "après"
    was written over the owner's card 16650, "après", which the clean-up had
    put away as a repeat of "ensuite / après". That card got the new English,
    lost its class dates and came back into study.
- A lesson card the student removed, or one put away as a repeat, is not put
  back (`away`, 2026-10-06). Removing a card archives its row, and the
  lesson's upsert would land on that row and bring it back. The deck load
  finds those rows from `archived_reason` (migration_016), when the database
  has that column. Before the migration, no row says why it was archived, so
  a removed lesson card comes back, as a deleted one always did.
- When a lesson changes only a card's answer, existing rows keep their
  answer. Marking also accepts the lesson's current answer (`lessonBackFor`).
- `tests/released-lesson-cards.json` lists every card ever released. The
  `logic` suite fails if a listed card no longer matches its lesson, unless
  the card was moved to `retired` by hand. It also fails if a lesson card is
  missing from the list. After adding cards, run
  `node scripts/release-lesson-cards.mjs`.
- Inside a lesson, `lessonFilter` narrows the cards a set is dealt from, as
  the type filter does, so FSRS still schedules them. New cards come in
  teaching order.
- In normal study, a lesson's cards come up only if the student has switched
  the lesson on (see below). The cards then come back when due. Unseen
  lesson cards come after all the cards from the student's own notes.
- Students enter a lesson from the Lessons page, or from the list that drops
  down under Lessons in the sidebar. They leave the lesson with Cards. The
  lesson's name in the top bar is a label and does nothing when clicked.
- The Lessons page is a list, with one white panel for each stage and one
  for the lessons in no stage (owner, 2026-11-26: "actually can we go with
  option 3"). Each lesson is one row: its title, its card count (such as "43
  cards"), a small switch labelled "Daily", then Test and Study as links.
  Test reads "Carry on test" while the lesson's test is under way. Study
  reads "Adding…" until the lesson's cards are in the deck.
- A Mastered lesson's name on the Lessons page is grey, with the green
  "Mastered" badge beside it (owner, 2026-11-28: "grey the lesson 1 text in
  lessons to indicate it's mastered").
- Since 2026-11-29, the Lesson notes panel shows Laura's own PDF of the
  lesson. pdf.js, a library that draws PDFs in the browser, draws every
  page. Where she split a lesson into parts (French Leçons 6 and 11), the
  panel has a tab for each part. The owner said the rewritten notes "aren't
  very good and need alot of work ... just pull up the pdf in the app".
  - The PDFs are in the private Supabase storage bucket `lesson-pdfs`, as
    `fr/<id>.pdf` and `es/<id>.pdf`, with parts as `<id>-1.pdf` and so on.
    They are never in this repository, because the repository is public.
    migration_038 lets anyone signed in read them.
  - A lesson's PDF is downloaded when the lesson opens and kept in the browser
    until sign-out (2026-12-16).
  - `src/lib/lessonPdfs.js` lists which lessons have a PDF. Every lesson has
    one except "Adjectif ou adverbe ?", which was written for the app and
    keeps its notes.
  - A local copy of the files is in the main checkout's
    `.claude/lesson-pdfs`, which is not committed. The test mock serves them
    when `LESSON_PDF_DIR` points there.
- The rewritten notes (`LESSON.notes`) stay in the lesson files, but the
  panel doesn't show them where a PDF exists. They were written for glancing
  at while answering a card, with tables, two-column contrasts and the
  common mistakes called out. How to write them is in the lesson-building
  skill (`.claude/skills/building-lessons/SKILL.md`).
- When the panel shows the rewritten notes, it puts French spacing in as it
  draws them (`frenchSpace` in `src/LessonPanel.jsx`). The space before ! ?
  ; : and inside « » becomes a narrow no-break space (U+202F), so the
  punctuation can't wrap onto a line of its own. The lesson files keep
  ordinary spaces.
- A line of single-word examples separated by dots, such as "précisément ·
  profondément", can break after each dot. So the line wraps instead of
  running off the panel.
- The only line inside the notes is the one under a table's column names. A
  subheading is set off by space alone (owner, 2026-10-04: there were too
  many lines). The `lessons` suite checked this rule on L'impératif's notes
  until 2026-11-29. That lesson shows its PDF now, so the suite checks the
  PDF's place instead.
- The Lesson notes panel and the Lessons page show no credit line, such as
  "Adapted from the LFL METHOD by Laura Caufour", and the Lessons page shows
  no description under a lesson's title. This holds in French and Spanish
  (owner, 2026-11-26: "remove this everywhere" and "remove the grey explainer
  text everywhere"). `adverbes.js` still sets `creditInNotes: false`, which
  nothing reads.
- The notes panel stays open while the student answers, so only its ✕ and
  the Lesson notes button close it. It also closes when the student leaves
  the lesson, and it reopens on its first tab.

### Which lessons come up on Cards

Not every class has reached every lesson. So each lesson has a switch,
labelled "Daily", on the Lessons page (`data-lesson-include`), and Cards can
be narrowed to My cahier (owner, 2026-10-04; `src/lib/lessonChoice.js`).

- **When a lesson is switched off, its cards are not dealt on Cards.**
  Nothing is deleted. The cards keep their schedules and answers, Study still
  opens the lesson, and switching it back on picks up where the student was.
  No line under the lesson says that it is off. Pointing at the switch says
  what it does: "Its cards come up on Cards each day" when it is on, and
  "Its cards come up only when you study the lesson" when it is off.
- **Without a choice, a lesson is on if the student has answered any of its
  cards in either direction** (`startedLessons`). That way nobody's reviews
  went missing when the switches were added. A lesson the student hasn't
  started is off, and so is any lesson added later.
- **Leçons 1 to 5, the basic lessons, are on without a choice** for every
  student, old and new (`ON_BY_DEFAULT`; owner, 2026-10-06). When this rule
  was added, no account had made a choice for any of them. So all five were
  switched on with nothing written to any account. A student who switches one
  off keeps it off. L'impératif and the adverbs lesson start off.
- **The first answer inside a lesson switches the lesson on**, because by
  then the class has reached it. Only the first answer does this, so a
  student who switches the lesson off again isn't overruled by studying it.
- **Reset all progress** makes every lesson unstarted again. A lesson that
  was on only because it had been started goes off. A lesson switched on by
  hand, or by a first answer inside it, stays on.
- **My cahier** deals every card that doesn't belong to a lesson. These are
  cards from classes in the linked doc, from uploads, and from words added
  from the tutor (owner, 2026-10-04) or, since 2026-10-09, from a podcast
  passage. My cahier keeps a set of its own.
- **Switching a lesson changes the set on screen the way a fresh deck
  does.** The cards already shown, answered or lined up for a retry stay. The
  cards not yet reached are dealt again (`switchSig`, `dealtSwitchRef`). A
  set under way is read back from `poolFrom`, which ignores the switches. So
  a card already shown can't drop out and move the student's place.
- **The choices are kept on the student's account**, in Supabase's
  `user_metadata.lessons_in_cards` (`{ lessonId: true | false }`). So they
  are the same on every computer, and they need no migration. The app reads
  them from the session, and once from the server on opening (`getUser`). If
  a save fails, the switch goes back and the app says so.
- **Lesson tests are kept on the student's account the same way**, in
  `user_metadata.lesson_tests` for French and
  `user_metadata.es_lesson_tests` for Spanish. Each lesson has the test under
  way, if any, and the last test finished (`src/lib/lessonTest.js`). The app
  reads them from the server again on opening, unless a test is being saved.
  So a result changed on another computer, or a corrected result, shows
  after a reload.
- **A student who has studied every card that is switched on** sees "You're
  all caught up" on Cards. While any lesson is off, a line there says that
  lessons come up once they are switched on (`data-lessons-off-note`).

### Card-design rules the impératif module established

- Every card asks the student to produce something, never to recite a rule.
- Every card answered in French has an arrow (→) in its front.
  `classifyCard()` and `answerLang()` rely on the arrow. On lesson cards and
  drills, the arrow also turns on exact marking, although accents are still
  ignored.
- A drill names the mood in its front: `finir (impératif) → tu`. Students
  missed the lesson badge on the card, and *finis* is also the présent.
- To reword a card, keep its old front as the fifth element. Otherwise
  everyone's copy is taken out of study, and the new wording is dealt as
  unseen. With the old front kept, the sync rewrites rows that still show the
  old wording, and it leaves edited rows alone.
- Choose a sample of the exercises instead of copying them all. Each card
  must teach something no other card teaches.
- Every lesson grammar card has a line that says what to type. A drill's line
  comes from its front (`drillInstruction`), and any other card's line comes
  from its section's line. Phrase cards are translations and get no line.
- The line never gives the answer away. Two sections that use one cue for
  different answers get the same line. For example,
  `cher → Ces chaussures coûtent ___` is answered *cher*, and
  `cher → Une victoire ___ acquise` is answered *chèrement*.
- Two answers deliberately differ from Laura's sheet: *Donnez-lui*, where the
  sheet has *Donne-lui*, and *Ne prends pas de douche*.
- **L'impératif was rebuilt on 2026-12-28** (owner: "Yes, replace the 53"),
  the way Les pronoms was. Its 53 cards that asked for a sentence rewritten
  in the imperative or the negative ("Tu me regardes → à l'impératif")
  became 40 full sentences asked both ways, most of them hers, and 13 were
  dropped as repeats of another card. Its 28 phrase cards stay with one
  English translation each, and its 27 verb-form drills stay. The lesson
  marks pronouns exactly and in order (`exactPronouns`). Its sentence cards
  have no arrow: they are two-way phrase cards.

### Adjectif ou adverbe ?

`adverbes.js` covers adverbs formed from adjectives, and the pairs English
speakers mix up: bon or bien, coûter cher but chèrement acquis, -amment or
-emment, the -ment false friends, and enfin or finalement. Independent
reviews checked it from four sides: a native teacher's, dictionaries,
marking and the curriculum. It was cut from 124 draft cards to 81 cards, and
the owner approved it card by card (2026-09-24). Every card is a grammar
card, shown in French.

- The false friends have no arrow. The French is shown, the English is
  typed, and they are asked one way only. Asked the other way, they marked
  correct French wrong, because several French words fit one English meaning.
- There are only three -ément cards. Accents are ignored everywhere, and on
  these cards the accent is the point.
- A gap card never puts its cue in parentheses. `cleanFrenchPrompt` removes a
  parenthesis that repeats a word of the answer, and the cue is often the
  answer.
- The notes leave out the spelling asides (gai → gaiement, the circumflex in
  assidûment, fou / mou / nouveau), at the owner's request (2026-09-25).
- The notes were rebuilt on the impératif's model, and the owner reviewed
  them line by line (2026-10-04). They have four tabs, Use · Forms ·
  Expressions · False friends, and each tab opens with its rule in one
  sentence. The vowel rule is put as "drop the -e after a vowel", so
  fou → follement doesn't contradict it.

### Leçons 1 to 5

`lecon1.js` to `lecon5.js` are the first lessons of Laura's beginner course.
They come from her Google Drive folder Français → Leçons 1 à 20, which holds
each lesson, its exercises and its answer key. Leçon 4's key exists only in
her version for Spanish speakers, which has the same French answers. Leçons 2
to 5 were built on 2026-10-04. The owner reviewed their notes tab by tab, and
they were released on 2026-10-05. Leçon 1 was built and released on
2026-10-06. Leçon 1's section on silent letters has no cards and no tab,
because no typed card can check pronunciation.

- Her answers stand wherever her key gives one, and each lesson file's header
  comment lists every departure. Her vocabulary lists became word cards.
  Dictation, oral answers, and the true/false and story questions were left
  out, because none of them can be a typed card.
- The notes follow the building-lessons skill. They have no word lists,
  because the cards are how the words are learned (owner, 2026-10-05).
  Leçon 4 has no Use tab. Her section on verb groups was dropped, and two
  lines under Forms say whether a verb is regular or irregular (owner,
  2026-10-05).
- A phrase card's typo tolerance lets "Je suis bien" pass for "Je vais bien".
  That is the être / aller mistake Leçon 2 warns about. Cards marked exactly
  carry that contrast instead. A real fix would be a change to marking, and
  none has been proposed yet.

### Leçons 6 to 10

`lecon6.js` to `lecon10.js` are the next five of Laura's beginner lessons,
from the same Drive folder. They were built on 2026-10-14 in the session
"Laura's lessons 6-10 flashcards". The drafts and their review page are in
`.claude/lessons-6-10-draft/`. Leçons 8 and 9 were corrected on 2026-10-20
to "on est partis" where *on* means *we*. The sources are the Académie
française, Larousse and the Office québécois de la langue française (OQLF),
and they are cited in the two lessons' header comments. The owner put these
lessons in the app without reviewing them (2026-11-11: "i just want these
integrated into the app without review"). Leçon 6 is Laura's three parts as
one lesson (owner, 2026-10-14).

- They are in the stage "Lessons 6–10 · Describing and the past", and they
  come after Leçon 5 in the meeting order.
- Leçons 1 to 5 are in `ON_BY_DEFAULT`, and these lessons are not. Like any
  lesson added later, each starts off on Cards for every student, until the
  student switches it on or answers a card in it. So nobody's daily cards
  change.

### Leçons 11 to 20

`lecon11.js` to `lecon20.js` are the rest of Laura's beginner course. They
were built on 2026-10-19 and 2026-10-20 in the same session. The drafts and
review page are in `.claude/lessons-11-20-draft/`. Her Leçons 12, 13, 14 and
18 have no answer key, so their answers were written for the app and checked
against dictionaries. Each header comment lists every departure from her
sheets and its source. The owner added these lessons without reviewing them
(2026-11-13: "add all laura's lessons to our french module").

- Leçons 11 to 15 are in the stage "Lessons 11–15 · Se verbs and the
  imperfect". Leçons 16 to 20 are in the stage "Lessons 16–20 · Pronouns to
  the conditional".
- They come after Leçon 10 in the meeting order. Like Leçons 6 to 10, they
  start off on Cards for every student.

### Her topic lessons

Besides Leçons 1 to 20, her Drive folder Français has topic lessons. Each is
in its own folder, with a lesson sheet and an exercise sheet. They are
L'impératif (built 2026-09-08), Le gérondif, Les démonstratifs, Le
subjonctif présent, Le subjonctif passé, Communication, Le plus-que-parfait,
La négation, Les pronoms, La condition, Le pronom EN, La voie passive and Les
pronoms relatifs. The owner asked for all of them (2026-11-13), in no stage:
"each their own category".

Le gérondif was built first, on 2026-11-13, to measure what one lesson costs
to build. Its draft and her sheets are in
`.claude/topic-lessons-draft/gerondif/`. It is the only topic lesson with her
answer key. Two helper agents checked it: one checked the French, and one
checked it against her sheets and the building-lessons rules. Its header
lists every departure from her sheets. Like every lesson added later, it
starts off on Cards. Le plus-que-parfait, La voie passive and Les pronoms
relatifs followed the same day and were built the same way (owner: "build
another 3, and let's see how much my usage allowance moves"). None of those
three has her answer key, so their answers were written for the app. Their
drafts are in `.claude/topic-lessons-draft/`.

- **Le plus-que-parfait was rebuilt on 2026-12-28** (owner: "Yes, replace
  the 27"), the way Les pronoms was. Her 27 sentences, written out in full
  with one English translation, replaced its 8 rewrite cards, its 8 "answer
  yes or no" cards and its 11 gap cards, and none was dropped. Three English
  sentences say in brackets what "them" or "it" stands for (the flowers, the
  letter, the movie), because the participle's ending depends on it. Its 9
  sentence cards stay with one English translation each, and its 10 drills
  and 3 word cards stay, so it still has 49 cards.
- **La voie passive was rebuilt on 2026-12-28** (owner: "Yes, replace the
  18"), the same way. Its 13 passive gap cards and 5 "rewrite it with se
  faire" cards became 18 of her full sentences, most with her own English
  from ex. 1 and ex. 3, and none was dropped. The se faire sentences also
  take the passive with être, which her lesson gives as the other way to say
  it. Its 11 sentence cards stay with one English translation each and no
  "(with on)" or "(with se faire)" hint, since the other form now counts. It
  still has 29 cards, all of them sentences.
- **Les pronoms relatifs was rebuilt on 2026-12-29** (owner: "Yes, replace
  the 27"), the same way. Its 27 gap cards, each asking for qui, que, où,
  dont, ce qui, ce que, quoi or ce dont, became 27 of her full sentences,
  with her own English from ex. 3, 5 and 7 where she has one, and none was
  dropped. Its 13 sentence cards stay with one English translation each and
  no "(said by a man)" hint, since née and arrivée now count. It still has
  40 cards, all of them sentences. The lesson sets `exactPronouns`, and since
  that day qui, que (qu'), quoi and dont are among the pronouns that must
  match (`src/lib/answerMatch.js`). Before, "C'est l'homme qui j'aime" for
  "… que j'aime" went to Claude as a near miss, so a student with no Claude
  account got Almost for the lesson's main mistake: 18 of 211 wrong answers
  tried. The change also covers the 19 sentence cards with one of those
  words in the other lessons that set `exactPronouns`.

Le subjonctif présent, Le subjonctif passé, La condition and Communication
followed on 2026-11-15. The owner's Daily Review page said to build the
other eight in two chats of four, on the test app only, without reviewing
them first. These four were built the same way, with two checking helpers
per lesson.

- Without English, a gap often takes two tenses, as in "S'il part à l'heure"
  or "S'il est parti à l'heure, il sera là dans 2 heures". So their gaps
  carry a time word (ce matin, hier, demain, maintenant), as Leçon 19's do.
- When they were written, their phrase cards didn't check the subjunctive.
  Typed in French, "J'ai peur qu'ils sont en retard" passed for "… soient
  …". So the exact drills and gaps check the forms, as in Leçon 19. Since
  2026-12-21 that answer is Wrong on a phrase card too.
- Two of her rules were corrected against a source. Il est probable que takes
  the indicative (the CNRTL dictionary, entry "probable"). Si becomes s' only
  before il and ils (French Wiktionary, entry "si").
- Communication is mostly phrase cards, as her sheet recommends ("créer un
  paquet de cartes ANKI avec toutes ces expressions").
- **La condition was rebuilt on 2026-12-28** (owner: "Yes, replace the 27"),
  the way Les pronoms was. 24 of her sentences, written out in full with her
  English, replaced its 21 gap cards and 6 "what is really true" cards, and 3
  of the latter were dropped as repeats of another card. The time words its
  gaps carried are gone, because the English shows the tense. The "what is
  really true" sentences end with what is true after mais, as in her ex. 8
  example. Its 7 phrase cards stay with one English translation each, and
  its 4 conditionnel passé drills stay.

Les démonstratifs, La négation, Le pronom EN and Les pronoms are the last
four of her topic lessons. They were built the same day in the other chat,
the same way.

- They overlap her numbered course. Leçons 5, 9 and 17 teach parts of the
  negative, Leçon 16 teaches le, la, les, lui and leur, and Leçon 20 teaches
  y. So their cards drill what those lessons don't: jamais, pas encore, plus,
  rien, personne and aucun; en for de and for an amount; and choosing among
  all the pronouns, two pronouns together, and moi, toi, eux after à, de or
  another preposition.
- **Les pronoms was rebuilt on 2026-12-16** (owner, 2026-12-15: "it is garbage.
  none of these cards would be acceptable"). Its 31 grammar cards went: pick a
  pronoun from a list, answer a question in a full sentence, or rewrite a
  sentence with a pronoun. 26 short sentences asked both ways replaced them,
  and its eight phrase cards stayed. Each card shows one English translation.
  Its other right answers are in the lesson's `alsoRight`, so they count
  without showing. The lesson sets `exactPronouns`: its pronouns must be the
  card's, in the card's order, while a slip in another word is still close
  enough (`pronounsRight` in `src/FlashcardApp.jsx`). The old tolerance passed
  268 of 293 wrong-pronoun answers tried. Le pronom EN stays a lesson of its
  own (owner, 2026-12-16).
- **Le pronom EN was rebuilt the same way on 2026-12-16** (owner). 21 short
  sentences replaced its 29 grammar cards, its 17 phrases and expressions
  stayed with one English translation each, and its pronouns are exact.
- No front is shared with another lesson.
- **La négation was rebuilt the same way on 2026-12-17** (owner). 38 short
  sentences replaced its 41 drill cards, and 3 cards were dropped as repeats
  of another card. Its French is marked exactly (`exactFrench`), apart from
  accents, capitals and punctuation, because the usual tolerance passed a
  wrong negative word, order or article ("Il ne m'écoute pas" for "… plus").
  A French typo is therefore wrong there too.
- **Le gérondif was rebuilt the same way on 2026-12-19** (owner). 22 full
  sentences replaced its 22 gap cards, and its French is marked exactly. Its
  12 -ant form cards stay, because they ask for one verb form, as the verb
  drills do.
- **Les démonstratifs was rebuilt the same way on 2026-12-26** (owner). 34
  full sentences replaced its 34 pick-a-word cards, and its nine phrase cards
  stay with one English translation each. "Celle" typed for "celles", or the
  other way round, is now Wrong everywhere French is marked
  (`src/lib/frenchKey.js`). Another demonstrative was already Wrong.
- In La négation, only the five sentences from her exercise 1 accept an
  answer without ne, as her sheet allows. The rest need ne.
- Long French in the first column of a notes table doesn't wrap, and it
  pushes the English out of the panel. So before-and-after examples are
  three-column tables, and their short "after" column is the bold one.

---

## Progress and the Stats page

Progress is shown in three parts: the cards seen, about N remembered, and the
cards not yet seen. One calculation, in `src/lib/progress.js`, serves the
checkpoint, the lesson top bar and the Stats page, so the three always agree.

- A card is seen once it has been answered at least once, either way round. A
  word card is asked both ways round: from French into English, and from
  English into French.
- The remembered figure is the sum of each card's chance of being right now.
  FSRS calls this chance retrievability. The figure rises with study and
  falls without it.
- A word or phrase counts as remembered only both ways round, from French and
  from English (owner, 2026-09-14). Its chance is the two chances multiplied
  together. This errs low, which is the safer side. A grammar card is asked
  one way round, so it counts that one way.
- A word met only one way round counts for nothing yet. Its other way round
  waits for a later day.
- A way round whose last recorded answer was wrong counts for nothing until a
  later recorded answer is right (owner, 2026-09-25). The retry after a
  counted miss is a recorded answer, because FSRS counts it. Any other later
  answer on the same day is not.
- The time since the last answer is measured exactly, in fractions of a day
  (`scheduler.forgetting_curve`). The library's own `get_retrievability`
  rounds down to whole days, which made every card answered in the last 24
  hours read 100%.
- The wording is "about N remembered", and "~N remembered" on the Stats page
  (owner, 2026-10-06). It is never a bare number, and never "mastered",
  "known" or "learning" (owner, 2026-09-12).
- There are two exceptions, both for whole lessons. A lesson with Exercises
  or Dialogues has a rating on Stats: Not started, Learning or Learned (owner, 2026-11-25; see *Spanish
  lessons on Stats*). A lesson whose last lesson test was passed shows a
  green "Mastered" badge in place of its rating, on Stats and on the other
  pages that show the lesson (`src/MasteredBadge.jsx`). Both exceptions apply
  to French and Spanish lessons.
- Students never see the two ways round apart, on any screen or in any
  message (owner, 2026-09-14).
- The figure is worked out when a set is dealt and at the set's checkpoint,
  not after each answer. The figure is allowed to fall.
- The checkpoint lists what each area gained (see *The checkpoint*). Inside a
  lesson, the top bar reads "N/M remembered".

### The Stats page

The Stats page is the `mode === "stats"` branch of `src/FlashcardApp.jsx`, the
app's main file. The chart, the calendar and Progress by Lesson are in
`src/StatsSections.jsx`. The owner agreed the page from a clickable mockup on
2026-10-06. Every number on the page names what it counts, and figures shown
side by side add up.

- **Today** shows "64 cards", then "21 new · 29 reviews · 14 retries". A
  review is a card back from an earlier day. A retry is a later answer to the
  same way round on the same day, such as the repeat after a miss. FSRS has
  counted the repeat after a miss since 2026-10-14, but a retry is never a
  new card, a review or a first try.
- When there is practice, the line reads "N new · N reviews · N practice · N
  retries". Practice is a card asked before it was due, in a lesson test
  or in a lesson gone through again. FSRS doesn't count practice. A practice
  answer is shown as practice when it is that way round's first answer of
  the day, and as a retry after that.
- Today's figures are read from `card_reviews`, the record of every answer,
  plus answers on this page that are still being saved. Until the record is
  read, each card's last answer stands in, and the line has no split.
- **Right first time today** shows "37 of 50 cards (21 new + 29 reviews)",
  with "+ N practice" added when there is any. Retries aren't first tries.
  The percentage above that line also counts each exercise item's and each
  dialogue sentence's first answer today. A second line then gives those, in
  the form "N of M exercise items · N of M dialogue sentences".
- **Streak** is the number of consecutive study days in `user_review_dates`.
- **~N remembered, day by day** is a line chart of "Last 7 days" or of every
  day since the first answer on record. With "Last 7 days" chosen, the large
  figure above the chart is the week's gain, such as "+36 remembered", or
  "No change". With every day chosen, it is the total, such as "~69
  remembered". On "Last 7 days", the line under that figure reads "In the
  last 7 days: ~70 more remembered, 121 new cards met." Each of the 7 days has
  a dot, hollow on a day not studied. The line of every day has none (owner,
  2026-12-15: "no circles for each day"). Hovering over a day on either shows
  its figure and its cards split in three.
- **All your cards** is one bar in three bands: remembered, seen but not
  remembered now, and not yet seen. Under the bar, "At your current pace, all
  seen by May 2029" appears after a week of answers. The pace is the number
  of new cards met over the last 14 days.
- **Days you studied** reads "19 of 23 days since you started on 14
  September", or "since 14 September" when the streak's days go back further
  than the record. A calendar of the last six weeks is shaded by cards
  studied each day (under 50, 50–69, 70 or more), with a legend.
- **Progress by Lesson** folds away. A key beside its heading says what the
  bars' two colours mean: navy is "Remembered or right", and pale navy is
  "Seen or tried". Until the Exercises and Dialogues answers have been read,
  the key says "Remembered" and "Seen". The key folds away with the section.
  Each stage, such as "Lessons 1–5 · The present", is one row, its lessons
  added together, and it folds open to show each lesson. The lessons in no
  stage follow, one row each. Only a lesson with cards in the student's deck
  gets a row. Two rows of class cards come last: "Last two weeks of class",
  under the line "Classes since <date>", and "Older classes", under
  "<month> to <date>".
  A lesson with Exercises or Dialogues shows its Vocab, Grammar and Sentences
  rows, its rating or "Mastered" badge, and its last test (see *Spanish
  lessons on Stats*). Each row shows its change, such as "+12 remembered in 7
  days". In a lesson with Vocab, Grammar and Sentences rows, the change is on
  the Vocab row. Every bar is navy, like the rest of the page.
- **Reset all progress** sets every card back to new both ways round, in one
  update (`resetColumns()`). `next_due_at` can't be empty, so it is set to
  now. Reset also clears the kept sets, `card_progress` and the streak
  (owner, 2026-09-14).
- Reset reports a streak delete that row security refuses. Row security is
  the database's rule on which rows each user may change. Reset keeps
  `card_reviews`.
- `card_progress` is a legacy tally, still written on every answer. Only the
  admin users table reads it.

Everything over time comes from `src/lib/progressHistory.js`. ~N remembered on
an earlier day is the same sum as now, read at the end of that day. The record
of each counted answer keeps the memory strength the answer left
(`stability_after`), and the chance falls from there with time. A card's
history starts again the last time it was answered as a new card. A card not
yet seen now counts for nothing on any day, so a reset student's chart starts
again. Today's point on the chart is the live figure.

The page reads the whole record the first time Stats opens in a browser,
1,000 rows a request. It keeps those rows while the app is open, and in the
browser between visits (`src/lib/historyCopy.js`, 2026-12-15). When Stats
opens again, the page shows the kept rows at once and reads only the answers
from the last one the server sent onward. The whole record is read again once
a day. On the owner's 808 answers (2026-10-06), working out the
history took 6 ms, and the figure rebuilt for today matched the live ~69
remembered.

The `stats`, `stats-copy`, `progress`, `answering` and `types` suites guard
all this.

### Spanish lessons on Stats (2026-11-25)

The owner agreed on 2026-11-25 ("i agree with this") that Spanish Stats
should show how well each lesson is known from all three ways of practising
it: the flashcards, Exercises and Dialogues. French lessons have been counted
the same way since 2026-12-01 (owner: French and Spanish with "the same
components at the same level of completion, same evaluation frameworks").

The work is split across four files:

- `src/lib/lessonMastery.js` holds the counting rules: which answer counts,
  and how a lesson is rated.
- `src/lib/courseMastery.js` reads a student's Exercises and Dialogues
  answers (`loadMastery`) and works out each lesson's rows (`lessonRowsFor`).
  It is shared by both languages. It works out rows only for a lesson with
  cards in the student's deck, because Stats shows no other. It works out a
  lesson's questions once for the same cards, because they change only when
  a card of the lesson is added, removed or reworded. Working out every
  lesson each time the page drew took French Stats about a second
  (2026-12-01).
- `src/lib/spanishMastery.js` and `src/lib/frenchMastery.js` hand it each
  language's own exercise sheets and dialogues.
- The answers are read when Stats opens, and each language loads only its own
  sheets. Spanish Stats never downloads the French sheets, and French Stats
  never downloads the Spanish ones.

**What each lesson shows**

- Each lesson's rows are the sections of its lesson test, over the same
  questions (owner, 2026-11-29: Stats rows "become the test's three sections,
  covering the same questions"). A lesson test is one sitting that samples
  the lesson's cards, exercise items and dialogue sentences
  (`src/lib/lessonTest.js`).
- **Vocab** is the lesson's word cards: seen, and ~N remembered both ways
  round.
- **Grammar** is the lesson's conjugation and grammar items answered right,
  out of all of them.
- **Sentences** is the dialogue's lines and the sheets' sentences answered
  right, plus each sentence card's chance of being right, out of all of them.
  A sentence card counts the way round the test asks it, into the lesson's
  language. Because the cards' chances are added in, the figure can read "~N
  of M sentences right".
- A French lesson shows only the sections its test has (owner, 2026-12-01:
  "Test the sections it has"). Leçon 8 has no Grammar row, and Les
  démonstratifs has no Vocab row.
- Every Spanish lesson has test sentences (owner, 2026-12-11 for Lessons 1 to
  4, 2026-12-12 for Lessons 5 to 23: "fix the rest of the lessons for
  spanish"), so its test is 20 sentences to translate into Spanish and nothing
  else, and its one row on Stats is **Sentences**: the bank's sentences answered right, out
  of all of them. The owner: "don't keep vocab and grammar, it's a waste of
  time. the point is to actually pass the module and remove the cards". Each
  bank (`src/data/exercises/es/pruebas/`) is 40 sentences that use only that
  lesson's and earlier lessons' words and grammar, mark "you" as (tú),
  (usted) or (ustedes), and use every word card of the lesson at least twice.
  A test picks 20 that between them use every word card, a different 20 each
  attempt, and passes at 16. On a pass the lesson leaves the daily cards, but
  the cards in the sentences got wrong stay in them until the next result
  (`result.keep`, `keptInDaily` in `src/lib/lessonTest.js`; the set dealt
  says so as "|kept=…" after "|off=…", which the status check reads). The
  banks are sheets "prueba-leccion1" and so on, marked and kept as exercise
  items, and not on the Exercises page. `scripts/check-test-banks.mjs` checks
  their coverage. Tests passed before keep their results: Lessons 1 and 2
  stay Mastered (owner: "keep the log that i passed tests for lessons 1 and
  2").
- Items not tried yet count as not right. In Lesson 13, 7 right out of 8 tried
  shows as "7 of 116 items right · 8 tried", not 88%.

**Which answer counts**

- An item's first answer counts. A later answer replaces it only if it comes
  at least 7 days after the answer that counts (`REDO_GAP_DAYS`). A redo soon
  after seeing the corrections overstates what stayed. Lesson 10's exercises
  were 51% right on Nov 1, 73% right when redone the next day, and 61% right
  when redone ten days later.
- An answer given in a lesson test always becomes the answer that counts,
  however soon it comes (owner, 2026-11-29: "doing the tests should count
  towards the stats").
- In a dialogue round, the second try after a miss never counts.
- Right and Almost both count as right, and the page says how many were
  Almost (owner, 2026-11-16).
- An answer typed after Hint showed any part of it counts as not right, as
  with cards. Answers kept before hints were recorded (2026-11-07) count as
  typed without one.
- Before it is counted, each answer is marked again the way the Exercises and
  Dialogues pages mark it today.
- An answer said in a live class with Laura can be saved as an answer marked
  "class" (migration_030, commit 4e20c38). It keeps the verdict it was saved
  with, which was settled from Laura's reaction, the answer key and the
  owner. It is never marked again. The Exercises and Dialogues pages leave
  these answers out. They can be saved only once migration_030 has been run.

**The rating, the badge and the test line**

- Each lesson is rated by its weakest part. Not started means nothing has
  been answered in any part. Learning means some part is under 80%. Learned
  means every part is at 80% or more. One weak part holds the lesson back,
  because knowing a lesson means knowing its words and its grammar, and using
  both in its sentences. The owner sets the 80% line (`LEARNED_AT`).
- A lesson whose last finished test was passed shows the green "Mastered"
  badge in place of its rating. A test samples the lesson, so a passed lesson
  can still have items not tried, and the rating would count those against
  it.
- Under the lesson's name, a line gives its last test (owner, 2026-11-29),
  in the form "Test passed <date>: Vocab N/M, Grammar N/M, ..." or "Test not
  passed <date>: ...".
- A stage's row, such as "Lessons 1–5 · The present", adds its lessons'
  Grammar rows together, and their Sentences rows together.

**Study days**

- A day with only Exercises or Dialogues answers counts as a study day. The
  streak counts it, and the calendar shades it by every answer. Today shows
  "N exercise items · N dialogue sentences" under the cards. Days run from
  4am, as for cards.
- The `es-mastery` test suite guards the Spanish counting. The
  `fr-lesson-test` suite checks French's rows.

### What the owner took off the page (2026-10-06)

- **By type** (Grammar / Vocab / Phrase) was removed. Its big figure was
  "right last time", and that figure matched nothing shown under it.
- **Hardest cards** was removed.
- **A "cards that came back" figure** was considered and dropped. It would
  have shown the share of reviews answered right, against the "How much to
  remember" setting. The app brings a card back when it expects about that
  share of answers to be right, so the figure stays near the setting whatever
  the student does. A student can't act on it. The setting is called a
  setting, never a "goal". The figure belongs in the status check.

### Why there is no "Coming up" forecast

Until 2026-09-30, the page charted the cards due on each of the next seven
days. The owner removed the chart that day, for two reasons. Its numbers
counted each way round as a card, so "30 due tomorrow" could mean 15 words. A
student also can't act on it, because a session deals due cards before new
ones on its own. The `stats` suite fails if the chart comes back.

### Why there is no "mastered" figure

"Mastered" came from the old box system, where cards moved up through boxes,
and it survived as a 60-day stability threshold. FSRS has no such state, and
the threshold said nothing about what a student remembers now. The owner
decided on 2026-09-12 to drop it for students, in favour of seen and about N
remembered. The threshold went with the spot checks on 2026-09-26.

Two uses of "Mastered" remain, and neither measures a card:

- The admin users table has an admin-only "Mastered" column
  (`api/admin-users.js`). It counts the legacy `card_progress.score >= 3`.
- A lesson whose last finished lesson test was passed shows a green
  "Mastered" badge (owner, 2026-11-25; `src/MasteredBadge.jsx`). The owner
  asked for the badge wherever a lesson shows. It comes from passing a test
  on the whole lesson, not from a stability threshold (see *Spanish lessons
  on Stats*).

The `stats` suite fails if the word "mastered" appears on its Stats page. That
check holds only while the suite's student has no passed lesson test, because
a passed test would show the badge.

---

## Podcasts

Podcasts is a second part of the app, beside Flashcards. It gives listening
practice with RFI's podcasts for learners, such as Journal en français facile.
The owner agreed it from a clickable mockup (`.claude/mockups/podcasts.html`,
which is on the owner's Mac only, not in the repo) and said "i like it build
it" (owner, 2026-10-09). The mockup holds every approved label.

Podcasts is the owner's alone, on both the students' app and the test app
(owner, 2026-11-25: "Podcasts mine only"). The code is on `main` and
`testing` alike, but nobody else can open it. Podcasts is in French only, so
it doesn't appear when the app is in Spanish. The owner first asked for it
to be theirs alone on 2026-10-09 ("this module should only be for me right
now"). From 2026-10-19 to 2026-11-25, anyone signed in on the test app could
also use it (owner, 2026-10-19: "if i give laura access to -mlb then she
should see everything in that version").

**Who can see it**

- **Only the owner.** One rule, `podcastsOpenTo` in `src/lib/testApp.js`,
  decides it, and both the page and the server read it. The rule holds for
  the owner alone, whatever the address. The owner's own tools, such as
  feedback, Claude's marking and Status, are separate from Podcasts and also
  stay the owner's on both apps.
- **The switch only hides.** The sidebar's switch offers Podcasts only when
  the rule holds for the signed-in user and the app is in French (see *The
  sidebar*). For the owner, the switch then reads Flashcards, Exercises,
  Dialogues and Podcasts.
- **The server is the real check.** `api/podcasts.js` verifies the session,
  then checks that the user is the owner. It answers 403 "Admin only" to
  anyone else before any action runs.
- **Who pays.** Every route that calls Claude picks the paying key with
  `resolveAnthropicKey`. The caller's own key pays if they send one.
  Otherwise the server's key, which is the owner's Claude account, pays for
  the owner anywhere. Since only the owner can use Podcasts, Podcasts is paid
  by the owner's own key or by the server's.
- **The same key rule covers Laura on the test app.** On the test app only,
  the server's key also pays for the accounts in `OWNERS_KEY_ON_TEST_APP`
  (`src/lib/testApp.js`). Laura Caufour is the one account there, listed by
  account id (owner, 2026-10-19: "she can just use mine"). The rule covers
  everything she uses there that calls Claude, but she can't open Podcasts.
  Anyone else who signs in on the test app needs their own key.
- **Everyone else sees no Podcasts.** On both apps, a student, Laura included,
  gets no Podcasts in the switch and no Podcasts pages. Nothing from Podcasts
  is read or kept in their browser. The `podcasts` suite checks that a French
  student's switch reads Flashcards, Exercises and Dialogues, with no
  Podcasts.

**The pages** (`src/PodcastsPage.jsx`; the shell in `src/FlashcardApp.jsx`
keeps track of which page is showing)

- **Episodes** lists every episode of the podcasts followed, newest first.
  Each row shows its podcast's name above the title, and a status: "Not
  started", "3 of 9 passages answered", or "7 of 9 passages understood" once
  all are answered. With nothing followed, the page says "Add a podcast
  under My podcasts to see its episodes here."
- **My podcasts** has a box for a Spotify link ("Paste a Spotify link", with
  an Add button), and a card for each podcast followed, such as "4 of 12
  episodes done". There is no way to stop following a podcast yet.
- **A podcast's page** lists its episodes, headed with its name and "RFI".
- **An episode's page** has a play bar for RFI's recording, at speeds 1, 0.75
  and 1.25, and three tabs: Questions, Transcript and Words to learn. An
  episode of Journal en français facile is headed with its long date
  ("Tuesday 6 October"). Other episodes are headed with the episode's title,
  with the podcast and date beneath. The back button says "Episodes" or the
  podcast's name, depending on which page you came from.
- **Words to learn** lists every key phrase of the episode's passages once,
  each with "Add to my cards".
- **Transcript** shows RFI's text story by story, each story with its start
  time, which you can click to jump to it.

**Only RFI's learner podcasts, for now** (owner, 2026-10-09)

- The three podcasts are Journal en français facile, Les mots de l'info, and
  Un mot, une histoire. They are listed in code
  (`src/lib/podcastCatalogue.js`). The database keeps only a podcast's slug,
  its short name in the code, so a slug must never change.
- Any other link gets "Only RFI's learner podcasts can be added for now, such
  as Journal en français facile."

**Reading RFI** (`api/_lib/podcastSource.js`)

- **The feed.** Each podcast's RSS feed, the list of episodes RFI publishes,
  gives each episode's title, date, page, MP3 file and length. The tracking
  query string on the page link is dropped. The server reads the feed when a
  podcast is followed, and again at most every 10 minutes while Podcasts is
  open. A feed read writes only the feed's columns, so it never blanks a
  transcript or questions saved later.
- **The episode's page** is read the first time anyone opens the episode. The
  transcript is the paragraphs inside `.m-transcription__content`, without
  its "Voir plus" / "Voir moins" button. The stories are the chapter items
  (`li.a-chapter`) that come before `.t-content__transcription`, each with
  its start time ("01:18 Mouvement lycéen : 450 000 manifestants…"). The
  first story is "Les titres", the headlines. Les mots de l'info and Un mot,
  une histoire have no stories.
- **When there is no transcript yet**, the page says "RFI hasn't published a
  transcript for this episode." RFI sometimes publishes one late, so opening
  the episode 15 minutes or more later reads RFI's page again.
- **There is no HTML parser** in the project, so this is plain string work,
  written against pages saved on 2026-10-09. A page that isn't what's
  expected gives nothing rather than an error.
- **Only two sites can be read**: `francaisfacile.rfi.fr` and
  `open.spotify.com`, over https. Each read has a 10-second limit and a 2 MB
  cap, and a redirect to any other site isn't followed. The links are pasted
  in by hand, so a link must never make the server fetch something else.
- **No key is needed** for RFI or Spotify, so Podcasts adds no environment
  variable.

**A Spotify link finds its podcast by title**

- The server asks Spotify's oEmbed service, which describes a link, for the
  link's title. It then looks for that title among the episode titles of
  every podcast in the catalogue.
- A title matches if it is the same, ignoring apostrophes, spacing and
  capitals. It also matches if it is the start of an episode's title and at
  least 40 characters long, because Spotify cuts long titles.
- **For a show link, oEmbed gives the title of the show's latest episode, not
  the show's name** (checked 2026-10-09). So a show link is matched the same
  way, and every feed is read for it.
- An episode link also opens that episode.
- When a link matches nothing and a feed couldn't be read, the page says RFI
  couldn't be reached. It doesn't say the link isn't RFI's. This was found on
  2026-10-09, when a Journal link was told it wasn't one of RFI's because the
  Journal's feed was down.

**The questions: written once per episode, shared by everyone**
(`api/_lib/podcastQuestions.js`)

- **There is no multiple choice** (owner, 2026-10-09). Each question shows a
  French passage of RFI's transcript with a Listen button. About two-thirds
  of the questions ask "What's being said here? Give the idea in English."
  The rest ask "Translate into English."
- **How many.** A Journal episode gets one passage per story, plus a second
  for the longest or hardest story, 8–10 passages in all. The headlines and
  the sign-off get none. A short episode on one topic gets 3 passages, spread
  through it. No episode gets more than 10 (`MAX_PASSAGES`). Episodes over 12
  minutes are out of scope for now, and they still get at most 10.
- **Claude writes the questions the first time anyone opens the episode.**
  They are saved on `podcast_episodes.questions` for every user. A lease
  (`questions_lease_until`, three minutes long) means that when two people
  open a new episode at once, Claude is paid only once. The second person
  sees "Writing the questions for this episode…", and the page asks again
  every 4 seconds, for up to 2 minutes.
- **The server checks every passage.** A passage is kept only if it appears
  word for word in one paragraph of the transcript, ignoring spacing and
  apostrophes. The server gives each passage its key, made from its own
  French (`s1-3fa2c1d0`). Questions written again can therefore never attach
  an old answer to a different passage. If fewer than 3 passages pass the
  check, nothing is saved, and the next opening tries again.
- **A failure is kept on the episode as a short code** ("busy:429"), never as
  Claude's own message, because every signed-in user can read the row.
- **While the questions are being written, the Transcript tab can already
  show the transcript**, because the server reads RFI's page first. The page
  reads the episode's saved transcript every 3 seconds until it is there.
  When the episode failed to open, the page reads it once and stops, because
  nothing more is coming.
- **The words to learn** follow the notes reader's card rules: the
  dictionary form, with the article on a noun. A noun that is normally
  plural keeps its plural, with "les" ("les vacances", "les dégâts"). This
  was found on 2026-10-09: a singular "dégât" would have been added beside the
  owner's own "les dégâts" as a second card.

**Listen plays RFI's own recording** instead of the browser's voice (owner,
2026-10-09)

- The passage's start and end come from RFI's own word times when those
  match the transcript (see the next section). Otherwise they are estimated
  from where the passage sits in its story's text. The estimate takes the
  share of the story's characters that come before the passage, multiplies
  it by the story's length, and counts from the story's start
  (`src/lib/podcastTiming.js`). A podcast with no stories is treated as one
  story. The server stores the estimate with each passage.
- **Listen starts 3 seconds before the estimate and stops 2 seconds after
  it** (owner, 2026-10-09; `LISTEN_LEAD`, `LISTEN_TAIL`). The button reads
  "Stop" while it plays.
- RFI reads at a steady 15–16 characters a second, measured on seven Journal
  episodes from 1–9 October 2026. The estimate should therefore be right to
  within a few seconds. A clip of someone interviewed, who speaks faster or
  slower, can move it.
- Each episode page has one recording, shared by the play bar and every
  Listen button, so two never play at once. The recording stops when you
  leave the page.

**Stop at questions, and the transcript that follows the recording**
(owner, 2026-10-21: "answer the questions as he goes through the podcast",
and sync the transcript "only if you can accurately sync")

- RFI's player has a "Synchronisation" button, and the word times behind it
  are public: `https://francaisfacile.rfi.fr/fr/_ws/media/editions/<guid>/0`,
  where the guid is the episode's id in the feed. Each paragraph lists its
  words, each with a start and a length in 25ths of a second
  (`src/lib/podcastSync.js`).
- The server's `timing` action reads the word times each time an episode
  opens, and saves nothing. It sends them only when RFI's words are the kept
  transcript letter for letter, ignoring spaces and apostrophes, so the
  times can never drift from the text.
- RFI sometimes rewords a transcript after the app has saved its copy. On the
  9 October episode, "Analyse et témoignages" became "Analyses, invités,
  témoignages". In that case each paragraph is matched on its own. The
  changed paragraph is left without times, and the rest keep RFI's exact
  times. Of the six episodes stored on 2026-10-21, five matched whole, and 9
  October matched in every paragraph but that one.
- This was checked on 2026-10-21, before it was built. On 18 episodes of all
  three podcasts, the words matched exactly, and the last word ended a few
  seconds before the recording did. A speech recogniser run on the Mac over
  the 20 October Journal agreed with RFI to 0.06 s on the typical word. Nine
  words in 10 were within 0.2 s, with no drift from the first minute to the
  last.
- **On the Transcript tab**, the sentence being said is lit, and the page
  keeps it in the middle of the screen. The light goes out 2 s after the last
  timed word if nothing new has begun. Clicking a sentence plays from 0.2 s
  before it. Scrolling by hand stops the page following the audio. A "Follow
  the audio" button turns it back on, and so does pressing play.
- **Stop at questions** is a switch on the play bar. It is on unless turned
  off, and the browser remembers the choice. While the episode plays, the
  switch pauses the recording 0.3 s after the last word of each passage
  whose question isn't answered. It opens the Questions tab at that question,
  in the middle of the screen, with the answer box ready. It also shows
  "Continue listening", which plays on from where the recording paused, even
  after Listen was used.
- Each question stops the recording once while the page is open, and an
  answered question never does. Without word times, the recording pauses
  when the passage's story ends instead, or at the end of an episode with no
  stories.

**Claude marks each answer**

- The verdict is "Right", "Partly" or "Wrong" ("Got it" and "Missed" until
  2026-12-21). Claude says which of the
  passage's ideas the answer holds, judged by meaning rather than wording.
  The server works out the verdict from those ideas, so the verdict pill and
  the sentence under it always agree.
- Under the answer, the page shows what was caught and what was missed ("You
  caught that 450,000 people protested. You missed that parents joined the
  marches."). For a translation, it shows the French words instead. It then
  shows Claude's note, if Claude has one useful sentence, then "A good
  answer: …", and the passage's key phrases highlighted, each with "Add to my
  cards".
- The answer is saved for that user only (`podcast_answers`), with the model
  and the prompt version. If the save fails, the verdict still shows.
- **An answered passage is done, whatever the verdict** (owner, 2026-10-19:
  "none of these passages will come back. i will answer them and then that's
  it, i'll move on to another podcast."). This rule replaced the three-day
  come-back of 2026-10-09. There is no "To try again" and no "Back for
  another try", and the result box says only "2 of 9 passages understood".
  Answers saved before 2026-10-19 keep their come-back date, which nothing
  reads. A passage's state is its latest answer
  (`src/lib/podcastProgress.js`).
- **Every answer is still kept** (owner, same day: "these answer should,
  however, all be logged so that the application starts learning my
  level"). The answers are kept for the learner profile, which isn't built
  yet.

**"Add to my cards" makes an ordinary card and touches nothing else**
(owner's rule: updates never reset progress)

- The add goes through the server (`add-card`), never straight from the
  browser, and uses the deck's same-card rule (`src/lib/cardMatch.js`).
- A card the user already has, in study or not, adds nothing, and the page
  says "In your deck".
- A card the user removed stays removed, and the page says "You removed this
  card earlier". Whether an Add should bring it back isn't decided (see
  *Open items*).
- A near look-alike is put to Claude. If Claude can't answer, nothing is
  added on a guess, and the page says "Couldn't check this one. Try again."
- A new card is inserted as a new row, never written over another row. It is
  a word card (`V`), with no class dates and no schedule, so it starts new
  both ways round. Its source is `podcast:<episode id>`.
- Like a card added from the tutor, it is the user's own card
  (`addedByStudent`, `src/lib/sessionQueue.js`). It is dated by the day it was
  added, dealt on My cahier, and left alone by "Replace my existing deck".
  The flashcards check's new-card order gives it no uncertain class dates.
  All four of these places ask the same test, so a third way of adding a card
  can't be missed in one of them.

**The tutor on Podcasts**

- The tutor is told the episode's name, RFI's transcript (cut to 12,000
  characters), the passage on screen, and whether that passage has been
  answered (`api/chat.js`, "A podcast episode").
- The passages on an episode's page are numbered "Question 1", "Question 2"
  and so on. The tutor is told the number of the passage on screen, and
  every question of the episode with its number and whether it has been
  answered. So "question 2" in the chat means the second question, whichever
  passage is on screen (2026-10-18).
- The tutor doesn't translate or summarise an unanswered passage, even when
  asked, just as it doesn't for an unanswered card. It helps with a word or
  the grammar instead. Once the passage is answered, the tutor may explain it
  in full.
- The hidden flashcard is never sent from Podcasts. A question about another
  passage starts a new conversation. Its key, `pod:<episode id>:<passage
  key>`, works the way a card's row id does.
- Feedback sent from Podcasts names the page it came from
  (`podcasts/episode`).

**The three tables** (`migration_017`, run by the owner on 2026-10-09)

- `podcast_episodes` holds every episode of a podcast anyone follows, kept
  once for everyone. It has the feed's columns, RFI's transcript and stories,
  and the questions, with the prompt and model that wrote them. Only the
  server writes to it, and any signed-in user can read it.
- `podcast_follows` holds which podcasts each user follows, and the link
  each was added from. Each user reads, adds and removes their own rows.
- `podcast_answers` holds every answer to a passage, one row each, as
  `card_reviews` does for cards. A row has the passage's key and French, what
  was typed, the verdict and the feedback. `due_at`, a come-back date, was
  written only before 2026-10-19 and is read by nothing. The server writes
  the rows, each user reads their own, and nobody changes or deletes one.
- **Podcast answers never go into `card_reviews` or `dealt_sets`.** The
  status check, the FSRS fit and Stats read those two tables.
- **Until `migration_017` is run**, the Podcasts pages say "Podcasts need a
  database update first: run migrations/migration_017_podcasts.sql in
  Supabase." Flashcards works the same either way.

**Tests.** The `podcast-feed` and `podcast-marking` suites need no browser.
The `podcasts` suite drives the pages (see *The suites*). All three run on
short made-up French in RFI's page layout (`tests/fixtures/podcasts`). RFI's
text is copyrighted and the repo is public, so no real transcript is
committed. No suite reads RFI or Spotify, or calls Claude.

---

## Spanish

Spanish is the app's second language, beside French. The owner asked for it
on 2026-10-22: "use the spanish lessons we have created in the google drive
to create a spanish module for the dejareview app". It was built on the
`testing` branch first. Since 2026-11-25 everyone who signs in has it, on the
students' app as well as the test app. Its lessons are the 23-lesson Latin
American Spanish course adapted from the LFL METHOD of Laura Caufour, who
teaches the owner. They were written and checked on 2026-10-21. They are kept
in Google Drive under Matt <> Laura Language Lessons / Español / "New Lessons
to Review". Their HTML sources are in `.claude/spanish-lessons/source/` on
the owner's Mac.

**French and Spanish are separate** (owner, 2026-10-22: "the spanish module
and the french modules should be separate"). A round flag in the top-right
corner of every page switches between them. The owner chose this design on
2026-10-22: option 2 of `.claude/mockups/language-switch.html`, "and use the
colombian flag". The flag sits beside the gear on Cards, beside the heading
on Lessons and Stats, and in the corner on Podcasts. Pressing it offers
French and Spanish, each with its flag. The two flags are the French
tricolour and the Colombian flag, drawn in SVG, a format for drawings written
as code (`LanguageFlag` in `FlashcardApp.jsx`). The app opens on the
language last used in this browser (`readCourse` in `src/lib/course.js`), as
Duolingo and Babbel open on the course you were last in. A screen that asked
for French or Spanish every time the app opened was built first. The owner
dropped it the same day: "no i don't like this". Each language starts the
app afresh, because `App.jsx` keys the whole app by course. So nothing of one
language's set, deck or place carries into the other.

The switch at the top of the sidebar has three buttons in both languages:
Flashcards, Exercises and Dialogues. In French the owner also has a fourth
button, Podcasts. Spanish has no Podcasts (owner, 2026-10-22).

- **Who has it**: everyone who signs in, on both apps
  (`testAppModulesOpenTo` in `src/lib/testApp.js`, since 2026-11-25). So
  every signed-in student sees the flag. Podcasts follows a different rule:
  it is the owner's alone (`podcastsOpenTo`).
- **Its own deck, in its own tables** (migration_020): `es_user_cards`,
  `es_card_reviews`, `es_dealt_sets`, `es_user_review_dates`,
  `es_card_progress` and `es_card_alternates`. Each is made with SQL's
  `LIKE` from its French table, so it has the same columns. Everything that
  reads or writes a Spanish deck uses these tables: the study pages, the
  notes sync that reads the caderno (below), the server's daily status run
  and its putting away of repeated cards (see *Logged and checked as French
  is*), and the daily FSRS fit (see *Its own FSRS settings*). So no Spanish
  card reaches a French table. `src/lib/course.js` names each course's
  tables. It also names the key under which the browser keeps each course's
  things ("es:<user id>" for Spanish).
- **Inside the code the Spanish side is the "fr" side**: column names,
  directions (`shownDir === "fr"`) and the code keep that name. Only the text
  a student reads says "Spanish": the direction setting, the answer box, the
  speaker button and the Stats footnote.
- **The study code is the same.** `FlashcardApp` takes a `course`. The deck
  (`useUserDeck`), the older progress tally (`useProgress`), the set kept in
  the browser (`lib/studyPlace.js`), the answers, the streak and the dealt
  sets all use that course's tables and keys. The lessons come from
  `src/data/lessons/byCourse.js`. Both courses' catalogues are built by
  `src/data/lessons/catalogue.js`, so a Spanish lesson works exactly as a
  French one does: the lesson sync, the lessons' ranking, the instruction
  lines, the notes and the switches.
- **Not in Spanish**: the notes upload (pasted or as a file), the
  first-visit tour, Podcasts and the "Include lessons" switch. Spanish class
  notes come in through the caderno link (below).
- **Its own FSRS settings**: FSRS is the scheduling method that decides when
  each card comes back. Spanish has FSRS settings of its own, one row per
  student in `es_fsrs_settings` (migration_041). The owner chose this on
  2026-12-01: "Fit from Spanish only". A student's Spanish row starts as a
  copy of their French settings the first time Spanish is opened. After that,
  the Spanish app asks for its own daily fit with `course: "es"`
  (`src/useFsrsSettings.js`), and the server fits the settings from Spanish
  answers alone (`api/fsrs-fit.js`). Until migration_041 is run, Spanish uses
  the French settings.
- **The caderno**: Laura's Google Doc of the owner's Spanish classes,
  "Caderno español". It is the Spanish counterpart of the French cahier, the
  linked notebook of class notes. On 2026-11-02 the owner asked for the app to
  keep itself up to date from it: "Yes, build it".

  "Link your caderno" in the account menu opens the upload dialog with only
  the Google Doc link (`CahierUpload`'s `caderno`). Once the doc is linked,
  the menu line reads "Caderno ✓". From then on the app reads the doc each
  time Spanish opens, at most once an hour (`useCahierSync(user, "es")`). It
  reads it through `/api/cahier-sync` with `course: "es"`. That route runs the
  French sync on the Spanish tables: the same record of lines already read,
  the same rule of one read at a time, and the same save in one step
  (migration_023, `NOTES_TABLES` in `api/_lib/notesReading.js`). So no
  Spanish line or card reaches anything French.

  What differs from French is in `api/_lib/caderno.js`:

  - A class's date line is "27 de octubre", with no year. The year is this
    year, or last year if this year's date is more than a month ahead.
  - Claude reads the classes with Sonnet. In the first real read, Haiku kept
    Laura's slips "la viaje" and "prefiro".
  - Claude is asked for words and phrases only, as the Spanish flashcards are.
    It makes no card for a conjugation table, a rule, a possessive or gustar
    table, a note on sounds, a masculine-or-feminine choice or a yes-or-no
    answer.
  - Claude corrects Laura's slips: "me bañe" becomes "Me bañé", "30 = trente"
    becomes "treinta", and a struck-out "a el" is dropped.
  - The most natural English comes first. Where "you" could mean any of
    them, the English says (tú), (usted) or (ustedes).
  - A word the student already has gains the class's date. The match uses the
    French matching rule plus a Spanish near search (`spanishLooseKey`,
    `cardIndex(…, { language: "es" })`). For example, "la niña" from a class
    is matched with the lesson's "una niña". Look-alike pairs are put to
    Claude in Spanish (`SAME_CARD_SYSTEM_ES`). Claude's verdicts on these
    pairs aren't kept, because `card_pairs` holds French cards
    (`api/_lib/sameCardQuestion.js`).

  The doc must be shared as "anyone with the link can view", like the cahier.
  Its classes of 8–27 October were put in by hand on 2026-10-27, before the
  link existed. Linking marks the classes already on cards with a fingerprint
  that no text can have. So their lines on a card count as read, and any
  other line is read once. Laura added ten lines to the 27 October class
  afterwards, and those were read this way.

  The first read on the live database (2026-11-07) failed. The save function
  was written for the schema file's `dates` column, which is jsonb, but on the
  live database `dates` is `text[]`. migration_024 fixes this, and a failed
  save shows on the link (`last_error`). French's `save_notes_reading` had
  the same fault. Because of it, the owner's French link saved nothing from
  2026-10-07 until migration_025: seven classes, 7–19 October, went unread.

  Since 2026-11-25 the daily job (`api/cahier-daily.js`, commit 820feff)
  reads every linked caderno first, before the French cahiers. The owner
  asked: "make sure the caderno is updated into the app every day". Vercel
  runs scheduled jobs only on the students' app, so the daily read runs
  there. The caderno is also read whenever Spanish is opened, on either app.
- **The tutor** (owner, 2026-10-26: "tutor needs to be added to spanish
  module"): the tutor is the same chat panel as in French. It opens from
  Tutor in the sidebar, from "Ask the tutor" in the account menu, or from
  under a missed card. Its requests carry `course: "es"` (the `course` prop
  of `ChatPanel`), and `api/chat.js` then answers as a Spanish tutor
  (`SPANISH_PROMPT`). That tutor uses words known across Latin America rather
  than one country's words (owner, 2026-11-16). It uses ustedes and never
  vosotros, and it always writes Spanish with its accents. It proposes only
  word and phrase cards (`vocab`, `expr`) and drops any grammar drill,
  because the grammar is practised on Exercises. A card added from the tutor
  goes into `es_user_cards`. A card the tutor changes goes through
  `/api/admin-update-card` with `course: "es"` and is logged in
  `es_parse_corrections`, as the card editor's changes are. The Spanish
  conversation is kept apart from the French one, under `es:<user id>`
  (`lib/tutorThreads.js`). The tutor is also shown cards related to the
  conversation, and these are matched with Spanish filler words left out
  (`SPANISH_STOP` in `lib/deckContext.js`). On Exercises the tutor is told
  which exercise is on screen (see *Exercises*, "The tutor").
- **Logged and checked as French is** (owner, 2026-10-22: "make sure that the
  evaluation harness, all the saved feedback and changes, etc are logged in
  the spanish module just as they are for the french module"). Spanish has
  two logs of its own (migration_021). The French logs are read every day as
  French, and a Spanish card's id is numbered separately from French ids, so
  the two can't share a log.
  - Claude's verdict on "My answer should be accepted" is kept in
    `es_answer_reviews` (`course: "es"`, passed through `verdictRow`).
    Pressing "Accept anyway" marks the verdict as overridden there. The
    store's `list` reads both logs, and each row says its course. The re-test
    of Claude's marking asks a Spanish verdict again as Spanish
    (`runAnswerTest`). The re-test runs from the students' app's daily job.
  - Feedback sent from Spanish says so: `card_context.course` is "es", and
    the page is "Spanish study". Claude's review of the feedback is told the
    cards are Spanish, in a note in the message; the French system prompt is
    unchanged. Apply, Remove and Revert act on `es_user_cards`
    (`courseOfFeedback`). The owner's feedback list labels the card
    "Spanish".
  - Editing a card (the pencil button) works in Spanish. `api/admin-update-card.js` and
    Remove take `course: "es"` and use `es_user_cards`. The edit is logged in
    `es_parse_corrections`.
  - The server's daily status run checks every student's Spanish deck after
    every French one, with the same fourteen checks on the Spanish tables
    (`checkEveryone(..., { course: "es" })` and `checkAndKeep` in
    `api/_lib/statusDaily.js`; owner, 2026-12-01: "same evaluation
    frameworks"). It puts look-alike Spanish cards to Claude in Spanish and
    keeps the verdicts in `es_card_pairs` (migration_040). Each kept report
    says which deck it is about (`status_reports.course`). Until migration_040
    is run, the daily run checks French as before and skips Spanish.
  - The flashcards check's test-app run (`status-check.mjs --test-app`) also
    checks the Spanish decks of the owner and Laura, the two people who study
    on the test app. It raises each problem as "Test app (Spanish):". It asks
    Claude nothing and reads the verdicts the daily run kept.
  - The admin's View users list (`api/admin-users.js`) counts French and
    Spanish separately for Deck, Studied and Mastered. It leaves out cards
    taken out of study. Last active is the time of the person's latest
    answer, in `card_reviews` or `es_card_reviews`. If any part of the list
    can't be read, the route returns an error instead of short figures.
- **"My answer should be accepted" works in Spanish.** The request says
  `course: "es"`, and Claude is asked about a Spanish learner (the
  `language` of `answerPrompt`). The French question is unchanged, at version
  a691631. An accepted answer goes to `es_card_alternates`. Spanish verdicts
  are not added to `answer_reviews`, which the owner's checks read as French.
- **The voice** is the browser's Spanish voice, Mexican first: es-MX, then
  es-US, then es-419, then any es (`setSpeechLanguage` in `src/audio.js`).
- **Marking**: Spanish answers go through the same matcher as French ones.
  ¿ and ¡ are ignored like other punctuation. Some leading words count as
  articles: they can be left off without penalty, and they are checked for
  gender. Which words count depends on the answer (`articles` in
  `matchAnswer`):
  - For an English answer they are to, the, a and an.
  - For a Spanish word card they are el, la, los, las, un, una, unos and
    unas.
  - For a Spanish phrase or grammar answer there are none, because a leading
    le, la or lo there is a pronoun. A wrong pronoun makes a wrong answer.
  - French answers use both languages' lists together.

  Until 2026-12-21 a slightly shorter answer passed on a phrase card, as in
  French: "Conozco" for "La conozco", and "Hablé por teléfono" for "Le hablé
  por teléfono". A word left out is now Wrong. The lessons
  tested pronouns on exact cards until the grammar cards were taken out on
  2026-10-25. Since then only irregular verb forms, numbers and months are
  held exact (see *Words and phrases only*, below).

  When Spanish is typed on a card or in a lesson's test, auto and carro
  answer for each other, and so do autos and carros
  (`src/lib/spanishSameWords.js`). The "un auto" card's answer is auto, but
  the lessons use carro ("en carro"), and both words are said across Latin
  America. On 2026-11-30 the owner typed "un carro" on that card and had to
  accept it by hand.

  **Accents are checked on Spanish answers only where they change a verb's
  tense.** The owner said on 2026-10-22: "accents must be checked". On
  2026-10-26 the owner said: "the accents shouldn't be a criteria for marking
  something incorrect, unless the word NEEDS the accent (for instance to
  determine the proper tense)". Of the answer "Hoy don Rafael esta de mal
  humor", the owner said: "this should be correct". The code is
  `accentsRight` in `FlashcardApp.jsx`, `accents` in `matchAnswer`, and
  `src/lib/spanishAccents.js`. The answer is first matched with accents set
  aside. Then, if a typed word matches a word of the answer except for an
  accent that counts, the answer is a miss, shown as "✗ The accent changes
  the tense".

  An accent counts only on a verb form that, without it, is spelled like
  another form of the same verb. So "hablo" is not "habló", "llegue" is not
  "llegué", and "hablara" is not "hablará". The 158 such words in the lessons
  and exercises are listed in `src/data/lessons/es/tenseAccents.js`.
  `scripts/tense-accents.mjs` makes that list from Fred Jehle's Spanish verb
  conjugation database (637 verbs, CC BY-NC-SA 3.0), plus 20 regular -ar
  verbs the database lacks. "frío" is left out, because in the lessons it
  means "cold", not "I fry". Every other accent, and the ñ, is forgiven. So
  "esta" for the verb está is right, and so are "estan", "tu" for tú, "como
  estas" and "anos" for años. A word with a typo isn't judged for accents.
  "sólo" and "éste" are right where the answer has "solo" and "este", because
  the Real Academia Española still allows those accents. French is marked
  with accents set aside, as always. "My answer should be accepted" tells
  Claude the same rule.
- **One answer shown** (owner, 2026-10-25: "one version of the correct
  translation is fine"). A card can accept several answers, separated by
  " / ". A Spanish card shows only the first of them, both as the prompt and
  as the answer. For example, "Son profesores" shows "They are teachers",
  not "They are teachers / They're teachers / You are teachers (ustedes)". A
  bracketed note for the whole card, like "(tú)", stays. Marking reads the
  whole card, so every answer is still accepted (`firstAnswer` in
  `src/lib/cardText.js`). An answer typed exactly as one of the card's
  answers is right, even when an earlier answer was a near match. So
  "muchas" is Right, not Almost, on "mucho / mucha / muchos / muchas"
  (feedback #65, owner, 2026-11-18). The matcher (`matchAnswer` in
  `FlashcardApp.jsx`) does the same for French. French cards show the whole
  list.
- **One card for an English word with several French or Spanish words** (owner,
  2026-12-16, feedback #74 and #75: "the spanish cards should also be
  combined when there are two or more spanish words for an english word. just
  as we have done for vice versa"; about French, the same day: "Yes, do it for
  French"). Asked from English, a card takes every word the deck has for the
  English on screen. The answer side lists them: "to show" shows "(1) mostrar"
  and "(2) enseñar", and "to work" shows "(1) travailler" and "(2) bosser".
  - Two cards with the same question, such as "afuera" and "fuera" for
    "outside", are asked it once. The card answered last from English keeps
    the schedule. The other card is still asked the other side up, and nothing
    saved on it changes. In a lesson that has only one of them, that one asks.
  - A note that narrows the meaning still rules the other words out: "to know
    (a fact)" is only "saber", and a "(tú)" card never takes the usted
    sentence. A note that only pointed at one Spanish word, such as "(not
    volver)", isn't shown once both words are right. On a sentence it says
    what is being practised, so it stays.
  - A word from a lesson that is switched off and never answered counts as
    right, but isn't listed.
  - The rules are in `src/lib/sharedEnglish.js`, worked out from the deck each
    time, so a new card from class joins in by itself.
  - A French card shows every wording of its English, so another word is taken
    only when it says all of them, or means nothing else. "Gaspiller" ("to
    waste") isn't taken for "to spoil; to waste", and "finir" ("to finish") is
    taken for "to finish / to end". A looser rule, matching the first wording
    alone, was tried on the owner's deck and accepted wrong words, such as
    "rentrer" for "rendre".
- **Rules for writing a new card's English, each with its own test** (owner,
  2026-12-16: "we need to update the rules for creating cards in both language
  modules so that this is done properly for new card additions by myself and by
  other students", and "we need to create an eval for new rules to make sure
  that they work"). The rules are in `api/_lib/cardRules.js`, worded once, and
  every place where Claude writes a card reads them from there: the French
  notes, the Spanish caderno, the tutor and the words from Podcasts.
  - Words that mean the same get the same English, so the app can join them.
  - A word whose English can mean something else says which meaning it is, as
    in "a number (a quantity)". The note never names the other word.
  - Two truly different meanings are written with " // ", one line each.
  - Each rule has cases in both languages, some of them cards the rule must
    leave alone. `scripts/eval-card-rules.mjs` puts them to the real model, and
    the app's own code decides whether each card works. The server runs the
    class cases itself after any change and once a week, and a rule broken in
    most readings appears in the owner's flashcards check.
  - A new rule goes in that file with its cases, and is pushed only once the
    eval passes.
  - The old instructions passed 28 of 39 cases and the new ones 38 of 39. The
    last, "quitter", passed in 7 readings of 10.
- **No masculine/feminine cards** (owner, 2026-10-25: "don't test simple
  masculine/fem matching it's too easy", then "remove the noun-gender cards
  too"). Every card whose only job was to choose or make the masculine or
  feminine form was taken out, 32 cards in all. They include Lesson 1's
  "nosotros o nosotras" and "ellos o ellas", "rubio → rubia" and "mío → mía".
  They also include the noun-gender cards, such as Lesson 3's "el, la, los o
  las", "un, una, unos o unas", "al o a la", "del o de la" and "cuánta
  gente". Each removed card is listed in its lesson's header and under
  "retired" in `tests/released-lesson-cards.json`. Word cards still give
  each noun with its article.
- **No yes-or-no answer cards** (owner, 2026-10-25: "Yes, take the
  yes-or-no flashcards like "¿Eres estadounidense? → Sí, …" out of the
  Spanish lessons too"). The owner said this after the same kind of exercise
  had left Exercises. Every card whose front is a question and whose answer
  starts with sí or no was taken out, 145 cards in 21 lessons. Their
  sections went with them (answers, yes, no, respuestas, negsi, todaviano and
  the like), whatever else the cards practised, such as pronouns, todavía no
  or nunca. Cards that only start with Sí or No stay, such as "verduras → No
  me gustan ___" and the "no estoy de acuerdo" reactions. Each lesson's
  header says what was taken out, and the cards are under "retired" in
  `tests/released-lesson-cards.json`. The notes on answering yes and no
  stay. After this, 1,629 Spanish cards were left.
- **Words and phrases only** (owner, 2026-10-25: "i think the flashcards
  module for the spanish section should be all words and phrases, no
  grammar… i have the exercises for those"). Every grammar card left the
  Spanish lessons, 937 cards in all, together with their sections, their
  order and their instruction lines. The grammar is practised on the
  Exercises page instead.

  100 of those cards were grammar only in form, so they stay as word and
  phrase cards, asked both ways round. They are the numbers ("seis" = "six /
  6"), the dates, the time, prices, first to tenth in the sheets' sentences,
  and the 8 sentences to translate in Lessons 7.3 and 16. Those 8 sentences
  keep their fronts, and so keep their rows in the deck. The lesson sync
  turns such a row from grammar into a phrase (`recat` in
  `reconcileLessons`). It only ever changes grammar (G) into a word (V) or a
  phrase (E).

  Exercises bring nothing back for review (owner: "i do them once and move
  on, maybe twice"). So without cards, the irregular forms in the verb tables
  would never have been repeated. Each irregular form that no word or phrase
  card had got a short phrase in its lesson's "verbforms" section, 119
  phrases in all. Each phrase also uses one or two of that lesson's words that
  no phrase used yet. For example: "Ayer puse la computadora en la sala" =
  "Yesterday I put the computer in the living room". Helper agents wrote the
  phrases from a worksheet, and independent readers checked them.

  **Irregular verb forms, numbers and months are marked exactly** on a
  Spanish card. Before this rule, the tolerance for phrase cards let these
  wrong answers pass:
  - "Ayer poní la computadora en la sala" for "Ayer puse…";
  - "vi la tele" for "veía la tele";
  - "Soy aquí" for "Estoy aquí";
  - "setenta" for sesenta, and "julio" for junio;
  - in typed English, "July 30th" for "June 30th" and "It's 8:45" for 8:15.

  As grammar cards, the numbers, dates and times had been marked exactly.
  `src/data/lessons/es/irregularForms.js` holds 180 verb words. They are
  every answer the drills accepted that the regular endings of its
  infinitive don't produce, with accents counted. So estar's "está" is one of
  them. `src/data/lessons/es/exactWords.js` adds more words. For typed
  Spanish it adds the numbers, first to tenth, the months, and four verbs
  that sentences to translate depend on (llovía, estaba, tenía, pude). For
  typed English it adds the English numbers (each also as its figure), the
  ordinals, the months and the subject pronouns I, you, he, she, we and
  they. So "he danced" is wrong for "I danced", the English of "Bailé"
  (owner, 2026-11-18: "he danced and i danced are different persons").
  Contractions such as "I'm" and "he's" aren't held exact. Any word with a
  figure in it counts too. A number typed without its hyphen counts as the
  same words, so "forty five" is right for forty-five, but "forty four" is
  still wrong.
  `exactWordsTyped` (`exactWords` in `matchAnswer`) fails an answer that is
  missing one of these words. When only an accent that changes the tense is
  wrong, it calls the miss a wrong accent. Other accents on these words are
  forgiven, so "pusé" for puse and "se" for sé are right. A slip anywhere
  else in the answer is still Almost. French marking is unchanged.

  In a student's deck, the grammar cards never answered are deleted, 200 at a
  time. The answered ones are put away with their answers; there were 14 on
  the owner's deck. The 8 sentences to translate take the lesson's English
  with their new category, because that English shows as a prompt ("(with
  querer)"). After this, 911 Spanish cards were left: 510 words and 401
  phrases.
- **Drills**: no Spanish lesson has had a drill since 2026-10-25, but the
  code still reads them. A drill reads "tener (presente) → yo", and its
  answer is the bare form, "tengo". "yo tengo" is accepted too, and so are
  "él fue" and "ella fue" for an él/ella drill. The instruction line says
  "Present tense, yo form" (`src/lib/cardInstruction.js`). A participio drill's
  line reads "Past participle", as a French participle drill's does, and a
  gerundio drill's line reads "Gerund (-ando / -iendo form)". The Spanish tenses
  it knows are presente, pretérito, imperfecto, pretérito perfecto,
  condicional, imperativo, imperativo negativo, ir a and estar + gerundio,
  plus gerundio and participio. A French tense name on a Spanish person is
  not read as a drill.
- **The lessons** are the files `src/data/lessons/es/*.js`: one file per
  lesson, and one per part of Lessons 7 and 12. Their ids run from
  `leccion1` to `leccion23`, with `leccion7-1` and so on for the parts. They
  were built with the building-lessons skill, as Laura's French lessons were,
  and each has `source: "Adapted from the LFL METHOD by Laura Caufour"`.
  Lesson 8 includes its annex on telling the time and the date.
  `node scripts/es-lessons-index.mjs` writes `es/index.js`, in course order.
  Lessons 1–6 are the ones the owner has covered with Laura, and they are on
  Cards without the student choosing them (`ON_BY_DEFAULT`). A student's
  Spanish choices are kept beside the French ones in
  `user_metadata.lessons_in_cards`, because Spanish and French lesson ids
  never clash.
- **How the lessons are grouped**: in the course's four stages, the same way
  on Flashcards and on Exercises. The owner asked for this on 2026-11-07:
  "make sure lessons are grouped the same way". It replaced the single
  "Basic Lessons" heading of 2026-10-22. `es/stages.js` names the stages
  once, and both sides build from it:
  - "Lessons 1–6 · The present";
  - "Lessons 7–11 · People and the past";
  - "Lessons 12–18 · Reflexives to commands";
  - "Lessons 19–23 · Food, travel and more".

  In the sidebar one stage is open at a time. The open stage is the one
  holding the lesson you're on, until you open another. A closed stage still
  shows the lesson you're in. A lesson with more than one part is one row
  that opens to show its parts. Lessons 7 and 12 have parts, and so does
  Lesson 8 on Exercises, which has a separate sheet for the time and the
  date. On the Lessons page, the All exercises page and Progress by Lesson,
  the stages are headings that fold one by one. Grouping only changes how
  lessons are listed. The order in which cards come up is set by `lessons`
  and `meetingOrder`.
- **Released cards**: `scripts/release-lesson-cards.mjs` and the `logic`
  test suite cover the Spanish lessons too. `logic` fails if two Spanish
  lessons share a card front, because `es_user_cards` allows only one card
  per front for each user.
- **Before migration_020 is run** the Spanish deck can't load. The app then
  says "Spanish needs one update to the database before it can open: run
  migration_020_spanish.sql in Supabase, then reload", and offers "Back to
  French".

### Exercises

This section describes the Spanish Exercises. French has Exercises too, built
the same way from Laura's French sheets (see *French Exercises and
Dialogues*, below).

The owner asked for Exercises on 2026-10-24: "create a new module only in the
spanish module for quizzing me on the exercises you put together for each
lesson". The switch at the top of the sidebar has an **Exercises** button
beside **Flashcards**. On Exercises, the sidebar shows All exercises, with
every lesson beneath it, grouped in the course's four stages. Clicking All
exercises, or the arrow beside it, folds the lessons away and brings them
back. The lesson you're in stays visible when the list is folded. The owner
asked for this on 2026-10-25: "need to be able to remove the subheadings
(lessons)". On 2026-10-26 the owner asked for a click on All exercises to
fold the list, as well as a click on the arrow. A click on All exercises
also opens the All exercises page, so from inside a lesson one click goes
there and folds the list. The minimized sidebar shows no lessons, so there
the click only opens the page. The list stays folded in this browser
(`es-exercises-folded:<user id>`). The app reopens on the Exercises page you
were last on, which is kept in this browser (`es-exercises-place:<user id>`).

- **What is in it**: every written exercise of the 27 EJERCICIOS (exercise)
  sheets, item by item, in `src/data/exercises/es/<id>.js`. The 27 sheets are
  one for each of the 26 lessons and one for Lesson 8's annex on the time
  and the date. Together they hold about 3,300 items.

  The sheets have no answer key, so one was written for the app, marked as a
  Mexican Spanish teacher would mark it. An independent reader checked it, as
  the lessons were checked. The oral exercises (dictation, answering aloud)
  are left out, because their recordings don't exist. An exercise that works
  on the sentences of another exercise shows the sentence in each item. A
  sheet's worked first line becomes the exercise's example. A writing task
  with no items on the sheet became one or more free-writing items.

  Some exercises are left out at the owner's word. On 2026-10-25, in feedback
  #53–#56, the owner said: "get rid of these types of exercises throughout
  lessons". That took out every exercise with no set answer for the key to
  check: 52 exercises in 22 lessons (482 items), listed in `LEFT_OUT` in
  `src/data/exercises/es/index.js`. These exercises asked for sentences of
  your own, answers about yourself, the question that goes with a given
  answer, or answers to questions about the text. Then, of Lesson 7.2's
  "Responder a las preguntas de forma afirmativa", the owner said: "remove
  this type of lesson". That took out every exercise that answers a question
  with yes or no in a full sentence: 39 more exercises in 20 lessons (581
  items), including the ones on pronouns, todavía no and nunca. The exercise
  files keep these exercises as the sheets have them. Lesson 16's
  translation of its text stays.

  These cuts took the present tense of ver and venir out of Exercises
  altogether. Lesson 10's sheet asks for it only in sentences of your own and
  in answers with no. The cuts also took nearly all of the present of hacer
  out of Lesson 9's exercises. On 2026-11-02 the owner asked: "why are the
  lessons 9 and 10 exercises not asking me about the present tense for verbs
  like venir and ver", and then said yes to a fill-in exercise. So Lessons 9
  and 10 open with an exercise of the app's own that is on no sheet. It asks
  for the present tense in gaps, with the verb in brackets. Lesson 9's
  exercise (number 13) asks every form of hacer, plus salgo, pongo and
  traigo, the lesson's other verbs ending in -go. Lesson 10's exercise
  (number 14) asks every form of ver and venir. The same check found the same
  gap in Lessons 11 and 13, and on 2026-11-07 the owner said yes to the same
  fix there. Lesson 11's exercise (number 17) asks every form of decir, deber
  and dar. Lesson 13's exercise (number 13) asks every form of poner. Each
  of these exercises is numbered after its sheet's last exercise, so its
  answers are kept apart from the sheet's. After these cuts and additions,
  Exercises has 149 exercises with 2,481 items.

  The page numbers each lesson's exercises 1, 2, 3… in the order they appear
  (owner, 2026-10-25: "renumber the exercises properly"). Each answer is
  still kept under `n`, the exercise's number on the sheet. An instruction
  that points at another exercise gives that exercise's number on the page.
- **Four kinds of item** (`src/lib/exerciseMarking.js`):
  - gaps typed into the sentence (`gaps`, with one list of right answers for
    each blank);
  - one answer (`answer`, with other accepted answers in `also`);
  - free writing (`open`, with an example answer, and `long` for a
    paragraph);
  - true or false (`truth`): Verdadero or Falso, then a sentence that
    confirms or corrects the statement.
- **Marking**: the answer key marks first, on the page and again on the
  server, at no cost. Capitals, punctuation, ¿ and ¡ don't count. One comma
  counts: the comma after a "No" that starts a sentence. So "No, tengo
  tiempo" ("No, I have time") is not "No tengo tiempo", for the key and in
  what Claude is told when it marks an answer or looks at it again. "pm" and
  "p.m." in any spelling are the same word, and so are "am" and "a.m.". A
  dash alone in a blank counts as "nada". Accents
  don't count either, except those that change a verb's tense, as on the
  cards. So "Hoy don Rafael esta de mal humor" is right, and "sólo" and
  "éste" are right, as on the cards.

  The verdicts are Right, Almost and Wrong. Almost means right except for
  slips, however many there are. A slip is a word that isn't a verb and is
  off by one letter ("quando" for "cuando"), or one word written as two or
  two as one ("por que" for "porque").

  An article or demonstrative of the wrong gender, number or distance is
  Wrong (owner, 2026-11-28). A demonstrative is a word for "this" or
  "that". Este is for something near the speaker, ese for something near
  the person spoken to, and aquel for something far away. So "la
  despertador", "la mapa", "las problemas" and "este días" are Wrong. So is
  "estos" where the answer is "esos" and the item says the thing is near the
  person spoken to ("cerca de ti"). Of "la mapa, una mapa", the owner said:
  "it's masculine and i said feminine. that's always wrong across the board
  for all answers". Of "estos" for "esos", the owner said: "a single
  mispelling in these contexts means a completely wrong error".

  The key leaves three cases to Claude. The first is a word that is off only
  by a final s, such as "nuevo" for "nuevos", because Claude can tell a slip
  from a word that doesn't agree. The second is an article that differs only
  in gender before a noun that can be either gender, such as "una turista"
  for "un turista". The third is an ending that may be just as right, such
  as "cansada" for "cansado".

  A verb in the wrong form is Wrong, even when it is only one letter off. On
  2026-11-15, of "pones" typed for "pone" with usted, the owner said: "you
  have to be able to discern a misspelling from an inaccurate verb form".
  The rule was agreed on 2026-11-16. It reversed the decision of 2026-11-07
  that "se vistan" was Almost. The key marks two kinds of verb mistake as
  Wrong: another real form of the verb ("pones", "trabajo" for trabajé, "se
  vistan" for se visten), and an accent that changes the tense ("llegue" for
  llegué). The key knows every form of the answers' verbs from
  `src/data/lessons/es/verbForms.js`. `scripts/verb-forms.mjs` makes that
  file from Fred Jehle's verb database, leaving out vosotros. A verb that is
  one letter off and makes no real form goes to Claude. Claude tells a typo
  ("caminaro", Almost) from a made-up form ("fuemos", "tuvio", Wrong).

  Where an item's English says "you" without saying which you, the tú and
  usted forms are both right (owner, 2026-11-26: "accept tú where the
  English doesn't say"). An item says which you with a note in brackets,
  such as (tú), (usted), (formal) or (informal). Without such a note, the key
  doesn't mark the tú form Wrong where its answer has the usted form, such
  as "quieres" for "quiere", or the other way round. Nor does it mark the tú
  form Wrong where its answer has the ustedes form, such as "tienes" for
  "tienen" (2026-12-01). Claude judges these answers and accepts one that
  keeps to one form. The ustedes form typed where the answer has the tú or
  usted form stays Wrong. This rule is for Spanish only.

  An answer kept under an earlier rule shows the verdict the key gives it
  today (`markedNow`). The kept row itself is unchanged. So an Almost for
  another form of a verb shows as Wrong, and an answer that Claude must
  judge keeps its verdict. Claude, Claude's review of disputed answers and
  the tutor are all told the same rule. On Stats (see *Spanish lessons on
  Stats*), an Almost counts as right, and the page says how many Almosts
  there were (owner, 2026-11-16).

  Since 2026-12-21 the rules are the shared ones (see *How a typed answer is
  marked*). The lists of near words hold every real word, not only the
  course's, so the key no longer calls another word a slip. Claude names the rule it used, and
  the rule is kept with the answer (`rule`, migration_042). Claude's verdict
  on the same item and answer is used again. A student without a Claude
  account gets Almost where only Claude could tell.

  A true-or-false answer pressed the wrong way is Wrong. Claude marks
  anything else, free writing included. It gives Right, Almost or Wrong, a
  sentence saying why, and the answer corrected. So a right answer the key
  doesn't list is still marked right. The server marks the sheet's own item,
  never what the page sends. When an exercise is about the lesson's text,
  Claude is given that text (`texts.js`, made from the lesson sheets by
  `scripts/es-exercise-texts.mjs`).
- **The page**: Enter checks an answer and puts the cursor in the next item,
  so a whole sheet can be done without the mouse. In a sentence with blanks,
  Enter in a filled blank moves the cursor to the next empty blank, or else
  to the first empty blank before it, and checks the item once every blank
  is filled. That sentence's Check sits on the sentence's row, greyed until
  every blank is filled, with Hint right under it. Claude's verdict arrives
  while you type the next answer. If an answer the key marked couldn't be
  saved, the item says "This answer was marked but not saved, so it won't be
  here next time.", followed by the reason. "Lesson notes" above a lesson's
  exercises opens the lesson's notes beside them, in the same panel that
  Flashcards opens beside the cards. There is no "Lesson text" button (owner,
  2026-11-03: "remove lesson text from exercises"). The tutor and Claude's
  marking still get the text when an exercise is about it. An answered item
  stays answered. It had
  a "Try again" button until the owner had it taken off (2026-11-02: "get rid
  of try again, it's not useful"). "Start this exercise again" adds new
  answers and hides the old ones from the page. It removes nothing.

  A marked answer has a coloured mark before it (`VerdictMark`) for Right,
  Almost or Wrong. Under a miss only, the answer corrected shows in italics.
  It is Claude's correction where Claude made one, and otherwise the key's
  answer. Until 2026-11-07 this line was a "Correct:" line. Claude's
  sentence saying why is kept with the answer. It shows as a "Why:" line
  under the verdict only when "Why?" beside the verdict is pressed (owner,
  2026-10-26: "there should also be a "why was my answer wrong" option").
  For a miss the key marked, the key says why (`keyReason`). It names the
  words whose accent changes the tense, as the key writes them: "Right but
  for the accent, which changes the tense: "llegué", not "llegue".". For a
  true-or-false miss it says: "The statement is false, so the answer is
  Falso." Every reason the key gives says what is wrong, why, and the right
  word, as in ""la" is feminine, but "mapa" is masculine, so it's "el"."
  (owner, 2026-11-28). Claude's notes and its replies to disputes are told
  to do the same. Nothing new is kept for the key's reason.
- **Hint** (owner, 2026-10-26: "exercises should have a hint option"): an
  item not yet answered has "Hint" under its answer box, at the box's left
  edge (owner, 2026-11-02: "what about Hint bottom left aligned to your
  answer type space"). Pressing it shows the key's first answer as a
  pattern, on the same line as Hint. Each word shows its first
  letter and a _ for every other letter, so prefiero shows as "p_______".
  Two blanks are numbered, as in "1. m_   2. n___". Punctuation, ¿ and ¡
  show as they are. "Show more" then adds one letter to every word. When the
  whole answer shows, the "Show more" link goes away. The cursor stays in
  the box throughout. A hint doesn't change the marking. How far the hint
  went is kept with the answer (`es_exercise_answers.hints`, migration_026).
  The hint goes from the box once the item is answered (`hintText`,
  `hintLevels`). If Claude couldn't mark a typed answer, or you left the
  lesson with an answer typed, the answer comes back with the same hint.
- **The tutor** (2026-10-26): on a lesson's page the tutor is told which
  exercise is being worked on, as Podcasts tells it which episode is open.
  That exercise is the one whose item has the cursor. If no item has the
  cursor, it is the exercise answered last, and otherwise the first one. The
  tutor gets every item, numbered as on the page, with the key's answer,
  what was typed and how it was marked. It is told which item has the cursor
  and which was answered last. It also gets the lesson's text when the
  exercise is about the text (true or false, translating the text). The
  code is `tutorExercise` in `ExercisesPage.jsx`,
  `exerciseContext` in `lib/deckContext.js` and `exerciseLines` in
  `api/chat.js`. An item not yet answered follows the same rule as a card
  not yet answered: the tutor doesn't give the answer away, and helps the
  student toward it instead. The panel's header names the exercise and the
  item, as in "Ejercicio 1, 2: Mis papás ___ cerca de Nueva York. (vivir)".
  Its first suggested questions are "What did I get wrong in number 1?",
  "Give me a hint for number 2 without the answer" and "Explain the rule this
  exercise practises". Tutor in the sidebar opens the panel on the exercise.
- **Disputing a mark**: a missed answer has "Why?" and "My answer should be
  accepted" (`useAnswerDispute.js`). The owner asked on 2026-11-07 for "the
  same button as we have for the flashcards". It replaced an "Ask the tutor"
  button, which is gone and should not be put back. An accepted answer shows
  as Right, counts as right, and is right from then on
  (`es_exercise_disputes`, migration_027). If Claude accepts the answer but
  the acceptance can't be saved, the answer shows as Right on that page with
  "Accepted for now, but it couldn't be kept. Try again later." Before
  migration_027 is run, the line reads "Accepted for now, but not kept: the
  database needs one update (migration_027)." The page keeps that line with
  the answer, so it still shows when the lesson is opened again.
- **Kept**: every answer is kept in `es_exercise_answers` (migration_022).
  A row holds the item, its prompt as shown, what was typed, how far the
  hint went (migration_026), the verdict, who marked it, and Claude's note
  and correction. Answers accepted with "My answer should be accepted" are
  kept in `es_exercise_disputes`. The server writes these rows, and a
  student can read only their own. Until migration_022 is run, the page
  still marks answers and says they aren't being kept.
- **Fresh each day** (owner, 2026-10-27: "reset all exercise answers at the
  end of a day"): the page shows only answers given today. Today is the
  app's study day, which starts at 4am (`shownAnswer`). Older answers stay
  in `es_exercise_answers`. Every item, every count and the tutor's view of
  the page start empty the next day.
- **Who has it**: the same people as Spanish, which is everyone who signs
  in. The server refuses anyone else with a 403 error. Claude is paid for as
  everywhere else. The owner's account pays for the owner, and for Laura on
  the test app. Anyone else uses their own key.

### French Exercises and Dialogues (2026-11-25)

The owner asked on 2026-11-25: "extend the spanish dialogue and exercises
modules to french". The French sidebar's switch has **Flashcards**,
**Exercises** and **Dialogues**, and the owner also has Podcasts there. French
uses the same two pages as Spanish. Each page takes its course's content
from a `pack` (`src/data/exercises/es/packs.js`,
`src/data/exercises/fr/packs.js`). A small page for each course loads the
pack (`ExercisesPageEs`, `ExercisesPageFr`, `DialoguesPageEs` and
`DialoguesPageFr`), so each course downloads only its own sheets. The answer
key's marking is built by one function for both courses (`makeMarking` in
`src/lib/exerciseMarking.js`). The Spanish rules are in the same file, and
the French rules are in `src/lib/frenchMarking.js`. The server
(`api/_lib/exercises.js`) marks a request with `course: "fr"` against the
French sheets, with French instructions for Claude (`FR_MARK_SYSTEM`,
`FR_REVIEW_SYSTEM`). It keeps French answers in `exercise_answers` and
`exercise_disputes`, the tables made by migration_036, which the owner runs
in Supabase. A request with no course is Spanish.

**Content**: Laura's own French sheets, 39 of them, in
`src/data/exercises/fr`, one file per sheet. Each file's header says what is
left out and where the answer key comes from. The sheets hold 165 exercises
with 3,259 items. Dialogues has 22 lesson texts with Laura's English
(`dialogueTexts.js`). `scripts/fr-dialogues.mjs` makes that file from the
texts in `.claude/french-exercises/dialogues`. Helper agents wrote the
exercise files from Laura's Drive and from the copies in
`.claude/lessons-*-draft/sources`. The owner's Spanish rulings apply to
French too. So nothing asks for a sentence of your own, an answer about
yourself, the question that goes with an answer, a yes or no in a full
sentence, dictation or an oral exercise. Laura has no answer key for Leçons
8, 12–14 and 18, for Leçon 15's second sheet, or for her topic lessons.
There, the answers were written for the app and checked by four independent
readers, who made 14 changes in about 1,200 items. Laura has no sheet for
"Adjectif ou adverbe ?", so that lesson has no exercises.

**French marking**: the key knows French verb forms from the Lefff, a
French word list (npm `french-verbs-lefff` 3.4.0, licensed LGPL-LR).
`scripts/fr-verb-forms.mjs` makes `src/data/exercises/fr/verbForms.js` from
it; rerun the script when the sheets change. Another form of the verb is
Wrong, even one letter off. A typo in another word is Almost. An accent
counts only where it makes another form of the same verb, as "parle" does
for "parlé". An article or determiner of the wrong gender or number is
Wrong, as in "le maison" or "ces livre", by the owner's Spanish ruling of
2026-11-28. A determiner is a short word before a noun, such as ce, cette,
mon or ma. Claude judges a participle that agrees with its subject or
object, such as "allée" for "allé", and an ending that says who is meant,
such as "contente" for "content". Claude also judges a word that is off
only by a final s, such as "petit" for "petits".

**Tests**: `tests/suites/fr-exercises.mjs` (no browser) and `fr-pages.mjs`.
The test runner's ports can be set (`MOCK_PORT`, `APP_PORT`), so two
checkouts can run it at once. `CHROME_PATH` names Chrome's location on a
Mac.

### Dialogues

This section describes the Spanish Dialogues. French has Dialogues too, made
from Laura's French lesson texts (see *French Exercises and Dialogues*,
above).

Laura gave advice in class on 2026-11-06, as the owner reported it; that
class wasn't recorded. Her advice was to go over each lesson's text several
times, and she said a good way is to read the English and translate it back
into Spanish. The owner asked on 2026-11-07: "it's a third module. each
dialogue from each lesson. let's do typing to start." So the sidebar's
switch has a third button, **Dialogues**, after **Flashcards** and
**Exercises**. On Dialogues the sidebar looks the same as on Exercises, with
its own lessons and its own saved place. Folding the lessons on one folds
them on the other.

- **The texts**: each of the 26 lessons and lesson parts has a text, and
  Lesson 8's annex shares Lesson 8's text. Lesson 15's sheet has no
  dialogue, so its text is
  a 20-line dialogue that Claude wrote and the owner approved on 2026-11-26.
  It shows on Dialogues and is the lesson's text for the tutor. The texts
  hold 612 sentences, 13–42 sentences per text. `scripts/es-dialogues.mjs` writes
  `src/data/exercises/es/dialogueTexts.js` from the course's HTML sources.
  It pairs each line of a text with the same line of the sheet's Traducción
  (translation) page, after cutting both into sentences the same way. The
  script stops if a line doesn't pair. A one-word sentence ("¡Claro!") goes
  with the sentence beside it. An independent reader checked all 570 pairs
  there were on 2026-11-07, before Lesson 15 had a text, and found no
  problems. `dialogues.js` gives each text the
  shape of a sheet with one exercise. So the key, Claude's marking and the
  hints work on a text unchanged.
- **A filler joined to the next sentence.** Lesson 4 asks "Ah, okay. Where do
  your parents live?" as one line (owner, 2026-12-12: "this part of the
  dialogue shouldn't be its own line"). `JOINED` in `dialogues.js` names it.
  "Ah, okay." keeps its place but is asked nowhere, so no other sentence's
  answers move, and the key also takes the question without it. Lessons 5, 19
  and 23 join their "Ah, okay." or "Oh, OK." the same way.
- **"Okay".** Where the English opens with "okay", the key takes "ok", "okay",
  "okey", "bueno" and "está bien" alike, with or without "ah" (owner,
  2026-12-12: "the two should be interchangeable"). `okayAnswers` in
  `dialogues.js` adds them.
- **Answers are kept under a sentence's place in the text.** So a sentence
  added or taken out would move the answers of every sentence after it.
  `tests/suites/es-dialogues.mjs` fixes each text's sentence count, so this
  can't happen by accident.
- **The page** shows the English one sentence at a time, with the name of
  the person who says it. Enter marks the answer and makes the next sentence
  ready, even while Claude's mark is still on its way. Any correct Spanish is
  Right. The text's own wording always shows: the coloured mark comes before
  the answer, and under a miss only, the text's sentence shows in italics.
  Hint, Why? and "My answer should be accepted" work as on Exercises. "Read
  it" shows the Spanish and the English side by side. Lesson notes opens as
  on Exercises.
- **A round** asks every sentence, then asks once more each sentence that
  was Wrong, under the heading "The sentences you missed, once more". An
  Almost counts as right and doesn't come back. The round is worked out from
  the answers alone (`src/lib/dialogueRounds.js`). So every device shows the
  same round, and nothing else needs to be kept. A round ends with the answer
  that leaves nothing more to ask, and the next answer starts the next round.
  A round finished today stays on screen until Go again is pressed. Each
  morning from 4am, every text starts again from its first sentence, as
  every exercise does. A round not finished is dropped, but its answers stay
  kept.
- **The app never asks for a dialogue to be done again** (owner, 2026-11-07:
  "the app shouldn't ask me to do a dialogue again"). A review schedule for
  dialogues was built and taken out the same day. Going back to a text is
  the student's choice. Each text's row says how many times it has been gone
  through, when it was last done, and how many sentences were right the
  first time: "Gone through twice · last on Nov 7, 21 of 22 sentences
  right".
- **Kept**: answers are kept in `es_exercise_answers` under keys of their
  own, such as "dialogo-leccion1/1/5". So Dialogues needed no migration.
  Exercises and Dialogues each read only their own rows (`loadAnswers`).
- **The tutor** is told the text as an exercise with no number. It gets
  every sentence, its Spanish, and how it was last answered in this round.
  It doesn't give away a sentence not yet answered.
- **Not built**: saying the Spanish aloud. Typing came first (owner,
  2026-11-07: "let's do typing to start").

---

## The status check and the simulations

The status check answers three questions the owner asked on 2026-09-27. Are
cards shown the way FSRS says? Are they shown the way the app's rules say?
Are they shown in the best way, meaning the most remembered for the time
spent? The record of answers settles the first two. For the third, the
record can only compare FSRS's predictions with the results, and the rest
needs the simulations. The checks are one file of pure functions,
`src/lib/statusChecks.js`. The server's daily run, the terminal script and
the simulations all use it. The checks judge answers from `CHECKS_START`
(2026-09-27) on. Each day runs from 4am to 4am in the student's time zone.
Earlier answers followed older rules, so they are read only as history.

**Where the checks run.** The app itself shows no Status line, window or
alert, for the admin or anyone else (the `statusline` suite tests this). The
checks run on the server every morning, on every student's French and
Spanish decks (see *Since 2026-10-06* below). They also run from the
terminal.

**In the terminal.** `node scripts/status-check.mjs` runs the same checks on
a live record. It only reads, using the service key in `.env.local`. It
checks the admin's record (`ADMIN_EMAIL`, or `VITE_ADMIN_EMAIL` when that is
empty) unless it is given `--email`. `--from YYYY-MM-DD` starts from an
earlier day. `--tz` sets the time zone for answers saved without one. `--all`
lists every detail. `--everyone` runs the checks on every student; with
`--record` it is the flashcards check that runs on the owner's Mac each
morning. Claude Code's auto mode stops Claude from running the script,
because it reads the live database, unless `.claude/settings.local.json`
allows `Bash(node scripts/status-check.mjs *)`. The owner's Mac has had that
rule since 2026-09-28 (owner, 2026-09-28). The file is local and not
committed. The owner's `.env.local` leaves `ADMIN_EMAIL` and
`VITE_ADMIN_EMAIL` blank, so on that Mac the script needs `--email` with the
owner's address.

**What the app records for the checks.** `migration_013`, run by the owner
on 2026-09-28, added two records. First, each counted answer in
`card_reviews` also saves the settings it was scheduled with (`target`,
`weights`, `time_zone`, `reps_before`, `lapses_before`). So the answer's
scheduling can be worked out again exactly, even on a day the settings
changed. Second, `dealt_sets` keeps every set the app deals, for every
student. For each card it keeps the card's way round, why it was dealt and
what the app believed about it (`recordDeal`, `src/lib/dealLog.js`).
Neither record can hold up or lose an answer.

### The fourteen checks

Checks 1–3 test that the app follows FSRS:

1. Every answer was scheduled the way FSRS says. The check works each answer
   out again with ts-fsrs, the FSRS code library. The memory estimates must
   match to four figures, and the gap before the next review must fall
   within its random spread. Answers saved before `migration_013` count only
   if the settings haven't changed since.
2. FSRS counted the right answers. For each way round, it counted the day's
   first answer. From 2026-10-15 it also counted a later answer, but only
   after a counted miss that day. Before then, only the day's first answer
   counted.
3. Every card's schedule is the result of its last answer. Its memory
   estimates may instead be the ones `api/fsrs-fit.js` worked out again after
   a settings change. When most of the deck goes back to new at once, that is
   the student's Reset all progress, and the check doesn't count it as a
   failure.

Checks 4–9 test that the app follows its own rules:

4. Nothing was asked, or dealt as due, before it was due.
5. Due cards came before new ones: missed cards first, then the most
   overdue. From 2026-12-31 (`RECENT_PLACES_FROM`), each block on the test app
   also kept its places for recent cards, and the two groups are judged apart.
   Move that date when the places reach the students' app.
6. New cards came in the agreed order (see *How a session is built*). The
   check writes the ordering rules out again itself instead of borrowing
   them from `orderNewCards`.
7. A new word was introduced one way round at a time.
8. A word was asked only one way round each day (added 2026-10-14). From
   2026-10-15 no word is answered both ways round on one study day, and no
   set deals it both ways.
9. Every card asked came from a set, and none came straight back.

Checks 10–12 test how well the scheduling works:

10. FSRS's predictions match your results, over 30 days. The predictions are
    grouped in bands by how likely they said a right answer was. A band
    fails when it is 10 percentage points off, once it has 100 answers. All
    predictions together fail when they are 5 percentage points off, once
    there are 300 answers. Under 300 answers the check waits.
11. A new word's first gap suits how you remember (added 2026-10-14). A
    word's second answer is judged on its own, with the student's current
    settings. The answers are split into two halves, by whether the word's
    first answer was right or wrong. Each half fails when it is 10
    percentage points off, once it holds 100 words. On the owner's record the
    two halves were wrong in opposite directions. In check 10 they cancelled
    out, so check 10 passed.
12. Your own settings were tried when due (added 2026-10-14). The app first
    fits each student's own settings at 350 answers. It fits them again once
    there are 50 more answers and 7 days have passed (`api/fsrs-fit.js`). If a
    fit was due when the student last studied, one must have happened that
    day.

When check 10 or 11 fails, only its failing groups are problems. The groups
that pass, or are too small to judge, show beneath them as notes. The
flashcards check raises each failing group under its check and the group's
name, which stays the same from day to day (`failingGroups` in
`src/lib/statusChecks.js`, 2026-11-13). So a group that keeps failing is
reported as raised before, not as a new problem each morning.

Checks 13 and 14 test the deck itself. They were added on 2026-10-06, after
the owner said "there should be NO duplicates from reuploading an updated
cahier" and "make sure the evaluation harness is catching this properly".

13. No card is in your deck twice. The check fails on two cards in study,
    lesson cards included, that are one card. Two cards are one card when
    the exact rule says so, or when Claude judged them the same card. The
    exact rule is the one every part of the app that makes cards uses
    (`src/lib/sameCard.js`). Claude's verdicts are kept in `card_pairs`, or
    in `es_card_pairs` for a Spanish deck. A verdict counts only while both
    cards still read as they did when Claude judged them, and the latest
    verdict on a pair wins. Look-alike pairs are found by the near search,
    the same search a new card goes through. On a Spanish deck, that search
    adds the Spanish near search (`cardIndex(…, { language: "es" })`), so
    "el cuarto" and "un cuarto" are a look-alike pair. When Claude hasn't judged some
    look-alike pairs yet, the check waits and says how many there are. Before
    migration_016, the check can't read Claude's verdicts, so it waits then
    too. A pair that the exact rule joins still fails before migration_016.
14. Nothing you deleted or corrected came back. The check fails in two
    cases. In the first, a card in study matches, by the exact rule, a card
    the student removed (`archived_reason` 'removed') or the owner deleted
    (`parse_corrections`), and the card in study was made after the other
    was taken out. In the second, a card in study has the form a card had
    before the owner corrected it. When the rule can't tell the old and new
    forms apart, the check compares the exact French, as with "Je parle
    jamais de Pierre." and its full stop. Otherwise it uses the rule, as with
    "une propositiond". Corrected English that is back on the card also
    fails. A card made before the removal or the correction hasn't come back.
    Examples are the card a duplicate was deleted beside, and the corrected
    card itself. A form that a later correction put back isn't watched. Each
    student is judged on their own removals and corrections. Before
    migration_016 the removals can't be known, so when nothing else has come
    back the check waits.

Checks 13 and 14 import the code that the card-making parts of the app use.
So "the same card" means the same thing to the checks as to the upload and
the sync. The checks were run on the copy of the live tables taken before
the 2026-10-06 clean-up. Check 14 named exactly the three cards that the
clean-up put right: "Naza", the registers card and "Je parle jamais de
Pierre.". Check 13 found every group of repeated cards in all three decks.
The owner's deck had 63 repeated cards: 10 found by the rule, 52 through the
near search, and the last only through its neighbours, "15 → en lettres" and
"quinze". The other two decks had 8.

Checks 5, 6 and 9 need the set records, so they start the day after the
first recorded set, which is 2026-09-29 at the earliest. Besides the cards,
checks 13 and 14 read Claude's verdicts (`card_pairs`, or `es_card_pairs`
for Spanish) and the owner's corrections (`parse_corrections`, or
`es_parse_corrections` for Spanish), wherever the checks run.

On 2026-10-04 three false alarms on the owner's record led to two rules
about what the set checks leave alone. First, checks 4–7 don't judge a set
that was replaced before anything in it was answered. A set counts as
replaced when the next set was dealt in the same place with no answer in
between. This happens when the up-to-date cards or a class's notes arrive
seconds after a set was dealt, and nothing in the first set was asked.
Second, check 6 counts a class date only once the app could have known it.
A date after the set's day never counts. A date counts once its notes had
arrived, which is when the first card carrying that date was made, on or
after that day. Only a notes upload makes such a card. Any other date is
uncertain, and check 6 doesn't judge an order that depends on it.

A third rule has applied since 2026-10-06. Check 6 doesn't judge an order
that depends on a card whose class dates may have changed after the set was
dealt. The dates change when a repeated card is later put away into it. The
clean-up of 2026-10-06 moved each put-away card's dates onto the card kept.
Four of the owner's sets were then faulted over "lourd (adj)", which had
gained a class from "lourd, lourde (adj)" that evening. The repeated card is
the one named by `merged_into`. Before migration_016 and
`scripts/record-cleanup-reasons.mjs`, another card stands in for it. That
card is out of study with no reason recorded, looks like the card by the
exact rule or the near search, and shares the date. Its last change
(`updated_at`) is taken as the time it was put away.

### Since 2026-10-06: every student, Claude's marking, and tests on GitHub

On 2026-10-06 the owner asked for the checks to meet the standards of a
guide to evals, meaning tests that measure how well Claude does its tasks.
The work below came of it. The app shows none of the results. The
flashcards check on the owner's Mac (`scripts/status-check.mjs --everyone`)
reads them and reports any problem.

- **All students.** The checks run on the server every morning at 14:00
  UTC, on the second `cahier-daily` schedule, for every student who has
  answered a card. There were nine checks at first, eleven after the two
  checks of the deck, and fourteen since three more were added on
  2026-10-14. Since 2026-12-01 the run checks every French deck first, then
  every Spanish deck (`checkAndKeep` in `api/_lib/statusDaily.js`). Each
  language's reports are kept before the next language starts, so a Spanish
  failure can't lose the French reports. The reports are kept in
  `status_reports` (migration_015). Each report says which deck it is about
  (`course`, migration_040). The first run on live data only read, and it
  found three accounts with answers and every check passing.
- **Claude's marking.** Every verdict Claude gives on "My answer should be
  accepted" is saved in `answer_reviews`, whether Claude accepts or not. The
  row holds both sides of the card, what was typed, Claude's reason, and
  whether the student pressed "Accept anyway". The accepted answers kept
  before this log existed were copied in as `kept`. What Claude should have
  said comes from what the owner already did (`ownerCall`). On the owner's
  own disputes, pressing "Accept anyway" means the answer should be
  accepted. Asking Claude counts as accept when Claude accepted. Moving on
  counts as refuse. Another student's dispute counts only if the owner marks
  it, and nothing waits on that. The server asks Claude again about every
  answer that has such a right answer on record, three times each, with the
  app's own question and model. It saves the run in `eval_runs`. The
  question carries a version, which is a hash of its wording and the model,
  so runs before and after a change can be compared.
- **Notes to cards.** Every card the owner fixes or deletes is logged to
  `parse_corrections`, and each logged correction is a test case. The test
  finds the card's class in the linked notebook, by the card's own dates or
  as the class before the correction whose text holds the card. It reads
  that class again three times, the way the morning sync reads it
  (`extractCardsFromBlock`, then `cardsFromExtracted`, which `syncUser` also
  uses). Then it judges whether the mistake came back. The list of cases can
  be fetched through `cahier-sync` with a `notesChecks` body. On 2026-10-06
  the 48 corrections made 46 cases from 36 classes, because two edits changed
  nothing. Every class was found. Runs are kept in `eval_runs` as kind
  `notes`. The test's version is a hash of the whole of
  `api/parse-cahier.js` and the two app files it uses. That file holds the
  question, the model and every step that tidies Claude's reply into cards;
  `cardsFromExtracted` was moved there so the hash covers it.
- **Repeated cards** (2026-10-06, the owner: "make sure the evaluation
  harness is catching this properly"). Repeated cards are covered by checks
  13 and 14 above, and by two more things.

  First, the server's morning run at 14:00 UTC asks Claude about look-alike
  pairs of cards in study that it hasn't judged yet, and only then runs the
  checks (`judgeLookalikes` in `api/_lib/statusDaily.js`). Each language's
  pairs, for every student, go to Claude in one pooled question. That
  question is the one every part of the app that makes cards asks
  (`api/_lib/sameCardQuestion.js`). The run asks at most 200 pairs per
  student per day, newest cards first. It keeps the verdicts in `card_pairs`,
  or in `es_card_pairs` for Spanish, with the source 'check'. When a call
  fails or runs late, its pairs wait for the next morning, and the kept
  report says how many wait (`report.judging`). Nothing starts after 150
  seconds, and no call runs past 210 seconds. The owner's deck had 875 such
  pairs on 2026-10-06, about five mornings' worth. After that, a day's new
  cards raise only a handful. The flashcards check on the Mac only reads.

  Second, the question itself is tested, as kind `repeats`
  (`api/_lib/repeatsChecks.js`). Each card put away as a repeat should be
  judged "same" as the card it repeats (`archived_reason` 'duplicate' and
  `merged_into`). So should each card that is one item of another card's
  list (`LIST_ITEMS` in `api/_lib/keepApart.js`, added 2026-10-07). These
  are real pairs, such as "après" and "ensuite / après". The pairs in
  `KEEP_APART` should be judged "different". They are the plan's eight
  keep-apart pairs, seven more, and seven pairs that a list only seems to
  hold, such as "amener" and "se lever, acheter, amener". Each pair is asked
  three times, in rounds of the app's own calls. The test's version is the
  question's version. Until `scripts/record-cleanup-reasons.mjs` records the
  clean-up's 82 repeats, the test has only the fixed pairs to ask.
- **The tests of Claude's work run by themselves** (owner, 2026-10-06: "make
  both run automatically"). The owner said this after being asked to mark
  answers and press buttons for decisions already made. Two daily schedules
  on `cahier-daily`, at 15:00 and 16:00 UTC, each run the first test in their
  list that is due (`api/cahier-daily.js`, `api/_lib/evalRuns.js`). The
  15:00 run tries `answers`, then `marks`, then `repeats`. The 16:00 run tries
  `notes`, then `marks`, then `repeats`. `marks` is the test of how the app
  marks the owner's Spanish exercises, dialogues and class sentences. A test
  is due when it has never run, when its version has changed, or when a
  week has passed since its last run, less half a day. There is no button.
  Each case is asked three times. It comes out as pass, mixed, fail (wrong
  more often than right) or untried. Untried means no usable answer, and it
  counts for nothing.

  A problem is reported only for a case that passed in the run before a
  change of version and fails in the run after it, against the same right
  answer (`api/_lib/evalStatus.js`). The flashcards check names each such
  case, and reports each test's last run with how many cases were right every
  time. Between two runs of the same version nothing is reported, because
  Claude answers differently by chance. A review found that a few borderline
  cases would otherwise be reported most weeks. The same answer disputed
  more than once is one case, judged by the strongest call.
- **Tests on GitHub.** `.github/workflows/tests.yml` builds the app, runs
  the simulated students and runs every test suite on each push to `main` or
  `testing`. Pushes to `testing` have been included since 2026-10-09
  (commit 78a4946). A failure marks the commit and emails whoever pushed. A
  browser suite that fails gets one second try and is named in the summary.

One thing is known about the question Claude is asked, and it is left as it
is so that the first test measures it unchanged. For a card shown English
side up, the question says "The card showed the English side" followed by
the French text.

The notes test turned up a problem while it was being built on 2026-10-06.
The full notebook upload of 2026-09-04 had made again some cards that the
owner had deleted or corrected in April and May. They were "Naza", "les
registres de langues : familier, courant, …" and "Je parle jamais de
Pierre." with its full stop. The clean-up that evening put them away,
together with 85 repeated cards in three decks. The code fix of the same day
stops an upload or the sync from making them again (see *The linked cahier*,
on what has been read and on a word written another way).

**What migration_016 keeps for the checks of repeated cards**:

- `card_pairs`, which holds every same-or-different verdict Claude gives,
  with both cards' text and ids and the question's version
  (`SAME_CARD_VERSION`, `api/_lib/sameCardQuestion.js`);
- `archived_reason` and `merged_into` on `user_cards`, so a card put away as
  a repeat names the card it repeats;
- the kind 'repeats' in `eval_runs.kind`.

Checks 13 and 14, the morning judging and the test of the question are built
on these (see *Repeated cards* above).

### The simulations (`tests/simulate/`)

`student.mjs` is a simulated student who studies with the app's own code. So
its records have the same shape as the real tables, and the status check can
run on them. Its memory deliberately doesn't work the way FSRS assumes, so
FSRS isn't graded against its own assumptions.

- `npm run simulate` runs weak and typical students through 180 days and
  every check, in seconds. Run it before any change to scheduling or to
  which cards a set takes. The predictions check can't fail this run,
  because the students' memory is invented. Since 2026-10-06 the simulated
  deck holds each card once, as the app makes it. So "une marque" and "la
  marque" in the demo notebook are one card, and a lesson card the notes
  already have isn't added. A stand-in for Claude calls every look-alike pair
  different, so "No card is in your deck twice" passes. Nothing is deleted or
  corrected, so check 14 waits.
- Messy students (`messy` in `simulate`, since 2026-10-06) run alongside
  the tidy ones. On a share of their study days, one of these things
  happens:
  - the app deals from the browser's old copy of the deck on opening, then
    deals again seconds later;
  - a class's notes arrive partway through a set, so cards gain today's date
    and two new cards are made, and the rest of the set is dealt again;
  - the page is reloaded in the middle of a set;
  - the student goes into a lesson's set and then comes back.

  These are the events the owner's record showed on 2026-09-30 and
  2026-10-01. The checks as they were before 2026-10-04 fail every messy run
  with the same three false alarms. With `messy` set to 0, a run is the same
  as a run without messy students.
- The first messy run, on 2026-10-06, found a known problem that is not
  fixed. When a student comes back from a lesson's set, the set they left
  comes back as it was. So a card just answered in the lesson can be asked
  again, without being counted, sometimes straight away. `detourRepeats`
  tells this apart from anything new, and the runs report it without failing.
- `npm run simulate:compare` compares the four "How much to remember"
  choices, in about a minute. On 2026-09-27, the 95% choice was never best.
  It cost typical and strong students 17–26% more time per card remembered.
  Among the other three choices, the best one depended on the student.
  Nothing was changed, and Automatic stays the default.
- The browser test of 2026-09-25 is kept here. It runs the real app in
  headless Chrome, with stand-ins for Supabase and Claude. It isn't a single
  command yet (see *Open items*).

The test suites for the checks:

- `status`: each fault the checks exist to catch makes its check fail.
- `status-script`: the terminal script runs against a stand-in Supabase.
- `status-daily`: the flashcards check runs on every student.
- `answer-checks` and `notes-checks`: these test the tests of Claude's work.
- `repeat-checks`: this tests the morning judging of look-alikes and the
  test of the same-or-different question.
- `statusline`: this browser suite confirms that the app shows no Status
  line.

---

## History

This section records why the app is the way it is. It has one entry per
working session, oldest first. The reference sections above describe the app
as it is now. Where a History entry and a reference section disagree, the
reference section is right.

### Up to PR #31: FSRS, the tutor panel, and the first round of UI work

The pull requests up to #31 were merged by 6 September. A pull request (PR) is
one set of code changes merged into the app. These pull requests made the
following changes:

- The scheduling switched from Leitner boxes, a simpler system that sorts
  cards into boxes by how well they are known, to FSRS. FSRS is the model of
  memory that decides when each card comes back.
- The tutor chat panel was added.
- A fallback to the browser's own speech was added.
- The Grammar / Vocab / Phrases filter was added, with the grammar classifier
  that decides which cards are grammar.
- English glosses, the translations written beside a French word, were
  stripped from the French side of cards.
- The multi-sense cleanup tool was added, for cards that teach two different
  words.
- The first test suite, a set of automated tests, was added.

PR #31 gave every panel that moves the page the same animation length and the
same easing curve, which sets how the movement speeds up and slows down. It
also kept the card in one place while it flips and while it is graded (see
*UI layout notes*).

### 2026-09-08: Bugs found by using the app and by code review

Sixteen bugs were found. Ten were found by using the app. Six were found by
reviewing the tutor branch, the separate line of code changes where the tutor
was built. Among them were these three:

- A session in flip mode never ended, so each click wrote another FSRS
  review. One card got 45 reviews in a minute.
- Keyboard shortcuts graded a hidden card behind a dialog or behind the lesson
  panel.
- Correcting a lesson card deleted its schedule (see *Lessons*).

One rule has held since then. Refreshing a user's data in the background must
never clear the `loaded` flag, because clearing it blanks the app and its
panels. `loadedForUser` remembers whose data is already on screen, so a
refresh for the same user leaves the flag alone.

### 2026-09-08: The tutor made faster and more specific

The tutor was slow because `api/chat.js`, the server function behind the
tutor, set no thinking or effort level. These two settings control how long
Claude reasons before it answers. Without them, Opus 5 thought at high effort
about every two-word lookup.

The tutor was moved to Sonnet 5 at effort `low`. Its answers were streamed, so
they appear while they are being written. It was also sent the cards related
to the question, the student's recent misses and the card on screen.

There is deliberately no model router, which would pick a model for each
question. Adaptive thinking, where the model decides how long to think,
already spends more on a hard question. Proposed cards can be edited before
they are added, and that is what makes the cheaper model acceptable.

### 2026-09-08: The impératif notes rebuilt from Laura's PDF

The impératif is the French imperative. The old summary of the impératif
lesson had lost the examples of Laura, the teacher, and their captions. The
rebuilt notes had one tab per section, with every example labelled.

Three errors in her PDF were corrected instead of copied. One concerned
`Donnez-lui` for the vous form. One was a missing "!". The third concerned
`Dis-le-moi`, which is not an exception.

The notes panel was set to close only with its ✕ or its toggle. Inside a
lesson the type filter was hidden, because most lesson cards are grammar. The
Cards item in the navigation became the way out of a lesson.

### 2026-09-09: The reflow measured frame by frame

The reflow is the page rearranging itself when a panel opens or closes. The
problem reported as "The reflow is jerky" had been fixed by eye several times.
This time the layout was sampled on every frame while a panel opened and
closed, at nine window sizes. The samples showed four separate faults. All
four were fixed, and they are described in *UI layout notes*.

The method became the `reflow` test suite, which follows three rules:

- It judges the card's edges against the page's movement.
- It varies the window's width as well as its height.
- Each new check is run against the old code and must fail there before it is
  trusted.

### 2026-09-09: A real test for the lesson sync

The lesson sync is the step that puts each built-in lesson's cards into every
student's deck. A check that the L'impératif lesson reaches a new account
found no bug. It did show that no test could have caught one. The `lessons`
suite serves the lesson's own cards as the deck. The shared mock, the
stand-in database the tests use, accepts every write while it goes on serving
the same deck. The new `lesson-sync` suite keeps a real card table in memory
and checks which cards the student ends up with (see *Lessons*).

### 2026-09-10: The tutor panel's layout and streaming

The tutor panel looked like a prototype, so its layout was redone:

- The input became one row that grows as the student types, level with its
  button.
- The conversation sits just above the input.
- The intro paragraph was removed.
- The card in view is shown as a chip, a small rounded label, under the
  title.

The pause before an answer is the model thinking, and it was shown as three
dots. The answer's text jolted because it arrived over the network in uneven
chunks. From then on the text was held in a buffer and revealed a little on
every frame.

### 2026-09-11: The tutor stays open; two maintenance scripts

The tutor panel was set to stay open on a click outside it and on Escape, as
the lesson notes already did.

Two jobs had working code but no way to run it. One was the multi-sense
cleanup. The other was the dispute backlog, the old disputes in which a
student said an answer marked wrong should be accepted. Two scripts were added to run them (see
*Maintenance scripts*).

Laura's line that the nous imperative is little used was dropped from the
notes, because `Allons-y !` is in her own list of phrases to learn by heart.
The notes show `On y va` and `On en parle` instead.

### 2026-09-12: This document checked against the code

Every figure and mechanism in the reference sections was checked against the
code. The document was split into three parts: reference, History and Open
items.

Two changes were made in the code:

- `classifyCard`, which sorts a card into grammar, vocabulary or phrase, was
  made to remember its answer for each card. That is safe only because a card
  is never edited in place.
- The admin view of answer disputes had never worked. It asked for columns
  the table lacks, and it showed the resulting error as an empty list. The
  view was fixed, but nothing in the app opens it (see *Open items*).

### 2026-09-12: How cards are served, agreed and built

The owner agreed these rules for serving cards, and all of them except finish
estimates were built that day (see *How a session is built* and *Progress and
the Stats page*):

- Cards come in blocks of 50, each followed by a checkpoint, the screen shown
  after a block's last card. A block is what the student sees as a set.
- Due cards come before new ones.
- Cards from recent classes come first.
- There is no Study button, because logging in is studying.

The owner rejected a daily limit, a forecast or a time setting for new cards.
The owner also rejected hand-made topic categories and fixed sets of 100
cards, because the class dates already give the structure (owner,
2026-09-12).

### 2026-09-12: The feedback backlog worked through; archiving added

All twelve feedback entries were worked through, and each was checked for a
pattern of similar problems. Cards were corrected in place, so they kept their
history. Archiving was added: an archived card has a `source` starting with
`archived:`.

The owner set three rules for feedback (owner, 2026-09-12):

- Feedback is resolved by the Claude session that fixes it.
- The feedback log in the app is read-only.
- Open entries are numbered 1, 2, 3, newest first, which is how the owner
  refers to them.

The numbers shift when an entry is resolved. Resolve an entry by its id, after
checking its message.

### 2026-09-12: The feedback panel moved into the sidebar

Clicking away after sending feedback asked "Discard your feedback?", though
nothing would have been lost. The page also jumped as the feedback sheet grew.
The panel was moved into the sidebar, and closing it never loses a draft.

A mockup had shrunk the message box the owner had asked for, without saying
so. Any change that undoes something the owner asked for must be pointed out.

The owner set these rules (owner, 2026-09-12):

- Nothing may cover the card.
- Do what is asked.
- Ask when it is unclear whether a plan or a build is wanted.

### 2026-09-12: The tutor reviewed and fixed

The owner asked for a list of everything worth fixing in the tutor, and then
for all of it to be fixed. That came to 19 fixes. These three mattered most:

- The tutor's header showed the answer on cards asked from the English side.
- The tutor could give the answer to a card the student had not yet answered.
  FSRS then recorded a recall that never happened.
- Add silently overwrote a card with the same front. It was changed to offer
  Replace, which changes only the back.

The fixes were tested against a mock of the model, not the real model (see
*Open items*).

### 2026-09-13: The graded typed answer as one column

The screen shown after a typed answer is graded was mocked up at real size
and adjusted twice with the owner. The result has these parts (see *UI layout
notes*):

- Everything is in one column.
- A green banner appears when the answer is right.
- Continue is centred.
- The links sit in one row beneath it.

"Ask the tutor" stayed, because it opens the tutor already holding the card,
the answer and the verdict. The new layout also fixed a failure in the
`layout` suite that had long been blamed on the Mac. The screen for a wrong
answer had been taller than the space kept for it.

### 2026-09-14: The sidebar can be minimized

A button at the top of the sidebar shrinks it to a narrow column of icons, as
mocked up with the owner. Send feedback opens its panel inside the sidebar, so
it widens the sidebar again while the panel is open. See *UI layout notes*.

### 2026-09-14: Retries inside the block; the FSRS switch's backlog reset

While studying on the live app, the owner saw "Retry 1 of 21". A missed card
came back 20 cards later, so every miss after card 30 ran past the end of the
block. A block was changed to 50 answers, retries included (see *How a
session is built*).

The owner also had 708 cards due. Most of them had a schedule that the switch
to FSRS had guessed. With the owner's go-ahead, those cards went back to "not
yet seen" on every deck. Stats was changed to count today's due cards
separately from older ones still waiting.

### 2026-09-14: Flipping and typing, and unusual paths through a session

Switching between flipping and typing reset the card. A student could
therefore see the answer one way and then give it again the other way. Other
faults turned up when unusual paths through a session were tried. In flip
mode, a card could be graded before it was turned. An accepted dispute was
saved as a miss. With the owner's go-ahead, all of these faults were fixed
(see *Flipping and typing*).

The owner also made typing the default and had the checkpoint's "review phase"
message removed (owner, 2026-09-14).

### 2026-09-14: Each way round gets its own schedule; every answer kept

A word can be asked two ways round: from French to English, or from English to
French. Both ways shared one FSRS schedule, though recognising a word and
producing it are different skills. Each way was given its own schedule, and
every answer was kept. The answers go in the `card_reviews` table, which
`migration_010` added. A migration is a script that changes the database.

The owner decided four rules (owner, 2026-09-14):

- Neither way waits for the other.
- Students never see the directions.
- A word counts as remembered only when it is remembered both ways.
- Reset clears both ways and the streak.

The first Reset on the live app hit a database rule that the mock lacked (see
*Testing*).

### 2026-09-24: The linked cahier

The cahier is the student's notebook of class notes, kept in a Google Doc.
Laura adds each class to the student's Google Doc. The app read a cahier only
once, so the owner's deck had fallen twelve classes behind.

The owner decided how a linked doc works (owner, 2026-09-24; see *The linked
cahier*):

- A linked doc's new classes become ordinary new cards at once.
- Each class is read only once.
- Edits to old classes change nothing.
- The owner pays for Claude's reading of the notes into cards.

A file-sync tool had damaged the `node_modules` folder, which holds the
installed code libraries. Keep that folder out of iCloud or Drive syncing.

### 2026-09-24: The adverb lesson, and only cards that can be typed

The owner asked for three things (owner, 2026-09-24):

- A lesson on adjectives and adverbs.
- Every grammar card says what to type.
- No card exists that can't be answered by typing.

Four changes were built:

- The lesson Adjectif ou adverbe ? was built, and the owner approved it card
  by card.
- The instruction line was added, which tells the student what to type.
- Drills answered in French were given exact marking. Their tolerance for
  typos had accepted the very mistakes they test, such as "je vend".
- With the owner's go-ahead, rule and pronunciation cards were taken out of
  every deck. Most of them became ordinary cards.

### 2026-09-25: Linked cahier syncs fixed

A sync is the app reading a linked doc for new classes. Every sync after
linking failed. Each status update used the same database write that creates
the link, and it sent only the changed fields. The database refused that write
because required columns were missing. The test stand-in accepted any such
write, so the tests never showed the fault.

Three fixes were made (see *The linked cahier* and *Testing*):

- Linking writes the whole row.
- Every later update is a plain update.
- The dialog shows the server's reason for a failure.

### 2026-09-25: Answer tracking audited; blocks dealt from an old deck

The owner saw "Card 2 of 50" after moving from a lesson to All, and asked
whether answers were being recorded. They were, and every schedule was right.
A new set had been dealt.

The check found a different fault. The block of 2026-09-23 had been dealt
from a five-day-old copy of the deck saved in the browser. That was fixed the
same day in commit `f99a92a`, a saved change in the code's history (see *The
deck a block is dealt from*).

The owner kept lesson blocks shuffled. The owner also set the rule that no
update may cost a student progress (owner, 2026-09-25).

### 2026-09-26: Replacing a deck and reloading no longer lose progress

"Replace my existing deck" deleted every card and its answers without asking.
It was changed to archive answered cards instead (`3bab226`).

The set on screen was made to survive a reload (`375fd1f`). The owner decided
that a new day starts a new set, and that each browser keeps its own place
(owner, 2026-09-26).

Another session, working at the same time, made three changes:

- The study day was made to run from 4am to 4am.
- Spot checks were dropped (`104c6fd`).
- Each student got their own FSRS settings, under "How much to remember"
  (`191a721`).

### 2026-09-26: The instruction line in italics, on one line

The instruction line tells the student what to type. Of five options, the
owner chose to keep it above the prompt, in italics, cut to one short line
(owner, 2026-09-26). The other placements were rejected for these reasons:

- Under the prompt, the student reads the prompt first and starts answering
  before seeing the instruction.
- Along the top of the card, the instruction is further from the word and
  crowded by the lesson badge.
- A large verb on its own would make drills look unlike every other card.

See *Card types*.

### 2026-09-27: The Status check and the simulated students

The owner asked for a Status line in the profile menu, with an alert. The
line says whether cards are shown when FSRS and the app's rules say they
should be (see *The status check and the simulations*). The check ran in the
app for the admin. A terminal version followed the next day.

Simulated students were then studied over 180 simulated days. A 95% target
under "How much to remember" was never the best setting. It cost typical and
strong students 17–26% more study for each card remembered. Which of
Automatic, 85% and 90% is best depends on the student, so the default stays
Automatic.

### 2026-09-27: Accepted answers, Previous card and retries

The owner asked how an answer is recorded in two cases. In one, "My answer
should be accepted" overturns a wrong mark. In the other, a card is redone or
gone back to with Previous card. Most of the recording was right. Six faults
were fixed (`2263aae`), among them these three:

- A result that came back late landed on whichever card was on screen.
- Stats "Today" left out retries.
- A banner stayed red after an answer was accepted.

The owner decided that moving on before the check returns keeps the answer
wrong (owner, 2026-09-27). These fixes had not been tried on the live app at
the time.

### 2026-09-28: The status check in the terminal; this document rewritten

The owner ran `migration_013`. From then on, counted answers saved their
settings, and every dealt set was recorded. `scripts/status-check.mjs` was
added to run the nine checks on a live record from the terminal. It only reads
data (`f476e48`).

At the owner's request, this document was checked against the code section by
section and rewritten shorter and plainer. History became this log. The
problems the check turned up went into Open items.

The first run on the owner's live record (2026-09-28) found these results:

- There were 38 counted answers since 2026-09-27.
- All of them were scheduled as FSRS says.
- FSRS counted one answer a day for each card.
- Each card's schedule was the one its last answer set.
- No card was asked early.
- The set checks were waiting for the first recorded set.
- The predictions check needs 300 reviews. It had 24 so far, with 80%
  expected right and 79% right.

### 2026-09-29: No mobile version; four fixes from the document check

The owner decided there would be no mobile version (owner, 2026-09-29), so the
phone layout was removed. That meant the bottom bar shown under 768px wide,
the zoom lock in `index.html` and the phone tests.

The four problems the document check had found were fixed:

- Corrections to cards read from notes were logged again. Logging had been
  broken since 2026-09-08.
- `fix-multi-sense.mjs` stopped overwriting cards and stopped touching
  archived and lesson cards. It also makes a backup first.
- The link tab says the doc is read once a day, and it stopped showing the
  Replace box.
- `README.md` stopped calling migration 007 safe to run again.

### 2026-09-30: The lessons drop down from Lessons

The lessons had always been listed under Lessons in the sidebar. At the
owner's request they were made to drop down from it. They show on the Lessons
page and inside a lesson, and they are folded away everywhere else.

Three suites pick a lesson in the sidebar: `lesson-sync`, `lessons` and
`regressions`. They were changed to open Lessons first. They also wait for the
notes panel to appear, instead of checking at a fixed moment. The `lessons`
suite had never really clicked Lessons. It looked for an element reading
"Lessons" with nothing inside it, and the button holds its icon too.

### 2026-09-30: Short windows: the card makes room, and the page scrolls

The owner sent a screenshot of a window about 520px tall, with the class
notice showing. The adverb card was at its smallest height, 170px. The lesson
label covered the instruction, and the speaker button covered the tap hint.

Three fixes were agreed from a mockup:

- A short card moves the label up and shrinks the speaker button. On the
  shortest cards, it also drops the hint.
- The result and Continue share a row. In that window, the well (the space
  under the card) went from 170px to 110px tall, and the card grew from 170px
  to 255px.
- The class notice goes away once a card is answered.

A second screenshot, of a window shorter still, showed the answer box cut off
with no way to scroll. The card area was made to stop shrinking at 300px, and
the column scrolls in windows 460px tall or less. The `layout`, `reflow`,
`motion` and `answering` suites pass.

### 2026-10-04: Claude reviews feedback; the owner applies or dismisses

The owner asked for an automated way to fix their own feedback and to review
other students' feedback. The owner agreed to this design:

- Claude reviews every piece of feedback.
- Nothing changes until the owner acts.
- The review pane keeps the owner's own feedback apart from other students'.
- For app problems, the owner pastes a brief into a Claude session. The owner
  chose this over having a session start by itself each day.

See *View feedback and Claude's review*.

The work was tested with stand-ins for the database and for Claude, in the
`feedback-review`, `auth` and `panels` suites. The pane was also tested in the
browser against sample feedback. No real call to Claude was made, because
this Mac has no Anthropic key. The request was checked only against the
installed library.

The same day, the owner asked for a Revert button. The owner also pointed out
that Claude had called the feedback "estar, a Spanish word, remove it" an app
problem, because Claude could only suggest rewording a card. Claude was given
a way to suggest removing a card, which archives it. Revert undoes either
change.

### 2026-10-04: Lessons switched on by the student; My cahier

Some students' classes hadn't reached the impératif. Cards still dealt its
cards once their own new cards ran out. The owner agreed to these changes (see
*Which lessons come up on Cards*):

- Each lesson has its own on/off switch.
- Cards has a My cahier choice, which deals only the student's own cards.
- A started lesson is on by default.
- The first answer inside a lesson switches that lesson on.
- Words added from the tutor count as cahier cards.

The switches are kept on the student's account instead of in a table, so no
migration was needed. The status check reads the new set records. A set that
left out a switched-off lesson's due cards is therefore not reported as a
fault. The change was tested against the mock with a deck of the student's
own cards, a started lesson and an unstarted lesson.

### 2026-10-04: Sample students, and the used sign-in link

The owner asked whether a tester can just be sent the link. The owner then
asked for the sign-up to be tested with sample accounts that never appear
among their students.

Four sample students were run on a private copy of the app on the owner's
Mac. The copy had four parts:

- A throwaway local database was built from `supabase/schema.sql` and the
  migrations.
- The real PostgREST ran on it. PostgREST is the program that turns database
  tables into the web interface the app calls.
- A stand-in replaced the sign-in of Supabase, the hosted database service.
  The stand-in kept the emails in a local inbox.
- The `api/` server functions ran with Claude cut off.

These steps all passed: signing up, studying, reloading, using a second
computer, sending feedback, the tutor's request for a key, and signing out. A
student was also refused every read and write of another student's data, as
intended. The run used the code from before the lesson switches.

The one fault was that a used or older sign-in link silently landed back on
the sign-in page. The page was changed to say what happened. The owner
confirmed that Supabase's free email sender reaches students outside the
project, since students already use it.

### 2026-10-06: The first-visit tour, and the name Déjà Review

The owner asked for a walkthrough for new students. It lights up one part of
the app at a time, with a caption saying what to do. It was built first as a
clickable mockup and refined with the owner:

- It starts from a brand-new student's first sign-in.
- Highlights appear in place instead of sliding.
- Captions name the button, as in "your user icon at the bottom left".
- Two steps were added: one on how cards come back, and one on which lessons
  go into Cards.
- It comes up only on the first sign-in.

The app was renamed Déjà Review, and the sign-in page lost its tagline. See
*The first-visit tour*. The new `tour` suite walks through the tour. The test
harness, the code that runs the suites, keeps the tour out of every other
suite.

### 2026-10-06: Stats shows change over time

The owner agreed a new Stats page from a clickable mockup. The page shows
change over time instead of a snapshot. It has these parts:

- Today's cards are shown in three figures that add up.
- A chart shows "~N remembered" day by day.
- A pace is given for seeing every card.
- A calendar shows the days studied.
- Progress by Lesson folds open and closed, with Basic Lessons as one row.

The By type and Hardest cards sections were removed. The history behind the
chart is rebuilt from `card_reviews` (`src/lib/progressHistory.js`). See *The
Stats page*.

### 2026-10-06: Tests on GitHub; the status check on every student; Claude's work tested

The owner asked whether the checks met the standards of a guide to evals,
which are tests of how well an AI system does its job. The owner then asked
for all of it to be done:

- Every push to `main` runs the build, the simulated students and every suite
  on GitHub. A push sends new code to the shared copy of the code on GitHub.
- The status check runs each morning on every student.
- Claude's verdicts on disputed answers are kept and tested against the
  owner's corrections. So is Claude's reading of class notes.
- Messy simulated students reproduce the three false alarms of 2026-10-04.

At first the owner was asked to mark Claude's verdicts and to press a button
to run each test. The owner objected to confirming decisions already made.
The right answers were therefore taken from what the owner did, and both tests
were set to run by themselves when due.

An adversarial review, which looks for ways the work could fail, found a
problem with the red dot. A few borderline cases would light it most weeks by
chance. The dot was changed to light only for a case that passed before a
change of version and fails after it. See *Since 2026-10-06*.

### 2026-10-06: A new set size changes the set on screen

Choosing 20, 30, 50 or 100 under "Cards in a set" took effect only from the
next set. The counter therefore went on saying "Card 1 of 50" after 20 was
chosen. After the change, the set on screen is dealt again to the new length.
The card on screen, every answer and the retries already lined up are all
kept. See *How a session is built*. The new `set-size` suite tests this.

### 2026-10-06: Documentation for readers of the repository

The owner asked for the documentation to be brought up to date and organised
for people looking at the repository, with the evaluation harness given the
most prominence. The repository is the project's code as stored on GitHub.

`README.md` became a short front page. It says what the app is, shows
screenshots, lists the highlights, says how the app is built, and says that it
is built with Claude Code. It links to five pages in `docs/`:

- One page covers the evaluation harness.
- One covers how cards are scheduled.
- One covers how class notes become cards.
- One covers where Claude is used.
- One covers running your own copy.

The old README's setup steps and scheduling detail moved to those pages. The
screenshots in `docs/screenshots/` were taken against the mock database with
the test suites' sample data, so no student's cards appear. This document and
`tests/README.md` stay where they are. GitHub's one-line description of the
repository called the notes handwritten, and it was corrected at the same
time.

The page on Claude is named `docs/claude-jobs-models-and-costs.md` instead of
`docs/claude.md`. The Mac's disk ignores the difference between capital and
small letters in file names. Claude Code would therefore read a file named
`docs/claude.md` as a `CLAUDE.md` file of instructions.

### 2026-10-06: No card made twice from the same notes

The owner wrote: "there should be NO duplicates from reuploading an updated
cahier". A plan found three causes of duplicates, and the owner answered "Yes,
build it". The three causes were these:

- Every upload read every class again, and Claude writes a line a little
  differently each time.
- The upload knew a card only by its exact French. It wrote over the English,
  category, dates and source of any card it matched.
- Nothing remembered a card the student had deleted.

The fix was Part 1 of that plan:

- Each student has a record of the lines already read (`notes_read`). The
  upload and the sync share it, and Unlink keeps it.
- Every card-writer, meaning every part of the app that writes a card from
  notes, uses one matching rule. Near look-alikes are put to Claude.
- The cards and the lines read are saved in one step, one run at a time.
- Delete became Remove, which archives the card with the reason.
- Replace works class by class and never deletes.
- The upload reads the notes with the sync's instructions.
- The lesson sync uses the rule to decide whether a deck "already has this
  card". It also leaves out of study a lesson card the student removed.

The fix needs migration_016. Without that migration, the app works by class
date, as before. The `repeats` suite runs the plan's main test in every way
the notes come in. Two existing checks changed with the fix:

- `cahier-sync`'s check "a card taken out of study is not what a new one
  joins" expects the archived card to gain the date, with no new card beside
  it.
- `logic`'s checks of Replace and of one card per front follow the new rules.

The first builder was paused partway. Finishing the work brought these
changes:

- A card the database refuses is left out inside the one save step, instead
  of in a separate write.
- Only one run at a time may read a student's notes, and that run holds the
  student's turn. An upload renews only its own turn.
- The question to Claude goes out in parallel calls with a time limit. A copy
  of the owner's notes, read with no lines yet marked as read, had raised 890
  pairs. That was too many to ask one call at a time within five minutes.
- The daily job stops starting syncs early enough for them to finish.
- Remove card in View feedback records the reason too.
- Linking while the notes are being read says so.
- `lesson-sync` checks in the browser that a removed lesson card stays out. It
  also checks that the deck loads before migration_016 is run.

A review of the build found eleven more gaps, and all of them were fixed the
same evening. Two terms help here. The sure rule is the part of the matching
rule that joins two cards without asking Claude. The near search finds the
look-alikes that are put to Claude. The gaps and their fixes included these:

- A class was read again in full in two cases: when it moved onto a date
  another class still has, and when one of two classes sharing a date was
  corrected. A moved class is now known by the lines left over under its old
  date.
- The near search missed the same words in another order, such as "une
  vendeuse / un vendeur". It also missed "ils/elles" written for "ils". The
  flashcards check uses the near search, so it missed them too.
- The sure rule treated "pas mal" (not bad) and "pas mal (quite a lot;)" as
  one card.
- Replace could bring a card back beside a lesson's copy of it.
- A word that landed on a lesson card was lost when the lesson dropped the
  card. That card now becomes the student's own.
- A Replace before migration_016 took cards out for good. It now takes
  nothing out until the migration is run.
- The message after an upload said "everything is already in your deck" even
  when a class couldn't be read or was waiting. The message now names those
  classes (`src/lib/uploadText.js`).
- Remove card asked every student for one of the admin's correction codes.
  Only the admin is asked now.

The tests gained a check that would have caught each of these gaps. The new
checks cover a class Claude can't read, the sync's new lines, Remove card at
its route and in the browser, and a dropped lesson card in the browser. They
also use a stand-in Claude whose second reading of a line makes an extra card.
Each fix was checked by putting its bug back in a scratch copy and seeing a
suite fail.

The rules were then run on the read-only copy of the live tables taken after
the clean-up, which had put repeated cards away that day. The owner's look-alike pairs for Claude went from 875 to 836, for
two reasons. A drill ending "→ il/elle" or "→ ils/elles" is no longer paired
with the card "elle" or "elles". Filler words no longer count as English that
agrees. The repeats that the rule finds in demarajackson's deck went from 19
to 16.

### 2026-10-06: The harness catches repeated cards

The owner asked to "make sure the evaluation harness is catching this
properly". The evaluation harness is the set of checks and tests that judge
the work of the app and of Claude. Two checks were added to the status check.
Both run the card-writers' own matching rule (see *The fourteen checks*):

- No card is in study twice, either by the rule or by Claude's verdict on two
  look-alikes.
- Nothing the student deleted or corrected has come back.

The server's morning run first asks Claude about look-alike cards in study
that Claude hasn't judged yet. It asks about up to 200 a student a day, and it
keeps the verdicts. The flashcards check, a daily check run on the owner's
Mac, reads those verdicts, the removal reasons and the corrections for every
student. It says what the daily run asked and what is left.

Claude's same-or-different question is tested in the same way as its marking
and its reading of notes, as the test kind `repeats`. The test uses the cards
the clean-up put away and fixed pairs that must be kept apart. It runs in the
15:00 or 16:00 slot when that slot's own test isn't due, so no new cron (a
scheduled job on the server) was added. `scripts/record-cleanup-reasons.mjs`
writes why the clean-up put each card away, once migration_016 is in.

The checks were run read-only on the live tables that evening, with these
results:

- The owner's deck had no card twice by the rule.
- The owner's deck had 875 look-alike pairs for Claude. There had been 958
  before drills of different verbs stopped counting as look-alikes. That
  change to the near search was made in the same work.
- Nothing the owner deleted or corrected was back.

On the copy taken before the clean-up, check 11 named exactly the three cards
the clean-up put right. Two students with answers would fail check 10 at
once, because of repeats made inside one reading of their notes. demarajackson
had 19 such repeats and laura.caufour had 3 (see *Bugs and loose ends*).

The same run showed check 6 failing four of the owner's sets over "lourd
(adj)". This was a false alarm caused by the dates the clean-up moved. Check 6
was changed to leave such an order alone (see *The fourteen checks*).

The dry run of the reasons script, which shows what it would write without
writing anything, found one of the 85 cards back in study. Leçon 2's lesson
sync had taken over "après" (16650) at 23:33 UTC.

### 2026-10-07: No doubles: list items, two-day classes, Replace and the lesson sync

These changes came from two sources. One was the read-only run of the fix on
the owner's real notes and on every live deck. The other was the owner's
decisions that day ("there must be NO doubles"):

- A card that is one item of another card's list is the same card, as with
  "à l'heure" beside "à temps / à l'heure". The sure rule joins an item whose
  English agrees word for word with the list's English. Claude's question
  says the other items are the same card too. An item that a list only seems
  to hold is kept apart (see *The linked cahier*). The upload, the sync, the
  merge inside one reading and the flashcards check all use this rule. Inside
  one reading, the list card is the one kept.
- Removing or deleting a list card doesn't make its items unwanted. The owner
  deleted "pas mal = beaucoup" in April, and "pas mal" from the owner's notes
  is not that card coming back.
- A class headed "Le 28 et 29 septembre 2026" is one class, dated the 28th.
  Its lines used to be cut off with the homework of the class above.
- "Replace my existing deck" never takes out a card the student has answered,
  either way round. It says how many cards stayed.
- The first run after migration_016 used to count as read every line of a
  class that the linked notebook had read when the class was shorter. Only
  lines that are on a card count as read now. On the owner's notes, that
  leaves exactly the 12 unread lines of 2 October and the 6 of 28/29
  September.
- The lesson sync never takes over a card of the student's own that is out of
  study, whatever took it out.
- The upload's message uses the singular for one card, as in "your card from
  another class stays as it is" and "1 card couldn't be saved".

The status suite's messy simulated student moved from seed 7 to seed 5. A seed
is the starting number for a simulation's random choices. The deck now holds
"une infirmière" inside "un infirmier, une infirmière", so it has one card
fewer. That changes the luck of every later card. With the new deck, seed 7
made the check "FSRS's predictions match your results" find its lowest band
more than 10 percentage points off. That band fails on most seeds, both before
and after the change, because the simulated student's memory deliberately
does not follow FSRS.

### 2026-10-07: The no-doubles fix reviewed: list cards after their items, uploads that aren't the doc

The day's fix was reviewed. Each finding was checked on the read-only
snapshot. Each was fixed with a test that fails without the fix:

- **A new list card no longer joins one of its items.** The new list card
  "frapper, taper" had only added a date to the owner's card "taper", and
  "frapper" never became a card. Now the list's other words become cards. A
  word that is only the feminine, plural or number of the item stays part of
  that item's card (see *The linked cahier*). Claude's "same" verdict for a
  new list card and one of its items works the same way. The question's
  wording is unchanged.
- **Inside one reading, a list card takes in every item read before it.**
  Suppose one reading meets "à l'heure", then "à temps", then "à temps /
  à l'heure". It used to keep "à l'heure" beside the list card. The
  card-writer then joined the two cards and lost "à temps". An item read
  again after its list card lands on the list card, with its class date. A
  test covers that chain.
- **An upload of pasted text or of a file doesn't compare the link's
  fingerprints.** The link keeps a fingerprint, a short record, of each class
  as it read it from the Google Doc's export. Only the sync and an upload of
  the doc's link see that export. Before the fix, a .docx or a paste as the
  first run after migration_016 read 39 lines instead of 18.
- **The flashcards check identifies a failed daily run by fixed text.** The
  error message goes on the line beneath. The same failure the next morning,
  with another count or request id, is therefore not raised as a new problem.
- **The status suite no longer depends on the seed's luck.** Neither
  simulated student is judged on "FSRS's predictions match your results".
  That check fails on 5 of seeds 1 to 10 for the tidy student, and on 8 of
  them for the messy one. Every other check passes on all ten seeds. The
  messy student is back on seed 7.
- **migration_016's refusal of a Replace of an answered card is tested in
  the SQL itself.** The test checks the SQL as written. Where the machine has
  Postgres, the database program Supabase runs on, the test also runs it.
- **The lines already on a card are tested in all four ways.** The four ways
  are a card's French, a part of a list card, a drill's answer, and two words
  with " // ".
- **The second clean-up of repeated cards waits for the fix to be live in two
  cases.** One is every group of repeats in which the card to put away has a
  lesson card's exact French, whatever that card's own source. For example,
  nguyen's "une infirmière" came from her notes. The other is the restore of
  16650 "après". The live lesson sync would land on such a card and bring it
  back into study. Running migration_016 no longer counts as the fix being
  live. The owner passes `--fix-live` after the deploy.

### 2026-10-09: Podcasts on the testing branch

The owner asked for listening practice with the podcasts for learners from
RFI (Radio France Internationale). A clickable mockup was agreed first
(`.claude/mockups/podcasts.html`, kept only on the owner's Mac). The owner
said "i like it build it". Two more decisions came with it:

- The owner said "this module should only be for me right now". Only the
  owner therefore has the switch, and the server refuses everyone else.
- The owner said "segment the updates i am now making between the
  application i use (and will be testing) and the app given to others".
  Podcasts was therefore built on a new branch, `testing`. Vercel, the
  service that hosts the app, deploys that branch as the owner's test app at
  https://dejareview-mlb.vercel.app, a name the owner chose. The `main`
  branch stays the students' app. GitHub runs the tests on pushes to both
  branches (78a4946).

The test app uses the same database as the live app. Until `testing` is
released into `main`, its migrations must therefore only add to the database.
`migration_017` adds three new tables and changes nothing else. A card the
owner adds from a podcast is an ordinary card in the owner's real deck. See
*Podcasts*, and see *Working protocol* for the branch.

Three things went wrong during the build. Each was fixed, with a check:

- A link to the Journal (Journal en français facile) was given while the
  Journal's feed was down. The app said the link wasn't one of RFI's.
- A noun that lives in the plural, such as "les dégâts", was made singular.
  It would then have sat beside the owner's own card as a second card.
- A stored story with no first paragraph was read as paragraph 0. That put
  the whole transcript under the headlines.

Cards added from a podcast are dated like tutor cards. One function,
`addedByStudent`, tells such cards apart, and the new-card order, Replace and
the flashcards check all use it.

The work was tested against stand-ins only. The tests were the new
`podcast-feed`, `podcast-marking` and `podcasts` suites, and new cases in
`logic`, `serving`, `progress`, `repeats`, `status` and `auth`. No call was
made to the real Claude, RFI or Spotify, and nothing was written to the live
database.

### 2026-10-19: Laura on the test app

The owner asked for Laura Caufour's account on the test app. She signed in
from the emailed link and landed on the students' app instead.

Supabase keeps a list of addresses it may send people back to after they sign
in. The list has the test app with a slash (`dejareview-mlb.vercel.app/**`).
The sign-in page asked for the bare origin, the address without the slash,
which doesn't match. Supabase therefore fell back to its default,
dejareview.vercel.app. This was checked without sending an email. The request
`GET /auth/v1/verify?token=x&type=magiclink&redirect_to=<address>` answers
with where a link to that address would go. `src/Auth.jsx` was changed to ask
for the origin with its slash. Typing the emailed code had always worked.

The owner also said "if i give laura access to -mlb then she should see
everything in that version, including podcast module". Podcasts was therefore
opened to anyone signed in on the test app (see *Podcasts*). Anyone with an
account can sign in there, but only the owner shares the address.

The owner then said "she can just use mine. wire this -mlb version to use my
claude account for anyone who has access (only laura and I have acces)". On
the test app, Laura's requests to Claude were made to fall back to the
server's key, as the owner's do. She is named by account id, because the
repository is public, and only she is named. Sign-up is open, so any account
can sign in on the test app. A rule for "anyone signed in there" would
therefore have let a stranger spend the owner's Claude account.

### 2026-10-22: Spanish

The owner asked for a Spanish module built from the 23 Spanish lessons in
Google Drive. While it was being built, the owner made three more requests:

- French and Spanish are separate, and the student chooses one at the
  beginning.
- Spanish has no Podcasts.
- Spanish goes to the test app.

A choice screen was built. The owner turned it down and asked how other apps
switch language. Duolingo, Babbel and Busuu use a round flag in a corner. Of
three mockups, the owner chose the flag in the top-right corner, with the
Colombian flag for Spanish.

Four things were built on `testing`:

- The flag switch was added.
- The Spanish deck got tables of its own (migration_020, to be run by the
  owner).
- The study code was changed to take a course.
- The 23 lessons (26 lesson files) became cards and notes. Helper agents
  working in parallel built them from the HTML sources. They followed the
  building-lessons skill, the written instructions for building a lesson.
  The result was then checked.

See *Spanish*.

### 2026-10-25: Spanish flashcards: words and phrases only

The owner was relearning Spanish and was "closer to beginner". The owner
proposed that the Spanish flashcards be words and phrases only, with the
grammar left to the Exercises, and asked for Claude's view. Claude agreed and
suggested three fixes.

The owner turned down one of them, which had Exercises bring back missed
items: "i do them once and move on, maybe twice". The irregular verb forms
therefore went into new phrases instead of an exercise, because only
flashcards repeat them.

The owner then asked how the phrases would be designed ("to incorporate other
vocab?"). The owner said yes to this design:

- Each phrase uses one verb form.
- Each phrase also uses one or two of the lesson's words that no phrase used
  yet.
- The verb is marked exactly.

See *Spanish*, "Words and phrases only".

### 2026-10-27: The iPhone app

The owner asked whether the app could be a mobile app and was told of two
ways. One was adding the site to the Home Screen from Safari. The other was a
real App Store app. The owner chose the App Store: "i want it to be a proper
application, so will need to go through the app store".

The phone layout came back as a drawer, a menu that slides in from the side,
instead of the old bottom bar. In the drawer every item is reachable, Upload
and Sign out included. The iPhone app was set up around the same pages. See
*UI layout notes* for the phone layout. The owner's Apple developer account
and Xcode, Apple's program for building iPhone apps, were still needed on the
Mac.

The owner then said "optimize for chrome, that's the browser i use". Chrome
was stopped from offering to translate the pages, and the answer boxes were
set to give no autocorrect or spelling help.

On 2026-12-03 the owner had the iPhone app's documentation removed ("delete
the iphone app docs, we are not using them"). The iPhone app's code is still
in `ios/`.

---

## Open items

This section lists what is still open, in four groups: the owner's to-dos,
bugs, things not yet checked on the live app, and ideas. One item, the lesson
bar by section, is agreed but not built. Podcasts is built and on the test
app. The owner ran `migration_017` on 2026-10-09 and is trying Podcasts.

### The owner's to-dos

- **Record why the 2026-10-06 clean-up put cards away.** Run
  `node scripts/record-cleanup-reasons.mjs --plan <cleanup-plan.json>`, read
  the list, then run it again with `--apply`. The script writes the reasons
  for 82 repeats and the 2 removed cards. This is a write to live cards: it
  changes three columns, and it backs them up first. Afterwards those cards
  stay out of study whatever a lesson does. They also become the "same" cases
  of the test of Claude's same-or-different question. The clean-up's
  `cleanup-plan.json` was written to a Claude session's temporary folder.
  Keep a copy beside the clean-up's backup in `backups/`, because the script
  looks for `backups/cleanup-plan-2026-10-06.json`.
- **Check that `CRON_SECRET` is set in Vercel.** Without it, the daily cahier
  check (`api/cahier-daily.js`) refuses to run. Linked docs are still read
  when a student opens the app. The only sign of a missing secret is
  therefore classes arriving late.
- **Ask Laura to check the impératif lesson's answers** before other students
  use it. Claude wrote the answers, because her exercise sheet has no answer
  key.
- **Decide on the multi-sense cleanup.** `scripts/fix-multi-sense.mjs` has
  never been run on the live deck. Cards that mix two words therefore remain,
  such as `les frais` ("the costs; the expenses; fresh"). Running the script
  needs the owner's Anthropic key, a dry run that the owner reads through, and
  a go-ahead.
- **Keep `node_modules` out of iCloud.** The project is on the Desktop, which
  iCloud syncs. On 2026-09-24 a file sync damaged `node_modules`. Moving the
  project off the Desktop, or excluding `node_modules` from syncing, prevents
  a repeat.

### Bugs and loose ends

- **Cards archived before migration_016 have no recorded reason.**
  `archived_reason` is empty on them. The clean-up of 2026-10-06 therefore
  left its 85 repeats without the reason "duplicate" or a `merged_into` value.
  They stay that way until `scripts/record-cleanup-reasons.mjs` is run (see
  *The owner's to-dos*). Only cards with the reason "replaced" ever come back
  through an upload, so none of these cards comes back.
- **"après" (16650) is still in study on the live deck**, beside "ensuite /
  après". The lesson sync took it over on 2026-10-06, before that fault was
  fixed on 2026-10-07, and nothing puts it back. Claude's question calls it
  the same card as "ensuite / après". Once the morning run asks Claude about
  it, the owner's check "No card is in your deck twice" will name it.
- **The lesson sync can delete answered cards.** Suppose Reset all progress
  put a card back to new, and a lesson then drops that card. The sync deletes
  the card, and with it the card's answers from before the reset.
  `reconcileLessons` (`src/lib/lessonSync.js`) looks only at `fsrs_state`. It
  should check `card_reviews` first, as the upload's Replace does.
- **Repeats made inside one reading are still in some decks**, and the
  flashcards check fails on them. The clean-up of 2026-10-06 put away only
  repeats made by reading notes again. On 2026-10-07 the owner decided that
  repeats made inside one reading go the same way. That needs a write to the
  live cards, and it hasn't been done.

  Some groups of repeats must wait until the no-doubles fix is deployed,
  because the live lesson sync would bring their cards back. These are the
  groups that put away a card with a lesson card's exact French (the owner's
  "une infirmière" and "Allons-y !", and nguyen's "une infirmière"). They also
  include the group that puts 16650 "après" back out of study.

  The counts below are by the rule, on the read-only snapshot taken after the
  clean-up. They count a card that is one item of another card's list as a
  repeat (2026-10-07):

  - The owner has 6, all of them list items, such as "à l'heure" beside
    "à temps / à l'heure".
  - demarajackson has 25, and 9 of them are list items.
  - laura.caufour has 3.
  - foisydm has 23, nguyen.t12090 has 2 and sammy has 1.

  The owner, demarajackson and laura.caufour all have answers, so check 10
  fails for them every morning until their repeats are put away. foisydm,
  nguyen.t12090 and sammy have no answers, so they aren't checked.

  demarajackson had 19 before the rule was corrected on 2026-10-06. Three of
  those were pairs that the old reading labelled as two meanings: "pas mal" /
  "pas mal (quite a lot;)", "ça allait" / "ça allait ?", and two "venir
  chercher" cards. They are now look-alikes for Claude. The owner's deck also
  has pairs of a drill and a word. Those are look-alikes too, and the morning
  run puts them to Claude.
- **A few rules in the owner's deck are filed as words or phrases**, such as
  "voie passive" and "double pronoms (COD + COI)", so they are asked both
  ways. The grammar sort read only cards filed `G` or `P`. These few cards
  need re-filing by hand. Most of the 19 word and phrase cards that
  `isGrammarCard` flags are fine.
- **"un article" reads as grammar.** `GRAMMAR_TERM` (`src/lib/cardTypes.js`)
  matches `articles?`. Plain word cards like "un article" therefore show under
  Grammar in the filter and in By type. The term should match only the
  grammar sense, as `accords? (?:du|des|avec)` does. The parser's
  `keepAnswerable` uses the same test, so a word like this filed `G` is
  dropped instead of re-filed.
- **The accent in -ément isn't checked** (précisément against précisement).
  Accents are ignored for everyone, so that students typing on English
  keyboards aren't marked down. The adverb lesson keeps only three such cards
  for that reason.
- **Conjugation tables ignore mood**, the grammatical category that includes
  the imperative (`expandConjugations` in `api/parse-cahier.js`). Forms go to
  six fixed persons in order, and a table can't be marked `impératif`. A
  three-form imperative table would therefore become "être → je" = "sois",
  with an instruction line asking for the present tense.
- **"Flips look jumpy and glitchy" is reported but not reproduced.** The
  reflow part of that report was four bugs. They are fixed, and the `reflow`
  suite guards against them. The flip animation itself hasn't been measured on
  its own. Judge it by the card's edges, not its height.
- **`reflow` fails on and off on the owner's Mac**, so a failure there proves
  nothing (see *Working protocol*). The suite measures movement frame by
  frame. The tests run Chrome headless, without a window, and on the Mac
  headless Chrome delivers too few frames. Reading the running animation, as
  `motion` does, would likely fix the problem.
- **The old answer disputes have no screen.** These are the disputes kept in
  `feedback_submissions`, all raised on or before 2026-04-15. Only
  `scripts/resolve-disputes.mjs` works through them. The app has no view of
  them, because `FeedbackAdminView` was removed as unused on 2026-11-25
  (commit 7c3ad12). "View feedback" opens `FeedbackReviewModal`, which lists
  the notes in `beta_feedback`. That window shows a failed load as "Couldn't
  load the feedback:" with the error, not as an empty list.
- **The Anthropic SDK never updates itself.** The SDK is Anthropic's code
  library for calling Claude. Below version 1.0, a caret (`^`) pins the minor
  version, so `^0.124.0` stays at 0.124.x through every reinstall. Update the
  SDK deliberately.
- **Podcasts doesn't check that the caller follows the podcast**
  (2026-10-09). Three actions take any episode's id: opening an episode, which
  writes its questions the first time; marking an answer; and adding a card.
  Any signed-in account can also read every episode. Only the owner can call
  these actions for now, so the gap costs nothing. Before students get
  Podcasts, the owner decides on this check together with who pays for an
  episode's questions (see *Who pays for Claude*).
- **Whether "Add to my cards" should bring back a card the student removed
  isn't decided** (2026-10-09). For now the button doesn't bring it back. It
  says "You removed this card earlier", and nothing is written, in the same
  way that the lesson sync leaves a removed card out. An Add is the student
  asking for that word again, so the owner may want the card back in study
  instead.

### Not yet checked on the live app

Each item below was tested against the mock or a stand-in only. Each is worth
checking while signed in to the live app.

- **Podcasts** (2026-10-09), on the test app (`migration_017` was run on
  2026-10-09). Every part was tested against stand-ins only.
  - Claude has not been tried for real. No real call has written an episode's
    questions or marked an answer. Nobody has seen, on a real episode, which
    passages Claude picks, the ideas it lists, the words it offers or how
    lenient its marking is. Open a Journal en français facile episode and
    answer a few passages, one of them deliberately half right.
  - Listen's timing has not been heard with RFI's real audio. The start and
    stop were checked against the estimate only. Press Listen on passages
    early, in the middle and at the end of an episode, and on one with someone
    interviewed. Each should start just before the passage and stop just
    after it.
  - RFI and Spotify have not been called from Vercel's servers. The feeds, the
    episode pages and Spotify's oEmbed (its service that describes a link)
    were read from the Mac while the parsing was built. They were never read
    from Vercel, and either site could treat Vercel differently. Add a podcast
    by pasting a Spotify episode link and a show link, and open an episode.

- **The checks of repeated cards** (2026-10-06). Only stand-ins have
  answered the look-alike question, both in the morning run and in its test.
  After migration_016, the next 14:00 UTC run should put up to 200 of the
  owner's 875 look-alike pairs to Claude and keep the verdicts in
  `card_pairs`. The flashcards check should then print the line. The 15:00 or
  16:00 run should keep a `repeats` run in `eval_runs`.
- **No card made twice** (2026-10-06). After migration_016, upload the same
  notes twice. The second upload should say there are no new cards and that
  every class was already read. The first sync (Check now) should then read
  only the lines of 2 October and 28/29 September that are on no card, because
  an upload of pasted text or a file leaves those classes to the sync.

  Claude's same-or-different question has only met a stand-in. The plan's
  third test was offered but not run. It would compare the owner's real doc
  against a private copy of the deck, and put the 63 groups and 30
  "different" pairs through the real question, at a cost of a few cents.

  `migration_016` was run twice on a local Postgres 16 built from
  `supabase/schema.sql` and every migration. Its two functions were
  exercised: a refused card, two cards with one French, a turn renewed and a
  turn lost. The migration has not been run on Supabase yet. Until it is run,
  the deck load asks for `archived_reason`, is refused, and asks again without
  it. That is one extra request per page load. This was checked against a
  stand-in, not the live PostgREST.

- **The first-visit tour** (2026-10-06). Sign up with a new address, and the
  tour should come up once the app opens. Sign out and in again, or open the
  app on another computer, and the tour shouldn't come up. An existing student
  should get the tour once too. Saving `tour_shown` to the account has only
  been tested against the mock.

- **The used sign-in link message** (2026-10-04). Ask for a link, open it,
  sign out, and open the same link again. The sign-in page should say the
  link has expired or was already used. This was checked only against the
  mock and a stand-in for Supabase's sign-in.

- **The lesson switches and My cahier** (2026-10-04). Switch a lesson off on
  one computer and open the app on another, and the lesson should be off
  there too. Switch a lesson off in the middle of a set, and the count and the
  card on screen should stay. Saving the switches to the account has only been
  tested against the mock.

- **The tests of Claude's work on the real Claude** (2026-10-06). Both tests
  have run only against stand-ins, because this Mac has no Anthropic key. The
  first real runs are the 15:00 and 16:00 UTC schedules after commit 4f6c1d0.
  The next day, the Status window's "Claude's marking" and "Notes to cards"
  tabs should each show a run.

- **The class notice closing on the first answer** (2026-09-30). The mock has
  no linked cahier, so the notice never appeared in a test. After the next
  class, answer one card and check that the notice goes away.

- **Accepting an answer, Previous card and Stats "Today"** (2263aae,
  2026-09-27). Check four things. An accepted answer stays right after a
  reload. Moving on before the check returns keeps the answer wrong. A miss
  changed to right with Previous card loses its retry. Stats "Today" matches
  the end-of-set screen.
- **The set on screen and "Replace"** (2026-09-25/26). Reload in the middle of
  a set and land on the same card. Go from a lesson to All and back. Answer in
  another browser, then return to this tab. Replace the deck and keep the
  answered cards.
- **Two-way study.** In Mixed, words should come up both ways. Under EN→FR,
  grammar cards should still be asked as written.
- **"Due today" shown apart from "older still waiting"** (2026-09-14) has
  nothing left to check. Neither the checkpoint nor Stats shows that split
  today.
- **The FSRS fit on Vercel.** A fit recalculates a student's FSRS weights
  from their own answers. The optimizer package that does it is a native
  Linux binary, a program compiled for Linux. It loads only when a student's
  fit is due, from about 1,000 counted answers. Nobody has seen its first run
  on Vercel. If it fails, the student keeps their weights.
- **The linked cahier's "last checked" time.** The link has added cards on the
  live app (525 cards on 2026-09-25). Since that day's fix, nobody has
  confirmed that it records when it last checked.
- **A feedback note with a screenshot and no text.** It arrives with an empty
  `message`, and View feedback uses `message` as the entry's headline.
- **The tutor on the real Claude.** The 2026-09-12 fixes were tested against a
  mock. They cover four things: withholding an unanswered card's answer,
  grammar cards as arrow drills, the conversation cache being used
  (`usage.cache_read_input_tokens` above zero from the second question), and
  Replace through `/api/admin-update-card`. Ask about an unanswered card
  without answering it, so that no review is written. The switch to Sonnet 5
  (`api/chat.js`) is untested on French nuance. Checking 30–40 questions on
  both models would settle it.

### Ideas and unbuilt work

- **The lesson bar by section: agreed but not built** (2026-09-10). This item
  is a design, not part of the app. The lesson's top bar would get chips built
  on the lesson's own sections, so that a student can practise one part at a
  time. The default would stay All, mixed, because blocked practice (one kind
  of card at a time) tests worse.

  Cards don't store their section and don't need to. `lessonRank` and
  `cardInstructionFor` (`src/data/lessons/index.js`) already look the section
  up by the card's key. The lesson's `teachingOrder` lists the sections in
  order.

  The impératif's 14 sections group by the rule each one drills, which the
  section names don't show. For example, `ex8` counts as phrases, and `ex1`
  and `ex2` count as forms. The four groups are these:

  - Forms has 30 cards, from `forms` (9 cards), `irregular` (12 cards), `ex1`
    (5 cards) and `ex2` (4 cards).
  - Pronouns has 46 cards, from `ind2imp` (8 cards), `negative` (8 cards),
    `ex3` (6 cards), `ex4` (5 cards), `ex6` (7 cards) and `ex7` (12 cards).
  - Reflexive has 15 cards, from `pronominal` (10 cards) and `ex5` (5 cards).
  - Phrases has 17 cards, from `phrase` (9 cards) and `ex8` (8 cards).

  Forms, Pronouns and Reflexive are also tabs in the lesson notes, so a chip
  could open the notes at its tab. The notes' fourth tab is Use, and Phrases
  has no tab. One rule was agreed with the design: a section drill must not
  write FSRS reviews, because it would ask cards whether or not they are due.
- **The end-of-set screen still says "64 answers, 37 right first time".**
  Stats says "64 cards: 21 new · 29 reviews · 14 retries". The owner was asked
  whether the end-of-set screen should match, and hasn't answered yet
  (2026-10-06). The checkpoint also still says "about N", where Stats says
  "~N".
- **The browser simulation as one command.** Its files in `tests/simulate/`
  point at an old session's temporary folder and at the owner's
  `~/Downloads`. Its stand-in database lacks `fsrs_settings` and
  `migration_013`. Making it one command needs five things: paths taken from
  the environment, a notebook made from `cards.js`, the new tables, the status
  check at the end, and a schema check against a real Postgres built from
  `supabase/schema.sql` and the migrations. Postgres 16 is on the Mac.
- **Tune the simulated students to the owner's memory**, using the owner's
  live `card_reviews`. Claude's auto mode blocks reads of the production
  database, so the owner runs the read or allows it.
- **Private cahiers.** A linked doc is read without signing in to Google, so
  it must be shared as "anyone with the link can view". Some families will
  object to that. A private doc needs an OAuth flow, the standard sign-in step
  through which a person lets an app read their Google files. It also needs
  Google's verification of the app.
- **Speech is browser-only.** The Azure endpoints, the server routes for
  Microsoft Azure's speech service, were deleted instead of being secured.
  Bringing them back means putting them behind `requireUser`, the check that
  the caller is signed in. If the owner shouldn't pay, it also means a
  per-user credential like the Anthropic key.
- **A lesson generator.** Turning Laura's lesson PDFs into cards was scoped
  but not built. Leçons 2 to 5 were built from her sheets by hand
  (2026-10-04). Her template is the same in all four: dialogue, grammar,
  numbers, then exercises with an answer key. Those four lessons are
  therefore the examples to design from.
- **`splitSenses.js` still runs Opus 5**, where Sonnet would be enough.
- **Claude's work in Podcasts isn't tested against the owner's decisions**
  (2026-10-09). Claude's marking of disputed answers, its reading of notes and
  its same-card question are all tested that way. Nothing yet records what
  the owner thinks of a podcast verdict or of a passage Claude picked. There
  are therefore no right answers to test against yet.
- **Stale comments.** Two comments still say that adding a lesson copies its
  cards, though there is no add step. One is above the Lessons page in
  `src/FlashcardApp.jsx`, and the other is the header of
  `src/data/lessons/index.js`. Several other comments no longer match the
  code. In `src/FlashcardApp.jsx`, they are the one above `answer()`
  (`card_progress` no longer drives Stats) and those on `cardTopSpacer`,
  `cardWrap`, `S.card`, `typeLinksRow` and `cardBadge`. In
  `src/LessonPanel.jsx`, the stale comment is the one on where the feedback
  panel renders.
