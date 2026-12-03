# Déjà Review

[![Tests](https://github.com/mlboryczka/deja-review/actions/workflows/tests.yml/badge.svg)](https://github.com/mlboryczka/deja-review/actions/workflows/tests.yml)

Déjà Review is a web app for learning French and Spanish from a teacher's
classes. Claude, Anthropic's AI model, turns each class's notes into
flashcards and judges the typed answers that fixed rules cannot settle. FSRS,
a model of how memory fades, decides which cards a student sees each day, so
that each word comes back shortly before the student would forget it. Every
morning the app checks every student's real answers to confirm that the
scheduling was right, and every week it tests Claude's judgments against the
owner's own decisions.

Live at [dejareview.vercel.app](https://dejareview.vercel.app).

![Studying a lesson card, with the lesson's notes open beside it](docs/screenshots/studying.png)

## What a student gets

- **Cards from their own classes.** A student links the Google Doc that holds
  their class notes, and each new class becomes cards within a day, without
  anyone pressing anything.
- **Two full courses.** French has 34 lessons: a 20-lesson beginner course from
  Laura Caufour's LFL METHOD and 14 lessons on single subjects, such as the
  subjunctive. Spanish has a 23-lesson Latin American Spanish course adapted
  from the same method. Each lesson's notes open beside the card.
- **Three ways to practise a lesson.** Flashcards ask its words and phrases.
  Exercises ask the items of its exercise sheets. In Dialogues the student
  types the lesson's text back into the language from its English.
- **A test for each lesson.** A test asks up to 20 questions in each section of
  the lesson, and 80% right in every section passes it. The lesson's cards
  then leave the daily cards and come back less often.
- **A tutor.** Claude answers questions about the card on screen, in French or
  Spanish, and the cards it suggests can be added with a click.
- **Progress figures that say what they count.** Every number on the Stats
  page names what it counts, such as "37 of 50 cards". "Remembered" is FSRS's
  estimate of how many cards the student would get right today, so the figure
  falls when the student stops studying.
- **Feedback reviewed by Claude.** A student can report a bad card from the
  card itself. Claude reviews each report and proposes a corrected card,
  removing the card, or a brief for changing the app, and the owner applies
  the proposal with one click.

A flag in the top-right corner switches between French and Spanish. Each
language keeps its own deck, its own progress and its own scheduling settings.

## The most interesting technical parts

### 1. The app checks its own scheduling every morning

A scheduling mistake in a flashcard app raises no error. A card that comes up
a day early looks like any other card. So the server runs fourteen checks
every morning on every student's record of answers, in both languages.

- Each answer is saved with the settings it was scheduled with. The check
  replays each answer through FSRS, and the stored result must match to four
  figures.
- Each set of cards the app deals is saved with what the app believed about
  every card at that moment: due, new, or missed last time. The checks use
  this record to confirm that no card came before it was due, that missed
  cards came first, and that new cards came in the agreed order.
- The check of the order of new cards restates the rules instead of importing
  the code that deals the cards, so a mistake in that code cannot pass its own
  check.
- One check compares the chance FSRS gave each answer of being right with how
  often students were actually right.

[Evaluation harness](docs/evaluation-harness.md)

### 2. Claude's judgments are tested against the owner's real decisions

Claude makes three judgments that change what students learn: whether an
answer the app marked wrong should have been accepted, which cards a class's
notes become, and whether two look-alike cards are the same card. Each is
tested against what the owner, who runs the app and studies with it, has
already done in the app, so nobody labels examples by hand. For example, when
Claude refuses a disputed answer and the owner presses "Accept anyway", that
answer becomes a test case that Claude should accept.

The tests run on the server once a week, and again after any change to the
question Claude is asked or to its model. Claude can answer the same question
differently from one run to the next, so a warning is raised only when a case
that passed before such a change fails after it.

### 3. Simulated students whose memory does not follow FSRS

Before any change to scheduling, simulated students study for 180 days with
the app's own code, and the fourteen checks run on the result. Their memory
deliberately follows different rules from FSRS, so that FSRS is not graded
against its own assumptions. Some simulated students are messy on purpose:
they reload the page mid-set, receive a class's notes partway through a set,
or leave for a lesson and come back. These runs reproduce the three false
alarms the checks first raised on real data, and the first messy run found a
real bug in the app.

### 4. FSRS adapted to the app, and fitted to each student only when it predicts better

- **Right or wrong only.** FSRS was designed for four grades of answer. This
  app records only whether an answer was right, so its starting settings were
  fitted to right-or-wrong answers from the FSRS team's open data set.
- **Two schedules per word.** A word is scheduled separately from French and
  from English, because recognising a word and producing it are different
  skills. A word is asked only one way a day. On the owner's record, a second
  answer on the same day was right 90% of the time where FSRS expected 81%
  (63 answers), because the student had just seen the word.
- **A study day from 4am to 4am.** The FSRS library counts days by the date in
  UTC, which changes during the evening in New York. An answer at 9pm and one
  the next morning counted as zero days apart, so the second earned nothing.
  The app now counts days in the student's own time zone, from 4am.
- **Settings fitted to each student.** FSRS describes how a person forgets
  with 21 numbers. Once a student has given about 350 answers, the server fits
  those numbers to the older 80% of the answers and tests them on the newest
  20%. The student gets the fitted numbers only if they predict the newest
  answers better than the numbers in use. On the owner's record a full fit
  predicted slightly worse than the starting numbers, and a fit of only the
  two numbers for a new word's first gap predicted slightly better. With that
  smaller fit, a word
  the owner gets right the first time comes back after about 14 days instead
  of 6.

[How cards are scheduled](docs/scheduling.md)

### 5. Class notes become cards once, with no repeats

The app keeps a short fingerprint of every line of a student's notes it has
read. Each line is sent to Claude once, whether it arrives from the linked
Google Doc, from an upload, or from a second upload of the same notebook.

A new card is compared with every card the student has, including cards they
removed, so a later class cannot bring a removed card back. A word is often
written a little differently from one class to the next, such as "le cas" and
"un cas", and fixed rules settle most of these cards. Rules loose enough to
settle the rest would also join words that differ, such as "un état" (a
condition) and "l'État" (the State). So a near look-alike is put to Claude as
one question: is this the same card to learn, or a different one?
If Claude cannot answer, the card waits for the next reading. Nothing is added
on a guess.

[Class notes to flashcards](docs/class-notes-to-flashcards.md)

### 6. Marking that tells a slip from a real mistake

- On a flashcard, a small typo is forgiven, but the wrong gender on an article
  is wrong.
- A conjugation drill must be typed exactly, because typo tolerance would
  accept the mistake being drilled, such as "je vend" for *je vends*.
- In Exercises and Dialogues, a small slip in a word that is not a verb, such
  as "quando" for *cuando*, is marked Almost and counts as right. Another real
  form of a verb, such as "pones" for *pone*, is marked Wrong, because the
  student typed a different verb form and not a misspelling.
- A student who thinks a mark is wrong can ask Claude to judge it. When the
  owner decides whether an answer is right, that decision applies to every
  student, because whether an answer is right does not depend on who typed it.

![The Stats page](docs/screenshots/stats.png)

## How it's built

- React 18 and Vite, with no router and no CSS framework.
- Capacitor, which wraps the same pages as an iPhone app (`ios/`).
- Supabase: a Postgres database in which each student can read and write only
  their own rows (row-level security), and sign-in by emailed link.
- Vercel: 11 server functions, one fewer than its free plan allows, and four
  scheduled runs a day.
- Claude, called only from the server. Haiku 4.5 reads French class notes, and
  Sonnet 5.5 reads Spanish ones. Opus 5 judges disputed flashcard marks. Opus
  5.5 marks Exercises and Dialogues, settles look-alike cards, reviews
  students' feedback, and writes and marks the listening questions in
  Podcasts, a module on RFI's French podcasts that only the owner has so far.
  Sonnet 5 is the tutor.
  [Claude's jobs, models and costs](docs/claude-jobs-models-and-costs.md)
- Spending on Claude is guarded. For what a student asks of Claude, such as
  the tutor, the student brings their own Anthropic API key, which is sent
  with each request and never stored on the server. One test counts the
  requests that leave for Anthropic, to prove that a caller without a verified
  sign-in cannot cause a single one.
- ts-fsrs for scheduling, and the FSRS team's optimizer for fitting each
  student's settings.
- 70 test suites, run by GitHub Actions on every push together with the build
  and the simulated students. 43 suites need no browser and use stand-ins for
  the database and for Claude. The stand-in database refuses what the real
  database refuses, because a more lenient one twice passed a write that then
  failed on the live app. The other 27 suites drive the real app in headless
  Chromium, using Playwright, against a mock database.

## Built with Claude Code

The app is built with Claude Code. Each working session starts from the
[working notes](dejareview%20design%20and%20decisions.md), which describe the app as it
is, record each of the owner's decisions with its date and reason, and list
what is still open. How a lesson is made is written down as a
[skill](.claude/skills/building-lessons/SKILL.md) that Claude follows.

## More

- [Evaluation harness](docs/evaluation-harness.md)
- [How cards are scheduled](docs/scheduling.md)
- [Class notes to flashcards](docs/class-notes-to-flashcards.md)
- [Claude's jobs, models and costs](docs/claude-jobs-models-and-costs.md)
- [Running your own copy](docs/setup.md)
- [The tests guide](tests/README.md): every test suite, and what each checks
- [dejareview design and decisions](dejareview%20design%20and%20decisions.md): the full design
  history
