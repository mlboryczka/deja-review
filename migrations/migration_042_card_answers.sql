-- migration_042: every typed flashcard answer is kept, with its verdict (2026-12-21)
--
-- WHAT THIS IS FOR
--
-- The owner (2026-12-21) agreed one standard for marking: every typed answer is
-- Right, Almost or Wrong, in every place, and is kept with who marked it and by
-- which rule. Exercises and Dialogues already keep theirs; what was typed on a
-- flashcard was kept nowhere. Kept answers let Stats say how many flashcard
-- answers were Almost, and let Claude's verdict on an answer be used again when
-- the same answer is typed to the same card.
--
-- WHAT THIS ADDS
--
-- 1. card_answers: one row per typed flashcard answer, French and Spanish.
--      course       'fr' or 'es'
--      card_id      the card's id, as answer_decisions has it
--      direction    'fr' or 'en': which side was shown
--      place        'cards', or 'test' for a lesson test's vocab question
--      shown, expected, typed   what the card showed, its answer, what was typed
--      verdict      'right', 'almost' or 'wrong'
--      marked_by    'key' (the app's answer key) or 'claude'
--      rule         which rule decided it (src/lib/markingRules.js), or
--                   'no_account': only Claude could tell, and the student has
--                   no Claude account of their own, so it is Almost
--      note, correct   why, and the answer put right
--      asked        what Claude was asked, as a fingerprint: the same question
--                   and answer have the same one
--      model, prompt_version   which model and instructions marked it
--    A student reads only their own rows. A student's own app keeps only the
--    answers its key marked; the server keeps the ones Claude marked, so no
--    student can write a verdict in Claude's name.
--
-- 2. rule on es_exercise_answers and exercise_answers: which rule decided an
--    answer Claude marked, from now on. Rows kept before have none.
--
-- Nothing existing is changed or deleted. Before this is run the app marks the
-- same way and keeps no flashcard answers. Safe to run more than once.

create table if not exists public.card_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course text not null check (course in ('fr', 'es')),
  card_id text not null,
  direction text not null check (direction in ('fr', 'en')),
  place text not null default 'cards' check (place in ('cards', 'test')),
  shown text not null default '',
  expected text not null default '',
  typed text not null,
  verdict text not null check (verdict in ('right', 'almost', 'wrong')),
  marked_by text not null check (marked_by in ('key', 'claude')),
  rule text,
  note text not null default '',
  correct text not null default '',
  asked text,
  model text,
  prompt_version text,
  answered_at timestamptz not null default now()
);

create index if not exists card_answers_by_student
  on public.card_answers (user_id, course, answered_at desc);
create index if not exists card_answers_asked
  on public.card_answers (asked, prompt_version) where asked is not null;

alter table public.card_answers enable row level security;

drop policy if exists "read own card answers" on public.card_answers;
create policy "read own card answers" on public.card_answers
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "keep own card answers the key marked" on public.card_answers;
create policy "keep own card answers the key marked" on public.card_answers
  for insert to authenticated
  with check (auth.uid() = user_id and marked_by = 'key' and asked is null);

grant select, insert on table public.card_answers to authenticated;
grant all on table public.card_answers to service_role;

alter table public.es_exercise_answers add column if not exists rule text;
do $$
begin
  if to_regclass('public.exercise_answers') is not null then
    alter table public.exercise_answers add column if not exists rule text;
  end if;
end $$;

notify pgrst, 'reload schema';
