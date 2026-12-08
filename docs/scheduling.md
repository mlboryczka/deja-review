# How cards are scheduled

Déjà Review decides when each card comes back with FSRS (the Free Spaced
Repetition Scheduler), through the [ts-fsrs](https://www.npmjs.com/package/ts-fsrs)
library. FSRS keeps an estimate of how well the student knows each card, called
the card's memory estimate. From that estimate, FSRS predicts the chance that
the student will remember the card on any later day. The card comes back on the
day that chance falls to the student's target. The target starts at 90%, and
the student can change it (see [How much to remember](#how-much-to-remember)).
A right answer raises the memory estimate, so the gaps between reviews keep
growing. A miss shortens the next gap without sending the card back to the
start.

This page explains how the app uses FSRS and the rules the app adds to it.

## Each way round has its own schedule

A word or phrase can be asked from French ("la pomme → ?") or from English
("apple → ?"). Each way round has its own schedule. The reason is that
recognising a word and producing it are different skills. Which skill is harder
differs from one student to the next, and from one word to the next.

One rule links the two schedules: since 2026-10-14, a word is asked only one way
a day. Once the student has answered a word one way, the other way waits until
the next day. The rule holds whether or not it was the word's first answer. A
set (the group of cards the student works through in one go) never holds both
ways of the same word. If both ways are due (scheduled to come back) on the
same day, the way the student missed last time comes first. If neither way was
missed, the more overdue way comes first. The other way comes the next day.

The rule exists because a second answer on the same day came just after the
student had seen the word, and FSRS counted that answer as a sign of memory. On
the owner's record, 63 answers came on a day when the word's other way had
already been answered. Those answers were right 90% of the time, where FSRS
expected 81%. The other 549 answers were right 79% of the time, where FSRS
expected 82%. Before 2026-10-14, the two ways were kept on separate days only
for the first time a word was asked each way.

Grammar cards are asked one way only, as written.

The student can study from French, from English, or from both ways mixed.

## Right or wrong, and nothing else

FSRS was designed for four buttons: Again, Hard, Good and Easy. This app records
only whether the answer was right. An answer is right when the student types it
correctly or, when flipping cards, presses "Got It". The app records a right
answer as Good and a wrong answer as Again. The app infers nothing from how fast
the student types or from typos. The app changes two things so that FSRS works
well with two grades (right and wrong):

- The starting settings are the numbers FSRS uses for every student at first.
  They are fitted to right-or-wrong answers from the FSRS team's open data set,
  with Hard and Easy counted as right. The library's own default settings
  assume four buttons.
- The gap after an answer comes straight from the card's own memory estimate.
  On its own, the library keeps the four buttons' gaps in order, with Good's
  gap at least a day longer than Hard's. With that rule, every right answer
  would wait at least three days, however weakly the student knew the card.

## Which answers count

FSRS counts two kinds of answer: the first answer to each card, each way round,
each day, and the retry after a miss. A missed card comes back as a retry 20
cards later in the same set. Since 2026-10-14, the retry counts. FSRS scores it
with its own rule for a second answer on the same day, which FSRS calls
"short-term" stability. Before 2026-10-14, the retry was practice only.

A right retry keeps the card's memory estimate the same or raises it slightly.
A missed retry lowers the memory estimate and marks the card as harder, so the
card comes back sooner over the next days. For example, with FSRS's own numbers
for same-day answers, a new word missed twice in one set came back after 1, 1,
3 and 6 days. When the retry did not count, the same word came back after 1, 3,
11 and 33 days. The gap is never shorter than one day.

In the FSRS team's records, counting same-day repeats made FSRS's predictions
more accurate for about 85% of users. No study shows that students learn more
because of it. The numbers for same-day answers start as FSRS's own numbers.
Each student's weekly fit (see [Each student's own
settings](#each-students-own-settings)) then adjusts them from that student's
retries.

Any other answer to a card already answered that day is practice, and FSRS does
not count it. Practice covers a card the student goes back to with "Previous
card", a second set later the same day, a card shown again after a reload, and
a card answered again on another computer. The app still keeps every answer in
its record.

The app moves to the next card as soon as the student answers. It saves the
answer to the database in the background and doesn't wait for the save to
finish, so the next card never waits for a slow connection.

## The study day runs from 4am to 4am

The app's study day starts at 4am in the student's own time zone, as in Anki
(another flashcard app). A session that runs past midnight therefore counts as
one day. FSRS counts the days between answers in the same way. On its own, the
library counts days by the date in UTC (Coordinated Universal Time), and the
UTC date changes at 8pm in New York. With the library's own count, an answer at
9pm and another the next morning would be "0 days apart", and the second answer
would earn nothing. The app therefore gives the library times whose UTC date is
the student's own study day.

## Each student's own settings

FSRS describes how a person forgets with 21 numbers, and every student starts
with the same numbers. Once a student has given about 350 answers that FSRS
counted, the server fits new numbers to that student's answers. Fitting means
finding the numbers that best predict the student's answers. The server does
this with the FSRS team's own optimizer, a program built for this purpose. It
fits the numbers on the older 80% of the answers and tests them on the newest
20%, which the fit has not seen.

The server tests two sets of numbers:

- The first set is a full fit: every number the fit gives.
- The second set is the starting numbers with only the fit's two first-gap
  numbers. The first-gap numbers say how long a word lasts after its first
  answer, one for a right first answer and one for a wrong one.

The student gets the better of the two sets only if it predicts the newest
answers better than the numbers in use. The server then fits that set again on
all of the student's answers, and the student gets the result. The server tries
again once a week has passed and the student has given 50 more answers. When the
numbers in use already come from a fit, the test uses only the newest 20% of the
answers given since that fit. That way, neither set of numbers is judged on an
answer it was made from. If too few answers have been given since that fit, the
numbers stay as they are until a later try. The "How much to remember" window
shows which numbers the student is on.

The first-gap numbers are tried on their own because a student's answers give
evidence about them soonest. Every word the student has answered twice says
something about the first-gap numbers. Most of the other numbers are about gaps
of weeks and months, which a new student has not had yet. On the owner's 809
answers (2026-10-14), words the owner got right the first time were right 112 of 119
times at the next answer, where the starting numbers expected 88%. Words the owner
missed the first time were right 60 of 103 times at the next answer, where the
starting numbers expected 71%. A full fit predicted the owner's newest answers slightly
worse than the starting numbers did. The first-gap numbers alone predicted them
slightly better than both. With first-gap numbers fitted to the owner's own answers, a word the owner gets
right the first time comes back after about 14 days instead of 6 days.

Before 2026-10-14, the server first tried a fit at 1,000 answers, then again
every 500 answers and 30 days, and it tried only full fits. On the FSRS team's
open data, a full personal fit beat the starting settings for 78% of users at
1,000 answers. At 250 answers, a full fit beat them for about half of users,
which is no better than chance. For this reason, the server never uses a fit
that has not passed the test on the newest answers.

When a student's numbers change, the server works out each card's memory
estimate again from that card's own answers. No due date moves. The server
leaves alone any card the student answers while this runs.

## How much to remember

The student sets their target under "How much to remember" in the profile menu.
The choices are Lighter load (85%), Standard (90%), Remember more (95%) and
Automatic. Automatic is the default, and it starts at 90%. When the student has
started 5 of their last 7 study days with due cards left over from earlier
days, Automatic lowers the target by 2 percentage points, but never below 85%.
Two kinds of due card don't count as left over. The first is a word's other
way round, held back for the next day because the word was answered one way
that day. That way still doesn't count as left over when its other way was
answered again the next morning. The second is a card in a lesson the student has switched
off. When the student is keeping up again, Automatic raises the target. The
automatic target moves at most once a week. A higher target means more reviews
each day, and in return the student remembers more. A simulation of the four
choices found that 95% was never the best use of a student's time
([details](evaluation-harness.md#simulated-students)). When a choice fails to
save, the window says "Your choice couldn't be saved. Check your connection and
try again."

## What goes into a set

Cards are studied in sets of 50 cards. The student can choose sets of 20, 30 or
100 cards instead. The app fills a set in this order:

1. Cards the student missed last time that are due today come first.
2. The other cards due today come next, the most overdue first.
3. New cards come last, and only once the due cards have run out.

A card is new one way round when the student has never answered it that way
round (its FSRS state is New). A card also carries the dates of the classes
where its word came up, and those dates don't count as answers.

There is no daily limit on new cards. When reviews build up, new cards wait. No
card is ever shown before it is due, however well the student knows it.

Spanish sets have one exception to this order (the owner, 2026-12-08, on the
test app only). Every Spanish set keeps a fifth of its places for cards the
student has never answered from the last two weeks of classes. A set of 50
cards keeps 10 places. Sets of 20, 30 and 100 cards keep 4, 6 and 20 places.
The app fills these places first, with the newest class first, and the due
cards fill the other places. When fewer such cards are left than the set keeps
places for, due cards take the places not used. The exception has three limits:

- A word with one way round due today keeps its place among the due cards, so
  its other way round takes no kept place that day.
- A lesson studied on its own keeps no places, because its new cards follow
  the lesson's teaching order.
- French sets keep no places.

The exception exists because a new card used to wait for every due card. On
2026-12-08 the owner had 119 Spanish cards due, which is more than two sets of
50 cards. Of the 49 Spanish cards from the owner's last 14 days of classes, 23
had never been asked. With the exception, 10 due cards in each set of 50 wait
for a later set.

New cards come in a fixed order. In a lesson, new cards follow the lesson's
teaching order. Outside a lesson, new cards from the last two weeks of classes
come first, newest class first. New cards from older classes come next. Lesson
cards (cards from the app's own lessons) come after the student's own cards. A
card the student added themselves came up in no class. Students add their own
cards from the tutor. Only the owner has podcasts so far, so only the owner also
adds cards from podcast passages. An added card counts as if it came from a class on
the day it was added, so a card added today is among the newest.

Among new cards from older classes, the words and phrases said most often in
everyday French come first (the owner, 2026-10-14). For example, "avoir besoin
de" comes before "être coté en bourse". The app measures how often a phrase is
said by counting it in French film and TV subtitles, as described
[below](#how-often-a-card-is-said). Some cards have no count:

- Full sentences have no count, because people rarely say a whole sentence word
  for word.
- Grammar drills have no count.
- Cards said fewer than 5 times in the subtitles have no count.
- Cards the app has not counted yet have no count.

A card without a count keeps its place in the order by number of classes, which
was the order before 2026-10-14. That order puts the words that came up in the
most classes first, and on a tie, the word from the older class first.
Sentences and drills therefore come up at the same rate as before 2026-10-14.
The counted cards fill the other places, with the most often said first.

The app then shuffles the set. The reason is that practising one kind of card
several times in a row feels easier at the time, but students remember those
cards worse afterwards.

A missed card comes back as a retry 20 cards later. When the set already holds
as many cards as the set size, the retry takes the place of the set's last card
not yet shown, and that card moves to the next set. A full set therefore never
grows. A set dealt with fewer cards than the set size takes each retry as an
extra card until it reaches the set size. For example, a lesson with 52 cards
to give, dealt into a set of 100 cards, keeps all 52 cards however many the
student misses.

The app saves the set on screen in the browser each time the set changes. Every
update to the app reaches a student through a reload. After a reload, the
student is back on the same card, with the same count and the same retries
waiting. When the student chooses a different number of cards, the set on
screen changes at once. The card on screen, every answer and the waiting
retries all stay. Only the cards the student has not reached yet are added or
taken away.

## How often a card is said

The app counts each card's French as a whole phrase in French film and TV
subtitles. The subtitles are the French part of OpenSubtitles 2018, from the
OPUS project (P. Lison and J. Tiedemann, 2016). They hold about 107 million
lines and 633 million words. Researchers use film subtitles to stand in for
everyday spoken French. The forms of each word, such as a verb's conjugated
forms, come from Lexique 3.83 (B. New and C. Pallier, lexique.org, CC BY-SA
4.0). A card's number is how many times its French is said per million words of
subtitles.

- A word in its dictionary form counts in all its forms. For example, "avoir
  besoin de" also counts "j'ai besoin de" and "elle avait besoin d'aide".
- A word written in a particular form counts in that form only. For example,
  "je serais" doesn't count "je suis".
- An article followed by one word, like "un poste", counts the noun in all its
  forms, such as "le poste" and "des postes". "le pouvoir" counts only the
  noun, so it never counts "je peux".
- When more words follow an article, the article stands for any article. For
  example, "le mauvais choix" also counts "un mauvais choix". However, "un de
  plus" never counts "de plus".
- In a phrase, "se" stands for me, te, se, nous and vous, as in "je me rends
  compte". "son, sa, ses" stands for every possessive, as in "perdre mon
  temps".
- After a verb, "quelqu'un" or "quelque chose" stands for anyone or anything,
  so "appeler quelqu'un" is counted as "appeler".
- A card with choices, like "énervé / fâché" or "un chien, une chienne", takes
  the number of its most often said choice.
- A spelling that can be two different words counts toward each word by that
  word's share of the spelling in the subtitles, as Lexique gives it. When a
  spelling can be a form of être or avoir, it counts only for être or avoir, so
  "je suis" never counts for "suivre".
- A word spelled exactly as the card spells it always counts in full. For
  example, "est" in "c'est" counts in full, although Lexique also has "est"
  meaning east.
- A phrase with a word put between the card's words isn't matched. For example,
  "j'ai eu besoin de" isn't counted for "avoir besoin de". Every card misses
  such phrases in the same way.

The app doesn't count grammar drills ("vivre (présent) → je"), notes ("cela =
ça"), patterns ("le/la seul(e) + nom"), grammar cards or lesson cards. A card
said fewer than 5 times gets no number. Most full sentences are in that group.

The count runs on the owner's Mac, where the subtitles and Lexique are kept in
`~/Desktop/Projects/daily-review/checks/flashcards/data/`. These files are too
big for the repository. The command `node scripts/count-phrases.mjs --email
<student>` prints the numbers it would save. Adding `--apply` saves each card's
number in the `said_per_million` column. That column comes from
`migration_019`, one of the app's database migrations (scripts that change the
database's tables). The script counts only the cards not counted yet. It still
reads all of the subtitles, however few cards there are, and keeps half of the
Mac's processors busy for a long time. The `--helpers` option changes how many
processors it keeps busy. A new card stays in the group from the last two weeks
of classes for two weeks, and that group is not ordered by the count. Counting
new cards once a week is therefore enough to have every card counted before its
number is needed.

## How progress is counted

The app never calls a card "mastered". It shows three figures: the cards seen,
about how many cards are remembered, and the cards not yet seen. The
"remembered" figure adds up each card's chance of being remembered right now,
as FSRS estimates it. The figure therefore rises when the student studies and
falls when the student doesn't. A word counts only as well as the student knows
it both ways round. The word's chance is its chance from French multiplied by
its chance from English. A card whose last answer was wrong counts for nothing
until the student answers it right again.

On the Stats page, every number says what it counts, such as "37 of 50 cards" or
"+12 remembered in 7 days". Figures shown side by side add up.

![The Stats page, from today's cards down to progress by lesson](screenshots/stats-full.png)

## Spanish

The app schedules Spanish flashcards exactly as above, from a Spanish deck and a
Spanish record of answers. Since 2026-12-01, Spanish flashcards also have FSRS
settings of their own, for every student. These settings are kept in the
`es_fsrs_settings` table, which `migration_041` adds. The server fits them from
Spanish answers alone, the way it fits French settings from French answers (the
owner chose "Fit from Spanish only"). Before 2026-12-01, the app spaced Spanish
cards with the settings fitted to the student's French answers.

A student's Spanish settings start from their French settings the first time
the student opens Spanish. They take the same 21 numbers and the same "How much
to remember" choice, so nothing changes that day. From then on, the server
tries a Spanish fit once the student has given 350 Spanish answers that count.
It tries again once a week has passed and the student has given 50 more Spanish
answers, as for French. The French numbers never saw a Spanish answer. Until a
Spanish fit is in use, each try therefore tests both the French numbers and the
new fit on the newest 20% of all the Spanish answers. Once a Spanish fit is in
use, the test uses only the newest 20% of the Spanish answers given since that
fit, as for French. The student gets a fit only if it predicts the test answers
better than the numbers in use. The server then works out each Spanish card's
memory estimate again, and no due date moves.

The automatic target for Spanish moves with Spanish study days. A target the
student chooses while studying Spanish applies to Spanish only. Spanish answers
never change the French settings.

On 2026-12-01, the owner had 1,584 Spanish answers that count and 994 French
answers that count. The owner's French settings were the starting numbers with first-gap
numbers fitted to the owner's own answers on 2026-10-18. The owner's automatic
target was 85%. Until
`migration_041` is run on the database, the app keeps spacing Spanish cards with
the French settings.

Only French cards (the `user_cards` table) are counted in the subtitles, so no
Spanish card has a number for how often it is said.

## Exercises, Dialogues and lesson tests

Exercises and Dialogues are the two other ways of practising a lesson, in both
French and Spanish. Neither has a schedule. An exercise item the student has
answered stays answered unless the student starts the exercise again. The app
never asks for a dialogue again (the owner, 2026-11-07: "the app shouldn't ask
me to do a dialogue again").

On the Stats page, each lesson shows the sections of its test:

- Vocab shows the lesson's word cards: how many are seen, and about how many
  are remembered ("~N remembered").
- Grammar shows how many of the lesson's grammar exercise items were answered
  right.
- Sentences counts the dialogue's lines and the lesson's sheets' sentences that
  were answered right. It adds the chance of being right for each of the
  lesson's sentence cards.

A day with only exercise and dialogue answers counts as a study day. French
lessons have been counted this way since 2026-12-01. Before that date, French
Stats counted flashcards only.

Each lesson has a test, which asks up to 20 questions in each section the
lesson has. A French lesson with nothing for a section is tested only on the
sections it has. For example, Leçon 8 has no grammar exercise, so its test has
no Grammar section. To pass, the student needs 80% right in each section, and
the lesson is then marked Mastered. The lesson's cards then leave the daily
cards (the owner, 2026-11-28: "once the test is mastered, the cards should
automatically be removed from daily cards").

The app turns off the lesson's Daily switch on the Lessons page once for each
pass, and the test result records that the switch is done. A student who
switches Daily back on for the lesson afterwards therefore keeps it on. Lessons
passed before 2026-11-28 had their Daily switch turned off the next time the
app loaded. When the student fails a later test of a lesson they had passed,
the app switches Daily back on for that lesson, and its cards return to the
daily cards. The app does this once for each failed test, so a lesson the
student switches off again by hand stays off.

When the student answers one of a Mastered lesson's cards right, the app
schedules the card with a target of 80% instead of the student's own target.
The card therefore comes back after a gap about 3.5 times longer. A card
answered wrong is scheduled as usual. The full rules are in
`src/lib/lessonTest.js`.

## Before FSRS

The app started with the Leitner system, a fixed series of boxes. That system
had three problems:

- The gaps stopped growing at 21 days, so a word the student had known
  perfectly for a year still came back every three weeks.
- A right answer counted the same whether it came on time or a month late.
- One miss sent a card back to the first box.

When the app switched to FSRS, each card's real history of answers came with
it.

## In the code

- `src/lib/sessionQueue.js` decides what goes into a set, and in what order.
- `scripts/phrases.mjs` and `scripts/count-phrases.mjs` count how often a card
  is said.
- `src/lib/spacedRepetition.js` schedules a card after an answer.
- `src/lib/studyDay.js` works out the study day that starts at 4am.
- `src/lib/fsrsSettings.js` and `api/fsrs-fit.js` handle each student's own
  settings, with one set for each language. French settings are in the
  `fsrs_settings` table. Spanish settings are in the `es_fsrs_settings` table,
  which `migrations/migration_041_spanish_fsrs_settings.sql` adds.
- `src/useFsrsSettings.js` reads and saves each student's settings in the app.
- `src/lib/progress.js` counts the cards seen, remembered and not yet seen.
- `src/lib/studyPlace.js` keeps the set on screen through a reload.
