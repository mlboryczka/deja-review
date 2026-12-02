# Evaluation harness

A flashcard app can go wrong without anyone noticing. If a card comes up a day
early, a missed word fails to come back first, or a schedule is saved from the
wrong answer, the student still just sees cards, and nothing looks broken. So
Déjà Review checks its own work in four ways:

1. **The status check**: fourteen checks on every student's real record of
   answers and their deck, run every morning.
2. **Tests of Claude's work**: its marking of disputed answers, its reading
   of class notes, and its judging of whether two look-alike cards are the
   same card, each tested against decisions the owner (who runs the app and
   studies with it) has already made.
3. **Simulated students**, who study for six months with the app's own code,
   including messy ones who reload and wander off mid-set.
4. **Every test suite in `tests/suites`**, run on GitHub on every push.

## The status check

The status check asks three questions about the cards each student was shown.
Were they shown when FSRS said they should be? (FSRS is the model of memory
that schedules the cards; see [How cards are scheduled](scheduling.md).) Were
they shown the way the app's own rules say? And are FSRS's predictions coming
true?

The app keeps two records so these questions can be answered. Every answer is
saved with the settings it was scheduled with, so its schedule can be worked
out again exactly, even on a day the settings changed. And every set of cards
the app deals is saved with what the app believed about each card at that
moment: due, new, or missed last time. Neither record can delay or lose an
answer.

The checks, as the reports name them:

**Following FSRS**

1. *Every answer was scheduled the way FSRS says.* Each answer is replayed
   through FSRS. The stored memory estimates must match to four figures, and
   the gap must fall within FSRS's usual random spread.
2. *FSRS counted each way's first answer of the day, and the repeat after a
   miss.* From 2026-10-15 a later answer may count only after a counted miss
   that day. The record doesn't say which later answer was the retry (a card
   asked again after a detour into a lesson isn't one), so one left uncounted
   passes. Before then only the day's first answer counted.
3. *Every card's schedule is its last answer's result.*

**Following the app's rules**

4. *Nothing was asked before it was due.*
5. *Due cards came before new ones, missed cards first.*
6. *New cards came in the agreed order.* The rules are written out again inside
   the check rather than borrowed from the code that deals the cards, so a
   mistake in that code can't hide in its own check. From 2026-10-14 older
   classes' cards come most said first. Each set records how often each new
   card in it is said, as the app knew it then, so a set dealt before the
   counts, or from a deck loaded before them, is judged by the order it was
   dealt in. A card counted after the set was dealt isn't judged by its
   count, and a counted card isn't judged against one that wasn't.
7. *A new word met one way at a time.* A word's French-to-English and
   English-to-French questions are never both new on the same day.
8. *A word was asked one way a day.* Added 2026-10-14. From 2026-10-15 no word
   is answered both ways round on one day, and no set deals it both ways.
9. *Every card asked came from a set, never straight back.*

**How well it's working**

10. *FSRS's predictions match your results.* Over the last 30 days, answers are
   grouped by the chance FSRS gave them of being right. A group fails if its
   real share right is 10 points off once it holds 100 answers, and all the
   answers together fail at 5 points off once there are 300.
11. *A new word's first gap suits how you remember.* Added 2026-10-14. A
    word's second answer is judged on its own, split by whether its first
    answer was right or wrong, with the settings in use now: what share they
    expect right after the gap the word actually had, against what the
    student got. Each half fails at 10 points off once it holds 100 words. On
    the owner's record the starting settings were wrong about both halves in
    opposite directions (112 of 119 right where 88% was expected; 60 of 103
    where 71% was), and the two cancelled out in check 10, which passed.
12. *Your own settings were tried when due.* Added 2026-10-14. The app tries
    each student's own settings from about 350 answers, then every week once
    there are 50 more ([How cards are scheduled](scheduling.md)). If a try
    was due when the student last studied, one must have happened that day.
    The report says which settings are in use: the starting ones, the
    starting ones with the student's own first gaps, or the student's own.

**The deck itself**

13. *No card is in your deck twice.* Two cards in study fail it when they are
    one card by the rule every path that makes cards from notes uses, or when
    Claude has judged the pair the same card. A card that is one item of
    another card's list, such as "à l'heure" beside "à temps / à l'heure", is
    one card twice (the owner's decision). The check imports that rule
    rather than restating it, so it means by "the same card" exactly what the
    upload and the linked notebook mean.
14. *Nothing you deleted or corrected came back.* A card the student removed,
    or the form a card had before the owner corrected it, fails it when it is
    in study again, made after it was taken out.

Run on a copy of the live tables taken before a clean-up of repeated cards,
the last check named exactly the three cards that clean-up put right, and the
first reached every group of repeats it put away.

The checks are one file, used in these places:

- **On the server, every morning**, for every student who has answered a card:
  their French deck, and since 2026-12-01 their Spanish deck the same way,
  Claude's verdicts on look-alike cards included (Spanish ones are kept in
  `es_card_pairs`, migration_040). The reports are kept, each saying which
  deck it is about (the in-app Status window, which used to show them, was
  removed on 2026-10-06). The flashcards check on the owner's Mac runs the same
  checks on every student's decks, naming a Spanish problem "(Spanish)"
  after the student.
- **In the terminal**, as a script that runs the checks on any student's live
  record and only reads.
- **On the owner's test app, every morning** (added 2026-10-14). Vercel runs
  scheduled jobs only on the students' app, so the server's daily run always
  uses the students' version of the checks. The flashcards check on the owner's
  Mac therefore also runs the test app's version, from the testing branch, on
  the owner's record, since the owner is the only one using the test app. Its
  problems are named "Test app:" and remembered separately. It also runs the
  same checks on the owner's Spanish deck, with problems named "Test app
  (Spanish):".

The checks were tuned on real data so that they don't raise false alarms. When
they first ran on the owner's own record, three failed, and none of the
failures had touched a card the owner answered. Each came from ordinary
messiness. In one, the app opened with the browser's out-of-date copy of the
deck, dealt a set from it, and replaced that set twelve seconds later when the
fresh copy arrived. In another, a class's notes arrived seconds after a set was
dealt. The checks were changed so that a set replaced before any of it was
answered isn't judged, and a class date counts only once its notes had arrived.

## Testing Claude's work

Claude makes three judgments in the app that change what students learn:
whether an answer the app marked wrong should have been accepted, which cards
a class's notes should become, and whether a new card that looks like one the
student has is the same card to learn. All three are tested against what the
owner has already done in the app, so nobody has to sit down and label
examples.

Podcasts, which the owner and anyone signed in on the test app have, adds two more: which passages of
an RFI episode to ask about, and whether an answer to one caught its ideas
("Got it", "Partly" or "Missed"). These are not yet tested against the
owner's decisions. Nothing records yet what the owner thinks of a verdict or
a passage, so there are no right answers to test against. Their code is
tested with a stand-in for Claude: a passage that isn't word for word in the
transcript is dropped, and "Got it" needs every idea caught.

The app's marking of the owner's Spanish Exercises, Dialogues and class
sentences has been tested against his decisions since 2026-11-26
(`api/_lib/markingChecks.js`): each answer is marked again the whole way the
app marks one, the answer key first and then Claude. Since 2026-12-01 the same
test takes his French Exercises and Dialogues answers too, from the French
tables (`exercise_disputes` and `exercise_answers`), each marked with the
French answer key (`src/lib/frenchMarking.js`) and Claude's French
instructions. Nobody had answered a French exercise by that day, so French
cases come as he disputes French answers. The run counts each language apart,
and the flashcards check shows Spanish and French on lines of their own. The
code is also tested with a stand-in for Claude (`tests/suites/marking-checks.mjs`,
`tests/suites/es-exercises.mjs`, `tests/suites/es-dialogues.mjs` and
`tests/suites/fr-exercises.mjs`).

### Marking disputed answers

When the app marks a typed answer wrong, the student can press "My answer
should be accepted", and Claude decides. Every verdict is saved, accepted or
not, with both sides of the card, what was typed and Claude's reason.

What Claude should have said is read from what the owner did next. If Claude
refused and the owner pressed "Accept anyway", the refusal was wrong. If Claude
refused and the owner moved on, it was right. If Claude accepted and the owner
let it stand, that was right. Another student's disputes count only once the
owner has marked them. Nothing in the app marks them any more, so only the
owner's own disputes, and any marked before the Status window went, count.

The test asks Claude again about every answer whose right verdict is known,
three times each, with the same question and the same model the app uses. Each case comes out
pass, mixed, fail (wrong more often than right) or untried (no usable answer).

### Reading class notes

Every card the owner fixes or deletes is logged, and each correction becomes a
test case. The test finds the class the card came from in the linked notebook
and has Claude read that class again, three times, exactly as the morning
reading does. Then it checks whether the mistake the owner corrected comes
back: the same stray English on the French side, the same note left on the
back of a card, or a deleted card made again in other words. When the test was
first built, the owner's 48 corrections made 46 cases (two edits had changed
nothing), and the class behind every one of them was found.

Since 2026-12-01 the same test covers the Spanish caderno. A Spanish card the
owner fixes or deletes is logged in `es_parse_corrections`; its class is found
in the linked caderno and read again three times the way the caderno is read
every morning, with Sonnet and the Spanish instructions (`api/_lib/caderno.js`).
The run counts each language apart. The owner had corrected no Spanish card by
that day, so Spanish cases come as he corrects Spanish cards.

Until 2026-12-01 a deleted card's case was judged wrongly: any card the
reading made that started with the same two letters as the deleted card
counted as the deleted card made again. In the run of 2026-12-01, 17 of the 32
deletion cases counted a repeat at least once; some of those were this mistake,
and the next run shows how many were real.

### Judging look-alike cards

A word is often written a little differently from one class to the next: "le
cas" and "un cas", "japonais" and "japonais, japonaise", "amener / apporter"
and "apporter, amener (ici)". Fixed rules settle
most new cards, but rules loose enough to catch the rest would also join
words that differ, such as "un état" (a condition) and "l'État" (the State).
So near look-alikes are put to Claude as one question: the same card to learn,
or different? A wrong "same" loses a card, and a wrong "different" makes one
twice.

Each morning, before the checks, the server also puts to Claude every pair of
cards in study that look alike and haven't been judged, a few hundred a
student a day, and keeps the verdicts. A pair Claude judges the same fails
"No card is in your deck twice". A question that can't be answered leaves its
pairs for the next morning; nothing is decided on a guess.

The question is tested like the other two. The cards the owner approved
putting away as repeats, each with the card it repeats, should come out
"same", and so should cards that are one item of another card's list, such as
"après" beside "ensuite / après". Fixed pairs that must stay apart should come
out "different": "ou" and "où", "la poste" and "le poste", "voler" to steal
and "voler" to fly, what a list only seems to hold ("amener" beside "se lever,
acheter, amener", "en fait" beside "En fait, ça veut dire que"), and more.

Since 2026-12-01 the Spanish question, which the caderno sync and the daily
run ask about Spanish cards, is tested in the same run. Its cases are the
Spanish cards put away as repeats by hand (on 2026-12-01 there were two, "ver
tv" put away into "ver la tele" and "al lado" into "al lado de", both on
2026-11-07), and fixed Spanish pairs in `api/_lib/keepApart.js` of the kinds
the Spanish question names, in words of their own rather than its examples.
Five should come out "same": "la mesa" and "una mesa", "¿Cómo estás?" and
"Como estas?", "Trabajo en casa" and "Yo trabajo en casa", "quince" and "15",
and "mi madre" beside "mi mamá / mi madre". Seven should come out "different":
"si" (if) and "sí" (yes), "el" (the) and "él" (he), "trabajo" (I work) and
"trabajó" (he worked), "fui" (I went) and "fue" (he went), "le gusta" and "le
gustan", "tener" and "tener hambre", and "Hace frío" and "Hace frío en la
mañana". A Spanish card the daily run put away is Claude's own verdict, so it
is no right answer, as in French. Spanish cases are asked the Spanish question,
and the run counts each language apart.

### When the tests run, and when they warn

The tests run by themselves on the server: once a week, and at the next
scheduled run after the question Claude is asked changes. Each version of the question has a
fingerprint, made from its wording and the model, and for the notes test from
all the code that turns Claude's reply into cards. Results are kept per
version, so a new version can be compared with the last. There is no button to
press.

The flashcards check raises a case only when a case that passed before a change of version
fails after it. Claude can answer the same question differently from one run
to the next, and a review of the first design found that a few borderline
cases would have lit the warning most weeks by chance. Cases Claude gets wrong
are still counted either way.

## Simulated students

A simulated student studies with the app's own code for 180 days. The app deals
its sets, schedules its answers and records them in the same shape as the real
tables, and the status check runs on the result. The simulated student's
memory deliberately doesn't work the way FSRS assumes, so FSRS isn't graded
against its own assumptions. `npm run simulate` runs weak and typical students
through every check in a few seconds, and it is run before any change to
scheduling.

Messy students do what real ones do. On some days the app deals from the
browser's old copy of the deck and deals again seconds later, a class's notes
arrive partway through a set, the page is reloaded mid-set, or the student
goes into a lesson and comes back. These are the events behind the three false
alarms on the owner's record, and the checks as they were before the fix fail
every messy run with those same three alarms. So the simulation reproduces
what happened in real use. The first messy run also found a bug that is still
open: after a detour into a lesson, a card just answered there can be asked
again in the set the student returns to.

`npm run simulate:compare` compares the four "How much to remember" settings
(see [How cards are scheduled](scheduling.md#how-much-to-remember)). The
highest, 95%, was never the best choice: it cost typical and strong students 17
to 26% more study time for each card remembered. Among the other three, the
best choice depended on the student, so Automatic stays the default.

## The test suites

`npm test` runs every suite in `tests/suites`. About half need no browser. They cover the rules for
dealing and scheduling, the study day, the status check itself, and most of the
server functions, with stand-ins for the database and for Claude, so nothing
leaves the machine. One of them checks that a caller without a verified sign-in
can't cause a single request to Claude. The rest drive the real app
in headless Chromium against a mock database.

The browser suites measure what a student would see, rather than trusting what
the code intends: where the card sits at seven window heights, how far it moves
in each animation frame while a panel opens, and exactly what each answer
writes to the database. The stand-in database refuses what the real one
refuses, because a more lenient stand-in twice let through a write that then
failed on the live app.

Every push to GitHub runs the build, the simulated students and every suite,
in about nine minutes. A failure marks the commit with a red cross. A browser
suite that fails gets one second try, and the summary names any suite that
needed it, so a suite that fails now and then still gets noticed.

The [tests guide](../tests/README.md) describes every suite, and five rules for
writing checks, each learned from a check that passed when it should have
failed.

## In the code

- `src/lib/statusChecks.js`: the fourteen checks, shared by the server, the
  script and the simulations; the deck checks import `src/lib/sameCard.js`,
  the rule the card-writers use
- `api/_lib/statusDaily.js`: the morning run for every student
- `api/_lib/answerChecks.js`, `api/_lib/notesChecks.js` and
  `api/_lib/repeatsChecks.js`: the tests of Claude's marking, note reading and
  judging of look-alike cards, each in French and Spanish (the pairs that
  must stay apart, and the cards that are one item of another card's list,
  are in `api/_lib/keepApart.js`, French and Spanish lists apart);
  `api/_lib/markingChecks.js`: the test of the Exercises and Dialogues
  marking, in both languages;
  `api/_lib/evalRuns.js` decides when they are due,
  and `api/_lib/evalStatus.js` which cases the flashcards check raises
- `scripts/status-check.mjs`: the checks from the terminal
- `tests/simulate/`: the simulated students
- `.github/workflows/tests.yml`: the tests on every push
