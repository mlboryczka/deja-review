# Running your own copy

Setting up your own copy of the app takes about half an hour the first time.
You need three accounts:

- Supabase holds the database and handles sign-in.
- Vercel hosts the app.
- Anthropic provides Claude.

## 1. Create a Supabase project

1. Sign up at [supabase.com](https://supabase.com).
2. Click **New project** and give the project a name. Set a database password,
   which you will rarely need, and pick the region closest to you.
3. Wait about two minutes while Supabase sets up the project.

## 2. Set up the database

1. In the Supabase dashboard, open **SQL Editor** → **New query**.
2. Open `supabase/schema.sql` from this repository. Replace every
   `YOUR_EMAIL_HERE@example.com` in it with the email address you will sign in
   with. Paste the whole file into the editor and click **Run**. You should see
   "Success. No rows returned." The file creates the tables and turns on
   row-level security, a database rule that lets each user see only their own
   data.
3. Run every file in `migrations/` the same way, in number order, from 002 to
   the highest number in the folder. Each of these files is a migration: a set
   of changes to the database that `supabase/schema.sql` created. Don't stop at
   an older number. A copy built from `supabase/schema.sql` needs migration 025
   to save notes. Migrations 024 and 025 replace the notes-saving functions
   that migrations 016 and 023 install. Migrations 002 and 009 contain the same
   email placeholder, so replace it there too. Migration 003 has the original
   owner's address where the placeholder would be, so replace that address
   with yours as well.

You can safely run any migration again, except these four:

- Running 004 again would blank the card numbers in `parse_corrections`, the
  log of the owner's corrections to cards Claude made.
- Running 007 again would overwrite every answered card's schedule with a
  guess, and all of those cards would then be due at once.
- Running 016 again after 025 puts back the older version of the French
  notes-saving function. Saving notes then fails until you run 025 again.
- Running 023 again after 024 puts back the older version of the Spanish
  notes-saving function. Saving notes then fails until you run 024 again.

If either older notes-saving function is put back, run 025 and 024 again.
Nothing is lost.

## 3. Set the sign-in addresses

Supabase emails each sign-in link, and each link must lead to your app's
address. This step is the easiest one to forget.

1. In Supabase, open **Authentication** → **URL Configuration**.
2. Set **Site URL** to `http://localhost:5173`, the app's address on your own
   computer. You will change it to your real address in step 7.
3. Under **Redirect URLs**, add `http://localhost:5173`, and click **Save**.
4. Open **Authentication** → **Email Templates**. Add `{{ .Token }}` to the
   message in both the **Magic Link** template and the **Confirm signup**
   template. A first sign-in uses the **Confirm signup** template. The sign-in
   page asks for the code from the email, and Supabase puts a code in the
   email only when the template includes `{{ .Token }}`.

## 4. Copy your keys

In Supabase, open **Project Settings** → **API**, and copy these three values:

- The **Project URL** looks like `https://xxxxx.supabase.co`.
- The **anon public** key is safe to use in the browser, because row-level
  security protects the data.
- The **service_role** key is under **Reveal**. This key can read and write
  every row, so never commit it to git, put it in browser code or share it.
  Only the server uses it.

## 5. Run it on your computer

```bash
npm install
cp .env.example .env.local
npm run dev
```

Before you run the last command, fill in `.env.local` with the values from
step 4. `.env.local` is the settings file that the app reads on your computer.
Then open http://localhost:5173, enter your email address, and click the link
in your inbox.

`npm run dev` starts Vite, the tool that serves the app on your computer. Vite
doesn't run the server functions in `api/`, which are the parts of the app
that run on Vercel's servers. Any feature that calls a server function works
only on the deployed site. These features are:

- A student uploads class notes, and Claude turns them into cards.
- The app reads the linked notebook, the Google Doc of class notes that a
  student links to the app.
- The tutor, Claude, answers questions about the card on screen.
- A student disputes a mark, and Claude decides whether to accept the answer.
- The app fits the scheduling settings to each student's own answers.
- Podcasts asks the owner questions about podcasts for learners: RFI's in
  the French app, ¡Cuéntame! in the Spanish app.

## 6. Deploy to Vercel

Push the repository to GitHub. Then, at [vercel.com](https://vercel.com),
choose **Add New Project** and import the repository. Vercel recognises that
the app uses Vite. Before the first deployment, add the following environment
variables, which are the settings Vercel passes to the app:

- `VITE_SUPABASE_URL` is your Supabase Project URL.
- `VITE_SUPABASE_ANON_KEY` is your anon public key.
- `VITE_ADMIN_EMAIL` is your email address. It decides only whether the page
  draws the owner's menu items and the Flashcards / Podcasts switch. Anything
  that starts with `VITE_` is built into the public page, so it is never a
  security check.
- `SUPABASE_URL` is the same as `VITE_SUPABASE_URL`.
- `SUPABASE_SERVICE_ROLE_KEY` is the service_role key.
- `ADMIN_EMAIL` is your email address. This setting is the real owner check,
  which the server makes.
- `ANTHROPIC_API_KEY` is a key from
  [console.anthropic.com](https://console.anthropic.com). It pays for these
  uses of Claude:
  - Claude reads every student's linked notebook, in French and in Spanish.
  - Claude reviews feedback.
  - Claude judges look-alike cards each day. Look-alike cards are pairs of
    cards that might be the same card to learn.
  - Claude's work is tested each week.
  - Claude answers your own requests.

  On the original owner's test app, at the addresses listed in `TEST_APP_HOSTS` in
  `src/lib/testApp.js`, the key also pays for the requests of the accounts
  listed in `OWNERS_KEY_ON_TEST_APP` in the same file. Students bring their
  own key for their own requests (see [Claude's jobs, models and
  costs](claude-jobs-models-and-costs.md#who-pays)). Without this key, the
  notebook reading, the feedback review, the look-alike judging, the weekly
  tests and the daily status check all stop. You would then need to bring
  your own key, like every student.
- `CRON_SECRET` is any long random string. Vercel sends it with each scheduled
  run. Without it, the scheduled runs refuse to start.

Only the three `VITE_` settings above reach the browser. The file
`.env.example` lists every setting in this list.

Deploying takes about a minute. Every push to `main` deploys the app again.

`vercel.json`, Vercel's settings file for this app, tells browsers to keep the
files under `/assets` for a year (`Cache-Control: public, max-age=31536000,
immutable`). Vite gives each of those files a new name whenever its content
changes, so a browser fetches a changed file under its new name.

Keep two things in mind on Vercel's free Hobby plan:

- The Hobby plan deploys at most 12 server functions. This app has 11, one for
  each file in `api/`. A 13th file there would make the whole deployment fail.
  Shared code lives in `api/_lib/`, and that folder doesn't count toward the
  limit.
- `vercel.json`, Vercel's settings file for this app, sets four scheduled runs
  a day. All four run `api/cahier-daily`, so that the app stays under the limit
  of 12 server functions. At 13:00 UTC, the run reads the owner's linked notebooks. At
  14:00 UTC, it asks Claude about look-alike cards that Claude hasn't judged
  yet, then runs the status check on every student. The status check confirms
  that the app showed each card on the right day. At 15:00 and 16:00 UTC, the
  run tests Claude's marking, note reading and look-alike judging, when each
  test is due.

## 7. Give Supabase your real address

Back in Supabase, open **Authentication** → **URL Configuration**. Set **Site
URL** to your Vercel address, and add the same address under **Redirect
URLs**. Without this step, sign-in links send everyone to localhost, the
address that means each person's own computer.

## 8. Share it

Send the address to your students. Each student enters an email address and
clicks the link in the email. The app keeps each student's progress apart from
everyone else's.

A free Supabase project pauses after about a week without use. The app then
says "Couldn't reach the server." You can resume the project from the Supabase
dashboard.

## Speech

There is nothing to set up. The app reads French aloud with the browser's own
French voice, which macOS and Windows include. In the Spanish module, the app
reads Spanish aloud with the browser's own Spanish voice. It picks a Mexican
Spanish voice first, then a United States or Latin American Spanish voice,
then any Spanish voice. If a browser has no voice for the language, the app
stays silent. Otherwise the browser would read the words with the wrong voice,
such as French with an English voice. When the student presses the speaker
button on such a browser, the card shows a note: "This browser has no French
voice, so it can't read the card aloud." In the Spanish module, the note names
a Spanish voice.

## Tests

```bash
npm test
npm test -- layout
npm run simulate
npm run simulate:compare
```

`npm test` runs every test suite. A suite is one file of tests in
`tests/suites/`. `npm test -- layout` runs only the suites whose names contain
"layout". `npm run simulate` runs simulated students through the status check
in a few seconds. `npm run simulate:compare` compares the choices for the "How
much to remember" setting in about a minute.

The browser suites drive the app in a browser. They run against a mock
database, a stand-in for Supabase that runs on your computer. `npm test`
points the app at the mock database through settings that it passes to Vite
when it starts Vite. `npm test` writes no settings file, so it leaves a real
`.env.local` untouched. The [tests guide](../tests/README.md) says more.
GitHub runs every test on every push to the `main` and `testing` branches
(see [Evaluation harness](evaluation-harness.md)).

## Maintenance scripts

The `scripts/` folder holds jobs that you run by hand against the live
database. For example, one script runs the status check from the terminal, and
another closes feedback once it has been dealt with. The scripts read their
settings from `.env.local`. A script writes nothing unless you add `--apply` to
the command. Before a script changes cards, it saves a copy of every row it
will change to `backups/`. Git ignores that folder, because it holds students'
cards. The [tests guide](../tests/README.md#maintenance-runners-scripts)
describes each script.
