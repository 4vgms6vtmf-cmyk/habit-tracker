-- ============================================================
--  عادتنا — database schema
--  Supabase Dashboard → SQL Editor → New query → paste → Run
-- ============================================================

create extension if not exists pgcrypto;

-- one row per person
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  city          text default 'Cairo',
  country       text default 'Egypt',
  method        int  default 5,
  current_book  text,
  partner_id    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- one row per person per day
create table if not exists public.daily_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  log_date       date not null,
  gym            boolean not null default false,
  fajr           boolean not null default false,
  dhuhr          boolean not null default false,
  asr            boolean not null default false,
  maghrib        boolean not null default false,
  isha           boolean not null default false,
  adhkar         boolean not null default false,
  quran_pages    int not null default 0 check (quran_pages >= 0),
  book_title     text,
  book_pages     int not null default 0 check (book_pages >= 0),
  study_minutes  int not null default 0 check (study_minutes >= 0),
  play_minutes   int not null default 0 check (play_minutes >= 0),
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists daily_logs_user_date_idx on public.daily_logs (user_id, log_date desc);


-- ------------------------------------------------------------
-- invites, tasks, pairing rules, RLS
-- ------------------------------------------------------------

create extension if not exists pgcrypto;

-- ---------- 1. pair the two accounts ----------
alter table public.profiles
  add column if not exists partner_id uuid references auth.users (id) on delete set null;

-- ---------- 2. one-time invite links ----------
create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  created_by  uuid not null references auth.users (id) on delete cascade,
  used_by     uuid references auth.users (id) on delete set null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists invites_creator_idx on public.invites (created_by, created_at desc);

-- ---------- 3. shared tasks (assignee null = both) ----------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null references auth.users (id) on delete cascade,
  assignee    uuid references auth.users (id) on delete set null,
  title       text not null check (length(trim(title)) > 0),
  due_date    date,
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists tasks_creator_idx on public.tasks (created_by, done, due_date);

-- ---------- 4. helpers ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists daily_logs_touch on public.daily_logs;
create trigger daily_logs_touch before update on public.daily_logs
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- used by the RLS policies below; security definer so it does not recurse
create or replace function public.my_partner_id()
returns uuid language sql security definer stable set search_path = public as $$
  select partner_id from public.profiles where id = auth.uid();
$$;

-- ---------- 5. invite functions ----------
create or replace function public.create_invite()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid  uuid := auth.uid();
  v_code text;
  i      int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- the caller must have a profile row before anything else
  insert into public.profiles (id) values (v_uid)
  on conflict (id) do nothing;

  if exists (
    select 1 from public.profiles where id = v_uid and partner_id is not null
  ) then
    raise exception 'already_linked';
  end if;

  select code into v_code
    from public.invites
   where created_by = v_uid and used_by is null
   order by created_at desc
   limit 1;

  if v_code is not null then
    return v_code;
  end if;

  for i in 1..6 loop
    v_code := upper(substring(md5(random()::text || clock_timestamp()::text || v_uid::text) from 1 for 10));
    begin
      insert into public.invites (code, created_by) values (v_code, v_uid);
      return v_code;
    exception when unique_violation then
      continue;
    end;
  end loop;

  raise exception 'invite_generation_failed';
end;
$$;

create or replace function public.claim_invite(invite_code text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.invites%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_inv
    from public.invites
   where code = upper(trim(invite_code))
   for update;

  if not found then
    raise exception 'invalid_invite';
  end if;
  if v_inv.created_by = v_uid then
    raise exception 'own_invite';
  end if;
  if v_inv.used_by is not null and v_inv.used_by <> v_uid then
    raise exception 'invite_used';
  end if;

  insert into public.profiles (id) values (v_uid)
  on conflict (id) do nothing;
  insert into public.profiles (id) values (v_inv.created_by)
  on conflict (id) do nothing;

  if exists (
    select 1 from public.profiles
     where id = v_uid and partner_id is not null and partner_id <> v_inv.created_by
  ) then
    raise exception 'already_linked';
  end if;
  if exists (
    select 1 from public.profiles
     where id = v_inv.created_by and partner_id is not null and partner_id <> v_uid
  ) then
    raise exception 'host_already_linked';
  end if;

  update public.invites
     set used_by = v_uid, used_at = coalesce(used_at, now())
   where id = v_inv.id;

  update public.profiles set partner_id = v_inv.created_by where id = v_uid;
  update public.profiles set partner_id = v_uid where id = v_inv.created_by;
end;
$$;

revoke all on function public.create_invite() from public, anon;
revoke all on function public.claim_invite(text) from public, anon;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.claim_invite(text) to authenticated;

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
