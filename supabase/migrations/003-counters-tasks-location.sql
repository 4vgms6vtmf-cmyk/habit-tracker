-- ============================================================
--  v3: custom daily counters · private tasks · prayer location
--  Supabase → SQL Editor → Run. Only adds things.
-- ============================================================

-- ---------- 1. custom daily counters ----------
create table if not exists public.counters (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  label       text not null check (length(trim(label)) > 0),
  unit        text,
  step        int  not null default 1 check (step between 1 and 100),
  position    int  not null default 0,
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.counter_values (
  id          uuid primary key default gen_random_uuid(),
  counter_id  uuid not null references public.counters (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  log_date    date not null,
  value       int  not null default 0 check (value >= 0),
  updated_at  timestamptz not null default now(),
  unique (counter_id, log_date)
);

create index if not exists counters_user_idx on public.counters (user_id, position);
create index if not exists counter_values_user_date_idx on public.counter_values (user_id, log_date desc);

alter table public.counters       enable row level security;
alter table public.counter_values enable row level security;

drop policy if exists counters_select on public.counters;
create policy counters_select on public.counters for select to authenticated
  using (user_id = auth.uid());

drop policy if exists counters_insert on public.counters;
create policy counters_insert on public.counters for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists counters_update on public.counters;
create policy counters_update on public.counters for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists counters_delete on public.counters;
create policy counters_delete on public.counters for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists counter_values_select on public.counter_values;
create policy counter_values_select on public.counter_values for select to authenticated
  using (user_id = auth.uid());

drop policy if exists counter_values_insert on public.counter_values;
create policy counter_values_insert on public.counter_values for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists counter_values_update on public.counter_values;
create policy counter_values_update on public.counter_values for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists counter_values_delete on public.counter_values;
create policy counter_values_delete on public.counter_values for delete to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.counters to authenticated;
grant select, insert, update, delete on public.counter_values to authenticated;

-- ---------- 2. private tasks ----------
alter table public.tasks
  add column if not exists is_private boolean not null default false;

drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    created_by = auth.uid()
    or (
      is_private = false
      and (created_by = public.my_partner_id() or assignee = auth.uid())
    )
  );

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (
    created_by = auth.uid()
    or (is_private = false and created_by = public.my_partner_id())
  )
  with check (
    created_by = auth.uid()
    or (is_private = false and created_by = public.my_partner_id())
  );

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (
    created_by = auth.uid()
    or (is_private = false and created_by = public.my_partner_id())
  );

-- ---------- 3. exact prayer location ----------
alter table public.profiles
  add column if not exists lat double precision,
  add column if not exists lon double precision,
  add column if not exists place_label text;

revoke insert, update on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant insert (id, display_name, city, country, method, current_book) on public.profiles to authenticated;
grant update (display_name, city, country, method, current_book, lat, lon, place_label) on public.profiles to authenticated;
