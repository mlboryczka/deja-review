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
first. So a student learns first the words they are most likely to hear.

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
