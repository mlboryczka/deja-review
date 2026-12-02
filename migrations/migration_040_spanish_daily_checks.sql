-- migration_040: the daily checks for every Spanish deck (2026-12-01)
--
-- WHAT THIS IS FOR
--
-- The owner (2026-12-01): "i want the french and spanish modules ... to be on
-- par with each other ... same evaluation frameworks". Until now the server's
-- daily run checked every student's French deck only, and asked Claude about
-- look-alike cards in French decks only. Spanish decks were checked for the
-- owner and Laura alone, on the owner's Mac. From now on the daily run does
-- for every Spanish deck what it does for every French one:
--
--   - the fourteen status checks, kept in status_reports like the French ones;
--   - Claude's verdict on look-alike cards not yet judged, kept in
--     es_card_pairs (card_pairs refers to user_cards, the French cards);
--   - one copy of each pair Claude judged one card put away, as for French.
--
-- WHAT THIS ADDS
--
-- 1. status_reports.course: 'fr' or 'es', which deck a report is about. Every
--    report kept so far is French, so they take 'fr'.
-- 2. es_card_pairs: card_pairs (migration_016) for Spanish cards, its card
--    columns referring to es_user_cards.
-- 3. es_user_cards.archived_by: user_cards.archived_by (migration_029) for
--    Spanish cards, 'daily-run' on a copy the daily run put away.
--
-- Nothing existing is changed: no card, answer or schedule is touched. Run it
-- once in Supabase's SQL editor; running it again is safe. Until it is run,
-- the daily run checks French as before and skips Spanish, and the flashcards
-- check says this migration is needed.

-- 1. Which deck a kept report is about.
alter table public.status_reports
  add column if not exists course text not null default 'fr';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'status_reports_course_check') then
    alter table public.status_reports
      add constraint status_reports_course_check check (course in ('fr', 'es'));
  end if;
end $$;

create index if not exists status_reports_course_user_time_idx
  on public.status_reports (course, user_id, checked_at desc);

-- 2. Claude's verdicts on Spanish look-alike cards.
create table if not exists public.es_card_pairs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_a bigint references public.es_user_cards(id) on delete set null,
  card_b bigint references public.es_user_cards(id) on delete set null,
  a_front text,
  a_back text,
  b_front text,
  b_back text,
  verdict text not null check (verdict in ('same', 'different')),
  version text,
  model text,
  source text,
  asked_at timestamptz not null default now()
);

create index if not exists es_card_pairs_user_time_idx
  on public.es_card_pairs (user_id, asked_at desc);

alter table public.es_card_pairs enable row level security;

grant all on table public.es_card_pairs to service_role;

-- 3. Who put a Spanish card away.
alter table public.es_user_cards add column if not exists archived_by text;
