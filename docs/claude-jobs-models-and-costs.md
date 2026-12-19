# Claude's jobs, models and costs

Claude is Anthropic's AI model, and the app uses it for nine jobs. Only the
app's server calls Claude. The student's browser never calls it.

The app also calls Claude once a week to test four of those jobs: judging
disputed marks, marking answers in Exercises and Dialogues, reading class
notes and judging look-alike cards. Since 2026-12-01 these tests cover both
French and Spanish.

"The owner" is the person who runs the app and also studies with it.

Each job uses one Claude model, that is, one version of Claude, such as
Haiku 5.5 or Opus 5.5. These are the nine jobs, the model each one uses and
who pays for it:

- **Reading French class notes into cards** uses Haiku 5.5. The student
  pays, with their own key, for reading a linked notebook, which is a Google
  Doc of class notes that the app reads by itself, and for reading a file
  they upload.
- **Settling whether a new card is one the student already has** uses
  Opus 5.5. Whoever pays for reading the notes pays for this question too.
  The owner pays when the new card is a word added in Podcasts.
- **Judging a disputed mark** uses Opus 5. The student pays.
- **Reviewing feedback** uses Opus 5.5. The owner pays.
- **The tutor**, in French and in Spanish, uses Sonnet 5. The student pays.
- **Writing an episode's listening questions in Podcasts** uses Opus 5.5.
  Podcasts is the app's listening practice, and only the owner can use it,
  so the owner pays.
- **Marking an answer to a Podcasts passage** uses Opus 5.5. The owner pays,
  for the same reason.
- **Reading the Spanish caderno into cards** uses Sonnet 5.5. The caderno is
  the Google Doc of a student's Spanish classes. The student pays, with
  their own key.
- **Marking an answer in Exercises and Dialogues, and judging a disputed
  one,** uses Opus 5.5, in French and in Spanish. Exercises and Dialogues
  are the typing practice that comes with each lesson. The student pays with
  their own key. The server's key pays for the owner, and for the accounts
  the owner named on the test app.

The weekly tests of Claude's marking, note reading and look-alike judging use
the same models as the jobs they test. The owner pays for them.

The daily run is a job the server starts by itself every morning. It also
asks the look-alike question, about cards in each student's deck that look alike and that Claude hasn't judged
yet, which are mostly the cards added since the day before.

Three maintenance scripts also use Claude. One splits cards that teach two
words. One sorted the original deck's grammar cards. One works through old
disputed marks that were never settled.

## Reading class notes

The notes for one class are a few hundred words long. The job is to pick out
the words, phrases and conjugations worth a card, so the fastest model,
Haiku 5.5, does it. Until 2026-12-16 it was Haiku 4.5, which rarely wrote the
note that says which meaning a word has, such as "a number (a quantity)" for
"un nombre". On the classes behind the owner's 46 past corrections, read three
times each, Haiku 5.5 avoided 42 of the mistakes every time, and Haiku 4.5
avoided 39. The rules for what becomes a card, and for how the linked
notebook is read, are in
[Class notes to flashcards](class-notes-to-flashcards.md).

## Settling look-alike cards

A new card from the notes is often a word the student already has, written a
little differently. Fixed rules in the code settle most of these cases. A
fixed rule can't settle a pair when the same rule would also join two words
that differ, such as "un état" and "l'État". Claude settles those pairs by
answering whether the two are the same card to learn or different cards.

All the pairs from one reading of the notes go to Claude in one request. A
big first upload sends them in a few requests at the same time. When Claude
answers "same", the app only adds the class date to the card the student
already has. If no answer comes, the new card waits for the next reading.
Every answer is saved with the two cards and the version of the question that
was asked ([details](class-notes-to-flashcards.md#one-card-per-thing-to-learn)).

Every morning the daily run asks the same question about cards already in a
deck that look alike and that Claude hasn't judged yet. This catches a repeat
that got into the deck another way. When Claude calls two cards the same, the
daily run takes one copy out of study and keeps the copy that has the
student's answers. When neither copy has answers, the run keeps a list card
over a card that is one of its items, such as "énervé / fâché" over "énervé",
so that no word leaves study. Next, it keeps a lesson card over the student's
own copy, so that the lesson stays whole. Otherwise it keeps the older copy.
The run keeps both copies when the copy without answers is the list card,
because taking the list card out of study would take its other words out too.
When the run keeps both copies, for example because both
have answers, the pair fails the morning status check. The status
check tests each student's deck for problems such as a card that is in it
twice. The question itself is tested on repeats the owner put away and on
pairs that must stay apart
([Evaluation harness](evaluation-harness.md#judging-look-alike-cards)).

## Judging a disputed mark

When the app marks a typed answer wrong, the student can press "My answer
should be accepted". Claude is shown the card and what the student typed. It
answers accept, reject or uncertain, with a one-sentence reason that appears
on the card straight away.

Claude's question quotes the side of the card the student saw. On a card
shown English side first, that is the English. On a drill, such as "vivre →
je", the question calls the expected answer French or Spanish, because a
drill is answered in the language being learned. The question also tells
Claude that in English answers "got", "became" and "was" before a word for a
feeling or state are interchangeable, so "he got annoyed" and "he was
annoyed" are both right.

- **Accept:** The answer counts as right. From then on the app accepts it for
  that student. Nobody has to approve it, and the app doesn't have to be
  released again.
- **Reject or uncertain:** The app shows Claude's reason and an "Accept
  anyway" button. That button accepts the answer without asking Claude, so it
  costs nothing. If the app can't save the accepted answer for the student,
  it tells the student that the answer wasn't accepted. It then records
  nothing else, so no decision for every student comes from that press.

A student's accepted answer counts only for that student. The reason is that
a shared list of accepted answers once let one student's loose synonym be
accepted for everyone who had the card.

The owner's decisions are different, because they count for every student.
An answer the owner has accepted is right for every student who has that
card. An answer the owner has marked wrong is wrong for every student, even
one who had it accepted before. A decision counts from each student's next
answer, and answers already marked are not marked again. The Cards page,
Exercises, Dialogues and Stats share one read of the owner's decisions: a page
that asks within a minute of an earlier read gets the same list. A read that
failed isn't kept. When a student
disputes an answer the owner has already decided, the app gives the owner's
decision without asking Claude. An answer the owner marked wrong can't be
accepted with "Accept anyway". When the owner disputes an answer, the result
is saved as the owner's decision.

The app saves every verdict Claude gives. Every week it tests Claude's
verdicts against the owner's decisions
([details](evaluation-harness.md#marking-disputed-answers)).

## Reviewing feedback

"Send feedback" in the sidebar lets a student send a message. The student can
add a screenshot and the card on screen. Claude reviews each piece of feedback
as it arrives. It reads the message, the card as it is now and any
screenshot. It then picks one of four outcomes and writes a few sentences on
whether the sender is right and why:

- Claude proposes a corrected card.
- Claude proposes removing the card, for example a card for "estar", which is
  Spanish.
- Claude reports a problem with the app, with a written description of the
  problem to paste into a coding session.
- Claude finds that no change is needed.

Nothing changes until the owner presses one of these buttons in "View
feedback":

- **Apply** corrects the card in place, so the card keeps its schedule and its
  answers. The app refuses Apply if the card has changed since Claude looked
  at it.
- **Remove card** takes the card out of study and keeps its answers.
- **Revert** puts a card back as it was.
- **Dismiss** closes the entry.

## The tutor

The tutor is a side panel where the student asks about the card on screen.
Until the card's answer has been shown, the tutor gives hints rather than the
answer. The tutor can suggest new cards, but it never writes to the database
itself. The student sees each suggested card and can edit it before adding
it. The student's own browser then saves the card, with the student's own
permissions.

The tutor's suggestions follow the card rules, and the server checks them
again. The server keeps at most 4 suggested cards from one answer. It drops a
card whose category isn't one of the course's, such as a pronunciation card.
It also drops a French grammar card without an arrow, such as "vivre
(présent) → je", and in Spanish it drops every grammar drill.

When the student asks the tutor to change a card already in the deck, the
tutor calls its edit tool, `edit_flashcard`. The student's browser makes the
change at once, through the same server route as the card editor, and the
change is logged as an edit in the card editor is. The chat shows the new
card, what the card said before and an Undo button. When the student asks the
tutor to remove a card, the tutor calls its remove tool, `remove_flashcard`
(owner, 2026-10-28: "the tutor should be able to remove cards"). The card
leaves study with its answers kept, as with the card editor's Remove. The
chat shows "Removed from your deck" with an Undo button that puts the card
back. A removal by the tutor isn't logged as a correction, because the test
of how Claude reads class notes would read every logged removal as a class
Claude misread.

The student can add pictures to a question, such as screenshots of the app.
The page shrinks each picture to 1,568 pixels on its long side, as a JPEG.
Only the latest three pictures of a conversation go back to Claude with the
history, and each older picture goes as a note that it was there. These
limits keep each request under 4.5 MB, the most that Vercel, the service that
hosts the app, accepts.

Each question sends the conversation so far to Claude, so the server keeps
only the last 20 messages, counting the student's and the tutor's. Past that,
the oldest messages are dropped 10 at a time. Dropping them in tens keeps the
start of the conversation the same over several questions, so Anthropic's
prompt caching works. Prompt caching charges less for the start of a request
when it matches a recent request. The server marks the tutor's instructions
and the second-to-last message for caching. The tutor's reply is capped at
8,000 tokens, which are units of a few characters of text. That cap leaves
room for Claude's reasoning, the answer and any suggested cards. When the
student closes the tutor panel, the server stops Claude's reply, so the rest
of an answer that nobody will read costs nothing.

On Exercises and Dialogues, in French and in Spanish, the tutor is told the
exercise or the dialogue on screen in place of a card. The tutor is also told
that an answer marked almost right counts as right, so it never calls such an
answer a mistake the student must fix.

On Podcasts the tutor is told the episode and the passage on screen in place
of a card. Until the passage has been answered, the tutor won't translate or
summarise it, because working out its meaning is the exercise.

In Spanish the tutor has its own instructions:

- The tutor teaches Latin American Spanish. It uses the words used across
  Latin America rather than one country's words, such as "la habitación"
  rather than "la recámara".
- The tutor uses ustedes for "you" to several people, and never vosotros.
- The Spanish deck holds only words and phrases, so the tutor suggests no
  grammar drills.
- The tutor is told that the app forgives a missing accent unless the accent
  changes a verb's tense or person. "hablo" for "habló" is marked wrong, but
  "esta" for "está" is not. The tutor therefore never calls a forgiven accent
  a mistake.

## Listening questions in Podcasts

Podcasts is the part of the app for listening practice with the French radio
station RFI's podcasts for learners, such as Journal en français facile. Only
the owner can use Podcasts, on both the students' app and the test app. The
server refuses anyone else. Claude does two jobs in Podcasts.

Since 2026-12-08 the Spanish app has Podcasts too (owner: "add the podcast
module to the spanish app and link the cuentame podcast"), with one podcast,
¡Cuéntame!, by Marta Ruiz Yedinak. It is on the test app only for now. Both
jobs below are done the same way for it, each with wording of its own
(`QUESTIONS_SYSTEM_ES` and `MARK_SYSTEM_ES` in `api/_lib/podcastQuestions.js`),
so the French wording and its version are unchanged. Three things differ:

- The learner is put at a beginner to lower-intermediate level (A2), because
  the owner is near the start of Spanish again.
- The number of passages is one for about every 100 words of transcript, never
  fewer than 3 or more than 10. An episode of ¡Cuéntame! has a transcript of
  250 to 550 words, so it gets 3 to 5 passages.
- A passage has no Listen button. The transcript is the story as written, 250
  to 550 words for a recording of 7 to 19 minutes, so the recording says a
  good deal that the transcript doesn't, and where a passage is said can't be
  worked out from the text. The play bar still plays the whole recording.

A word added from a Spanish episode goes to the Spanish cards
(`es_user_cards`), by the Spanish same-card rule.

**Writing an episode's questions.** The first time an episode is opened,
Claude reads RFI's transcript and picks passages from it. A ten-minute news
bulletin gets one passage for each story, and a second passage for the
longest or hardest story, so 8–10 passages in all. A short episode on one
topic gets three passages. Each passage asks the student either to give its
idea in English or to translate it. For each passage, Claude writes a good
answer, the ideas a good answer must hold, and up to four words worth a card.
The server keeps only the passages it finds word for word in the transcript.
It also works out where in the recording each passage is said. The questions
are saved with the episode, so Claude writes them once per episode rather
than once for each person who opens it. This job uses Opus 5.5 at medium
effort, with a time limit of two and a half minutes. Effort is a setting for
how much Claude reasons before it answers.

**Marking an answer.** Claude says which of the passage's ideas the answer
holds. It judges the meaning of the answer rather than its wording, so the
student's own words count, and a wrong meaning is a miss. The verdict follows
from the ideas found. It is "Got it" when every idea is there, "Partly" when
some are, and "Missed" when none are. Claude may add one sentence about a
specific misunderstanding, such as taking « davantage » to mean "about" when
it means "more". An answered passage is done, whatever the verdict, and it
doesn't come back for another try. This job uses Opus 5.5 at low effort,
because the student is waiting for the mark.

When the student adds a word from a passage to their cards, and the word
looks like a card they already have, the app asks Claude the same-card
question described above.

## Marking exercises and dialogues

Exercises and Dialogues are the typing practice that comes with each lesson,
in French and in Spanish. Exercises asks every item of each lesson's exercise
sheets. Dialogues has the student type each lesson's text back into French or
Spanish from its English. Every signed-in student has both, on the students'
app and on the test app.

The answer key marks each answer first, at no cost. The key marks an answer
right, or almost right, which means the key's own words with only small
slips. The key also marks a true-or-false item that was pressed the wrong
way. Claude marks any answer the key doesn't have. Claude marks it right,
almost right or wrong, with a one-sentence reason and the corrected answer.
This way a right answer that the key doesn't list is still marked right.
This job uses Opus 5.5 at low effort, because the student is waiting for the
mark.

A student who disagrees with a mark can press "My answer should be
accepted", and Claude looks at the answer again. "Accept anyway" accepts the
answer without asking Claude. An accepted answer is right from then on. The
owner's decisions on exercise answers count for every student, in the same
way as the owner's decisions on cards.

## Reading Spanish class notes

The caderno is the Google Doc in which the teacher Laura Caufour keeps the
owner's Spanish classes. The sync that reads the French notebook also reads
the caderno. The sync is the server code in `api/cahier-sync.js`, and it runs
whenever Spanish is opened, at most once an hour. The daily run also reads
the owner's caderno once a day. Vercel, the service that hosts the app, runs
scheduled jobs only on the students' app, so the daily run reads the caderno
from there.

The caderno has its own instructions for Claude, in `api/_lib/caderno.js`.
Claude makes cards only for words and phrases. It makes no cards for
conjugation tables, grammar rules or notes on sounds. It also makes no cards
that only test whether a word is masculine or feminine, and no yes-or-no
questions. Sonnet 5.5 reads the caderno, while Haiku 5.5 reads the French
notes, because nobody looks over the cards that the caderno reading adds. In
Haiku's first real read of the caderno, on 2026-11-07, Haiku copied Laura's
slips "la viaje" and "prefiro" into cards. More on what becomes a card is in
[Class notes to flashcards](class-notes-to-flashcards.md#spanish-class-notes).

## Who pays

Students pay for their own requests with their own Anthropic API key. An API
key is a secret code that lets a program use a Claude account, and the
account it belongs to pays for each request. The student enters the key under
"Connect Claude account" in the profile menu. The key stays in the student's
browser, which sends it with each of the student's own requests. Signing out
removes the key from the browser, with everything else the browser kept for
that person. A sign-out that fails says so and removes nothing, so the
student's language and place in the app stay as they were. The key is never
stored on the server or in the database, so the app holds nobody's
credentials. Without a key, the server refuses the request and the app asks
for one, with a "Connect Claude account" button that opens the key dialog.

Anthropic can also reject a key the student entered. The tutor, Exercises,
Dialogues and Podcasts then show an "Update your key" button, which opens the
same dialog. The server can't check the key before it sends the tutor's
request, so the tutor learns of the rejection partway through its reply. The
server then sends an error with the code `bad_key`, and the tutor shows the
same button.

Two other problems with Claude get a plain sentence in the tutor and in
Podcasts. When Claude is overloaded, the message says so and asks the student
to try again in a minute. When the Anthropic account that pays has run out of
credit or has a billing problem, the message says so and asks for credit to be
added to that account. For a billing problem, the tutor also shows a
"Check your key" button that opens the key dialog.

The owner's key is set on the server. It pays for the owner's own requests
and for work that no student asks for:

- The owner's key pays for reading the owner's own linked notebooks, once a
  day. Each student's linked notebook is read with the student's own key,
  when they open the app.
- The owner's key pays for the daily question about cards that look alike, in
  every student's deck.
- The owner's key pays for reviewing feedback, because the reviews are for
  the owner.
- The owner's key pays for the weekly tests of Claude's work.

On the test app, the accounts that the owner named in `src/lib/testApp.js`
use the server's key for every request, as the owner does
(`api/_lib/anthropicKey.js`). Laura's account is the only one named there.
Everyone else on the test app brings their own key, for reading a linked
notebook too, in French and in Spanish.

A route is one of the server addresses that the app sends requests to.
Before students brought their own keys, three routes accepted callers they
should have refused. One of them accepted anyone at all, signed in or not.
All three spent the owner's credit.

## Security

- Every route checks the caller's sign-in with Supabase, the service that
  holds the app's database and sign-ins. The browser sends a sign-in token, a
  code that says who is calling. The route asks Supabase to confirm the token
  instead of only decoding it, because a token can be forged. Routes for the
  owner only also check the owner's email address on the server.
- Settings whose names start with `VITE_` are built into the public page that
  every browser downloads. The owner's address in such a setting only decides
  whether the browser shows the owner's menu items. That setting is never the
  real check.
- The service key can read and write any row of the database. Only the
  server uses it, and every route that uses it checks ownership itself.
- A student's accepted answer is saved for the verified caller only. Each
  student can read and change only their own rows.
- The scheduled jobs run only when the request carries a secret that Vercel
  sends.
- A test suite checks that a caller without a verified sign-in can't cause a
  single request to Claude.
- Speech uses the browser's own French or Spanish voice. An earlier version
  sent text to a paid speech service through two routes that had no sign-in
  check at all. Those two routes were removed rather than patched.
- For Podcasts the server reads four outside sites and no others: RFI's,
  Spotify's, anchor.fm (¡Cuéntame!'s feed) and Google Docs (¡Cuéntame!'s
  transcripts, each a document linked in its episode's notes and read as plain
  text). It reads only those addresses, over https, with a time limit
  and a size limit. It refuses a redirect to any other address, except the one
  Google Docs makes to its own download host. The owner
  pastes the links, and these limits mean a pasted link can never make the
  server fetch anything else.

## Cost

The app is hosted on the free plans of Supabase and Vercel, so Claude is the
only bill. Claude is billed by the token, a unit of a few characters of text.

These are rough estimates:

- Reading a new French class costs under 1 cent, for one Haiku 5.5 call.
- Judging a disputed mark costs under 3 cents, for one Opus 5 call with the
  reply capped at 1,000 tokens.

The estimates for Podcasts were worked out from the size of the instructions
and of a ten-minute transcript. Nobody has measured them.

- Writing an episode's questions costs about 10–25 cents, once per episode.
  The job is one Opus 5.5 call, with the reply capped at 16,000 tokens.
- Marking an answer costs about 1 cent, and under 5 cents at most. The job is
  one Opus 5.5 call, with the reply capped at 2,000 tokens.

No estimate has been worked out for marking Exercises and Dialogues answers
or for reading Spanish class notes. Marking an answer is one Opus 5.5 call at
low effort, with the reply capped at 2,000 tokens. The app makes this call
only for answers that the answer key can't mark. Reading a Spanish class is
one Sonnet 5.5 call, with the reply capped at 16,000 tokens.

The weekly test of how class notes are read covers Spanish notes too since
2026-12-01. For each card the owner corrected, the test reads the class the
card came from three times. The test reads a Spanish class with Sonnet 5.5,
as the caderno reading does, and a French class with Haiku 5.5. A Spanish
class therefore costs more to test than a French one. No Spanish card had
been corrected by 2026-12-01, so the Spanish part of the test had cost
nothing by that date.

## In the code

- `api/parse-cahier.js`, `api/cahier-parse.js`, `api/cahier-sync.js` and
  `api/cahier-daily.js` read class notes.
- `api/_lib/sameCardQuestion.js` settles look-alike cards.
- `api/review-answer.js` judges a disputed mark. It also reviews feedback,
  through `api/_lib/feedbackReview.js`.
- `api/chat.js` is the tutor.
- `api/podcasts.js` and `api/_lib/podcastQuestions.js` write and mark the
  questions in Podcasts. `api/_lib/podcasts.js` does the work, and
  `api/_lib/podcastSource.js` reads RFI and Spotify.
- `api/_lib/exercises.js` marks Exercises and Dialogues answers in French and
  in Spanish, and judges disputed ones. The app reaches it through
  `api/review-answer.js`.
- `api/_lib/caderno.js` reads the Spanish caderno. The app reaches it through
  `api/cahier-sync.js` and `api/cahier-daily.js`.
- `api/_lib/auth.js` and `api/_lib/anthropicKey.js` decide who may call and
  whose key pays.
