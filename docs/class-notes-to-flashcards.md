# Class notes to flashcards

Most of a student's cards come from their *cahier*, the French word for the
notebook they keep with their teacher. In this app, the teacher and the
student keep the cahier together in a Google Doc. The doc has one block per
class, and each block starts with the class's date, such as "Le 24 septembre
2026". A class held over two days, such as "Le 28 et 29 septembre 2026",
counts as one class and takes the date of its first day. Claude, the AI model
the app uses, reads each class and turns it into cards.

## Where cards come from

- **Linking the Google Doc.** The student pastes the doc's link once. From
  then on, the app turns each new class into cards without the student doing
  anything.
- **Uploading.** The student pastes the notebook's text, or drops in a .txt,
  .pdf or .docx file, under "Upload document" in the profile menu. The app
  refuses a file larger than 25 MB. It also refuses notes longer than about
  500,000 characters, whether they were pasted or came from a file. When the
  student uploads an updated notebook, the app reads only the parts that are
  new. The app first cuts the notes into classes, one per date line. It then
  sends the classes with new lines to Claude in groups of 15 classes, and
  Claude reads the classes of one group at the same time. Last, the app saves
  the new cards.
- **The tutor.** The tutor is a chat with Claude inside the app. During a
  conversation, the student can add a card the tutor suggests with one click.

Lessons are a fourth source of cards. They are described under "Lessons"
below.

Podcasts are a fifth source. Only the owner, who runs the app and studies
with it, can open Podcasts. This is true on both the students' app and the
test app, where the owner tries out changes. Under each passage of an episode
from RFI (Radio France Internationale), each word worth learning, such as "un
cortège" (a protest march), has an "Add to my cards" button. The button makes
an ordinary card. The app checks the new card against the student's cards by
the same rule as every other source: a word the student already has adds
nothing, and a card the student removed stays removed. Like a card from the
tutor, a podcast card counts as one of the student's own cards, and it is
dated by the day it was added.

## The linked notebook

The owner set these rules for the linked notebook:

- The app turns a new class into cards straight away. Nobody reviews the
  cards first.
- Claude reads each line of the notes once. A line added to an old class is
  read on its own. Deleting a line from the notes changes nothing in the
  deck, because the line's card already holds the student's answers.
- When a class teaches a word again, the word keeps its card, and the card
  gains the new class's date. Reading the notes never rewrites a card's
  front, back, schedule or answers.
- Reading the notes never deletes a card.
- The student pays for Claude's reading of the notebook, with their own
  Anthropic API key. Without a key the app still checks the notebook. When it
  finds a class that isn't cards yet, it asks the student to connect their
  own Claude account.

The app looks for new classes each time the student opens it, at most once an
hour. A scheduled job on the server, the daily job, also reads the owner's
linked doc once a day, whether or not the owner opens the app. It reads no
student's doc, because a student's key is kept only in their own browser. Getting the doc's text
from Google costs nothing. Only the new lines go to Claude's Haiku 5.5 model,
together with the rest of their class, so that Claude has the context. The
student must share the doc as "anyone with the link can view", because the
server reads it without signing in to Google. The app also accepts a link
copied while the student was signed in to several Google accounts. Such a
link has an extra part for the account, as in ".../document/u/1/d/...".

When part of a reading fails, the app keeps the link and the cards that the
reading has already added. The app shows the error on the link. If the app
fails to load the link itself, it keeps the link it already knew, and it
never treats the failure as "nothing linked".

Once a doc is linked, the "Google Doc link" tab of the "Upload document"
dialog says when the app last checked the doc. It also says how many cards
the last check added, and from how many classes. The tab has two buttons:
"Check now", which reads the doc at once, and "Unlink".

## One card per thing to learn

Claude writes the same line a little differently each time it reads it. It
may add a full stop or a capital letter, drop "ne", or add the feminine form.
In September, the owner uploaded a whole notebook a second time, and the app
read it again from the top. The owner ended up with 73 cards that each
repeated another card. Since then, the owner's rule has been: "there should be
NO duplicates from reuploading an updated cahier".

- **Claude reads each line once, however the notes come in.** For each
  student, the app keeps a record of every line of their notes that Claude
  has read. The record holds a short fingerprint of each line, grouped by
  class. A fingerprint is a short code worked out from the line's text, so
  the same line always gives the same code. Every way of reading the notes
  uses this one record: the linked doc, the daily job, an upload, a second
  upload of the same notebook, linking the doc again, and linking a copy of
  the doc. When the student uploads an unchanged notebook again, the app asks
  Claude nothing and adds nothing.

  When the student corrects a class's date line, the app still recognises
  the class by its lines, so Claude doesn't read the class again. This holds
  even when the old or new date also belongs to another class.

  The first time the app uses the record for a student, it fills the record
  from the classes already on the student's cards. One kind of line is still
  read: a line added to a class since the linked doc was last read, if no
  card holds it yet. Only the doc's own text can show that a class has
  changed since that last reading. Pasted text or an uploaded file never
  matches the doc's text exactly, so an upload leaves such a class for the
  next reading of the linked doc.
- **One reading at a time.** The daily job and an upload can't read the same
  student's notes at the same moment. Whichever one starts second is told to
  wait.
- **Saved together.** The app saves the new cards and the record of the lines
  read in one step. A failure therefore can't leave the cards saved while
  their lines are still marked unread. If that happened, the next reading
  would add the same words again, spelled a little differently, beside the
  saved cards.
- **A word written another way is the card the student already has.** The app
  compares each new card with every card the student has, including cards
  taken out of study and cards from lessons. Some differences never change
  what the student learns: capital letters, a final full stop, an article of
  the same gender, a label such as "(adj)", or "œ" written as "oe". When
  those are the only differences, the app treats the new card as the
  existing card at once. For a closer call, the app asks Claude one question:
  is this the same card to learn, or a different one? Examples of closer
  calls are "le cas" beside "un cas", "après" beside "ensuite / après",
  "rater / manquer" beside "manquer / rater", and a corrected typo.
- **A card that is one item of another card's list is that card.** By the
  owner's decision, "à l'heure" beside "à temps / à l'heure" is the same card
  twice. When the English sides match word for word, the app settles the
  match at once. Otherwise the app asks Claude the same-or-different question
  and tells Claude that one card is an item of the other card's list.

  The rule works in one direction only. A new single item joins the list card
  the student already has, but a new list card never joins a card that holds
  one of its items. For example, if "taper" is in the deck and a class
  teaches "frapper, taper", "taper" gains the class's date and "frapper"
  becomes a new card. Without this rule, the list would only add a date to
  "taper", and "frapper" would never become a card. A word on the list that
  is only the feminine or plural form of the student's card counts as that
  card: "bon, bonne" beside "bon" only adds a date. A Spanish list card is
  decided item by item in the same way. For example, if the student has "una
  niña" and a class teaches "la niña / la chica", "una niña" gains the
  class's date and "la chica" becomes a new card.

  Three kinds of pair stay apart:

  - A word stays apart from a sentence that contains it, such as "en fait"
    and "En fait, ça veut dire que".
  - A word stays apart from a card that groups different words, such as
    "amener" and "se lever, acheter, amener".
  - Two meanings of the same spelling stay apart, such as "fin" (the end) and
    "fin, fine" (thin).

  Claude's question also names pairs that stay apart: "ou" and "où", "la
  poste" (the post office) and "le poste" (the job), "fin" (the end) and "fin
  (adj)" (thin), and a meaning marked "(fam)", for familiar speech, beside
  the ordinary meaning. If Claude can't answer the question, those cards wait
  for the next reading, so that they don't go into the deck twice. The
  morning status check uses the same rule and the same question on the deck
  itself. The check fails if a card is in the deck twice, or if a card the
  student removed has come back ([Evaluation harness](evaluation-harness.md)).
- **A match only adds the date.** When a new card matches a card the student
  has, the app only adds the class's date to the existing card. That card
  keeps its French, English, category, schedule and answers. It also stays in
  study or out of study, as it was.
- **Another meaning of a word the student has joins that card.** Sometimes a
  class teaches French that matches one of the student's cards word for word,
  and Claude answers that the meaning is different. For example, a class
  teaches "un avocat" meaning "a lawyer", and the student already has "un
  avocat" meaning "an avocado". The app then adds the new meaning to that
  card's English side. The card shows each meaning on its own numbered line:
  "(1) an avocado" and "(2) a lawyer". When one reading finds two meanings of
  one word, they make one card in the same way. The card keeps its schedule
  and answers. The owner set this rule on 2026-11-30. It has applied to
  Spanish since that day and to French since 2026-12-01. Before 2026-12-01,
  French made a second card labelled with its English, such as "un avocat (a
  lawyer)". A phrase added from Podcasts makes such a second card, because
  the Podcasts button only adds new cards.

## Removing a card

When a student removes a card, the app takes the card out of study and keeps
it, with its answers and the reason it was removed. Before it removes a card,
the app asks the student to confirm. Only the owner is also asked why, by
picking a correction code, which the test of how Claude reads class notes
uses. The app logs only the owner's correction. The removed card still
counts as one of the student's cards. So when the same word comes up in a
later class, the app only adds the class's date to the removed card, and a
lesson doesn't bring the card back. Deleting the card instead would erase its
answers, and the next upload would make the card again.

An upload has a "Replace my existing deck" option. When the student ticks it,
the app takes out of study the cards from classes that aren't in the upload,
and keeps those cards. A card the student has answered in either direction
(French to English or English to French) always stays in study. The upload's
message says how many cards stayed in study for that reason. A later upload
with the Replace option ticked that includes their class again brings those
cards back. The exception is a card that is already in study again in another
copy by then, such as a lesson's copy of the same card. That copy gains the
class dates instead. The Replace option leaves lesson cards alone, and it
also leaves alone cards the student added from the tutor or a podcast. Until
`migration_016`, the database update for this feature, has been run, the
Replace option takes nothing out, and the upload's message says so.

After an upload, the app's message says what was added and which classes had
already been read. The message also lists by date any class Claude couldn't
read, and any class whose cards are waiting for an answer to the
same-or-different question. To add a class Claude couldn't read, the student
uploads the same notes again. When the upload leaves classes for the next
reading of the linked doc, the message says how many classes are also in the
linked notes. It says that the linked notes will check those classes for
lines that haven't become cards yet. Such an upload's message never says that
everything in the notes is already in the deck.

Sometimes a word from the student's notes matches a lesson card, so the
reading adds a class date to the lesson card. If the lesson later drops that
card, the card stays in the deck as one of the student's own cards. A lesson
never takes over a card of the student's own that is out of study.

## What becomes a card

A card is made only from something the student can answer by typing. A word,
a phrase or an example sentence becomes a card. A conjugation table becomes
one drill card per form, such as "vivre (présent) → je" with the answer *je
vis*, and the table itself makes no card. Each drill names the table's real
tense. The tenses the app can name are présent, subjonctif, imparfait,
conditionnel, passé composé, plus-que-parfait, futur and impératif. A table in
any other tense makes no drills, because the drills would be taken for the
present tense and marked against it. A grammar rule or a pronunciation note
makes no card, because it has no single answer to type. Claude's instructions
say this, and the code checks it again for every source of cards. The code
therefore catches a card that Claude makes against its instructions.

Claude's instructions for French notes also say how many cards a line with
two items makes:

- A line that joins two different words with " // ", such as "léger //
  lourd (adj)", makes two cards. If a card still has " // " on its French
  side, the code splits it into two cards when its English side splits into
  the same number of parts.
- A line with " / " makes one card for a gender pair, such as "un vendeur /
  une vendeuse". It also makes one card for two verbs that name exactly the
  same action, such as "mémoriser / retenir".
- A line with " / " makes two cards for two different expressions, such as
  "au début / d'abord", or for two different forms, such as "il neige / il
  neigeait".

The instructions also tell Claude that in conversational French "on" means
"we". Claude therefore translates "on était" as "we were", unless the context
is clearly formal or literary.

Before Claude reads a French class, the app cuts off the homework at the end
of the class. The cut comes at a "Pour la prochaine fois" ("For next time")
heading on a line of its own, and the app leaves out everything after it. The
same phrase inside a sentence doesn't cut the class.

A bad card does more harm than a missing card, because FSRS then records a
recall that never happened. FSRS is the method the app uses to schedule each
card's next review. The app handles three kinds of bad card:

- **The answer showing on the question side.** Class notes often include a
  translation, as in "je suis allé (I went)". When a bracket on the French
  side repeats a word of the English answer, the app removes the bracket
  before it shows the card. Claude's instructions say to use a short
  translation written in the notes as the card's answer, as in "louer - to
  rent". Claude treats a long explanation in brackets of when a phrase is used
  as a usage note. For such a phrase, Claude translates the French itself and
  puts the usage note in brackets on the English side.
- **One card teaching two words.** "les frais" (costs) and "frais" (fresh) can
  end up on one card, and that card then has no single right answer. Claude's
  instructions for the linked notebook and for the tutor forbid such cards.
  For older cards, a script finds likely cases and asks Claude whether to
  split each one. When a card is split, the original card keeps its history
  as the first meaning, and each other meaning becomes a new card.
- **A grammar card that doesn't say what to type.** Every grammar card has a
  short line above the question. The line says what the student should type,
  such as "Present tense, with je".

## Lessons

Lessons are fixed sets of cards, the same for every student. The French
lessons number 34:

- Laura Caufour's LFL METHOD course gives 33 of them. These are her beginner
  course, Leçons 1–20; her lesson on the imperative, *L'impératif*; and 12
  lessons that each cover one grammar topic, such as *Le gérondif* and *Le
  subjonctif présent*.
- The 34th lesson, *Adjectif ou adverbe ?*, was written for the app, and the
  owner approved it card by card.

The Spanish module has its own 23 lessons, from a Latin American Spanish
course adapted from Laura Caufour's LFL METHOD.

- The "Lesson notes" panel shows the lesson beside the cards while the student
  answers. For every French lesson except *Adjectif ou adverbe ?*, the panel
  shows Laura's own PDF of the lesson, page by page. A lesson she split into
  parts gets one tab per part. *Adjectif ou adverbe ?* has no PDF of hers, so
  the panel shows the notes written for the app.
- Leçons 1–5 come up in every student's daily cards from the start. The other
  29 French lessons come up once the student switches them on, or once the
  student answers a card in them. In the Spanish module, Lessons 1–6 come up
  from the start in the same way. The student can switch any lesson off
  again.
- The app identifies each lesson card by its original wording. A card can
  therefore be reworded later, and no student loses the history of answers
  on it.
- When a lesson changes, every deck gets the lesson's new cards the next time
  the deck loads. If the lesson drops a card, the app deletes that card from
  each deck where the student never answered it. Where the student did answer
  it, the app takes the card out of study and keeps its answers.

The [building-lessons skill](../.claude/skills/building-lessons/SKILL.md) sets
out how lessons are built. A skill is a set of written instructions for
Claude, and Claude follows this one when it makes or changes a lesson.

## Fixing a card

The student can edit any card in the app, and the edited card keeps its
schedule. A student who spots a bad card can report it from the card itself.
Claude reviews the report and suggests a corrected card. The owner can then
apply the correction with one click
([details](claude-jobs-models-and-costs.md#reviewing-feedback)).

## Spanish class notes

The Spanish module has its own notebook, the *caderno*. The caderno is
Laura's Google Doc of the owner's Spanish classes. The student links the
caderno in the same way as the French notebook. The same code that reads the
linked French notebook, `api/cahier-sync.js`, reads the caderno into the
Spanish deck's own database tables, which `migration_023` created. This
reading runs whenever the student opens Spanish, at most once an hour. The
daily job also reads the owner's caderno once a day, before it reads the
owner's French notebook. The app doesn't offer uploading for Spanish notes.

The caderno differs from the French notebook in how a class's date is written
and in what becomes a card:

- Each class starts under a date line with no year, such as "27 de octubre".
  The doc lists the newest class first, so a class takes the year of the
  class above it. The exception is when that year would date the class more
  than 60 days after the class above it. The class then takes the year
  before. A class held over two days, such as "27 y 28 de octubre", takes the
  date of its first day, as in French.
- Claude leaves out the homework at the end of each class, under "Para la
  próxima vez" ("For next time").
- Only words and phrases become cards, because the student practises grammar
  in the app's Exercises section. The owner decided this on 2026-10-25. A
  conjugation table, a grammar rule, a pronunciation note, a card whose only
  point is the masculine or feminine form, and a yes-or-no question make no
  card. A full example sentence under a grammar heading does make a card.
- Claude corrects Laura's small mistakes on the card. A French word written
  by mistake is put into Spanish ("30 = trente" becomes "treinta"). A missing
  accent is added ("me bañe" becomes "Me bañé"). A wrong gender is fixed ("la
  viaje" becomes "el viaje"). A crossed-out word that the doc's text still
  shows is dropped ("Fui a el al restaurante" becomes "Fui al restaurante").
- Each answer on the English side is a whole answer the student could type,
  such as "I told him that / I told her that". The English side never
  combines two answers into one, as in "I told him / her that".

Claude's Sonnet 5.5 model reads the caderno, while Haiku 5.5 reads the French
notebook. The app uses Sonnet 5.5 here because nobody reviews the cards that
the caderno reading adds
([details](claude-jobs-models-and-costs.md#reading-spanish-class-notes)).

The app logs every Spanish card the owner fixes or deletes, as it does for
French cards. Since 2026-12-01, each fix has been added to the test of how
Claude reads class notes. The test reads the class again three times and
checks whether the mistake comes back
([details](evaluation-harness.md#reading-class-notes)).

## In the code

- `api/parse-cahier.js` decides what becomes a card. Every source of cards
  uses it.
- `api/cahier-sync.js` reads a linked notebook. `api/cahier-daily.js` is the
  daily job, which runs that reading for the owner's linked notebooks.
- `api/_lib/caderno.js` works out the dates of the Spanish caderno's classes
  and decides what in the caderno becomes a card.
- `src/lib/notesLines.js` and `api/_lib/notesReading.js` keep the record of
  which lines have been read. They also let only one reading run at a time,
  and they save the new cards and the record in one step.
- `src/lib/sameCard.js` and `src/lib/cardMatch.js` recognise a word written
  another way. `api/_lib/sameCardQuestion.js` asks Claude the
  same-or-different question.
- `api/_lib/removeCard.js` removes a card.
- `src/lib/cardText.js` removes an answer from the question side.
- `src/lib/cardInstruction.js` writes the line that says what to type.
- `scripts/fix-multi-sense.mjs` splits cards that teach two words.
- `src/data/lessons/` holds the lessons.
