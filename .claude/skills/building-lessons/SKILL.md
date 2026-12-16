---
name: building-lessons
description: How to build or revise a lesson in this app (cards, instruction lines and notes), both from Laura Caufour's LFL METHOD materials and written from scratch, with every decision the owner has made so far. Use whenever a lesson is created, changed, reviewed, or its notes are rewritten.
---

# Building lessons

A lesson is a fixed set of cards plus notes, and it is the same for every
student. A French lesson is a file `src/data/lessons/<id>.js`. It is listed in
the `ALL` array of `src/data/lessons/index.js`, which the app exports as
`LESSONS`. A Spanish lesson is a file in `src/data/lessons/es/` and is listed
in `src/data/lessons/es/index.js` (see *Spanish lessons*). The app's Lesson
notes panel shows Laura's own lesson PDF wherever she has one. It shows the
notes written in the lesson file only for a lesson with no PDF of hers (see
*Notes*).

There are two kinds of lesson:

- **From Laura's materials.** L'impératif was built on 2026-09-08 from her
  lesson and exercise PDFs. Leçons 2–5 of her beginner course were built on
  2026-10-04 from her Google folder. The owner reviewed their notes tab by
  tab, and they were released on 2026-10-05. Leçon 1 was built and released
  on 2026-10-06. Every other French lesson in the app is hers too: Leçons
  6–20, and 12 lessons on single topics, such as Le gérondif and La négation.
  The Spanish lessons are adapted from her 23-lesson Spanish course.
- **Written for the app.** Adjectif ou adverbe ? was built on 2026-09-24, and
  its notes were rebuilt on 2026-10-04. It is the only lesson of this kind.

Before starting, read the impératif's file and the file of one of Leçons 2–5.
Their header comments record the reason behind each choice. The impératif is
the model for a lesson's structure.

## Working with the owner

- **Show everything before it goes in.** Post the full card list and the
  notes for review before anything is added to the app (owner, 2026-09-24).
- **Show notes in the browser pane, not as screenshots in chat** (owner,
  2026-10-04). Run a private preview copy of the app (see *Previewing for the
  owner*) and open it in the browser pane. Apply each piece of feedback to the
  preview as it arrives, and reload the page so the owner sees the change.
  The app's notes panel shows rewritten notes only for a lesson with no PDF of
  Laura's. For a lesson with a PDF, the panel shows her PDF instead, so it
  can't show your rewritten notes.
- **Show Laura's original beside yours.** For a lesson from her materials,
  open her sheet from Google Drive in a second tab of the browser pane. The
  browser pane is signed in to the owner's account. The owner can then switch
  between the two tabs (owner, 2026-10-05).
- **Treat a question about a line as feedback.** When the owner asked "What's
  the pattern?" and "how does the list have to do with the intro sentence?",
  the line was unclear. Answer the question, fix the line in the preview, and
  give the old and new wording. When the fix involves a choice, name the
  choice in a sentence. The owner may pick something else ("I don't think we
  need words").
- **Evaluate when asked to evaluate.** Keep the evaluation separate from the
  proposed changes. Give each change as its exact old and new wording.
- **Before a long job, say how long it will take.** The Leçons 2–5 build used
  28 helper agents over about 50 minutes, and the owner found it far too
  slow. Report progress lesson by lesson, for example "2, 4 and 5 are being
  checked; 3 is a step behind". Offer to show the finished lessons while the
  others are still in progress.
- **Nothing goes live without a yes.** Commit locally, then ask before pushing
  to `main`, which deploys the app to students. Say so if another session's
  unpushed commits would go out with yours. A lesson can go live on its own
  (see *Releasing*).
- **Never make a student lose progress** (owner, 2026-09-25). See *Changing a
  lesson that is already live*.

## Card rules (both kinds)

1. **Every card asks for something to type that the app can check.** Build no
   rule cards, such as "Pronoms toniques" or "-er verbs take an -s before
   en/y". Build no pronunciation cards, and no card that is answered by
   reciting a rule (owner, 2026-09-08 and 2026-09-24). A student learns a rule
   from cards that make them apply it.
2. **Each card teaches something no other card does.** Take a sample of an
   exercise's items instead of copying every one. Twenty worksheet items that
   drill one rule become a few cards: the impératif's exercise 5 went from 20
   items to 4 cards. This rule cut the adverb lesson's draft from 124 cards to
   81.
3. **Each card is an array: `[front, back, category, section, previousFront?,
   previousBack?]`.** The fifth element is the card's first front, kept when
   the card is reworded. The sixth is its earlier English, kept when the
   English changes. Write `null` as the fifth element when only the English
   changed. The front is always the French, even when the exercise asks for
   English to French. The app reads the front aloud and tidies it as French
   text before showing it.
4. **A card has one of three categories.** A `G` (grammar) card is asked one
   way: the French front is shown, and the card gets an instruction line (see
   *Instruction lines*). An `E` (phrase) card and a `V` (word) card are asked
   both ways, like the student's own cards.
5. **Every grammar card answered in French has an arrow (→) in its front.**
   The arrow tells the app to ask for French and to mark the answer exactly,
   apart from accents. The app's typo tolerance, which accepts an answer a
   letter or two off, would pass the very mistakes a lesson tests, such as
   *chères* for *cher* or *évidamment* for *évidemment*.
6. **Accents are never checked in French**, so don't build a French card
   whose point is an accent. For this reason the adverb lesson has only three
   -ément cards. **In Spanish, an accent counts only where it changes a
   verb's tense** (owner, 2026-10-26: "the accents shouldn't be a criteria
   for marking something incorrect, unless the word NEEDS the accent (for
   instance to determine the proper tense)"). "hablo" for "habló" is marked
   wrong, and the app says "The accent changes the tense". "tu" for "tú",
   "ano" for "año" and "esta" for "está" are marked right, and a missing ñ is
   forgiven. So never build a Spanish card whose point is any other accent.
   Still write every accent in the card's own answer. The verb forms whose
   accent counts are listed in `src/data/lessons/es/tenseAccents.js`, which
   `scripts/tense-accents.mjs` writes. The code that applies the rule is in
   `src/lib/spanishAccents.js`.
7. **Exact marking ignores some differences.** It ignores case, accents,
   anything in brackets, apostrophes, quotation marks and the punctuation
   marks . , ! ? ; : … « » ¿ ¡. It also reads œ and æ as oe and ae, so
   *soeur* is right for *sœur*. It does not ignore hyphens or spaces: *dix
   sept* is wrong for *dix-sept*. A missing apostrophe is accepted inside an
   answer (*jai* for *j'ai*), but a space in its place is not (*je ai*). An
   *l'* at the start of an answer works differently. The app reads it as the
   article *l* followed by a space, so on an exact card *lhomme* is wrong for
   *l'homme*. On a word or phrase card, that *l* may be left off like *le*
   and *la*, so *eau* is right for *l'eau*. So elision can only be tested
   where the apostrophe's absence would leave a space.
8. **A drill names its tense or mood in its front.** A drill is a card that
   asks for one verb form, such as `finir (impératif) → tu`. The lesson's
   badge alone was not enough. *Finis* is also the présent, and students
   reported the card as wrong (2026-09-12).
9. **A gap card never puts its cue in brackets.** Write
   `cher → Ces chaussures coûtent ___`. The function `cleanFrenchPrompt` (in
   `src/lib/cardText.js`) removes any bracketed text that repeats a word of
   the answer.
10. **Make a card one-way if the reverse would mark right answers wrong.** The
    adverb lesson's false friends show the French and ask for the English,
    because several French words fit one English meaning. Word cards that share
    their English word for word don't need this: since 2026-12-16 the app takes
    either word (rule 12).
11. **Separate the accepted wordings of one meaning with " / "**, as in
    `"vite / rapidement"`. List every answer a teacher would accept. An
    "answer yes" card lists the answer with and without "Oui". For a question
    with vous, it lists the answer with both je and nous.
    **Separate meanings that are truly different with " // "** (owner,
    2026-11-30). Each meaning is shown on its own numbered line, on Spanish
    cards and, since 2026-12-01, on French ones: `"a room // a quarter"` shows
    "(1) a room" and "(2) a quarter". A Spanish card shows only the first
    wording of each meaning. A French card shows every wording, so
    `"a starter / a first course // an entrance"` shows "(1) a starter / a
    first course" and "(2) an entrance". When the app reads a Spanish card
    aloud, it reads the first wording of each meaning one after another,
    without the numbers.
    " // " is only for meanings that are truly different, like cuarto ("room"
    and "quarter"). It is never for other translations of the same meaning.
    It is also never for the different people a word can refer to. A verb
    form that can mean "they" or "you all" lists every reading with " / ", and
    so do su (his/her/their/your), lo (him/it) and le (him/her/you). All the
    readings are then accepted, and the card shows one (owner, 2026-12-01:
    "you don't need to show all of them, just one is fine. but you can accept
    all of them"). An example is `"They are teachers / They're teachers / You
    are teachers (ustedes)"`.
    A note in brackets goes after the last wording of the meaning it is
    about. When a card's English changes, its sixth element keeps the old
    English, or a list of old versions if it changed more than once. The sync
    then updates the students' copies that still show the old English.
12. **Pin down a sentence whose English several French answers fit**, with a
    hint in brackets on the English side, as in `"How are you? (tu, with
    aller)"`. The brackets show on the prompt, and the marking ignores them.
    **A word card doesn't need a hint that names a word** (owner, 2026-12-16).
    The app takes every word in the deck that shares the English, and shows
    them all, so "(not rentrer)" or "(two words)" only gets in the way. Give
    words that mean the same the same English. When a word's English can also
    mean something else, add a note that says which meaning it is, as in `"a
    number (a quantity)"`. The rules for this are in `api/_lib/cardRules.js`,
    and lessons follow them too.
13. **On word and phrase cards, commas and semicolons split answers too.**
    Take English typed for a French word or phrase that has no comma and four
    words or fewer. Every piece of that English between commas or semicolons
    is accepted on its own, however long, so "that serves no purpose, that's
    useless" accepts "that's useless". A grammar card works the same way when
    its French has four words or fewer and its English is a list separated by
    semicolons, so "en même temps" = "at the same time; meanwhile" accepts
    "at the same time". A drill's answer is never split this way. A sentence
    has a comma or more than four words. In a sentence's answer, a piece is
    accepted on its own only when every piece is short, meaning under four
    words and under 20 characters. So "Salut, ça va
    ?" would accept "Salut". Avoid short comma-separated pieces on either side
    of a `V` or `E` card. Also avoid a comma in the English when the shown
    side has none. `lessoncheck.mjs` warns of both.
14. **Typo tolerance on phrase cards lets a one-letter verb swap through.**
    "Je suis bien" passes for "Je vais bien", which is the être / aller
    mistake Leçon 2 is about. Put a contrast like that on exact (arrow) cards.
    A French lesson about pronouns sets `exactPronouns: true`, which makes its
    pronouns exact and in order on phrase cards (Les pronoms, 2026-12-16). A
    lesson can also list right answers that its cards don't show, in
    `alsoRight: { [first front]: { en: […], fr: […] } }`.
    On a Spanish card, the app instead marks certain words strictly and still
    forgives a slip anywhere else (2026-10-25). The words are listed in
    `src/data/lessons/es/exactWords.js`. In Spanish answers, they are every
    irregular verb form (from `irregularForms.js`), the
    numbers, the ordinals first to tenth, the months, the verbs llovía,
    estaba, tenía and pude, and the forms of americano and estadounidense. In
    English answers, they are the numbers, the ordinals up to ninety-ninth,
    the months and the subject pronouns I, you, he, she, we and they. In both
    languages, any word with a figure in it must also be exact. So "Soy aquí"
    fails for "Estoy aquí", and "julio" fails for junio. A misspelling of one
    of these words is close enough (owner, 2026-11-29: "this is literally a
    misspelling"). A misspelling is one letter missing, extra, wrong, or
    swapped with the letter next to it, as in "buqué" for busqué. It is still
    wrong in three cases. The first is when the misspelt word is another
    word on the list, as "setenta" is for sesenta. The second is when it
    changes the word's last two letters, which carry the person and the
    tense, as "pusa" does for puse. The third is when it undoes the irregular
    part of the form, as "quero" does for quiero. A word of three letters or
    fewer, such as "soy", must always be typed exactly.
15. **A front belongs to one lesson only.** The sync (`src/lib/lessonSync.js`)
    copies each lesson's cards into every student's deck, and it stores one
    row per student and front. Two lessons with the same front would
    therefore overwrite each other's row. Check every lesson file before
    adding a card. A word that appears in two of Laura's lists goes to the
    earlier lesson.
16. **No full stop at the end of a card face** (2026-09-12).
17. **Spanish lessons are words and phrases only** (owner, 2026-10-25: "the
    flashcards module for the spanish section should be all words and
    phrases, no grammar"). A Spanish lesson has no `G` card, because the
    grammar is on the Exercises page. Numbers, dates, the time and prices are
    word or phrase cards. An irregular verb form worth practising goes in a
    short phrase in its lesson's "verbforms" section. The phrase uses one or
    two of the lesson's words that no phrase uses yet. Its English leaves
    only one right Spanish form, as in "Yesterday I put…". Add the form to
    `irregularForms.js` if it isn't there.

## Instruction lines

Every grammar card shows one short line in italics above the prompt. The line
says exactly what to type (owner, 2026-09-24 and 2026-09-26).

- Write the line in English, and make it specific: "Present tense, with je",
  not "Conjugate".
- The app builds a drill's line from its front (`src/lib/cardInstruction.js`).
  Any other lesson card takes its section's line from the lesson's
  `instructions` field.
- **Never give the answer away.** Two sections that use the same cue for
  different answers get the same line. In `cher → … coûtent ___` the answer is
  *cher*, and in `cher → Une victoire ___ acquise` it is *chèrement*. Both
  cards say "Fill the gap using the word given, in the form that fits".
- Phrase and word cards get no line, because their answer box already says
  which language to type.

## From Laura's materials

- **Where her materials are.** They are in Google Drive, owned by
  laura.caufour@gmail.com. The folder "Français" holds "Leçons 1 à 20", which
  has one folder per lesson. Each lesson folder holds "Leçon N.pdf",
  "EXERCICES - Leçon N.pdf", "CORRECTION EXERCICES - Leçon N.pdf" and audio.
  The "Español" folder is her course for Spanish speakers, and its files
  start with "SP". Don't build from that course. Its answer key can still
  fill a gap: the French Leçon 4 has no answer key, and "SP CORRECTION
  EXERCICES - Leçon 4" has the same French answers. The app's Spanish lessons
  come from her 23-lesson Spanish course, which is under Español / "New
  Lessons to Review" (see `src/data/lessons/es/index.js`). Read her files
  with the Google Drive connector, and copy the text to a working folder for
  any helper agents.
- **Her lesson PDF is what students read in the Lesson notes panel** (owner,
  2026-11-29). The PDFs are in the private storage bucket "lesson-pdfs" in
  Supabase, the service that holds the app's database and files. They are
  never in this repository, because the code is public on GitHub. Each PDF is
  stored as `<course>/<lesson id>.pdf`, for example `fr/lecon4.pdf`. A lesson
  she split into parts has one file per part, `<lesson id>-1.pdf`,
  `<lesson id>-2.pdf` and so on, and the panel shows one tab per part.
  `src/lib/lessonPdfs.js` lists which lessons have a PDF and how many parts
  each has. A lesson not listed there shows its rewritten notes instead.
- **Set `source: "LFL METHOD by Laura Caufour"` in the lesson file**, as every
  French lesson of hers does. Her Spanish lessons set `source: "Adapted from
  the LFL METHOD by Laura Caufour"`. The app shows no credit line on any page
  or panel (owner, 2026-11-26: "remove this everywhere").
- **Her answers stand where her answer key gives one.** Where her sheet is
  wrong, the card has the correct French, and her mistake isn't copied.
  Record every departure from her sheet in the lesson file's header comment.
  The impératif records four. It has *Donnez-lui*, where her table had
  *Donne-lui* for *vous*. It has *Ne prends pas de douche*, because the
  article becomes *de* after a negative. It adds the "!" missing from her "Ne
  faites pas de bêtises". Her sheet calls *Dis-le-moi* an exception to
  pronoun order, but it isn't one, so the notes give the order instead.
  Leçons 2–5 record these. Her Leçon 4 answer key names James's brother
  "James", but he is Jean. Her Leçon 5 table has "m'aidez" for *m'aider*,
  and it capitalises nationalities ("Il est Anglais"). Her answers "Non, je
  ne pense pas que c'est…" need a subjunctive that beginners haven't met, so
  they aren't cards.
- **Her "phrases à apprendre par cœur"** (phrases to learn by heart) become
  phrase cards.
- **Her beginner lessons share one layout.** Each has a dialogue, grammar
  sections, the numbers and the dialogue's translation. Then come the
  exercises: verb gap-fills, "answer yes / no", a word list ("Comment on dit
  … en français ?"), sentences to translate, true or false, questions on the
  dialogue, dictation and oral answers.
- **The owner approved what became cards in Leçons 2–5** (2026-10-05). Each
  new verb became a drill for all six persons, such as `aller (présent) →
  je`. A sample of her gap-fills became cards, and so did "answer yes" cards,
  such as `Tu habites ici ? → Oui, …`. Her word list became word and phrase
  cards. The lesson's numbers became cards such as `17 → en lettres`. A
  sample of her translations became phrase cards. Dictation and oral answers
  were left out, because they need audio. True or false and the questions on
  the dialogue were left out, because they test the story instead of French.
- **The rewritten notes are her lesson, translated into English and
  reorganised** so they can be read at a glance (see *Notes*). Keep her rules
  and examples. You may add a sentence that states a rule she only implies
  through a table. If you do, say in the header comment that the sentence
  isn't hers. The impératif has two such sentences.
- **A section of hers that the owner doesn't need can be left out of the
  notes.** Leçon 4's table of verb groups was left out (owner, 2026-10-05).
  Where the cards rely on the section's main idea, keep that idea in a line
  or two. The owner asked to "at least include a brief thing on
  regular/irregular". That became the opening sentence of the Forms tab and
  two lines under "Irregular verbs".

## Written for the app

- The owner names the topic and the confusion the lesson should fix, for
  example "students don't know when the adverb is the adjective itself".
  Claude first drafts a list of cards in groups, and says whether there is
  enough material for a lesson.
- **Check the draft independently before showing it**, in five ways:
  - A native French teacher's reading checks that the French is natural.
  - A dictionary check compares the cards with Larousse, Le Robert and CNRTL.
  - A marking check looks for right answers marked wrong and wrong answers
    let through.
  - A teaching check looks for repeated cards and for common pairs that are
    missing.
  - A notes check reviews the notes.

  A sceptical reviewer then tries to disprove each finding before it is
  applied.
- The owner reviews the draft card by card before it goes in (2026-09-24).
- Set `source: "Written for this app"` in the lesson file. The app shows no
  credit line for any lesson (owner, 2026-11-26), so the `creditInNotes:
  false` setting in `adverbes.js` has no effect: no code reads it.

## Notes

The Lesson notes panel (`src/LessonPanel.jsx`) shows Laura's own lesson PDF,
page by page, for every lesson that has one (owner, 2026-11-29: "aren't very
good and need alot of work ... just pull up the pdf in the app"). Its tabs
are then the parts of her PDF. The panel shows the notes rewritten for the
app only for a lesson with no PDF of hers, which today means only "Adjectif
ou adverbe ?". Every other lesson's rewritten notes stay in its file, unshown,
until they have been reworked. The rules below are for writing and reworking
those notes.

A student opens the panel in the middle of a card, because the card in front
of them doesn't make sense. The notes have to answer that at a glance. They
are not a handout.

### Structure, on the impératif's model

- **Name each tab with one or two plain words a learner knows.** The
  impératif's tabs are Use, Forms, Pronouns and Reflexive. The adverb
  lesson's tabs are Use, Forms, Expressions and False friends. Never use
  "Rule", "Other word", "As adverbs" or a bare suffix like "-ment" (owner,
  2026-10-04). All the tab names must fit on one line across the panel, which
  is 460 pixels wide. That leaves room for about 45 characters across all the
  tabs.
- **The first tab says what the grammar is for, and the second says how to
  form it.** After those comes one tab per topic. If the Use tab would only
  repeat the Forms tab, leave Use out and move what's needed into Forms
  (Leçon 4, owner, 2026-10-05).
- **Every tab opens with its rule in one sentence**, in a `lead` block.
- **Special cases go under subheadings**, in `sub` blocks, such as
  "Adjectives ending in a vowel", "Very irregular verbs" and "fort or
  fortement?".
- **Side points go last in their tab, under "Detail · advanced".**
- **A lesson has at most one "The trap:" sentence**, for the most common
  mistake.
- **The notes have no word lists** ("that's what the flashcards are for",
  owner, 2026-10-05). Word and phrase cards need nothing in the notes. A
  section of Laura's that is really grammar, like Leçon 3's section on
  masculine and feminine, stays as its own tab, without word lists.
- **A stuck student must be able to find every grammar card's answer**, or
  the rule that gives it, in the tab they would open. The same goes for any
  rule a phrase card tests. For example, the "Jobs" part of Leçon 4's notes
  says that a job takes no un or une after il est or elle est, as in *Elle
  est infirmière*. Check this card by card.

### Elements

Each tab of the notes is a list of blocks. A block's type says how the panel
shows it.

| Block | What it is for |
|---|---|
| `lead` | It holds the tab's rule in one sentence, and it is always the tab's first block. |
| `note` | It holds an explanation of one to three short sentences. |
| `sub` | It is a subheading for a special case, with space above it and no line. |
| `table` / `pairs` | They show examples in columns. A `table`'s `bold` setting picks its bold column, and a `pairs` block always makes its first column bold. |
| `forms` | It shows a row of examples under a label, such as "Examples", with a red bar beside them. Every set of French examples has a label. |
| `list` | It is a bulleted list. Only the impératif's Use tab has one, and sentences are better. |

The only line inside the notes is the one under a table's column names
(owner, 2026-10-04). No test checks this rule. The `lessons` suite (a set of
automated tests) checks only that the panel holds the lesson's PDF and shows
none of the rewritten notes.

### Wording (owner, 2026-10-04, after a line-by-line review)

The owner called each wording below "unclear", and it was rewritten.

- **Say the one point directly.** The note now reads: "Fort and fortement mean
  different things, and you choose by meaning. If you mean loudly, use fort:
  *elles parlent trop fort*. If you mean sharply or strongly, use fortement:
  *les prix ont fortement augmenté*." It used to read: "These adjectives also
  have a -ment adverb. Use it with any other verb, and expect a slightly
  different meaning".
- **Never point back to another section or lesson**, as in "outside the
  expressions above", "the one adverb that can change", "everywhere else" or
  "(Leçon 1)". Each note stands alone.
- **Use no placeholder words**, such as "the others", "a situation" or "for
  taste". Name the actual words, or give the rule plainly: "bon and meilleur
  are for food and drink".
- **Use no grammar term that an example can replace**, such as "agrees",
  "aspirate h", "mute h" or "with no -ment on the feminine". Show the form
  instead: "*évident → évidemment*, not évidentement". "Infinitive" is not
  such a term (owner, 2026-11-03): write "in the infinitive", never
  "dictionary form".
- **Give the English for every French example**, including the one in a
  tab's opening sentence.
- **Write plain column headings**, such as "Without -ment / With -ment"
  instead of "Plain word / -ment form".
- **Cut what helps no card.** Cut remarks on pronunciation, such as "both
  endings sound the same", which letters of a number are silent, or the z
  sound in *ils aiment*. Cut second meanings and rare exceptions. On
  2026-09-25, gai → gaiement, assidûment and fou / mou / nouveau were cut. If
  a rule then needs new wording so that an exception doesn't contradict it,
  reword it. For example, "drop the -e after a vowel" still fits *fou →
  folle → follement*.
- **Add no subtitle that says nothing.** "Written for this app" was removed
  from under the notes' title.

### Wording (owner, 2026-10-05, reviewing Leçons 2–5)

- **The opening sentence must describe what the tab holds.** "Learn each noun
  with the word in front of it" sat above a list of mostly verbs and phrases.
  The owner asked "how does the list of words have to do with the intro
  sentence".
- **A sentence that mentions a pattern states the pattern.** "All of them
  follow one pattern" drew "what's the pattern". The note became: "Verbs
  ending in -er are regular, which means they all follow one pattern: take
  off the -er and add the ending for the person, -e, -es, -e, -ons, -ez,
  -ent."
- **The English goes in quotation marks straight after its French**, as in
  *j'aime*, "I like". English placed after a comma read as part of the
  sentence.
- **Each note makes one point, with its own example.** A paragraph on
  answering to tu, to vous and to a name became three short notes.
- **Check every general claim against every example.** "The second verb keeps
  its -er" is false for *j'aime faire du vélo*. It became "the second stays as
  it is".
- **After any change, read the whole tab again** ("make sure the version
  flows accurately and is comprehensible throughout").

### Markup

Use only `**bold**` and `*italic*`, and only in `lead` and `note` blocks.
Never put italics inside bold, as in `**… *tout***`. The panel then shows
stray asterisks and swaps which words are in italics. Table cells, `forms`
blocks and `pairs` blocks take no markup. Before showing notes, run each
`lead` and `note` through the panel's markup split (`rich()` in
`LessonPanel.jsx`), and confirm that no `*` is left. `notescheck.mjs` does
this (see *Checks before committing*).

## Changing a lesson that is already live

- **To reword a card, keep its first front as the fifth element.** The app
  identifies a lesson card by a short code computed from that first front
  (`lessonCardKey` in `src/lib/lessonSource.js`). Without the fifth element,
  every student's copy is taken out of study, and the new wording is dealt as
  a card they have never seen.
- **A dropped card is deleted only if no one ever answered it.** A card that
  was answered is archived with its answers, and it comes back if the card
  returns to the lesson.
- **A changed answer reaches students' copies only through the sixth
  element.** The sync writes the new English to copies that still show the
  old English listed there. Without a sixth element, existing copies keep
  their old answer. Marking still accepts the lesson's current answer in
  either case (`lessonBackFor`).
- **After adding cards, run `node scripts/release-lesson-cards.mjs`.** The
  script adds the new cards to `tests/released-lesson-cards.json`. The
  `logic` suite then fails if a released card no longer matches its lesson.
- **`teachingOrder` lists a lesson's sections in the order their new cards
  are dealt.** Put each exercise straight after the rule it drills, instead
  of all the rules first and all the exercises after them (2026-09-12).
- **Notes can change freely**, because they hold no progress.

## Releasing

- **Add a new French lesson at the end of the `ALL` array in
  `src/data/lessons/index.js`.** The app exports that array as `LESSONS`. A
  new lesson starts switched off on the Cards page for every student, so
  nobody's daily cards change until the student switches it on (owner,
  2026-10-04).
- **The order in which students meet new cards is `meetingOrder`, not the
  order of `ALL`.** Each catalogue of lessons has its own `meetingOrder`. The
  French one is in `src/data/lessons/index.js`, and it names L'impératif, the
  adverb lesson and Leçons 1–20. A French lesson it doesn't name comes after
  those, in the order of `ALL`. The 12 topic lessons, such as Le gérondif,
  are placed this way. Changing `meetingOrder` reorders new cards and changes
  how past sets of cards are judged. The Spanish `meetingOrder` is set
  differently (see *Spanish lessons*).
- **Where a lesson is listed depends on the stages.** The Lessons page, the
  sidebar and Stats show Laura's numbered beginner lessons first, under the
  heading "Basic Lessons", in number order (owner, 2026-10-06). They are grouped in four stages of five lessons:
  Lessons 1–5, 6–10, 11–15 and 16–20 (owner, 2026-11-13). Every other French
  lesson follows, each on its own, under "More lessons". The stages are the
  `STAGES` array in `src/data/lessons/stages.js`, and
  `src/data/lessons/catalogue.js` builds the groups (`LESSON_GROUPS`) from
  them. To add a new numbered lesson of hers, add its number to a stage in
  `STAGES`, and add the lesson to the end of `ALL`.
- **Titles are in English**: "Lesson 4 · -er verbs", not "Leçon 4 · Verbes en
  -er" ("our lessons are all written in English", owner, 2026-10-06). The
  file names and ids stay `lecon1` and so on, because an id is part of every
  card's identity.
- **Lessons can go live one at a time.** Keep a new lesson out of `ALL` until
  the owner approves it. Run the release script only after that. The script
  records every card of every lesson in the French and Spanish catalogues,
  and the `logic` suite then holds those cards to their wording.
- **Commit only your own changes.** Other sessions edit this working copy at
  the same time. `dejareview design and decisions.md` may hold their
  uncommitted edits. If it does, take the file as it is at HEAD (the last
  commit), apply only your edit, store the result with `git hash-object -w`,
  and stage it with `git update-index --cacheinfo`. Then make the same edit
  in the working file.
- **Run the browser suites on a clean copy.** Make a separate working folder
  at HEAD with `git worktree add`. Copy in your lesson files, `index.js` and
  the release list (`tests/released-lesson-cards.json`). Another session's
  unfinished work then can't affect the result.

## Spanish lessons

Spanish lessons are separate files, `src/data/lessons/es/leccion<N>.js`. A
lesson in parts has one file per part, such as `leccion7-1.js`. The fronts
are Spanish, so the French rules about fronts and arrows don't apply.
Releasing a Spanish lesson differs from releasing a French one in these
steps:

- Add its id to `ORDER` in `scripts/es-lessons-index.mjs`, and run the
  script. The script writes `src/data/lessons/es/index.js`, and it leaves out
  any id not named in `ORDER`.
- The script also writes the Spanish `meetingOrder` from `ORDER`. A Spanish
  lesson's place in the order students meet new cards is therefore its place
  in `ORDER`. Don't edit `es/index.js` by hand.
- Add its lesson number to a stage in the `STAGES` array of
  `src/data/lessons/es/stages.js`. That array groups the Spanish lessons on
  every page that lists them.
- `catalogue.js` builds the final order, `MEETING_ORDER`, from each
  catalogue's `meetingOrder`. It puts any lesson that `meetingOrder` doesn't
  name at the end.

## Previewing for the owner

Never create test students on the live app (owner, 2026-10-04). Preview on a
private copy instead:

1. Copy the repository to the scratchpad, leaving out `node_modules`, `.git`
   and `tests`. Then make the copy's `node_modules` a symbolic link to the
   original folder.
2. Make a stand-in for the database from `tests/mock-supabase.mjs`, and run
   it on a spare port. The stand-in must serve the lesson's own cards as the
   deck, each tagged `source: lessonSource(id, lessonCardKey(front))`. Its
   test user must have `user_metadata.lessons_in_cards` switched on.
3. The stand-in serves Laura's PDFs only when `LESSON_PDF_DIR` names a local
   folder of them, laid out as `fr/<lesson id>.pdf` and `es/<lesson id>.pdf`.
   The project's `.claude/lesson-pdfs/` folder has that layout, and git
   doesn't track it. Never commit it, because the code is public on GitHub.
   Without that folder, the panel says the lesson couldn't be opened.
4. In the copy's `vite.config.js`, set `server.watch: { usePolling: true,
   interval: 300 }`. Without this, the development server doesn't notice
   file changes under the scratchpad.
5. Start the copy's development server (Vite) with `VITE_SUPABASE_URL`
   pointing at the stand-in, and open it with `preview_start`. Put the test
   session from `tests/harness.mjs` in the browser's local storage, under
   `sb-127-auth-token`, with an expiry one day ahead. Reload the page, open
   the lesson from the sidebar, and click Lesson notes.
6. After each edit, copy the lesson file into the preview copy. For a lesson
   with no PDF of Laura's, the notes panel updates on its own. Reload if a
   tab was removed. For a lesson with a PDF, the panel shows her PDF, so your
   edits to the rewritten notes don't appear there.
7. The browser pane can be narrow, about 520 pixels wide. The Lesson notes
   button may then be off the screen. In that case, click
   `[data-lesson-toggle]` from a script in the page. The notes panel still
   fits.
8. Servers stop after two hours at most, and overnight. Start them again with
   `preview_start`, and set the session again.

## Checks before committing

- **Run the two checkers in this skill's folder** in the project
  (`.claude/skills/building-lessons/`):
  - `node lessoncheck.mjs <lesson file>` shows every card as the app will
    show it. For each card, it gives the instruction line, the prompt each
    way round, whether marking is exact or allows typos, and exactly which
    typed answers it accepts. It then gives warnings, such as a missing
    instruction line, an arrow on a word card, short comma-separated pieces,
    or a section missing from `teachingOrder`. `--try "<front>" "<typed
    answer>" [fr|en]` marks one answer with the app's own marking code.
    `--all` lists fronts used by more than one lesson.
  - `node notescheck.mjs <lesson file>` prints the rewritten notes as the
    panel reads them. It flags stray asterisks, italics inside bold, markup in
    table cells, `forms` blocks or subheadings, and a tab that doesn't open
    with a `lead`. It also flags more than one "The trap:" sentence, tab names
    that are too long, and pointers to other sections or lessons. It flags
    grammar terms that an example could replace, a `forms` block without a
    label, and a "Detail · advanced" subheading that isn't the tab's last.
- **Run the `lessons` and `lesson-sync` browser suites.** The `lessons` suite
  opens L'impératif. It checks that the lesson's title shows as written, and
  that the notes panel holds the lesson's PDF and none of the rewritten
  notes. It also checks that the panel stays open while the student works on
  the card, that the ✕ closes it, and the lesson's progress bar and
  checkpoint. The `lesson-sync` suite checks that a new lesson reaches a
  student's deck without touching the student's own cards. No browser suite
  checks the rewritten notes, so check every lesson's notes with
  `notescheck.mjs`.
- **Run the `logic` suite**, which checks the released cards, and the
  `instructions` suite, which checks instruction lines.
- **Run the browser suites without moving `.env.local`.** Start the stand-in
  and Vite yourself, with environment variables, on a free port. Then pass
  `APP_URL` and `MOCK_URL` to the suites.
- **Update the lesson's section of `dejareview design and decisions.md`.**

## Where these decisions come from

- **L'impératif's first build (2026-09-08)** is recorded in its commit
  messages (`git log -- src/data/lessons/imperatif.js`) and in the file's
  header comment.
- **Its rework, between 2026-09-12 and 2026-09-14,** is recorded in the
  archived sessions "Clone french-flashcards to ~/Desktop/projects" and
  "Student app usage strategy". That rework decided that drills name their
  mood, that reworded cards keep their history, the teaching order, and
  blocks of 50 cards inside a lesson.
- **The adverb lesson, between 2026-09-23 and 2026-09-25,** is recorded in
  the archived sessions "Adverbs and adjectives module" and "Adjectif ou
  adverbe lesson removal".
- **The notes standard and wording rules (2026-10-04)** come from the session
  that rebuilt the adverb notes.
- **Leçons 2–5** were built on 2026-10-04, and their notes were reviewed and
  released on 2026-10-05. The session "Flashcard lessons from Google folder"
  and the header comments of `lecon2.js` to `lecon5.js` record them.
- **Showing Laura's PDF in the notes panel (2026-11-29)** is recorded in the
  header comments of `src/LessonPanel.jsx` and `src/lib/lessonPdfs.js`.
- **Removing the credit line (2026-11-26)** is recorded in commit 7f9ef28.

## Not yet decided

- **Which table column is bold.** On 2026-10-04 it was proposed that bold
  always go on the form being taught. The impératif's Pronouns tables bold
  the indicative instead of the imperative. The owner hasn't decided.
- **The être / aller gap on phrase cards.** Typo tolerance lets "Je suis
  bien" pass for "Je vais bien" (see the card rule on typo tolerance). A
  change to how the app marks phrase cards would fix this. No such change has
  been proposed yet.
