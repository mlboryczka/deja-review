# Tests

A suite is one file of tests in `tests/suites/`. These commands run them:

```
npm test                    # Runs every suite.
npm test -- layout          # Runs only the suites whose name contains "layout".
npm run simulate            # Runs simulated students, tidy and messy, through the status check. It takes seconds.
npm run simulate:compare    # Compares the choices of the "How much to remember" setting. It takes about a minute.
```

The status check is a set of fourteen checks, in `src/lib/statusChecks.js`,
that confirm a student's record follows the app's rules. "How much to
remember" is the setting in the profile menu that decides how often cards
come back.

`tests/run.mjs` is the test runner. It starts the mock Supabase, a stand-in
for the app's database server, and the Vite dev server, which serves the app.
It points the app at the mock through environment variables. As a result, it
writes no settings file and leaves a real `.env.local` file alone. It then
runs each suite and stops both servers at the end. If none of the suites asked
for needs a browser, it starts neither server.

The browser suites drive the real app in Chromium, the open-source browser
that Chrome is built on. Chromium runs headless, which means without a window,
and the suites control it through the `playwright-core` library. By default
the suites look for Chromium at
`/opt/pw-browsers/chromium-1194/chrome-linux/chrome`, where the Linux
container keeps it. If your Chromium is somewhere else, set `CHROME_PATH` to
its path. On the owner's Mac, the suites use the Chromium that Playwright
installs, at
`~/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`.
The `chromium-*` folder is `chromium-1208` at present.

GitHub runs all of this, as `.github/workflows/tests.yml` sets out. It runs on
every push to the `main` branch, which serves the students' app, and to the
`testing` branch, which serves the owner's test app. It also runs on every
pull request, and it can be started by hand on GitHub. Each run
builds the app, runs `npm run simulate`, and then runs `npm test`, on Linux
with Playwright's Chromium. A failure marks the commit with a red cross and
emails whoever pushed it. A browser suite that fails gets a second try. The
summary names every suite that needed a second try, so a suite that fails only
some of the time is still noticed.

On 2026-10-06, the timing checks in the `reflow` suite were fixed. Before
then, they failed some of the time on code that had not changed. Just after
the page loads, the app can be busy for about 1.5 seconds before the panel of
the tutor (the chat in which Claude, Anthropic's AI model, answers the
student's questions) starts to slide in. The checks stopped watching after 0.7
seconds.
Since the fix, the checks watch the first opening for 2 seconds, and after a
resize they wait for the page to stop moving.

## Suites

There are 79 suites, and `npm test` runs all of them. The first list below
holds the suites that run without a browser. The second holds the suites that
drive the app in a browser.

Several suites check the app both before and after a migration. A migration
is a numbered file in `migrations/`, such as `migration_016`, that changes the
database's tables. Many suites also use stand-ins. A stand-in is a fake
version of a service, such as the database or Claude, that answers the way the
suite needs and sends nothing outside the machine.

### Suites that run without a browser

- `logic` tests several of the app's functions directly: `classifyCard`,
  `looksMultiSense`, `cleanFrenchPrompt`, `reconcileLessons`, the tutor's
  deck-context picker, and archiving. It checks what `/api/chat`, the tutor's
  server endpoint, sends to the model, and which of the model's proposed cards
  it keeps. It also tests `keepAnswerable` and `expandConjugations` in the
  parser for the cahier, which is the student's Google Doc of class notes.
  - No card is made from a grammar rule or a sound note. Grammar terms are
    caught even where they start or end with an accented letter.
  - A conjugation table becomes its drills, and only its drills.
  - "Replace my existing deck" works class by class and never deletes a card.
    It brings back only what a Replace took out. It never brings a card back
    next to a card in study that is the same card.
  - When a lesson drops a card that a class of the notes also landed on, the
    card stays in the deck as the student's own.
  - One reading of the notes makes one card per thing to learn. Claude's
    "same" verdict merges two cards, and its "different" verdict labels them
    apart. When Claude gives no answer, the card waits instead of being added
    on a guess.
  - When the student types Spanish on a card or in a lesson's test,
    estadounidense and americano answer for each other. So do americana and
    the plurals (owner, 2026-11-29: "any card that asks for american should
    accept either spanish translation"). Another nationality, such as
    mexicano, is still wrong. The pairs are in `src/lib/spanishSameWords.js`.
- `apply-splits` tests `scripts/lib/multiSenseWrites.mjs`, the part of the
  card-splitting script that writes to the database. The card-splitting script
  splits a card that teaches two different words into one card for each. The
  suite checks the kind saved for each card and that new cards are written
  first. It also checks a split left half done, and a card the deck already
  has. Separately, it tests that the corrections log, `api/parse-corrections.js`,
  saves a correction as the signed-in admin, which is the owner's account.
- `auth` tests the guard on every endpoint that spends money. An endpoint is
  an address on the app's server that the app calls. Without a verified
  session, no request goes to Anthropic. A signed-in student is refused the
  pages that are the owner's alone, and an answer over 300 characters isn't
  sent to Claude.
- `dates` tests which day a review counts towards. The student's day runs from
  4am to 4am, including the night the clocks go back. The suite also tests
  whether a card has already had today's review. It checks that FSRS counts
  the days between answers the same way. FSRS is the method that schedules
  when each card comes back. Under this rule, an answer at 9pm and an answer
  the next morning are one day apart. The suite runs under a fixed time zone,
  so the bug it guards against shows up even on a computer set to the time
  zone the code was written in.
- `adaptive` tests a student's own FSRS settings. A fit is a calculation of
  these settings from the student's own answers.
  - The automatic target follows its rules. It drops two percentage points
    after a week in which the student was mostly behind. It never goes below
    85%, and it goes back up when the student keeps up.
  - The suite checks when a fit is tried.
  - The fitting reads only the answers that FSRS counted. It starts again
    after Reset all progress.
  - A card's estimate, replayed from its answers, matches what the app
    scheduled. Since 2026-10-14, the counted repeat after a miss is included
    in both the fitting and the replay.
  - `api/fsrs-fit.js` runs against a stand-in database, with the real
    optimizer, on a simulated student. It waits while the student has fewer
    than 350 answers, and after that it tries a fit every week. It tries two
    kinds of fit. One fits every number. The other fits only the first gaps
    after a word's first answer, as for a student like the owner. The app uses
    the better fit only when that fit predicts the latest answers better than
    the settings in use. The app then works out the estimates again without
    moving any due date, and it leaves alone a card answered in the meantime.
- `shared-english` tests the rules for French or Spanish words that share an
  English word, `src/lib/sharedEnglish.js` (owner, 2026-12-16). Asked "to
  show", a card takes both "mostrar" and "enseñar" and shows both. A note that
  narrows the meaning, such as "(a fact)" or "(tú)", still rules the other word
  out. Two cards that ask "outside" are asked it once, and nothing saved on
  either changes. A French card shows every wording, so another word must say
  all of them, or mean nothing else.
- `card-rules` tests the rules for writing a new card's English,
  `api/_lib/cardRules.js` (owner, 2026-12-16), without calling Claude.
  - Every rule has cases in both languages, at least one of them a card the
    rule must leave alone, and no case uses a word the rules give as an
    example.
  - Every place that writes cards is given every rule.
  - The judge in `api/_lib/ruleChecks.js` catches cards that break a rule and
    passes cards that follow it.
  - The server's weekly test runs the cases, and the flashcards check names a
    rule that most readings break.
  - Whether Claude follows the rules is tested by
    `scripts/eval-card-rules.mjs`.
- `serving` tests which cards make up a set of 50 cards.
  - A word is asked each way round, and each way has its own schedule.
  - The direction setting is followed, and grammar cards come up in every
    setting.
  - Since 2026-10-14, a word is asked one way a day. Once it is answered one
    way, the other way waits for tomorrow. When both ways are due, the app
    asks the way missed last time, or else the way that is more overdue. The
    other way doesn't count as today's work.
  - An answer is saved only to the way the card was shown.
  - Cards due today come first, and new cards come only once the due cards run
    out.
  - New cards arrive in this order: lessons in teaching order, then notes from
    recent classes, then older notes, the most-said first. "Most said" means
    said most often in French film and TV subtitles. Since 2026-10-14, the
    cards with a count are put in order among the places that counted cards
    held. A card that couldn't be counted keeps its place in the old order of
    most-repeated words. When no card is counted, the old order applies.
  - The suite checks where a missed card's retry goes. The retry always stays
    inside the set.
  - When a miss is changed to right, its retry is taken back out. The card
    that the retry had pushed out comes back. This holds through a reload.
  - No card that isn't due is asked, however well the student knows it.
  - The gap after an answer comes from the card's own estimate. A shaky card
    answered right can come back within two days.
  - Since 2026-10-27, a student can go through a lesson again once nothing is
    left to study in it. Each card comes up once, one way only, as practice,
    one set at a time. A practice answer is recorded but not counted, and it
    changes no card's schedule. The lesson's retries are practice too, and all
    of this holds through a reload.
- `cahier-sync` tests the linked cahier as it works before `migration_016`,
  when the app knows classes by their date.
  - Only classes that the deck doesn't have yet are read.
  - A class is read once and never again.
  - Every run records when it looked.
  - An old class that was edited changes nothing.
  - A word taught again keeps its card, and the card gains the new date.
  - A look-alike card, one whose words are close to a card the deck already
    has, adds no card. A word that differs, such as "planter (fam)", "la
    poste" or "fin (adj)", is put to Claude and kept.
  - A card out of study is still the same card, and it gains the date.
  - A class's grammar rules and sound notes never reach the deck.
  - A backlog of classes is worked through newest first.
  - When the doc can't be read, the app says why.
  - A second check moments after the first is skipped.
  - A student's notes are read with the student's own key. With no key and a
    new class, Claude isn't called and the student is asked to connect their
    own account. What goes wrong with the server's key is never shown.
  - A doc over 500,000 characters is refused, and a read that hangs is stopped
    in time to save.
  - The daily run reads the owner's doc and no student's.
  - The daily check refuses any caller other than Vercel's cron, the schedule
    on which Vercel, the app's host, runs it.

  The suite's stand-in database refuses an upsert that leaves out a NOT NULL
  column, as Postgres does. An upsert writes a row, or updates the row if it
  already exists. An earlier stand-in let a partial upsert through, and that
  upsert broke every sync after a cahier was linked.

- `repeats` tests that the app never makes the same card twice from the same
  notes (2026-10-06). It runs against two stand-ins. The first is
  `tests/fake-supabase.mjs`, a stand-in database that has `migration_016`'s
  two functions written out and refuses what Postgres refuses. The second is a
  stand-in Claude, which does four things:
  - It reads "French = English" lines.
  - When it reads a class a second time, it adds "(fam)" to a line. The
    same-card rule can't join that line to the first card, so any second
    reading shows up as an extra card. The same-card rule is in
    `src/lib/sameCard.js`, and every part of the app that writes cards uses
    it. In the few tests where a second reading is right, the stand-in changes
    the spelling slightly instead.
  - It can fail to read a chosen class.
  - It answers the same-or-different question from a hand-written list.

  The main test starts from a deck in use. The deck has answers, a French side
  and an English side edited, a card removed, a repeat put away, a lesson card
  and a tutor card. The deck then gets the notebook back with a line added, a
  typo fixed, a date retyped and two new classes. The new classes write old
  words in every way that has been seen to slip through. The notebook comes
  back in each of these ways:
  - It arrives by upload, by Replace, and by the sync.
  - It is uploaded and then linked, and it is unlinked and relinked.
  - It arrives as a copy of the doc.
  - An upload runs with a sync in the middle, and two syncs run at once.
  - A turn runs out.
  - The daily check takes an upload's turn and gives it back in the meantime.
    That upload saves nothing.
  - A save fails, and a reply is lost after the save.
  - A card is refused, and it is left out inside the one save step.
  - Claude can't answer a question.

  Every time, the suite checks these results:
  - Exactly the 5 new cards are added.
  - No unchanged class is read.
  - A class with a line added or fixed is sent with that line only.
  - No two cards in study are one card, by the same-card rule or by the
    hand-written list.
  - Every old card keeps its id, text, category, schedule, answers, and place
    in or out of study, and it gains its new dates.
  - The removed and put-away cards stay out of study.
  - The same notes sent again ask Claude nothing.

  The suite also checks these:
  - The same-card rule holds on every verified spelling, with the "!"
    exception.
  - The keep-apart pairs stay apart. "pas mal" and "pas mal (quite a lot;)"
    are one such pair.
  - The same words or list parts in another order, and "ils/elles" written
    for "ils", are put to Claude.
  - Replace works class by class. It never brings a card back next to a
    lesson's copy of that card.
  - A removed card is kept, out of study.
  - Remove card works through its route, `api/admin-update-card.js`. The
    student's own card is archived with its answers. A request for another
    student's card gets a 403 response, which means forbidden. A request with
    no `row_id` gets a 400 response (bad request), and a request with no
    session gets a 401 response (not signed in).
  - The lesson sync handles a card written another way, a removed card, and a
    card that a lesson dropped. A card that a class landed on stays as the
    student's own.
  - View feedback's Remove card says why.
  - When Claude can't read a class, on the upload or on the sync, none of its
    words are added and none of its lines are recorded. That class is read on
    its own next time. When every class fails, the turn is given back.
  - A class can be moved onto a date that another class has.
  - The message an upload shows, from `src/lib/uploadText.js`, is checked on
    real replies.
  - The same-or-different question is asked in calls of 50 pairs side by
    side. A failed call's cards wait, and each call has a time limit.
  - The first run after the fix works.
  - Since 2026-10-07, the suite also covers a class that the linked notebook
    read when the class was shorter. The sync, and an upload of the doc's
    link, read only the class's lines that have no card. A part of a list
    card, a drill's answer and a " // " line count as lines on cards, so they
    are not read again. An upload of pasted text, or of text shaped like a
    .docx with a blank line after every line, reads none of such a class and
    records none of it. The sync after that upload reads only those lines.
  - A card can be one item of another card's list. The same-card rule is sure
    of the real cases, whose English agrees, either way round. The rule never
    joins what a list only seems to hold, and those cases are put to Claude.
    The suite also checks the question's wording. Inside one reading, the
    merge keeps the list card and takes in every item read before it. An item
    read again lands on the list card with its date. The upload and the sync
    add only the class date. A new list card is never joined to one of its
    items. Instead, the item gains the date and the list's other words become
    cards. A feminine, plural or number form of that item counts as that card.
    All of this holds by the rule and on Claude's "same", and through
    matching, upload and sync.
  - A class headed "Le 28 et 29 septembre 2026" is read as one class, dated
    the 28th.
  - Replace leaves an answered card in study, and the save refuses to take it
    out too. The suite checks the save in its hand-written copy and in
    `migration_016`'s SQL as written. Where the machine has Postgres, it also
    checks the real function on a throwaway database, which
    `tests/local-postgres.mjs` builds from the schema and every migration.
  - The lesson sync never takes over a card of the student's own that is out
    of study, whatever the reason it is out.
  - The upload's message uses the singular for one card.
  - All of this is also checked before `migration_016`. On that database,
    Replace takes nothing out and says so.
- `progress` tests the figures "seen", "about N remembered" and "not yet
  seen". Every screen reads them from one calculation, `src/lib/progress.js`.
  - The suite checks a card's chance of recall now, and how that chance falls
    with time, within the first day too.
  - A card whose last answer was wrong counts for nothing until it is
    answered right.
  - A word counts as the chance of remembering it both ways round. It counts
    for nothing while it has been met one way only.
  - A grammar card counts its one way.
  - The suite checks which area a card counts towards: its lesson, the last
    two weeks of classes, or older classes.
  - It checks what a set changed.
- `instructions` tests the line above a grammar card that says what to type.
  - A drill's line names its tense and person.
  - On il/elle, either pronoun is accepted.
  - A subjunctive is accepted with or without its "que".
  - Every lesson grammar card has a line, and no other card does.
  - Reworded impératif cards keep their place in the order.
  - In the demo deck, only conjugation drills are left under grammar.
  - When the student already has a card with the same front as a lesson
    card, the app keeps the student's card and reports the front as taken.
- `grammar-sort` tests `scripts/sort-grammar-cards.mjs` against a stand-in
  database and a stand-in Claude, so nothing leaves the machine.
  - The owner's 117 hand-sorted cards get exactly the owner's sort, without
    asking Claude.
  - Conjugation drills stay.
  - Lesson cards and archived cards are left alone.
  - The script checks Claude's answers instead of trusting them.
  - A dry run writes nothing.
  - `--apply` backs up first. It skips a card changed since the proposal, and
    it never adds a front that the deck already has in any spelling.
  - A second `--apply` writes nothing.

- `status` tests the status check, `src/lib/statusChecks.js`, on a simulated
  student's record. The record comes from `tests/simulate/student.mjs`, which
  deals and schedules cards with the app's own rules. Every check passes. Each
  fault that a check exists for is put in by hand, and it fails that check.
  These are the faults:
  - An answer doesn't follow FSRS.
  - A second answer is counted in one day.
  - A schedule doesn't match the card's last answer.
  - A card is asked before it was due.
  - A set goes stale, as one did on 2026-09-23.
  - A full set skips a missed card.
  - New cards arrive out of order. From 2026-10-14, older notes come
    most-said first, and the check judges this by the count each set
    records, as the app knew it. A set from before the counts, or from a deck
    loaded before them, is judged by the old order. A card counted after the
    set, or never counted, is not judged by count. A lesson card that the
    lessons no longer have isn't judged against another lesson card, because
    its place in its lesson when the set was dealt can't be read now. A notes
    card must still come before it.
  - Both first meetings of a word happen at once.
  - A card is asked twice running, or is never dealt.
  - Predictions are far from results.

  Two more rules are checked from the day each began. First, a later answer
  in a day counts only when the last answer counted before it that day was a
  miss. A card asked again after a detour, and left uncounted, passes. Second,
  a word is asked one way a day.

  The suite also checks these:
  - A new word's first gap is judged on its own, after a right first answer
    and after a missed one, with the settings in use. It passes once the
    settings are the student's own first gaps.
  - The student's own settings are tried on a study day when a fit was due.
    If they aren't, that day fails.
  - Reset all progress and a fit's recalculated estimates are not failures.
  - Before `migration_013`, the set checks wait.
  - A class date can move onto a waiting card from a repeat put away after
    the set. That move doesn't fault the set, as with "lourd (adj)" in the
    clean-up of 2026-10-06. A date moved before the set does fault it.
  - Before `migration_016`, the look-alike card out of study stands in for
    the repeat.

  The suite also tests the two checks of the deck, added on 2026-10-06. They
  judge with the same-card rule.
  - The simulated deck holds each card once, with Claude's verdicts on its
    look-alikes. A stand-in gives those verdicts, and it calls them different.
  - A card made again with a full stop fails, and the check names it. A notes
    card next to the lesson card it repeats also fails and is named. A repeat
    put away doesn't fail.
  - Two cards that Claude judged the same fail. The latest verdict counts, and
    a card edited since the verdict is a new question.
  - Look-alikes not yet judged wait, and the check says how many.
  - A card that the student removed or the owner deleted fails when it is
    made again. The card that a duplicate was deleted next to doesn't fail.
  - The owner corrected "Je parle jamais de Pierre", and the corrected card
    doesn't count as its old form coming back. "Je parle jamais de Pierre."
    made again does count.
  - A typo that was fixed and then made again fails. Corrected English
    written back fails too.
  - A form that a later correction put back isn't watched.
  - Before `migration_016`, a pair that the same-card rule joins still fails,
    and so does a deleted card that came back. Otherwise, both checks wait.

  A messy student passes every check too, except for the one known repeat
  after a detour (`detourRepeats`). The messy student has an old copy of the
  app that deals cards on opening, class notes that arrive in the middle of a
  set, reloads, and detours into a lesson. Both simulated students are judged
  on every check except "FSRS's predictions match your results". Their memory
  is deliberately unlike FSRS's model, so that check would pass or fail by the
  luck of the random seed. That check has tests of its own.

  A lesson gone through again (2026-10-27) passes every check. Its set is on
  record as practice, and its answers are never counted. The same answers
  with no such record fail. The suite also checks the records the app writes:
  an answer's settings, and each set dealt. Each new card in a set's record
  carries how often it's said, as the app read it.
- `status-daily` tests the status check of every student,
  `api/_lib/statusDaily.js`, against a stand-in Supabase with three accounts.
  - Each student is judged on their own record.
  - A planted fault is reported against the right student only.
  - An account with no answers is left out.
  - The reports are kept as one row per student, and the latest report is
    read back.
  - Nothing but the reports is written.
  - Before `migration_015`, the reports are still returned but not kept.
- `repeat-checks` tests the checks for repeated cards (2026-10-06). It runs
  against `tests/fake-supabase.mjs` and a stand-in for Anthropic that answers
  the same-or-different question.
  - The morning run, `judgeLookalikes`, asks about look-alikes in study,
    newest first, up to the cap for each student.
  - Every verdict is kept with both cards' ids and text, the question's
    version and the model. The check judges with the verdict at once. A pair
    called one card fails "No card is in your deck twice", and the check names
    the pair.
  - The next morning, the run asks about the next pairs, and no pair is asked
    twice.
  - When Claude is down, or one call of two fails, those pairs are left for
    tomorrow, and the run says so.
  - Nothing is started past its time limit.
  - Nothing is asked before `migration_016`, or by the read-only check.
  - Each student is judged on their own deletions and removals.
  - Drills of different verbs aren't look-alikes. The same words or list parts
    in another order are look-alikes, such as foisydm's "amener / apporter"
    and "apporter, amener (ici)". So is "ils/elles" written for "ils". "pas
    mal" and "pas mal (quite a lot;)" aren't one card by the same-card rule.

  The suite also tests the test of the question, `api/_lib/repeatsChecks.js`.
  - The test's cases are the cards put away as a repeat, each with the card
    it repeats, and the cards that are one item of another card's list. Each
    of these is joined by the same-card rule or put to Claude. The cases also
    include the keep-apart pairs, among them what a list only seems to hold.
    None of the keep-apart pairs is surely one card.
  - Each case is asked three times. The result is kept as kind `repeats`, and
    it is pass, mixed or fail.
  - The test waits before `migration_016`, and nothing is kept when Claude is
    down.
  - The suite checks when the test is due, and which daily schedule runs it.
    `runFirstDue` runs its own slot's test first, so no fifth cron job is
    needed.
  - The red dot shows only for a case that passed before a change to the
    question. The red dot is the alert for a case that passed before a change
    to how Claude is asked and fails after it.

  It also tests `scripts/record-cleanup-reasons.mjs` against a stand-in
  Supabase.
  - A dry run only reads.
  - `--apply` refuses to run before `migration_016`, and it backs up before
    the first write.
  - The script writes only the reason, the card repeated and the time. It
    writes them only on rows that are still out of study and have no reason.
  - It leaves alone a card that is back in study.
  - A second run writes nothing.
- `answer-checks` tests Claude's marking of disputed answers, in
  `api/_lib/answerChecks.js`, `evalRuns.js` and `evalStatus.js`, with a
  stand-in for Anthropic.
  - Every verdict is saved with both sides of the card, what was typed and
    Claude's reason.
  - What Claude should have said is taken from what the owner already did,
    for every combination. This is the owner's call. On another student's
    answer, it is taken only from a mark the owner made.
  - Only the admin may list or mark answers.
  - There is no test to start by hand.
  - The test the server runs asks only about answers that have a call. It
    asks about each one three times, with the app's own question and model.
  - A refused key skips the run.
  - The suite checks when a test is due.
  - The red dot shows only for a case that passed last time and fails now,
    and the case is named.
  - Before `migration_015`, the test waits instead of failing.

- `marking-checks` tests the test of how the app marks the owner's Spanish
  answers, `api/_lib/markingChecks.js`, with a stand-in for Claude.
  - What the owner counted as right or wrong is taken from the owner's disputes.
    Accept anyway, or Claude's accept, means right. A refusal the owner moved on from
    means wrong. It is also taken from the class sentences the owner decided.
  - Each answer is marked again the app's way. The answer key goes first, and
    Claude is asked three times only where the key can't settle the answer.
  - Where the English says only "you", the key doesn't mark the tú form
    Wrong where it has the usted form, or the other way round, or the tú
    form where it has the ustedes form (owner, 2026-11-26). Claude judges
    those answers. With no "you" in the English, as in "He wants to buy the
    house.", "quieres" stays Wrong. Another form of the verb is still Wrong
    by the key. "LA" for Los Ángeles is Right by the key, after the owner's
    Accept anyway.
  - The counts are kept apart for Exercises, Dialogues, Flashcards and class
    sentences. Flashcards joined on 2026-12-21, French and Spanish, from the
    owner's disputes on cards. An Almost agrees with the owner's "right", and
    is counted. A refusal of an answer already marked Almost is no call.
  - Nothing is asked or kept before `migration_037`.
  - The red dot shows only for a case that passed before a change to the
    marking, and the case is named in plain words.
- `notes-checks` tests Claude's reading of class notes against the owner's
  corrections, in `api/_lib/notesChecks.js`. It uses a stand-in store,
  notebook and reading.
  - The suite checks what each correction is a case of. An edit that changed
    nothing isn't a case.
  - It checks how a correction's class is found: from the card's own dates,
    or else from the class before the correction whose text holds the card.
  - It checks how a reading is judged. The judging catches the same stray
    letter or gloss coming back, a note put back on the back of a card, and a
    deleted card or rule made again in other wording.
  - Only the admin sees the list.
  - There is no test to start by hand.
  - The test the server runs reads each class three times, once for all of
    the class's cases. The results are counted and kept. Nothing is read past
    the time limit.
- `status-script` tests `scripts/status-check.mjs` against a stand-in Supabase
  that holds a simulated student's record.
  - `--test-app` runs the flashcards check of the owner's test app. It judges
    the admin's record only, and it starts each problem with "Test app:". It
    leaves out what `--everyone` already says, only reads, and keeps its own
    list of the problems it raised.
  - The script finds the admin's account without being told it. It reads
    every page of answers and runs all fourteen checks. It exits with code 1
    only when a check fails.
  - `--email` names another account.
  - The script says plainly when `migration_013` or `migration_016` hasn't
    been run.
  - `--all` lists every detail.
  - The script sends nothing that could change the database, and the suite
    judges each request by its kind. Reading a table or the list of accounts
    is a read. So is asking one of the database's own functions that its
    migration declares unable to change anything, such as `plan_usage`, which
    asks the size of the free plans. Anything else counts as a write.
  - The script reads Claude's verdicts on look-alike cards, why cards were
    taken out, and the owner's corrections. A verdict that one card is in the
    deck twice fails, and so does a deleted card made again. The check names
    each one.
  - `--everyone` runs the flashcards check of every student who has answered.
    It reads every line of every check, where a report otherwise keeps the
    first six lines of each check. A problem past the sixth line, such as the
    seventh repeated card, is therefore raised too. `--test-app` reads every
    line in the same way. `--everyone` also reports what the server's daily
    run last asked Claude about look-alikes, and what is left for tomorrow.
    It also reports the three
    tests of Claude's work. It names a slip after a change to the question,
    and it says when a daily run couldn't ask Claude. When either of these is
    new, the script exits with code 1.
  - With `--record`, the script keeps a record of what it raised, and the
    suite gives the script a home folder of its own for that record. The next
    run then says nothing new and exits with code 0. A daily run that couldn't
    ask Claude is raised under a line whose text never changes, and the error
    is printed on its own line beneath it. The error holds a count of pairs
    and a request id that change every morning. Keeping them out of the line
    means the same failure the next morning is reported as raised before, not
    as new, and the script exits with code 0.
- `feedback-review` tests Claude's review of feedback and what the owner does
  with it, in `api/_lib/feedbackReview.js`. It runs against an in-memory store
  and a stand-in for Anthropic that counts calls.
  - A student's newest feedback is reviewed in one call, with the student's
    own card and any screenshot. The reply comes in a fixed shape, and nothing
    is reviewed twice.
  - Only the owner may apply, revert or remove, and a refused request spends
    nothing.
  - Apply rewrites the card in place and leaves its schedule untouched. It
    never rewrites the owner's card with the same front. It refuses a card
    edited since the review, and a fix that would duplicate another card.
  - Remove card archives the card with its answers and schedule.
  - Revert puts the card back and reopens the entry. It never undoes a later
    edit.
  - An app problem keeps its brief and suggests no card.

- `podcast-feed` tests how the Podcasts module reads RFI (Radio France
  Internationale) and Spotify, in `api/_lib/podcastSource.js`. It uses short
  made-up French written in RFI's own markup, in `tests/fixtures/podcasts`.
  For the Spanish podcast ¡Cuéntame! it uses a made-up feed and a made-up
  transcript document in the same folder, and checks that an episode's
  transcript is the Google Doc its notes link, that the lines above the story
  are dropped, that the story is cut into paragraphs of whole sentences, and
  that Google's download host is read only when Google Docs sends the request
  there. `podcast-marking` checks the Spanish app's side of the server: each
  app follows and refreshes only its own language's podcasts, the questions
  and the marking use the Spanish wording, a passage has no place in the
  recording, and an added word goes to the Spanish cards. `podcasts`, the
  browser suite, opens the owner's Spanish app on a made-up episode of
  ¡Cuéntame!: My podcasts and Episodes list the Spanish podcast only, a
  passage has no Listen button and the play bar no "Stop at questions", and
  "Add to my cards" asks for a Spanish card.
  - A feed's episodes come newest first, each with its title, date, page, MP3
    and length. The page address has no tracking query. The MP3 address uses
    `&` and never `&amp;`.
  - An episode page's transcript is read paragraph by paragraph, with no
    markup and no "Voir plus". Its stories are read with their start times,
    headlines first, and only from the chapter list before the transcript.
  - A page with no transcript, or a page of nonsense, gives nothing instead
    of throwing an error.
  - Listen's times, from `src/lib/podcastTiming.js`, start as far into a
    story's time as the passage is into the story's text.
  - RFI's word times, read by `src/lib/podcastSync.js`, line up with the
    transcript letter for letter. A paragraph that RFI changed is left without
    times, and times are never placed on a guess. The times are grouped in
    sentences, and a passage is timed from its first word to its last.
  - Every Spotify link that a student copies is accepted, and anything else
    is refused. A title, even cut short, finds its RFI podcast and episode. A
    title from anywhere else finds nothing.
  - The module reads only RFI and Spotify, over https. It doesn't follow a
    redirect elsewhere. A 500 error becomes a plain sentence.
  - Where this machine has Postgres, `migration_017` loads after every other
    migration, twice. It lets a student read only what is theirs.
- `podcast-marking` tests the Podcasts server, `api/_lib/podcasts.js` and
  `podcastQuestions.js`. It uses a stand-in for Anthropic whose calls are
  counted at the network level, and a stub fetch that serves the fixtures.
  - An episode's questions are written once. A second request in the meantime
    is told to wait and is never charged.
  - Claude's passages are checked against the transcript. They are keyed by
    their own French and kept in the episode's order. There are never more
    than `MAX_PASSAGES` of them.
  - The verdict is "Right" only when every idea was caught.
  - No answer is given a come-back date, whatever its verdict.
  - An answer is saved for its own student only.
  - A reply that can't be read saves nothing.
  - A failure is kept on the episode as a short code, and students can read
    the episode. Anthropic's own message is never kept there.
  - With no key, no call is made. Anyone but the owner gets a 403 response.
  - RFI's word times are sent only when they match the transcript. When they
    don't match, when RFI is down, or when the guid (the episode's id in the
    feed) isn't RFI's, no times are sent, and no error either.
  - For a Spotify link whose podcast's feed is down, the student is told that
    RFI couldn't be reached. The student is never told that the podcast isn't
    RFI's.
  - A word's noun is kept plural, with "les", when it is used in the plural,
    as in "les vacances".
  - Add to my cards inserts one new row with no schedule. It shows "In your
    deck" for a card the student has, and it leaves a removed card removed.
    Nothing is added on a guess.
  - Before `migration_017`, every action says the database needs its update.
- `phrases` tests how often a card's French is said, counted as a whole
  phrase, in `scripts/phrases.mjs` (2026-10-14). It counts on a few lines of
  Lexique, a French word database, and on subtitles written for the test.
  - A word in its dictionary form is counted in all its forms. A word written
    in one form is counted in that form.
  - An article and one word count the noun in all its forms. Where the noun's
    spelling is shared with a verb, only the noun's share counts.
  - Before more words, the article stands for any article. "un de plus" is
    never counted as "de plus".
  - "se" and "son" stand for any word of their kind.
  - Whoever or whatever comes after a verb ends the phrase.
  - Choices are counted apart. Choices are a list of words, with or without
    articles, or a slash inside a phrase.
  - "est", "a", "as" and "sens" count in full where the card spells them that
    way.
  - "œ" is read as "oe".
  - A card said fewer than 5 times is given 0.
  - Drills, notes and patterns are not counted.
- `answer-decisions` tests that the owner's decided answers count for every
  student. The owner said on 2026-11-29: "it's an objective question, not
  subjective per student". The suite covers `migration_039`,
  `src/lib/answerDecisions.js` and `scripts/answer-decisions.mjs`, with no
  database.
- `caderno` tests the linked Spanish caderno (2026-11-02). The caderno is the
  Google Doc in which Laura Caufour, who teaches the owner's classes, writes
  up the owner's Spanish classes. The French sync reads it, on the Spanish tables
  (`migration_023`). `syncUser` runs with the stand-in database
  `tests/fake-supabase.mjs`, a stand-in Google Doc and a stand-in Claude.
  - Each class Laura adds becomes Spanish cards on its own.
  - A line is read once.
  - A word the owner already has only gains the class date.
  - Nothing reaches the French deck.
  - The caderno's dates are read as it writes them, such as "27 de octubre",
    with no year.
  - The classes of 8–27 October were put in by hand on 2026-10-27, before
    there was a link. Their lines on a card count as read, and a line that
    Laura added since is read.
  - The real save runs on a real Postgres, with the live deck's date column.
- `es-exercises` tests the Spanish Exercises (2026-10-24). Exercises holds
  every written exercise of every lesson sheet. The student answers one item
  at a time, the answer key or Claude marks the answer, and the answer is
  kept. Claude and the database are stand-ins.
  - Every lesson's exercise file is complete and answerable. Each item has a
    prompt. A gap item has one list of answers per blank, and every other
    item has an answer. The key marks its own answers right.
  - The key ignores capitals, punctuation, "¿" and "¡". It ignores every
    accent except one that changes a verb's tense (owner, 2026-10-26). So
    "esta de mal humor" for "está de mal humor" is right, "hablo" for "habló"
    is Almost, as on the cards, and "sólo" for "solo" is right.
  - Almost is the verdict for the key's words with only small slips, however
    many (owner, 2026-11-07). Almost counts as right in the figures and stays
    "almost" in what is kept. Words that might be just as right, such as
    "cansada" for "cansado", go to Claude.
  - An article or demonstrative of the wrong gender, number or distance is
    Wrong (owner, 2026-11-28), as in "la despertador", "la mapa", "las
    problemas" and "este días", and "estos" where the answer is "esos" and
    the item says "cerca de ti" (near you). Why? says what is wrong, why, and
    the right word. A word off only by a final s, such as "nuevo" for
    "nuevos", goes to Claude. So does an article that differs only in gender
    before a noun that can be either gender, such as "una turista".
  - Claude's marking instructions never contain a double quotation mark,
    because one cut Claude's replies short. A reply that ran out of room is
    still used.
  - "My answer should be accepted" (owner, 2026-11-07) makes Claude look
    again. Claude accepts, rejects with a reason, or says it isn't sure.
    Accept anyway asks no one. Every press is kept. An accepted answer shows
    as Right, and from then on the key accepts it before Claude is asked.
  - A true-or-false pressed the wrong way is wrong without asking Claude.
    Free writing goes to Claude unless it is the example word for word.
  - The server marks with the sheet's own item, whatever the page sends. It
    asks Claude only when the key doesn't settle the answer. It keeps every
    answer for the student who gave it, and it says so when the table isn't
    there yet. With no key, nothing is asked and nothing is kept. A reply from
    Claude that can't be read keeps nothing.
  - A hint (owner, 2026-10-26) shows the first letter of each word of the
    key's first answer, with the rest as "_". Each press shows one more
    letter, until the whole answer shows. How far the hint went is kept with
    the answer (owner, 2026-11-07). Before `migration_026`, the answer is kept
    without it.
  - "Why?" under a miss (owner, 2026-10-26) gives a reason for every miss
    that the key marks. The reason is the accents that change the tense, as
    the key writes them, or a true-or-false pressed the wrong way.
  - The exercises the owner took out on 2026-10-25 stay out: a sentence of
    the student's own, anything about the student, a question to write, an
    answer about the text, and a yes or no in a full sentence. Every other
    item is still there, numbered 1, 2, 3 on the page.
  - Lessons 9, 10, 11 and 13 open with the present tense as gaps, an exercise
    the sheets don't have (owner, 2026-11-02 and 2026-11-07). The gaps cover
    every form of hacer, with salgo, pongo and traigo; of ver and venir; of
    decir, deber and dar; and of poner.
- `es-dialogues` tests the Spanish Dialogues (2026-11-07). Dialogues shows
  each lesson's text in the sheet's English, a sentence at a time, and the
  student types it back into Spanish. Claude and the database are stand-ins.
  - Every lesson with a text has its dialogue, in the same four stages as
    everywhere else. Lesson 8's annex shares Lesson 8's dialogue.
  - Cutting the text into sentences loses no word. Every sentence has its
    English and its Spanish. No box asks for one word when there is a sentence
    to go with it.
  - The sentences stay where they are, because answers are kept under a
    sentence's place. A sentence added or taken out would move every answer
    after it.
  - The key marks a sentence's own Spanish right, with or without accents,
    except an accent that changes the tense. Other words go to Claude, and any
    correct Spanish can be right.
  - A round is every sentence, then each sentence that was Wrong once more.
    An Almost counts as right (owner, 2026-11-07). The round is worked out
    from the answers alone. An unfinished round carries on through the day, a
    finished round ends where it ends, and the next answer starts the next
    round. Each morning, from 4am, every text starts from its first sentence.
  - The app never asks for a text to be done again (owner, 2026-11-07). The
    list says only how many times the text has been gone through, and when.
  - The server marks with the sheet's own sentence, whatever the page sends.
    It keeps the answer with the exercises' answers, under a key of its own.
    The Exercises page and the Dialogues page each read only their own
    answers.
  - The tutor is told about a text as an exercise with no number, named by
    its title.
- `es-lesson-test` tests the Spanish lesson test (2026-11-25). The test asks
  a sample of a lesson's cards, exercise items and dialogue sentences, and the
  student passes at 80% in every part.
  - Up to 20 questions of each part are asked, and a smaller part is asked in
    full. Exercise items come from every sheet.
  - Every question picked is asked (owner, 2026-11-26: "you are supposed to
    give me 20 questions for each section"). Nothing counts without being
    asked: neither something answered in the last 7 days nor a card never
    studied. A test begun before 2026-11-26 asks what it had counted without
    asking.
  - Every Spanish lesson's test has three sections: Vocab, Grammar and Sentences
    (owner, 2026-11-28: "update all lesson tests to match lesson 1 test
    format"). A test begun before that day keeps its own design.
    - Vocab asks up to 20 of the lesson's word and short-phrase cards. A
      sentence card is never in Vocab.
    - Grammar asks only the sheet's rule exercises, Conjugación and
      Gramática. Each rule exercise gets an equal share of the 20 questions.
      Lesson 1 has one rule exercise, ser in the present, with 16 sentences,
      so its test asks all 16.
    - Sentences asks up to 20 whole sentences to translate. They come from
      the dialogue's lines, the sheet's sentences to translate and the
      sentence cards. Sentences also takes the Lectura and Comprensión
      escrita exercises, which are answered into English. A sentence written
      in more than one of these places is asked once.
    - A sentence card is any card in a section of sentences, such as
      "phrases" or "estarphrases", or any card of 5 words or more.
    - The sheet's word list ("How do you say … in Spanish?") is left out,
      because its words are the cards'.
  - The test leaves out every exercise that can only be answered with the
    lesson's text in front of the student. Such an exercise has a
    true-or-false item or a free-writing item, or its instruction sends the
    student to the text or the dialogue (owner, 2026-11-26: "don't ask me
    questions about the dialogue, it's just a translation exercise from
    english to spanish. the dialogue isn't even loaded"). Examples are
    Lessons 1–6's true-or-false Comprensión escrita and Lesson 17's pronouns
    in the dialogue.
  - Of the picked word cards that go both ways round, half show the English
    for the student to type the Spanish, and half show the Spanish for the
    student to type the English, at random (owner, 2026-11-26: "should be a
    mix"). A card that goes one way only, such as a drill, is asked its one
    way.
  - Passing needs 16 of 20 in every part, so one weak part fails the test.
  - A card's first test answer counts, and a correction replaces it.
  - In a passed lesson, the cards answered right are scheduled about 3.5
    times later. A card answered wrong is scheduled exactly as before.
  - The test's flashcards are dealt as a test's cards, and their answers can
    count, through `testCards.record` in `FlashcardApp`. Until 2026-11-29,
    they were dealt as practice.
  - No question repeats another in the same test. In a test that keeps the
    design from before the three sections, Grammar takes only the phrases of
    a word list, never its single words (2026-11-28).
- `es-mastery` tests how well each Spanish lesson is known (2026-11-25). The
  Grammar and Text figures come from the Exercises and Dialogues answers, and
  each lesson gets a rating.
  - An item's first answer counts. A redo replaces it only a week or more
    later, so a redo the next day changes nothing.
  - In a dialogue round, the second try after a miss never counts.
  - Almost counts as right, and it is counted. An answer typed after Hint is
    not right. An answer kept before hints were recorded counts as typed
    without one.
  - Grammar and Text are out of every item and sentence, tried or not.
  - Lesson 8's time-and-date sheet counts toward Lesson 8.
  - The rating is Not started when nothing is answered. It is Learned only
    when every part is at 80% or more, and Learning otherwise.
  - Study days come from every answer, split into items and sentences.
  - An answer said in a live class (`marked_by` 'class') keeps its verdict.
    Stats never marks it again against the key, as it does other answers.
- `fr-exercises` tests the French Exercises and Dialogues (2026-11-25; owner:
  "extend the spanish dialogue and exercises modules to french"). They use
  the written exercises of Laura Caufour's French sheets and each lesson's
  text. The key or Claude marks each answer, and the answers are kept in
  tables of their own. Claude and the database are stand-ins.
  - Every sheet's file is complete and answerable, and it has no
    free-writing item. The key marks its own answers right.
  - Every sheet is in exactly one place in the sidebar's groups, in course
    order. Every text in the Dialogues list exists.
  - The exercises that the owner took out of Spanish on 2026-10-25 are out of
    French too.
  - The key marks as the Spanish one does, with French words. It sets aside
    capitals, punctuation, hyphens, and every accent except one that makes
    another form of the verb. So "parle" for "parlé" is Wrong, and "ete" for
    "été" is right. A typo is Almost. Another real form of the verb is Wrong.
    An article of the wrong gender is Wrong, as in "le maison", and Why?
    says so (owner, 2026-11-28). A true-or-false pressed the wrong way is
    Wrong, with Vrai or Faux.
  - A French request is marked against the French sheets. Claude gets the
    French instructions, which never contain a double quotation mark. The
    answers are kept in `exercise_answers`, and the disputes in
    `exercise_disputes`. A request with no course is treated as Spanish.
  - The Spanish marking still marks as before. `src/lib/exerciseMarking.js`
    builds the marking for both languages.
- `card-marking` tests how a typed flashcard answer is marked (2026-12-21):
  `src/lib/markingRules.js`, `src/lib/cardMarking.js`,
  `src/lib/cardAnswers.js` and `api/_lib/cardMark.js`, with a stand-in for
  Claude and for the database.
  - Every ruling of the owner's on a card is a case.
  - The key settles what it can, and only a near miss goes to Claude.
  - The server tries the full word lists, the owner's decisions and an
    earlier verdict before it asks Claude.
  - A student without a Claude account gets Almost.
  - `migration_042` runs twice on a throwaway Postgres database. A student
    can't write a verdict in Claude's name or read another student's answers.
- `near-words` tests that the lists of real words one letter from the
  course's words cover what the lessons have today (2026-12-19, and full word
  lists since 2026-12-21). A word that is one letter away from another word,
  such as "buen" beside "bien", may be the wrong word and not a slip, so the
  answer key leaves it to Claude. If this suite fails after a lesson changes,
  run `node scripts/near-words.mjs` on a Mac: the lists come from the Mac's
  own spelling dictionaries.
- `fr-lesson-test` tests a French lesson's test, and French Stats by part
  (2026-12-01). The owner asked for French and Spanish with "the same
  components at the same level of completion, same evaluation frameworks".
  - Every French exercise goes to exactly one place. It is left out when it
    needs the lesson's text. Otherwise it goes to the word list, which is the
    cards' job, or to Grammar or Sentences. The exercises that the rules name
    go where the rules say.
  - A French lesson's test draws on all of the lesson's sheets and dialogues.
    Leçon 6 has three of each, and Leçon 7's annex belongs to Leçon 7.
  - Every French lesson gets a test with up to 20 questions in each section,
    and nothing is asked twice. The 12 lessons with nothing for a section
    have no such section (owner: "Test the sections it has").
  - Passing needs 80% in each section the test has.
  - French tests are kept under their own key, apart from Spanish tests.
  - A French answer's key leads to its lesson. For example, Leçon 6's second
    dialogue belongs to Leçon 6. Spanish answers' keys still lead to the
    Spanish lessons.
  - French Stats counts Exercises and Dialogues answers in Grammar and
    Sentences. It counts every sheet and dialogue of a lesson in that
    lesson's rows. An answer given in a test always counts.
- `code-review-1` tests the first fixes from the code review of 3 December
  2026, with no database and no Claude call. For example, a conjugation
  table's forms go to their own persons, and a drill accepts "je hais" and
  never "j'hais". The owner's rejected answers stay rejected whatever their
  punctuation, and a Wrong set by the owner's decision stays Wrong after a
  reload. The suite also checks how lesson tests and lesson switches are
  saved. Each is kept whole on the student's account, as one setting for
  all lessons. So each save first reads the account's copy, then changes in
  it only the lessons that this page has changed. A test passed on a second
  computer therefore stays passed when this page saves its older copy.

The `code-check-` suites test the fixes from the code check of 7 November
2026. That code check read all of the test app's code and listed 411 numbered
problems. None of these suites uses a browser. They run what can be run as
a function, on stand-in data where it needs any. They check what lives in a
page or a hook by reading its source for the rule that the fix put there.

- `code-check-5` covers problems 20–38, in studying flashcards.
- `code-check-7` covers problems 98–113, in feedback, disputes and card fixes.
- `code-check-9` covers problems 64–75, in reading class notes from the
  linked Google Doc.
- `code-check-10` covers problems 122–132, in lesson content. It reads the
  lessons as the app reads them.
- `code-check-11` covers problems 54–63, in the tutor. The tutor panel's
  behaviour in a page, such as focus and scrolling, is only checked here in
  its source. The browser suites run the tutor panel itself.
- `code-check-12` covers problems 114–121, in sign-in, accounts and safety.
  The View users handler runs against a stand-in for Supabase's web
  addresses.
- `code-check-13` covers problems 45–53, 76–79 and 133–139. These are in
  Dialogues, Podcasts, Stats, the look of the app, the iPhone app and the
  database.
- `code-check-14` covers problems 84, 103, 111 and 112, the parts that the
  sixth and seventh batches of fixes left open.
- `code-check-16` covers problems 163–188, tidy-ups in studying flashcards.
- `code-check-17` covers problems 189–197 and 206–222, tidy-ups in flashcards
  and Podcasts.
- `code-check-18` covers problems 232–254, tidy-ups in class notes.
- `code-check-19` covers problems 103 and 304 and tidy-ups 317, 347 and 348.
  Each of these came with a database change, in migrations 031–035, and the
  suite uses a stand-in for the database.

### Suites that drive the app in a browser

- `podcasts` tests the Podcasts pages. It runs on its own dev server, with the
  test account as admin, and the podcast tables and `/api/podcasts` are
  stand-ins.
  - On the students' app, a French student's module switch is Flashcards,
    Exercises and Dialogues, with no Podcasts. On the owner's app, the switch
    has Podcasts.
  - The round trip to Podcasts and back works both ways, on the rail and at
    full width. The rail is the sidebar minimized to icons. After the round
    trip, the same card and the same counter are on screen, and no card was
    written.
  - Episodes lists nothing to try again, and a passage missed before
    2026-10-19 stays answered. The suite gives the student more answers than
    Supabase returns in one request. The page reads them a page at a time, so
    the newest still count. The lists never ask for the transcript or for the
    server's notes on the questions.
  - The Transcript tab is one untitled section until the stories are placed.
  - An episode has a play bar and tabs. Listen starts `LISTEN_LEAD_S` seconds
    before the passage.
  - With word times, the sentence being said is lit. After the student
    scrolls by hand, "Follow the audio" appears. A click on a sentence plays
    the recording from it.
  - Stop at questions pauses after each unanswered passage, with its answer
    box ready. "Continue listening" picks up where the recording paused, and
    the Stop at questions switch is remembered.
  - The suite checks answering, the verdict, the feedback and the good
    answer.
  - Add to my cards sends one request. No card is written from the browser,
    and the deck isn't fetched again. The page shows "In your deck" and "You
    removed this card earlier".
  - The tutor is told about the episode.
  - The first open of an episode waits while the questions are written.
  - The suite checks My podcasts and the Spotify box.
  - After a refresh, the episodes are listed before the server has answered,
    and the deck isn't gone through to list them (2026-12-16). Signing out
    clears what the browser kept.
  - Before `migration_017`, the page shows a plain message.
- `layout` tests that the card fits the window at 7 heights. The tutor moves
  the content column and **never** moves the sidebar. The feedback panel moves
  nothing, on Cards and on Stats.
- `panels` tests that the tutor and the feedback panel are never open at the
  same time, and that a click outside a panel closes it. It checks the
  direction in which the tutor reflows the page. The feedback panel sits in
  the sidebar and never covers the card. Its draft survives every close.
  Sending clears the draft and shows a toast, a short message that appears for
  a moment. The flag on the card opens the feedback panel about that card.
- `sidebar` tests that the sidebar minimizes to a rail 64px wide. The rail
  shows icons with titles and one marker, and the feedback icon sits under the
  avatar. The account menu isn't clipped. The choice survives a reload.
  Opening feedback widens the rail, and closing feedback puts it back.
- `lesson-sync` tests that a new account ends up with every lesson in its
  deck, and nothing else. L'impératif is checked card by card: each card is
  correctly keyed and studiable, and its notes are readable.
  - A second visit writes nothing.
  - An existing deck gains L'impératif, and the student's own cards and their
    scheduling stay untouched. This includes a card whose front a lesson also
    ships.
  - A lesson card that the student removed stays out of study. A card that a
    lesson dropped and then has again comes back (2026-10-06).
  - A dropped lesson card that a class of the notes landed on stays as the
    student's own. A dropped lesson card with no class date is removed.
  - Before `migration_016`, the deck load asks for `archived_reason`, which
    that migration adds. The database refuses the request, the app makes it
    again without that column, and the deck loads.
- `lessons` tests L'impératif's notes panel. It checks the panel's tabs and
  the rules its layout keeps, all read back from the lesson data. It also
  checks that the lesson's set starts at card 1, and that the lesson's
  progress shows in the top bar.
- `motion` tests that the page holds still on every frame while the feedback
  panel opens and closes, and that the panel fades in and out instead of
  popping. It also checks that the tutor moves on the same clock as the page
  it moves.
- `regressions` holds bugs found by using the app, each with the check that
  would have caught it.
- `reflow` tests what moves along with a reflow. A reflow is the content
  column narrowing or shortening, over 420 ms, when a panel opens. The bars
  and buttons above the card hold still. The card animates instead of
  popping. The feedback sheet stays inside the window. The panel and the page
  agree on either side of the reflow floor.
- `answering` tests answers that reach FSRS by an unusual route.
  - An accepted dispute shows green and is kept through a reload. Moving on
    while the check runs keeps the first mark and leaves every other card
    alone.
  - A grade can be corrected with Previous card.
  - The suite checks Escape, and tapping the card with an answer typed.
  - A failed save is shown and tried again.
  - A card that another window answered first keeps that answer's schedule.
    The second answer is kept as practice.
  - Each answer is saved to the way round it was shown, and it is kept as a
    record. The suite uses two words, one asked each way, because a word is
    asked one way a day.
  - The suite checks a correction and a failed save when a word is in the set
    both ways.
  - Changing the direction deals the rest of the set again.
  - Reset all progress resets both ways and clears the streak. When the
    database won't clear the streak, the app says so.
  - Typing is the remembered default.
- `cards` tests that the gloss, a short explanatory note, is stripped from the
  French prompt, and that the banner shows the student's answer. Tapping the
  card continues, and giving up still shows the answer. Remove card posts
  `{ action: "remove", row_id }` and never deletes the row. It asks a student
  only a plain yes or no, and it sends no correction.
- `stats` tests the Stats page, counted from its own fixture of cards and
  answer records. A fixture is the sample data a suite runs on.
  - Today's cards split into three kinds: new, reviews and retries. The three
    add up.
  - "Right first time" is out of the new cards and reviews.
  - The chart shows the last 7 days and the new cards met.
  - The page shows the days studied and the calendar's legend.
  - The page shows seen, about N remembered and not yet seen, for the deck and
    for each area, with each figure's change over 7 days.
  - The page has no By type, Hardest cards, "Coming up" or "mastered".
- `stats-copy` tests the copy of the student's answers that the browser keeps
  for the graph on Stats (2026-12-15). The suite holds the server back to see
  what is drawn before it answers.
  - The first visit waits for the server. The next one draws the graph at
    once, also after a refresh on Stats, and asks only for newer answers.
  - Answers given here since count at once, and one given on another device is
    added when the server answers.
  - Once a day the whole record is read again. It brings an answer saved late
    and drops one that never reached the server.
  - Signing out clears the copy. With storage refused, the graph still comes
    from the server.
- `types` tests the Grammar, Vocab and Phrases filter, and that Stats has no
  By type panel.
- `session` tests working through a set to its checkpoint, the screen at the
  end of a set. Continue deals the next set without repeating a card. The
  suite checks what the keyboard is allowed to touch. FSRS gets each card's
  first answer of the day, and the retry after a miss (2026-10-14). FSRS gets
  nothing for a card answered again with Previous card.
- `set-size` tests that "Cards in a set" (20, 30, 50 or 100 cards) changes the
  set on screen as well as the next one.
  - The counter changes at once.
  - The card on screen, every answer and the retries lined up are kept.
  - Only the cards not yet reached are added or taken away, and the added
    cards are recorded for the status check.
  - A size below the card on screen ends the set on that card.
  - At the end of a set, the new size waits for the next set.
  - The size is kept through a reload.

  The suite routes in a deck of its own, with 30 due cards and 130 new cards,
  because the stand-in deck is too small for a set of 30.
- `practice` tests going through a lesson again (2026-10-27). Once all of a
  lesson's cards are answered, its checkpoint offers "Go through the lesson
  again". That button deals every card of the lesson, marked as practice. It
  records each answer as uncounted and writes no card's schedule. A practice
  set under way carries on after a visit to Stats. A finished practice set is
  never waiting on the way back, whether from Stats, from Cards or after a
  reload.
- `statusline` tests the records that the status check reads, as the app
  writes them. Before `migration_013`, an answer refused because of its
  settings is saved without them, and the set record is tried once. After
  that migration, every counted answer carries its settings, and every set is
  recorded, with one entry per card. The suite also checks that there is no
  Status line in the profile menu and no alert on the avatar, for the admin or
  a student. This holds even on a record that a check would fail, because the
  checks run each morning outside the app. The suite starts its own dev
  server, with the test account as admin.
- `settings` tests "How much to remember". The study day is recorded once a
  day, and the server is asked once, with the student's time zone. There are
  four choices, and a new student starts on Automatic. Each choice saves what
  it says. Before `migration_012`, nothing is written, and the dialog says the
  standard settings are in use.
- `tutor` tests that the tutor's answer renders as it streams in. It checks
  the deck context that the endpoint is sent, and editing a proposed card
  before it is written.
- `tour` tests the first-visit tour, as a brand-new student whose empty deck
  the lesson sync fills.
  - The tour comes up by itself, and seeing it is saved to the account.
  - Each step lights and outlines the right part of the page.
  - A step that asks the student to do something moves on once it is done.
  - Highlights appear in place, sampled every frame.
  - A click on the dimmed part does nothing. Enter on a step that only
    explains leaves the card alone.
  - The tour never comes up again after a reload or on another computer.
  - A student with answers, marked by the old `tour_seen`, also gets the tour
    once.
  - The suite checks "Take the tour again".
- `es-lesson-test-page` tests the lesson test by kind in the browser
  (2026-11-26; on French Leçon 1 since 2026-12-12, as every Spanish lesson
  now has the test of sentences alone). Everything is answered on the test page itself, flashcards
  too (owner: "the test should be self-contained"). Opening the test leaves
  the page at its top (owner: "it took me to part 4 first"). A reload brings
  the student back to the same place on the page (owner, 2026-11-28: "every
  time i hard reset the page it goes to the vocab section"). The page
  remembers, for that browser tab only, which question is at the top of the
  screen and how far it sits from the top. The answers load after the page
  draws and push the questions down. So for 5 seconds after a reload, or
  until the student scrolls, the page puts that question back in place on
  every frame. The page also has a "Restart this test" link (owner, 2026-11-28:
  "also need a way to restart test"). After the student confirms, the app
  starts a new test with fresh questions. The answers already given are
  kept, but they make no result, and the last result stays as it is.
  - Lessons has "Test this lesson" on a Spanish lesson, and it opens the test.
  - After Start, the page is still at its top, and no answer box has the
    cursor.
  - The flashcards are asked on the page, one at a time. The right answer is
    marked Correct, a wrong one is not, and Next moves to the next card.
  - Under a missed flashcard, the test has the "My answer should be
    accepted" link, as Cards has (owner, 2026-11-26: "there should be a my
    answer should be accepted link, as with the flashcards"). Claude judges
    the answer. An accepted answer counts as right, and the app keeps it as
    one of the card's answers from then on. When Claude refuses, the page
    offers "Accept anyway". The card's answer is kept when the student
    presses Next, with the verdict as it stands then.
  - There is no button that sends the student to Cards, and there is no Hint
    anywhere.

  The Spanish deck is a stand-in. It holds Lesson 1's first 25 cards, each
  studied Spanish side up 30 days ago, so every one of them is asked.
- `es-shared-english` tests the same rules on the page. "enseñar" typed on
  the "mostrar" card is right, both words show, numbered, and the answer is
  saved to the card that asked and to no other. "outside", on two cards, is
  asked once in the set. The French half does the same with "travailler" and
  "bosser", and with "casser" and "briser".
- `es-type-bar` tests that the card-type bar on Spanish flashcards has no
  Grammar button (owner, 2026-11-29: "get rid of the grammar section").
  Spanish flashcards are words and phrases only (2026-10-25), so Grammar could
  only ever say "You're all caught up". In Spanish, the bar is All, Vocab and
  Phrases. A Spanish set kept under Grammar from before comes back as All,
  with cards to study. In French, the bar still has Grammar.
- `fr-lesson-test-page` tests a French lesson's test in the browser, and
  French Stats by part (2026-12-01).
  - Lessons has Test on a French lesson, and it opens the test.
  - Leçon 1's test has Vocab, Grammar and Sentences. Grammar is numbered 1 to
    16: être, and every sentence of the sheet's one grammar exercise.
  - A Vocab card is asked on the page. The right answer is marked Correct, a
    wrong one is not, and the answer is saved to the French tables.
  - Leçon 8 has no grammar exercise. It says so before Start, and its test has
    Vocab and Sentences only (owner: "Test the sections it has").
  - The test is saved under French's key, apart from Spanish's.
  - French Stats shows Leçon 1 as Vocab, Grammar and Sentences, with the
    French Exercises answer counted in Grammar. It shows Leçon 8 with no
    Grammar row.

  The French deck is a stand-in. It holds Leçon 1's and Leçon 8's first 25
  cards, each studied French side up 30 days ago.
- `fr-pages` tests the French Exercises and Dialogues pages in the browser
  (2026-11-25). The module switch opens them. The lists show Laura's lessons
  in her stages. A lesson opens with its items. An answer typed and sent is
  marked by the key at once. Spanish keeps its own pages. Claude and the
  database are stand-ins. The page's own server calls fail here, and the page
  must still show the verdict that the key gave.
- `first-load` tests the first load of a visit (2026-12-04). With the
  sign-in's pass run out, the app is on screen from the deck the browser
  kept before the server has renewed the pass, with no "Loading…". The cards
  are read while the question about the account is still unanswered. A
  lesson's test can start from the answers the browser kept before the
  server has sent them. A sign-in the server says has ended leads to the
  sign-in page, and the browser's copies stay. It also tests the copy of the
  answers itself: what is read back, the length limit, and signing out.
- `lazy-page` tests a page loaded on demand that can't be fetched. This
  happens after a release, when a tab still knows the old file's name. On
  2026-11-26, the lesson test went blank with "Failed to fetch dynamically
  imported module". The app reloads instead of going blank
  (`src/lib/lazyPage.js`). It reloads at most once a minute in each browser
  tab, so a page that is really missing shows its error instead of
  reloading for ever.
- `ready-pages` tests what is downloaded before it is asked for (2026-12-16).
  - Once the cards are on screen, the code of this course's other pages is
    downloaded, and never Podcasts for a student. A download that fails
    doesn't reload the app, and the page still opens.
  - Opening a lesson downloads its PDF. Lesson notes then shows it with no
    second download, also after a refresh with the server held back. One kept
    for over a day is shown and downloaded again behind it. Signing out
    clears it. The PDF is made up in the suite.
- `sidebar-tabs` tests the sidebar in every tab. On 2026-11-26 the owner
  asked: "cards, exercises, dialogues change from tab to respective tab, but
  lessons, stats, and tutor should be the same for each ... for both spanish
  and french". For Podcasts the owner asked: "my podcasts and episodes should all
  just be under my podcasts".
  - Flashcards has Cards, Lessons, Stats and Tutor. Exercises has Exercises,
    Lessons, Stats and Tutor. Dialogues has Dialogues, Lessons, Stats and
    Tutor.
  - Lessons and Stats opened from Exercises leave the sidebar in Exercises,
    and Exercises there opens its page again.
  - A lesson picked under Lessons opens in the tab the student is in: its
    sheet on Exercises, its text on Dialogues, and its cards on Flashcards.
  - Podcasts, where it shows, has My podcasts, with All episodes under it,
    and no Episodes item of its own.
- `tutor-image` tests a picture pasted into the tutor's box (owner,
  2026-10-18: "i should be able to copy paste an image into the tutor so
  tutor can have context for what i'm talking about"). Since 2026-11-01, a
  picture saved as a file can also be added with the paperclip or dropped on
  the page, up to three to a question (owner: "screenshots need to be able to
  be added to the tutor"). A Mac screenshot is saved as a file on the desktop
  and doesn't go to the clipboard. In the suite, the paste is a real paste
  event carrying a picture file, the way a screenshot arrives from the
  clipboard. The drop is a real drop carrying one. The suite answers
  `/api/chat` itself, so nothing reaches Anthropic, and it reads what the page
  sent from the request.

### Markers

The browser suites find parts of the page by markers, never by their text. A
marker is a `data-` attribute in the app's HTML. Finding things by text once
broke many checks: `layoutProbe` matched a line of the tutor's intro
paragraph, and when that paragraph was deleted, every "is the tutor open"
check answered no. These are the markers:

- `data-checkpoint` marks the screen after a set.
- `data-stats-today`, `data-stats-first-time`, `data-stats-trend`,
  `data-stats-chart`, `data-stats-all`, `data-stats-finish`, `data-stats-days`
  and `data-stats-areas` mark the sections of Stats. Each row in Progress by
  Lesson is a `data-stats-area`.
- `data-lesson-progress` marks the lesson's figure in the top bar.
- `data-lesson-toggle` marks the notes button, and `data-lesson-panel` marks
  the notes.
- `data-card-instruction` marks the line above a grammar card's prompt that
  says what to type. `cardBox` in the harness, `tests/harness.mjs`, reads the
  prompt and skips this line.
- `data-tutor-panel` marks the tutor's panel, and `data-tutor-context` marks
  the card chip in its header.
- `data-tutor-pasted` marks the pictures waiting to go with a question, and
  `data-tutor-pasted-remove` marks each picture's ✕.
- `data-tutor-attach` marks the paperclip by the tutor's box, and
  `data-tutor-file` marks the file picker that the paperclip opens.
- `data-tutor-drop` marks the outline shown while a screenshot is dragged over
  the page.
- `data-tutor-image` marks a picture in a sent message.
- `data-proposed-card` marks a card that the tutor offers.
- `data-feedback-sheet` and `data-attach-card` are markers too.
- `data-feedback-draft` marks the dot on the feedback trigger while a draft
  waits.
- `data-feedback-toast` marks the outcome of a send. Its value is `sent` or
  `failed`.
- `data-feedback-dock` marks the slot in the sidebar that the feedback panel
  renders into.
- `data-sidebar` marks the sidebar, which carries `data-minimized` while it is
  a rail. `data-sidebar-toggle` marks the sidebar's minimize button.
- `data-feedback-toggle` marks the feedback trigger.
- `data-report-card` marks the flag on the card.
- `data-add-screenshot` marks the paperclip in the feedback panel.
- `data-feedback-field` marks the message box, which holds an attached
  screenshot.
- `data-fsrs-settings-toggle` marks "How much to remember" in the profile
  menu. `data-fsrs-settings` marks its dialog, whose choices carry
  `data-choice`.
- `data-status-alert` and `data-status` marked the Status line and its alert,
  which were removed. `statusline.mjs` checks that both stay absent.
- `data-tour-root`, `data-tour-box`, `data-tour-hole` and `data-tour-pulse`
  mark the tour, its caption, the lit part, and the outline on what to press.
  The caption's buttons are `data-tour-next`, `data-tour-back` and
  `data-tour-skip`.
- `data-tour-again` marks "Take the tour again" in the profile menu.
- `data-module-switch` marks the module switch, which every signed-in student
  sees on both apps. Its buttons are `data-module="flashcards"`,
  `data-module="exercises"` and `data-module="dialogues"`. The owner also has
  `data-module="podcasts"` in French, and the switch then shows its four
  buttons in two rows of two. The button for the module on screen has
  `aria-pressed`.
- `data-pod-nav="episodes"`, `data-pod-nav="mine"` and
  `data-pod-follow="<slug>"` mark the sidebar's Podcasts items. The switch is
  never a marked item.
- `data-tutor-podcast` marks the episode or passage chip in the tutor's
  header.
- The Podcasts page has its own markers: `data-podcasts-page`,
  `data-episode`, `data-episode-status`, `data-episode-page`,
  `data-audio-bar`, `data-podcast-tab`, `data-passage` with
  `data-passage-state` and `data-passage-kind`, `data-passage-number` (the
  passage's "Question 2" label), `data-passage-listen`,
  `data-passage-answer`, `data-passage-check`, `data-passage-verdict`,
  `data-key-phrase`, `data-add-to-cards` (whose value is the button's state),
  `data-podcast-result`, `data-podcasts-missing` and `data-spotify-link`. The
  full list is in `tests/suites/podcasts.mjs`.
- The tour points at `data-tour="…"` markers, such as `nav-cards`, `card`,
  `well`, `answer-row`, `continue`, `notes`, `avatar`, `profile-menu` and
  `upload`. On the Lessons page, it also uses `data-tour-lesson`,
  `data-tour-study` and `data-tour-include`.

`openApp`, the harness function that opens the app in Chromium, opens it as a
student who has seen the tour, unless it is given `tour: true`.

## Five rules learned from checks that gave false results

**Write each assertion from the requirement.**
A check derived from the code you just wrote can only confirm that code. A
suite once held `ck('sidebar stops above the panel', ...)`, where `ck` is the
function that records one check. The check passed for weeks, but the sidebar
shrinking *was* the bug. The requirement was "the page makes room for the
panel", and the panel never covered the sidebar.

**Never hard-code a number that describes the fixture's data.** Read the
number back from the fixture with `servedDeck()`, which exists for this
purpose. A hard-coded deck size went out of date as soon as the fixture grew.
It then reported a failure that the app hadn't caused.

**Don't assume a number on screen counts the way you would count.** The
`cards` suite asserted that tapping a graded card moved the counter to
`index + 1`. The counter wasn't one running number. Past the initial deck
size, it became "Retry 1 of 1" and started again from one. In roughly one run
in fifteen, the shuffle left the suite on the last card. On those runs, the
app moved on correctly, but the arithmetic read `15 → 1` and failed. The
suite compares the counter's own text before and after the tap, and it reads
the counter *after* grading. Reading it before grading would also pick up the
"· 1 retry to come" that the grade itself adds. The check would then pass no
matter what the tap did.

**Judge a jump against the move it belongs to.**
The `reflow` suite asks whether anything moved too far in one frame. Neither a
percentage nor a pixel count works alone. On a tall window, the card resizes
8px over a reflow, so one 5px frame of that is "63% in a single frame", yet
nobody can see it. On a short window, the same card really resizes 92px, at
about 16px per frame. Any pixel limit loose enough to allow that also lets
through a 12px jump in a 19px move, which is a visible pop. The check needed
both measures: a quarter of the move, with a minimum in pixels under it. The
suite later went one step further, and it measures the card against the page
itself. For each frame, it measures how far the card's edges moved for each
pixel the page moved. A smooth reflow keeps that ratio steady.

**The worst of many noisy samples is not a measurement.** The `motion` suite
asserted that the panel and the page never drifted apart by more than 24px,
taking the worst of about 45 sampled frames. A sample taken just after one
element's style was applied, and before the other's, read a frame of lag of
about 16px that nobody could see. On the close animation, that lag pushed the
worst frame to 32px on roughly half of runs. The typical frame drifted 0–1px
the whole time. The check was changed to judge the median, with a looser
limit on the worst frame. The bug that the check existed for still failed it.
In that bug, the page started two frames early, which separates the edges on
*every* frame. Later, the feedback panel moved into the sidebar and stopped
moving anything, so that check was removed. The suite instead asks that the
page hold still on every frame while the panel opens and closes.

## Adding a card to the fixture

`tests/mock-supabase.mjs` serves the deck. The suites work out what to expect
from that deck, through `servedDeck()` and, in the `types` suite,
`classifyCard`. So adding a card to the deck needs no change to any
assertion.

## Maintenance runners (`scripts/`)

The scripts in `scripts/` are not tests. They are jobs that someone runs by
hand, and they fall into two groups.

The first group works on the live database. These scripts read `.env.local`
and need `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The ones that ask
Claude also need `ANTHROPIC_API_KEY`. They do a dry run by default and write
only with `--apply`, except where the table says otherwise. The scripts that
rewrite cards back up every row they change to `backups/` before writing.

| Script | What it does |
|---|---|
| `fix-multi-sense.mjs` | It scans the whole deck for cards that teach two different words, such as `les frais`, which means both "costs" and "fresh". It asks Claude whether to split or keep each card. It rewrites the original card as the first sense, so the card keeps its FSRS history, and it inserts the other senses as new cards. It shares its prompt and schema with `api/_lib/splitSenses.js` instead of keeping its own copy. |
| `resolve-disputes.mjs` | It works through the unresolved backlog in `feedback_submissions`. It judges each entry, adds accepted answers to `card_alternates`, and marks the row. It leaves alone anything it judges "uncertain". The table marks completion with `status` and `reviewed_at`, as `supabase/schema.sql` declares, and this was settled on 2026-09-12. The script still reads one row first, and it refuses to write columns that it has not seen on a real row. |
| `sort-grammar-cards.mjs` | It sorts every deck's grammar and pronunciation cards. Conjugation drills stay. A rule card with real French under it becomes an ordinary card, and the rest are archived. The owner's hand-made sort, `scripts/data/grammar-sort-decisions.json`, decides the cards it covers. Claude is asked only about the rest, and an answer that fails its checks is left undecided. A dry run writes a proposal file, and `--apply <proposal>` writes exactly that file. Lesson cards and archived cards are skipped. The `grammar-sort` suite covers this script. |
| `reset-fsrs-seed.mjs` | It finds the cards that are still due at the moment the switch to FSRS stamped them, which means they were never answered since. It puts those cards back to not yet seen. |
| `resolve-feedback.mjs` | It lists open feedback, numbered as in the app. It resolves entries by id with a `--note`, which takes them off the admin list. It deletes nothing. |
| `eval-card-rules.mjs` | It puts the cases of the rules for writing a card (`api/_lib/cardRules.js`) to Claude three times each, through the notes readers and the tutor, and says which were followed. It ends with an error when a case is broken in most tries. `--rule` picks one rule, `--runs` sets the number of tries, `--cards` prints the cards, and `--code` tests another checkout's instructions. It reads and writes nothing in the database, and costs a few cents. Run it before pushing a new or changed rule. |
| `status-check.mjs` | It runs the fourteen status checks on a student's live record, and it only reads. `--email` names the student, and `--all` lists every detail. `--everyone` runs the flashcards check of every student and of the tests of Claude's work. The `status-script` suite covers this script. |
| `count-phrases.mjs` | It counts how often each of a student's cards is said, as a whole phrase, in French film and TV subtitles. `docs/scheduling.md` explains this under "How often a card is said". It runs on the owner's Mac, where the subtitles are kept, and it shares the work between the processors. `--email` names the student, `--all` counts every card again, and `--save <file>` writes each card's number to a file. It does a dry run by default. `--apply` saves the numbers through `set_said()` and nothing else, and saving needs `migration_019`. The `phrases` suite covers its matching. |
| `record-cleanup-reasons.mjs` | It is a one-off job. It writes why the clean-up of 2026-10-06 put each card away, from the clean-up's plan (`--plan`) and backup (`--backup`). The reason is `archived_reason` 'duplicate' with `merged_into`, or 'removed'. It needs `migration_016`. The `repeat-checks` suite covers this script. |
| `merge-duplicates.mjs` | It merges cards that have already been judged, one by one, to be the same card. It takes `<verdicts.json> <email> [--apply]`. It keeps the answered card and archives the rest. |
| `answer-decisions.mjs` | It makes the owner's decided answers count for every student (`migration_039`, `src/lib/answerDecisions.js`). With no option, it only reads. It counts the owner's earlier calls that would become decisions, and the answers waiting on the owner. `--unsettled --json` lists the answers waiting on the owner, for the owner's Daily Review page. `--apply` writes the owner's earlier calls as decisions for every student. `--decide <id>`, followed by `accept` or `reject`, writes the owner's answer on one Daily Review card. The script marks nothing twice and changes no card's schedule. |
| `class-check.mjs` | It keeps the exercises and dialogue sentences that the owner says in live Spanish classes with Laura as answers, so they count on Spanish Stats. The Daily Review's nightly run matches each sentence to its item and marks it, and this script does the parts that need no judgment. `items` lists a lesson's items with their keys and answers. `check <class.json>` runs the app's own marking on every sentence that Laura accepted. `save <class.json>` keeps each sentence that has a final verdict as an `es_exercise_answers` row, with `marked_by` set to 'class' (`migration_030`). `save` writes unless it is given `--dry-run`. It refuses when a sentence still needs the owner's call, or when the class was already saved. |

The second group writes files in the repository and touches no database.

| Script | What it does |
|---|---|
| `near-words.mjs` | It writes `src/data/lessons/es/nearWords.js` and `src/data/exercises/fr/nearWords.js`. For every word of the exercises' and dialogues' answers, they list the other real words one letter away. It also writes the same lists for the cards' words, in `src/data/lessons/cardWords/`. It runs only on a Mac, with the Mac's own spelling dictionaries (`scripts/real-words.swift`), and takes 10–15 minutes. Run it again when the lessons, the exercises or the dialogues change, or the `near-words` suite fails. |
| `release-lesson-cards.mjs` | It records new lesson cards in `tests/released-lesson-cards.json`. Run it after adding lesson cards, or the `logic` suite fails. |
| `es-dialogues.mjs` | It writes `src/data/exercises/es/dialogueTexts.js`: each Spanish lesson's text with the sheet's own English, sentence by sentence, for the Dialogues module. It reads the lesson sheets' HTML, which is kept outside the repository, by default in the main checkout's `.claude/spanish-lessons/source`. It stops when the two sides of a line don't come out with the same number of sentences. |
| `es-exercise-texts.mjs` | It writes `src/data/exercises/es/texts.js`: each Spanish lesson's text, for the tutor and for Claude when it marks a question about the text. It reads the same lesson sheets. |
| `es-lessons-index.mjs` | It writes `src/data/lessons/es/index.js`, the Spanish module's list of lessons in course order. Run it after adding a Spanish lesson file. |
| `fr-dialogues.mjs` | It writes the French Dialogues data, `src/data/exercises/fr/dialogueTexts.js` and `src/data/exercises/fr/texts.js`. It reads a folder with one JSON file per text, written from Laura's sheets. Run it again if a text changes. Answers are kept under a sentence's place, so a sentence added or taken out moves the sentences after it. |
| `fr-verb-forms.mjs` | It writes `src/data/exercises/fr/verbForms.js`. The French answer key reads that file to tell a misspelling from a wrong verb form, and to know which accents count. The script reads a file of French conjugations. Run it again when the exercises or the dialogues change. |
| `tense-accents.mjs` | It writes `src/data/lessons/es/tenseAccents.js`, the Spanish words whose accent counts when an answer is marked. Their accent tells one form of a verb from another, as in "habló" and "hablo". The script reads Fred Jehle's Spanish verb conjugation database. Run it again when the lessons or the exercises change. |
| `verb-forms.mjs` | It writes `src/data/lessons/es/verbForms.js`. The Spanish answer key reads that file to tell a misspelling from a wrong verb form. The script reads the same verb database. Run it again when the exercises or the dialogues change. |
