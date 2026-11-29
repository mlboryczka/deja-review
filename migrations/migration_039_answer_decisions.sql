-- migration_039: the owner's decided answers count for every student (2026-11-29)
--
-- WHAT THIS IS FOR
--
-- The owner (2026-11-29): "the point in making a correction is to determine
-- objectively if the answer should be accepted ... it's an objective
-- question, not subjective per student." Until now an accepted answer counted
-- only for the student who had it accepted (card_alternates is per student
-- since migration_008, and es_exercise_disputes is per student). From now on,
-- an answer the owner decides is right is right for every student with that
-- card or exercise, and an answer the owner decides is wrong is wrong for every
-- student, from each student's next answer on. Answers already marked, and
-- card schedules, are not changed.
--
-- WHAT THIS ADDS
--
-- 1. answer_decisions: one row per decided answer.
--      course       'fr' or 'es'
--      kind         'card' (a flashcard, or a lesson test's card) or
--                   'exercise' (Exercises and Dialogues)
--      item         a card: its id, the front lowercased; an exercise: the
--                   item key, as in es_exercise_answers
--      back         a card: its other side, lowercased with spaces collapsed,
--                   so "voler" (to steal) and "voler" (to fly) stay apart;
--                   '' for an exercise
--      direction    a card: 'fr' or 'en', which side was shown; '' for an
--                   exercise
--      answer       the answer as it was typed
--      answer_key   the answer lowercased with spaces collapsed: what the app
--                   compares (src/lib/answerDecisions.js)
--      says         'accept' or 'reject'
--      from_table, from_id   the verdict or dispute the decision came from
--    Every signed-in student reads it (it holds no names), and only the
--    server writes it.
--
-- 2. owner_says and marked_at on es_exercise_disputes and exercise_disputes:
--    the owner's decision on that press, as answer_reviews already has for
--    the cards. exercise_disputes is only touched where migration_036 has
--    made it.
--
-- Nothing existing is changed or deleted. Before this is run the app works
-- as it did, with no shared answers. Safe to run more than once.

create table if not exists public.answer_decisions (
  id uuid primary key default gen_random_uuid(),
  course text not null check (course in ('fr', 'es')),
  kind text not null check (kind in ('card', 'exercise')),
  item text not null,
  back text not null default '',
  direction text not null default '' check (direction in ('', 'fr', 'en')),
  answer text not null,
  answer_key text not null,
  says text not null check (says in ('accept', 'reject')),
  from_table text,
  from_id uuid,
  decided_at timestamptz not null default now()
);

create unique index if not exists answer_decisions_one_key
  on public.answer_decisions (course, kind, item, back, direction, answer_key);

alter table public.answer_decisions enable row level security;

drop policy if exists "signed-in students read decided answers" on public.answer_decisions;
create policy "signed-in students read decided answers" on public.answer_decisions
  for select to authenticated using (true);

grant select on table public.answer_decisions to authenticated;
grant all on table public.answer_decisions to service_role;

alter table if exists public.es_exercise_disputes
  add column if not exists owner_says text check (owner_says in ('accept', 'reject')),
  add column if not exists marked_at timestamptz;

alter table if exists public.exercise_disputes
  add column if not exists owner_says text check (owner_says in ('accept', 'reject')),
  add column if not exists marked_at timestamptz;

-- So the app sees the new table and columns at once.
notify pgrst, 'reload schema';
