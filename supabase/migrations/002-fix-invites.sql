-- ============================================================
--  v2: fix create_invite() / claim_invite()
--  Paste in Supabase → SQL Editor → Run.
--  Why: pgcrypto lives in the `extensions` schema, so gen_random_bytes()
--  could not resolve inside a function pinned to search_path = public.
--  This replaces both functions with versions that need no extension at all.
-- ============================================================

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

-- the trigger that creates profiles on signup, in case it was missing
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
