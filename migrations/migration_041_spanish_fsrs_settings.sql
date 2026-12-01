-- migration_041: Spanish spacing settings of their own (2026-12-01)
--
-- WHAT THIS IS FOR
--
-- Until now the Spanish flashcards were spaced with the settings the server
-- fitted to each student's French answers (fsrs_settings, migration_012),
-- and no Spanish answer was ever used to fit anything. The owner chose on
-- 2026-12-01 ("Fit from Spanish only"): Spanish gets settings of its own,
-- fitted from Spanish answers alone, the way French is fitted from French
-- answers.
--
-- WHAT THIS ADDS
--
-- 1. es_fsrs_settings: fsrs_settings for the Spanish deck, the same columns,
--    one row per student. A student's row is made the first time Spanish is
--    opened, starting from their French settings as they are (the spacing
--    numbers in use and the "How much to remember" choice), which is what
--    Spanish was spaced with until then. From then on the server fits it from
--    Spanish answers only (api/fsrs-fit.js), and the automatic target moves
--    with Spanish study days.
-- 2. apply_es_memory_estimates(): apply_memory_estimates() for Spanish cards.
--    When the Spanish settings change, it writes each Spanish card's worked-out
--    memory estimate (stability and difficulty only), and only on a card whose
--    last answer is still the one the estimate came from. Due dates, answers
--    and everything else are left alone. Only the server may call it.
--
-- Nothing existing is changed: no card, answer, schedule or French setting is
-- touched, and every table starts empty. Until this is run, Spanish keeps the
-- French settings, as before. Safe to run more than once.

create table if not exists public.es_fsrs_settings (like public.fsrs_settings including all);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'es_fsrs_settings_user_fk') then
    alter table public.es_fsrs_settings add constraint es_fsrs_settings_user_fk
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;

alter table public.es_fsrs_settings enable row level security;

drop policy if exists "Users can read own FSRS settings" on public.es_fsrs_settings;
create policy "Users can read own FSRS settings"
  on public.es_fsrs_settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create own FSRS settings" on public.es_fsrs_settings;
create policy "Users can create own FSRS settings"
  on public.es_fsrs_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own FSRS settings" on public.es_fsrs_settings;
create policy "Users can update own FSRS settings"
  on public.es_fsrs_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on table public.es_fsrs_settings to authenticated;
grant all on table public.es_fsrs_settings to service_role;

create or replace function public.apply_es_memory_estimates(p_user_id uuid, p_rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n_es integer;
  n_en integer;
begin
  -- One statement per way round, as in apply_memory_estimates: a card can be
  -- in the list both ways, and Postgres applies only one of two updates to the
  -- same row in a statement. "fr" is the way round with the language being
  -- learned shown first, as the Spanish tables keep it.
  update public.es_user_cards c
     set stability = x.stability, difficulty = x.difficulty
    from jsonb_to_recordset(p_rows)
         as x(id bigint, direction text, stability real, difficulty real, last_review timestamptz)
   where x.direction = 'fr'
     and c.id = x.id
     and c.user_id = p_user_id
     and c.last_review = x.last_review
     and x.stability > 0
     and x.difficulty between 1 and 10;
  get diagnostics n_es = row_count;
  update public.es_user_cards c
     set en_stability = x.stability, en_difficulty = x.difficulty
    from jsonb_to_recordset(p_rows)
         as x(id bigint, direction text, stability real, difficulty real, last_review timestamptz)
   where x.direction = 'en'
     and c.id = x.id
     and c.user_id = p_user_id
     and c.en_last_review = x.last_review
     and x.stability > 0
     and x.difficulty between 1 and 10;
  get diagnostics n_en = row_count;
  return n_es + n_en;
end
$$;

revoke all on function public.apply_es_memory_estimates(uuid, jsonb) from public;
revoke all on function public.apply_es_memory_estimates(uuid, jsonb) from anon, authenticated;
grant execute on function public.apply_es_memory_estimates(uuid, jsonb) to service_role;

notify pgrst, 'reload schema';
