-- ============================================================
--  v7: challenges between the two of you
--  Supabase → SQL Editor → Run. Only adds things.
-- ============================================================

create table if not exists public.challenges (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null references auth.users (id) on delete cascade,
  opponent_id uuid not null references auth.users (id) on delete cascade,
  metric      text not null check (metric in ('study', 'quran', 'gym', 'prayers')),
  days        int  not null default 7 check (days between 1 and 90),
  starts_on   date not null default current_date,
  ends_on     date not null,
  status      text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  check (created_by <> opponent_id),
  check (ends_on >= starts_on)
);

create index if not exists challenges_people_idx on public.challenges (created_by, opponent_id, created_at desc);

alter table public.challenges enable row level security;

drop policy if exists challenges_select on public.challenges;
create policy challenges_select on public.challenges for select to authenticated
  using (created_by = auth.uid() or opponent_id = auth.uid());

drop policy if exists challenges_insert on public.challenges;
create policy challenges_insert on public.challenges for insert to authenticated
  with check (created_by = auth.uid() and opponent_id = public.my_partner_id());

drop policy if exists challenges_update on public.challenges;
create policy challenges_update on public.challenges for update to authenticated
  using (created_by = auth.uid() or opponent_id = auth.uid())
  with check (created_by = auth.uid() or opponent_id = auth.uid());

drop policy if exists challenges_delete on public.challenges;
create policy challenges_delete on public.challenges for delete to authenticated
  using (created_by = auth.uid());

grant select, insert, update, delete on public.challenges to authenticated;
