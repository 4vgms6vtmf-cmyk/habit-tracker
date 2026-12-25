-- ============================================================
--  v9: friendships (more than one friend) · invite link per friend
--  Supabase → SQL Editor → Run. Safe to run on the current data:
--  it moves the existing partner link into the new table and keeps
--  profiles.partner_id untouched.
-- ============================================================

-- ---------- 1. friendships ----------
create table if not exists public.friendships (
  id          uuid primary key default gen_random_uuid(),
  user_a      uuid not null references auth.users (id) on delete cascade,
  user_b      uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (user_a <> user_b)
);

-- one row per pair, whichever way round it was created
create unique index if not exists friendships_pair_uniq
  on public.friendships (least(user_a, user_b), greatest(user_a, user_b));
create index if not exists friendships_a_idx on public.friendships (user_a);
create index if not exists friendships_b_idx on public.friendships (user_b);

alter table public.friendships enable row level security;

drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists friendships_delete on public.friendships;
create policy friendships_delete on public.friendships for delete to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

-- new rows are only written by claim_invite() (security definer)
grant select, delete on public.friendships to authenticated;

-- ---------- 2. helpers used by the policies ----------
create or replace function public.friend_ids(me uuid)
returns setof uuid language sql security definer stable set search_path = public as $$
  select case when f.user_a = me then f.user_b else f.user_a end
    from public.friendships f
   where f.user_a = me or f.user_b = me;
$$;

create or replace function public.are_friends(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.friendships f
     where (f.user_a = auth.uid() and f.user_b = other)
        or (f.user_b = auth.uid() and f.user_a = other)
  );
$$;

revoke all on function public.friend_ids(uuid) from public, anon;
revoke all on function public.are_friends(uuid) from public, anon;
grant execute on function public.friend_ids(uuid) to authenticated;
grant execute on function public.are_friends(uuid) to authenticated;

-- ---------- 3. move the current partner into the new table ----------
insert into public.friendships (user_a, user_b)
select least(id, partner_id), greatest(id, partner_id)
  from public.profiles
 where partner_id is not null and partner_id <> id
on conflict do nothing;

-- old code and old policies still call this: it now answers from friendships
create or replace function public.my_partner_id()
returns uuid language sql security definer stable set search_path = public as $$
  select case when f.user_a = auth.uid() then f.user_b else f.user_a end
    from public.friendships f
   where f.user_a = auth.uid() or f.user_b = auth.uid()
   order by f.created_at
   limit 1;
$$;

-- ---------- 4. tasks: any friend, not only the one partner ----------
alter table public.tasks
  add column if not exists is_private boolean not null default false;

alter table public.tasks enable row level security;

drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    created_by = auth.uid()
    or assignee = auth.uid()
    or (is_private = false and public.are_friends(created_by))
  );

drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (
    created_by = auth.uid()
    or (is_private = false and public.are_friends(created_by))
  )
  with check (
    created_by = auth.uid()
    or (is_private = false and public.are_friends(created_by))
  );

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (
    created_by = auth.uid()
    or (is_private = false and public.are_friends(created_by))
  );

grant select, insert, update, delete on public.tasks to authenticated;

-- ---------- 5. profiles and daily logs: friends can see each other ----------
alter table public.profiles enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.are_friends(id));

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

alter table public.daily_logs enable row level security;

drop policy if exists daily_logs_select on public.daily_logs;
create policy daily_logs_select on public.daily_logs for select to authenticated
  using (user_id = auth.uid() or public.are_friends(user_id));

drop policy if exists daily_logs_insert on public.daily_logs;
create policy daily_logs_insert on public.daily_logs for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists daily_logs_update on public.daily_logs;
create policy daily_logs_update on public.daily_logs for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists daily_logs_delete on public.daily_logs;
create policy daily_logs_delete on public.daily_logs for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 6. challenges: challenge any friend, with a target ----------
alter table public.challenges enable row level security;

-- the creator sets metric + days + target (e.g. 5 hours of study in 7 days);
-- the other side only accepts or declines
alter table public.challenges
  add column if not exists target int not null default 0;

drop policy if exists challenges_insert on public.challenges;
create policy challenges_insert on public.challenges for insert to authenticated
  with check (created_by = auth.uid() and public.are_friends(opponent_id));

-- ---------- 7. invites: one link per friend, revocable ----------
alter table public.invites enable row level security;

drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites for select to authenticated
  using (created_by = auth.uid() or used_by = auth.uid());

drop policy if exists invites_delete on public.invites;
create policy invites_delete on public.invites for delete to authenticated
  using (created_by = auth.uid() and used_by is null);

grant select, delete on public.invites to authenticated;

-- always a fresh code: one link per friend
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

  insert into public.profiles (id) values (v_uid)
  on conflict (id) do nothing;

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

-- anyone with an unused link becomes a friend; the link then dies
create or replace function public.claim_invite(invite_code text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid  uuid := auth.uid();
  v_inv  public.invites%rowtype;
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
  if v_inv.used_by is not null then
    raise exception 'invite_used';
  end if;

  insert into public.profiles (id) values (v_uid)
  on conflict (id) do nothing;
  insert into public.profiles (id) values (v_inv.created_by)
  on conflict (id) do nothing;

  insert into public.friendships (user_a, user_b)
  values (least(v_uid, v_inv.created_by), greatest(v_uid, v_inv.created_by))
  on conflict do nothing;

  update public.invites
     set used_by = v_uid, used_at = now()
   where id = v_inv.id;
end;
$$;

-- kill a link that has not been used yet
create or replace function public.revoke_invite(invite_code text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  delete from public.invites
   where code = upper(trim(invite_code))
     and created_by = v_uid
     and used_by is null;

  if not found then
    raise exception 'invalid_invite';
  end if;
end;
$$;

revoke all on function public.create_invite() from public, anon;
revoke all on function public.claim_invite(text) from public, anon;
revoke all on function public.revoke_invite(text) from public, anon;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.claim_invite(text) to authenticated;
grant execute on function public.revoke_invite(text) to authenticated;
