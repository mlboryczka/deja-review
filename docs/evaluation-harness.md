# Evaluation harness

A flashcard app can go wrong without anyone noticing. A card can come up a
day early, a missed word can fail to come back first, or a schedule can be
saved from the wrong answer. The student still just sees cards, and nothing
looks broken. So Déjà Review checks its own work in four ways:

1. **The status check** runs fourteen checks every morning on each student's
   deck and on their real record of answers.
2. **Tests of Claude's work** check three things Claude does: it marks
   disputed answers, reads class notes into cards, and judges whether two
   look-alike cards are the same card. Each is tested against decisions the
   owner has already made. The owner runs the app and studies with it.
3. **Simulated students** study for six months with the app's own code. Some
   of them are messy: they reload the page, or go into a lesson partway
   through a set of cards.
4. **Every test suite in `tests/suites`** runs on GitHub whenever new code
   is pushed to the students' app or the test app. A test suite is one file
   of automated tests.

## The status check

The status check asks three questions about the cards each student was shown.
Were they shown when FSRS said they should be? (FSRS is the model of memory
that schedules the cards; see [How cards are scheduled](scheduling.md).) Were
they shown the way the app's own rules say? And are FSRS's predictions coming
true?

The app keeps two records so these questions can be answered. The first
record is every answer, saved with the settings it was scheduled with. So
the answer's schedule can be worked out again exactly, even on a day the
settings changed. The second record is every set of cards the app deals. A
set is the group of cards the app picks for the student to answer next. Each
saved set holds what the app believed about each card at that moment: due,
new, or missed last time. Saving these two records never delays an answer or
loses one.

The reports give the fourteen checks these names:

**Following FSRS**

1. *Every answer was scheduled the way FSRS says.* The check schedules each
   answer again through FSRS, from the card's state just before the answer.
   FSRS keeps two estimates of a card's memory: how many days the student is
   likely to remember it, and how hard it is for them. Both must match the
   stored estimates to four significant figures. The gap (the number of days
   before the card comes back) must fall inside the small random spread that
   FSRS adds to its gaps.
2. *FSRS counted each way's first answer of the day, and the repeat after a
   miss.* A word can be asked two ways round: French to English, and English
   to French. FSRS counts the first answer each way round on each study day,
   which runs from 4am to 4am in the student's time zone. From 2026-10-15 a
   later answer on the same day may count only if it follows a counted miss.
   The record doesn't say which later answer was the repeat after the miss.
   A card asked again after the student went into a lesson and came back is
   not one. So the check passes a later answer that was left uncounted.
   An answer left uncounted in a set dealt for practice or for a lesson's
   test isn't the day's first answer. The card's next answer that day, in
   the daily cards, is the first answer, and it counts. A card counted a
   second time on the same day after a right answer still fails the check.
   Before 2026-10-15 only the day's first answer counted.
3. *Every card's schedule is its last answer's result.*

**Following the app's rules**

4. *Nothing was asked before it was due.*
5. *Due cards came before new ones, missed cards first.* Since 2026-12-30 the
   test app keeps places in each set for
   [recent cards](scheduling.md#places-kept-for-recent-cards). From 2026-12-31
   this check holds every set to them. A set fails when it gives recent cards
   more places than its share, or fewer while recent cards waited. It also
   fails when cards never asked get more than their share while recent due
   cards waited, or less than it while such cards waited. Within the recent
   cards, and within the older ones, missed cards still come first, then the
   most overdue. A card is judged only when the record says whether it was
   recent when the set was dealt. For example, a card isn't judged when its
   class's notes may have arrived after the set.
6. *New cards came in the agreed order.* The check writes the ordering rules
   out again itself, instead of borrowing them from the code that deals the
   cards. So a mistake in the dealing code can't hide in its own check. From
   2026-10-14, new cards from classes more than two weeks old come in order
   of how often their French is said, most said first. The app counts how
   often a card's French is said in French film and TV subtitles. Each set records the count for every new
   card in it, as the app knew it when it dealt the set. A set dealt before
   the app ordered cards this way, or dealt from a copy of the deck loaded
   before the counts, is judged by the order the app used before the counts.
   A card counted after the set was dealt isn't judged by its count. A
   counted card isn't judged against an uncounted one. A lesson card that the
   app's lessons no longer have isn't judged against another lesson card,
   because its place in its lesson when the set was dealt can't be read now.
   A card from class notes must still come before it, as before any lesson
   card. In a set with places for recent cards, recent cards are judged by
   their own order. A card from class and one the student added aren't judged
   against each other there, because the two take turns.
7. *A new word met one way at a time.* A word's French-to-English and
   English-to-French questions are never both new on the same day.
8. *A word was asked one way a day.* This check was added on 2026-10-14.
   From 2026-10-15 no word is answered both ways round on one day, and no
   set deals it both ways.
9. *Every card asked came from a set, never straight back.* Every card the
   student answered must have been in a set the app dealt that day, or in
   the last set it dealt on an earlier day, which can still be on screen. No
   card may be asked the same way round twice in a row.

**How well it's working**

10. *FSRS's predictions match your results.* The check takes the answers of
    the last 30 days and groups them by the chance FSRS gave each one of
    being right. A group holding at least 100 answers fails if the share it
    actually got right is more than 10 percentage points off FSRS's chance.
    Once there are at least 300 answers, all the answers together fail at
    more than 5 percentage points off.
11. *A new word's first gap suits how you remember.* This check was added on
    2026-10-14. It looks at each word's second answer, in two halves: words
    whose first answer was right, and words whose first answer was wrong. For
    each half it compares two shares. One is the share of second answers that
    the settings in use now expect to be right, after the gap each word
    actually had. The other is the share the student actually got right. A
    half holding at least 100 words fails at more than 10 percentage points
    off. On the owner's record, the starting settings were wrong about both
    halves, in opposite directions. Words right the first time came back
    right 112 of 119 times, where the settings expected 88%. Words missed the
    first time came back right 60 of 103 times, where the settings expected
    71%. The two errors cancelled out in "FSRS's predictions match your
    results", which passed.
12. *Your own settings were tried when due.* This check was added on
    2026-10-14. Once a student has about 350 answers, the app tries settings
    fitted to that student's own answers. After that it tries again every
    week, once there are 50 more answers
    ([How cards are scheduled](scheduling.md)). If a try was due on the day
    the student last studied, one must have happened that day. The report
    says which settings are in use: the starting settings, the starting
    settings with the student's own first gaps, or the student's own
    settings.

**The deck itself**

13. *No card is in your deck twice.* Two cards the student is studying fail
    this check in either of two cases. In the first, they are one card under
    the same-card rule that every path making cards from class notes uses.
    In the second, Claude has judged the pair to be the same card. A card
    that is one item of another card's list counts as the same card twice,
    by the owner's decision. An example is "à l'heure" beside "à temps /
    à l'heure". The check imports the same-card rule instead of writing it
    out again. So the check means exactly what the upload and the linked
    notebook mean by "the same card". (The upload is class notes the student
    pastes or drops in as a file. The linked notebook is the student's class
    notes in a Google Doc, which the app reads by itself.)
14. *Nothing you deleted or corrected came back.* This check fails when a
    card the student removed is in study again, made after it was taken out.
    It also fails when the form a card had before the owner corrected it is
    in study again, made after the correction.

The two deck checks were also run on a copy of the live tables, taken before
a clean-up of repeated cards. "Nothing you deleted or corrected came back"
named exactly the three cards that the clean-up put right. "No card is in
your deck twice" found every group of repeats that the clean-up put away.

All fourteen checks are written in one file, which runs in three places:

- **On the server, every morning**, the checks run for every student who has
  answered a card. They cover each student's French deck, and since
  2026-12-01 each student's Spanish deck in the same way. They include
  Claude's verdicts on look-alike cards. The Spanish verdicts are kept in the
  `es_card_pairs` table, which migration_040 (a change to the database)
  created. The reports are kept, and each says which deck it is about. The
  in-app Status window, which used to show the reports, was removed on
  2026-10-06. The flashcards check runs the same checks on every student's
  decks, and names a Spanish problem by adding "(Spanish)" after the
  student. The flashcards check is a scheduled task on the owner's Mac. Each
  morning Claude runs `scripts/status-check.mjs --everyone --record` there,
  and tells the owner only about what needs the owner's decision.
- **In the terminal**, a script runs the checks on any student's live
  record. The script only reads and changes nothing.
- **On the owner's test app, every morning**, the checks run from 2026-10-14.
  Vercel, the service that hosts the app, runs scheduled jobs only on the
  students' app. So the server's daily run always uses the students' version
  of the checks. The flashcards check therefore also runs the test app's
  version, from the `testing` branch. It runs it on the records of the two
  people who study on the test app: the owner, and Laura Caufour, the
  teacher. Its problems are named "Test app:" and remembered separately. It
  also runs the same checks on their Spanish decks, and names those problems
  "Test app (Spanish):".

The checks were tuned on real data so that they don't raise false alarms. When
they first ran on the owner's own record, three checks failed. None of the
three failures had affected a card the owner answered. Each came from
something that happens in ordinary use. In one, the app opened with the
browser's out-of-date copy of the deck and dealt a set from it. Twelve seconds
later the up-to-date copy arrived, and the app replaced that set. In another,
a class's notes arrived seconds after a set was dealt. So the checks don't
judge a set that was replaced before any of it was answered. And a class date
counts only from the moment that class's notes arrived.

The set that replaced a set is the next set dealt in the same place, such as
the daily cards. A set dealt somewhere else in between, such as a lesson's
test opened from the daily cards, is passed over. An answer to a card that
such a set dealt is passed over too. On 2026-11-28 the owner's Spanish app
dealt a daily set from an old copy of the deck just before a lesson's test
opened, twice. Nothing in those two sets was answered, so the checks don't
judge them.

## Testing Claude's work

Claude makes three judgments in the app that change what students learn:

- Claude decides whether an answer the app marked wrong should have been
  accepted.
- Claude decides which cards a class's notes should become.
- Claude decides whether a new card that looks like one the student already
  has is the same card to learn.

All three judgments are tested against what the owner has already done in
the app. So nobody has to label examples by hand to build the tests.

Podcasts adds two more judgments. Podcasts is a part of the app that only
the owner can open, on both the students' app and the test app. In it,
Claude picks which passages of an episode from RFI (Radio France
Internationale) to ask about. Claude also judges whether an answer about a
passage caught its ideas: "Got it", "Partly" or "Missed". These two
judgments are not tested against the owner's decisions. The app keeps no
record of what the owner thinks of a verdict or a passage, so there are no
right answers to test against. Their code is tested with a stand-in for
Claude: code that gives fixed replies in Claude's place, so the test asks
no real model. These tests confirm that a passage not found word for word
in the episode's transcript is dropped. They also confirm that "Got it"
needs every idea caught.

The app's marking of the owner's Spanish answers has also been tested
against the owner's decisions since 2026-11-26 (`api/_lib/markingChecks.js`). The
test covers the owner's answers in Exercises (the items of a lesson's exercise
sheets), in Dialogues (the lesson's text, typed from English), and in
sentences from the owner's classes. The test marks each answer again the whole way
the app marks one. The answer key comes first: a fixed list of right
answers that costs nothing and gives the same result every time. Claude
then marks any answer the key can't settle. Since 2026-12-01 the same test
also takes the owner's French Exercises and Dialogues answers, from the French
tables (`exercise_disputes` and `exercise_answers`). Each French answer is
marked with the French answer key (`src/lib/frenchMarking.js`) and Claude's
French instructions. Nobody had answered a French exercise by that day, so
French cases will appear as the owner disputes French answers. The run counts each
language separately, and the flashcards check shows Spanish and French on
separate lines. The code is also tested with a stand-in for Claude
(`tests/suites/marking-checks.mjs`, `tests/suites/es-exercises.mjs`,
`tests/suites/es-dialogues.mjs` and `tests/suites/fr-exercises.mjs`).

### Marking disputed answers

When the app marks a typed answer wrong, the student can press "My answer
should be accepted", and Claude decides. Every verdict is saved, whether
Claude accepted the answer or not. The saved verdict holds both sides of the
card, what was typed and Claude's reason.

The test reads what Claude should have said from what the owner did next:

- If Claude refused and the owner pressed "Accept anyway", the refusal was
  wrong.
- If Claude refused and the owner moved on, the refusal was right.
- If Claude accepted and the owner let it stand, the acceptance was right.

Another student's dispute counts only once the owner has marked it. The
owner marked disputes in the in-app Status window until it was removed on
2026-10-06. Since 2026-11-29 the owner marks them on the Daily Review page,
which shows a card for each student's answer that Claude was unsure about,
and for each answer a student pressed "Accept anyway" on after Claude
refused. `scripts/answer-decisions.mjs --decide` saves the owner's answer on
the verdict, so the test counts it.

The test asks Claude again about every answer whose right verdict is known.
It asks three times for each answer, with the same question and the same
model the app uses. Each case comes out as one of four results:

- A case passes when Claude is right every time.
- A case fails when Claude is wrong more often than right.
- A case is mixed when it falls in between.
- A case is untried when Claude gave no usable answer.

### Reading class notes

Every card the owner fixes or deletes is logged, and each correction becomes a
test case. The test finds the class the card came from in the linked notebook.
Claude then reads that class again, three times, exactly as the morning
reading does. The test checks whether the mistake the owner corrected comes
back. The mistake can be the same stray English on the French side, the same
note left on the back of a card, or a deleted card made again in other words.
When the test was first built, the owner's 48 corrections made 46 cases,
because two edits had changed nothing. The test found the class behind every
one of the 46 cases.

Since 2026-12-01 the same test covers the Spanish caderno, which is the
Google Doc of the owner's Spanish class notes. A Spanish card the owner
fixes or deletes is logged in the `es_parse_corrections` table. The test
finds the card's class in the linked caderno. Claude then reads that class
again three times, the way the caderno is read every morning: with Sonnet
and the Spanish instructions (`api/_lib/caderno.js`). The run counts each
language separately. The owner had corrected no Spanish card by that day,
so Spanish cases will appear as the owner corrects Spanish cards.

For each language, the test reads up to 2,000 corrections, oldest first. It
reads them 1,000 rows at a time, because the database returns at most 1,000
rows for each request.

Until 2026-12-01 the test judged a deleted card's case wrongly. Any card the
reading made that started with the same two letters as the deleted card
counted as the deleted card made again. In the run of 2026-12-01, 17 of the 32
deletion cases counted a repeat at least once. Some of those 17 cases came
from this mistake, and the next run will show how many were real.

### Judging look-alike cards

A word is often written a little differently from one class to the next: "le
cas" and "un cas", "japonais" and "japonais, japonaise", "amener / apporter"
and "apporter, amener (ici)". Fixed rules settle most new cards. But rules
loose enough to catch the rest would also join words that differ, such as
"un état" (a condition) and "l'État" (the State). So the app puts near
look-alikes to Claude as one question: are they the same card to learn, or
different? A wrong "same" loses a card, and a wrong "different" makes one
twice.

Each morning, before the checks, the server also puts to Claude the pairs of
cards in study that look alike and haven't been judged yet. It asks about up
to 200 pairs for each student a day, and keeps the verdicts. A pair Claude
judges the same fails "No card is in your deck twice". If a question can't
be answered, its pairs wait for the next morning. Nothing is decided on a
guess.

The question is tested like the other two judgments. Some cases should come
out "same":

- Each card the owner approved putting away as a repeat should come out
  "same" with the card it repeats.
- A card that is one item of another card's list should come out "same"
  with that card, such as "après" beside "ensuite / après".

Fixed pairs that must stay apart should come out "different". Examples are
"ou" and "où", "la poste" and "le poste", and "voler" (to steal) and
"voler" (to fly). Others are words that a list only seems to hold, such as
"amener" beside "se lever, acheter, amener", and "en fait" beside "En fait,
ça veut dire que". There are more pairs of these kinds.

Since 2026-12-01 the same run also tests the Spanish question. The caderno
sync (the morning reading of the Spanish class notes) and the daily run ask
this question about Spanish cards. The Spanish cases are of two kinds. The
first kind is the Spanish cards put away as repeats by hand. On 2026-12-01
there were two: "ver tv" put away into "ver la tele", and "al lado" into
"al lado de", both on 2026-11-07. The second kind is fixed Spanish pairs in
`api/_lib/keepApart.js`. These pairs are of the kinds the Spanish question
names, but they use different words from the question's own examples. Five
should come out "same": "la mesa" and "una mesa", "¿Cómo estás?" and "Como
estas?", "Trabajo en casa" and "Yo trabajo en casa", "quince" and "15", and
"mi madre" beside "mi mamá / mi madre". Seven should come out "different":
"si" (if) and "sí" (yes), "el" (the) and "él" (he), "trabajo" (I work) and
"trabajó" (he or she worked), "fui" (I went) and "fue" (he or she went),
"le gusta" and "le gustan", "tener" and "tener hambre", and "Hace frío" and
"Hace frío en la mañana". A Spanish card the daily run put away came from
Claude's own verdict. So that card is no right answer to test against, as
in French. Spanish cases are asked the Spanish question, and the run counts
each language separately.

For each language, the test reads up to 2,000 cards put away as repeats. It
reads them 1,000 rows at a time, as the notes test does.

### When the tests run, and when they warn

The tests run by themselves on the server, once a week. A test also runs at
the next scheduled run after the question Claude is asked changes. Each
version of the question has a fingerprint, a code made from its wording and
the model. For the notes test, the fingerprint also covers all the code that
turns Claude's reply into cards. For the test of the Exercises and Dialogues
marking, the fingerprint also covers both languages' answer keys, the marking
function, and the four functions the marking function calls (`plain`, `bare`,
`kindOf` and `answersOf`). `plain` and `bare` decide the form in which two
answers are compared. `kindOf` and `answersOf` decide which answers a sentence
has. An edit to any of them therefore starts a new run. Results are kept for
each version, so a new version can be compared with the last one. There is no
button to press.

The flashcards check raises a case only when the case passed before a change
of version and fails after it. Claude can answer the same question
differently from one run to the next. A review of the first design found
that, by chance alone, a few borderline cases would have raised the warning
most weeks. Cases Claude gets wrong are still counted either way.

## Simulated students

A simulated student studies with the app's own code for 180 days. The app deals
its sets, schedules its answers and records them in the same shape as the real
tables. The status check then runs on the result. The simulated student's
memory deliberately doesn't work the way FSRS assumes, so FSRS isn't graded
against its own assumptions. `npm run simulate` runs weak and typical students
through every check in under a minute. It took about 35 seconds on the
owner's Mac on 2026-12-03. It is run before any change to scheduling.

Messy students do what real ones do. On some days one of these things
happens:

- The app deals from the browser's old copy of the deck, and deals again
  seconds later.
- A class's notes arrive partway through a set.
- The page is reloaded partway through a set.
- The student goes into a lesson and comes back.

These are the events behind the three false alarms on the owner's record.
The checks as they were before the fix fail every messy run, with those same
three alarms. So the simulation reproduces what happened in real use. The
first messy run also found a bug that is still open. After the student goes
into a lesson and comes back, a card just answered in the lesson can be
asked again in the set the student returns to.

`npm run simulate:compare` compares the four "How much to remember" settings
(see [How cards are scheduled](scheduling.md#how-much-to-remember)). These
settings are how sure the student wants to be of remembering a card when it
comes back: Automatic, 85%, 90% and 95%. The highest, 95%, was never the
best choice. It cost typical and strong students 17–26% more study time for
each card remembered. Among the other three, the best choice depended on the
student, so Automatic stays the default.

## The test suites

`npm test` runs every suite in `tests/suites`. About three in five suites
need no browser: 43 of the 70 suites on 2026-12-03. These suites cover the
rules for dealing and scheduling, the study day, the status check itself,
and most of the server functions. They use stand-ins for the database and
for Claude, so nothing leaves the machine. One of them checks that a caller
without a verified sign-in can't cause a single request to Claude. The
other suites drive the real app in headless Chromium against a stand-in
database. Headless Chromium is the open-source browser behind Chrome, run
with no window on screen.

The browser suites measure what a student would see, instead of trusting
what the code intends. They measure where the card sits at seven window
heights, and how far it moves in each animation frame while a panel opens.
They also record exactly what each answer writes to the database. The
stand-in database refuses what the real one refuses. A more lenient stand-in
twice let through a write that then failed on the live app.

Every push to the `main` branch (the students' app) or the `testing` branch
(the test app) makes GitHub run the build, the simulated students and every
suite. A run took 15–28 minutes in the 20 runs up to 2026-12-03. A failure
marks the commit with a red cross. A browser suite that fails gets one
second try. The summary names any suite that needed a second try, so a
suite that fails now and then still gets noticed.

The [tests guide](../tests/README.md) describes every suite. It also gives
five rules for writing checks, each learned from a check that passed when it
should have failed.

## In the code

- `src/lib/statusChecks.js` holds the fourteen checks. The server, the
  script and the simulations all use it. The deck checks import
  `src/lib/sameCard.js`, the same-card rule that the code making cards from
  notes uses.
- `api/_lib/statusDaily.js` is the morning run for every student.
- `api/_lib/answerChecks.js`, `api/_lib/notesChecks.js` and
  `api/_lib/repeatsChecks.js` are the tests of Claude's marking, note reading
  and judging of look-alike cards. Each covers French and Spanish.
- `api/_lib/keepApart.js` holds the pairs that must stay apart, and the
  cards that are one item of another card's list. French and Spanish have
  separate lists.
- `api/_lib/markingChecks.js` is the test of the Exercises and Dialogues
  marking, in both languages.
- `api/_lib/evalRuns.js` decides when the tests of Claude's work are due.
- `api/_lib/evalStatus.js` decides which cases the flashcards check raises.
- `scripts/status-check.mjs` runs the checks from the terminal.
- `tests/simulate/` holds the simulated students.
- `.github/workflows/tests.yml` runs the tests on every push to `main` or
  `testing`.
