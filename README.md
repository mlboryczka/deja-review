# Déjà Review

[![Tests](https://github.com/mlboryczka/deja-review/actions/workflows/tests.yml/badge.svg)](https://github.com/mlboryczka/deja-review/actions/workflows/tests.yml)

Déjà Review is a web app for learning French and Spanish from a student's own
classes. Claude, Anthropic's AI model, turns the notes from each class into
flashcards, so nobody has to type the cards. FSRS, a model of memory, then
picks the day each card comes back, shortly before the student would forget
it. Every morning the app checks every student's answers to confirm that each
card was shown on the right day. Every week it also tests Claude's work
against decisions already made by the app's owner, who also studies with the
app.

The app is live at [dejareview.vercel.app](https://dejareview.vercel.app).

![Studying a lesson card, with the lesson's notes open beside it](docs/screenshots/studying.png)

## What a student gets

- **Each class becomes cards.** A student links the Google Doc that holds
  their class notes. Each new class in that Doc becomes cards within a day,
  and nobody has to press anything.
- **The app has two full courses.** French has 34 lessons. Twenty of them are
  the beginner course of the LFL METHOD, by the teacher Laura Caufour. The
  other 14 each teach one subject, such as the subjunctive. Spanish has a
  23-lesson Latin American Spanish course, adapted from the same method. Each
  lesson's notes open beside the card.
- **Each lesson can be practised in three ways.** Flashcards ask the lesson's
  words and phrases. Exercises ask the items of its exercise sheets. In
  Dialogues, the student sees the lesson's text in English and types it in
  French or Spanish.
- **Each lesson has a test.** The test asks up to 20 questions in each section
  of the lesson: its flashcards, its exercise items and its dialogue
  sentences. A student passes with 80% right in every section. The lesson's
  cards then leave the daily cards, which are the cards the app asks each
  day. They also come back less often.
- **A tutor answers questions.** Claude answers questions about the card on
  screen, in French or Spanish. A student can add a card the tutor suggests
  with one click.
- **Every figure on the Stats page says what it counts.** For example, a
  figure reads "37 of 50 cards". "Remembered" is FSRS's estimate of how many
  cards the student would get right today. FSRS predicts that the chance of
  remembering a card falls with each day without study, so this figure falls
  when the student stops studying.
- **Claude reviews feedback.** A student can report a bad card from the card
  itself. Claude reviews each report. It proposes a corrected card, the
  card's removal, or a note for the developer on what to change in the app.
  The owner applies the proposal with one click.

A flag in the top-right corner switches between French and Spanish. Each
language keeps its own deck, its own progress and its own scheduling settings.

## The most interesting technical parts

### 1. Every morning, the app checks each student's answers

Every morning, the server checks every student's answers to confirm that the
app showed each card on the right day.

These checks find scheduling errors that cancel each other out. At first, the
app's default settings predicted that the owner would remember 88% of new
words answered right the first time. The owner actually remembered 94% of them
(112 of 119 words), so those words came back sooner than needed. The settings
also predicted that the owner would remember 71% of new words answered wrong
the first time. The owner remembered only 58% of them (60 of 103 words), so
those words came back too late. A check of all answers together passed,
because the two errors cancelled out. A separate check now tests each group of
words on its own.

[Evaluation harness](docs/evaluation-harness.md)

### 2. Claude's work is tested against the owner's decisions

Claude makes cards from class notes, judges answers that students dispute, and
decides whether two cards are the same. Its work is tested against what the
owner already decided in the app.

Nobody has to write the tests. Each card the owner fixes or deletes becomes a
test: when Claude reads that class again, it must not repeat the mistake. When
this test was built, the owner had fixed or deleted 48 cards. Those gave 46
tests, because 2 of the fixes changed nothing. When Claude's instructions
change, or Anthropic releases a new model, the tests show whether Claude now
makes mistakes it used to avoid.

### 3. Simulated students try every scheduling change first

Before any change to how cards are scheduled, a program plays students who
study with the app for 180 days. The morning checks then run on their answers.

Each student chooses a goal: to remember 85%, 90% or 95% of their cards when
each card comes back, or to let the app choose. In the simulation, aiming for
95% was never the best choice for any student. It cost typical and strong
students 17–26% more study time for each card they remembered. So by default
the app chooses the goal itself, starting at 90%.

The simulation also found a bug. The study day used to end at midnight, so a
card answered at 10:30pm and again at 12:30am counted as reviewed on two
different days, although only 2 hours had passed. The study day now runs from
4am to 4am.

### 4. Memory settings are adjusted to each student

FSRS predicts when a student will forget a word. Once a student has given
about 350 answers, the app adjusts FSRS to that student. The app keeps the
adjustment only if it predicts the student's newest answers better. For the
owner, a word answered right the first time now comes back after about 14 days
instead of 6 days.

A word can be asked from French to English and from English to French, and the
app asks it only one way a day. When both ways were asked on the same day, the
second answer came right after the student had seen the word, so it was easy.
For the owner, these second answers were right 90% of the time where FSRS
expected 81% (63 answers). FSRS took those easy answers as proof that the word
was well remembered.

[How cards are scheduled](docs/scheduling.md)

### 5. The most common words come first

A student's new cards from older classes come with the most common words
first. So a student learns first the words they are most likely to hear. On the
owner's test app, 30 of the 50 cards in a set are recent ones instead: from the
last month's classes, or added in that month.

### 6. Typos are forgiven, and real mistakes are marked wrong

When a student types an answer, the app forgives a typo but marks a real
mistake wrong. "quando" for "cuando" (when) is a typo, so it counts as right.
"pones" (you put) for "pone" (he puts) is a different real form of the verb,
so it counts as wrong.

On December 3, 2026, 77 of the 1,080 Spanish exercise answers on the live app
(7%) had only a small slip, such as a typo, so they counted as right instead
of wrong. Real mistakes are still marked wrong: 420 of the same answers (39%)
were marked wrong.

![The Stats page](docs/screenshots/stats.png)

## How it's built

- The pages are written with React 18, a JavaScript library for building web
  pages. Vite, a build tool, bundles them for the browser. The app uses no
  router, which is a library that maps web addresses to pages. It also uses
  no CSS framework, which is a ready-made set of page styles.
- Supabase, a hosted service, holds the data and handles sign-in. Its Postgres
  database lets each student read and write only their own rows. This feature
  is called row-level security. A student signs in with a code or a link that
  Supabase emails to them.
- Vercel, a hosting service, serves the app. It runs 11 server functions,
  which are small programs that run on Vercel's servers when the app calls
  them. That is one fewer than the 12 that Vercel's free plan allows. Vercel
  also starts four scheduled runs a day. One run reads every student's linked
  class notes, and one checks every student's answers. The other two run the
  tests of Claude's work when those tests are due.
- Only the server calls Claude. Each job uses one of these Claude models, and
  [Claude's jobs, models and costs](docs/claude-jobs-models-and-costs.md)
  gives the details:
  - Haiku 5.5 reads French class notes.
  - Sonnet 5.5 reads Spanish class notes.
  - Opus 5 judges a flashcard answer when the student disputes its mark.
  - Opus 5.5 marks answers in Exercises and Dialogues.
  - Opus 5.5 decides whether a new card repeats a card the student already
    has.
  - Opus 5.5 reviews students' feedback.
  - Opus 5.5 writes and marks the listening questions in Podcasts. Podcasts is
    a module built on the French podcasts of RFI (Radio France
    Internationale) and, in the Spanish app, on the podcast ¡Cuéntame!, and
    only the owner can open it.
  - Sonnet 5 is the tutor.
- The app limits what it spends on Claude. When a student asks Claude for
  something, such as an answer from the tutor, the request uses the student's
  own Anthropic API key. An API key is a secret code that lets a program use
  Claude and charges the key owner's account. The key stays in the student's
  browser, which sends it with each request. The server never stores it. One
  test counts the requests that go out to Anthropic. That test proves that a
  caller without a verified sign-in cannot cause a single request.
- The app schedules cards with ts-fsrs, a code library that implements FSRS.
  The FSRS team's optimizer fits FSRS's settings to each student's past
  answers.
- The app has 79 test suites. GitHub Actions, GitHub's service for running
  checks, runs them on every push to the `main` and `testing` branches, on
  every pull request, and when someone starts a run by hand. The same run
  checks that the app builds
  and runs the simulated students. Of the 79 suites, 47 need no browser. They
  use stand-ins for the database and for Claude. The stand-in database refuses
  what the real database refuses, because a more lenient stand-in twice passed
  a write that then failed on the live app. The other 32 suites drive the real
  app in Chromium, the browser that Google Chrome is built on, with no window
  open. These suites control Chromium through Playwright, a tool that drives a
  browser from code. They use a second stand-in database, which runs as a
  small local server.

## Built with Claude Code

The app is built with Claude Code, Anthropic's tool for writing code with
Claude. Each working session starts from the working notes in
[dejareview design and decisions](dejareview%20design%20and%20decisions.md).
The notes describe the app as it is. They record each of the owner's
decisions with its date and reason, and they list what is still open. The
steps for making a lesson are written down as a
[skill](.claude/skills/building-lessons/SKILL.md), a set of instructions that
Claude follows.

## More

- [Evaluation harness](docs/evaluation-harness.md) describes the four ways
  the app checks its own work: the morning status check, the tests of
  Claude's work, the simulated students and the test suites.
- [How cards are scheduled](docs/scheduling.md) explains how FSRS picks the
  day each card comes back.
- [Class notes to flashcards](docs/class-notes-to-flashcards.md) explains how
  Claude turns each class in a student's notes into cards.
- [Claude's jobs, models and costs](docs/claude-jobs-models-and-costs.md)
  lists each job Claude does, the model it uses and what it costs.
- [Running your own copy](docs/setup.md) gives the steps for setting up a
  copy of the app.
- [The tests guide](tests/README.md) lists every test suite and what each
  suite checks.
- [dejareview design and decisions](dejareview%20design%20and%20decisions.md)
  holds the working notes and the full design history.
