-- Carry a signup eligibility ticket onto the confirmed account.
-- Apply to halo-testing first. Production needs owner approval.
--
-- Tickets are bound to the new user at signup, then applied after
-- confirmation if the ticket is still valid. A ticket cannot move to
-- another account. Expired or invalid tickets require a new check.

create or replace function public.bind_signup_eligibility_ticket(
  p_user_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.eligibility_tickets%rowtype;
  is_anon boolean := false;
  created_at timestamptz;
  current_status text;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_user');
  end if;

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = p_user_id;

  if created_at is null or is_anon then
    return jsonb_build_object('ok', false, 'error', 'invalid_user');
  end if;

  if created_at < now() - interval '30 minutes' then
    return jsonb_build_object('ok', false, 'error', 'existing_account');
  end if;

  insert into public.profiles (id, account_role)
  values (p_user_id, 'user')
  on conflict (id) do nothing;

  select eligibility_status into current_status
  from public.profiles
  where id = p_user_id;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'practice_eligible', true,
      'already_cleared', true
    );
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.is_practice_eligible_status(rec.status) then
    return jsonb_build_object('ok', false, 'error', 'not_eligible', 'status', rec.status);
  end if;

  if rec.attached_user_id is not null and rec.attached_user_id is distinct from p_user_id then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  update public.eligibility_tickets
  set attached_user_id = p_user_id
  where id = rec.id
    and (attached_user_id is null or attached_user_id = p_user_id);

  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', true
  );
end;
$$;

revoke all on function public.bind_signup_eligibility_ticket(uuid, text) from public;
revoke all on function public.bind_signup_eligibility_ticket(uuid, text) from anon, authenticated;
grant execute on function public.bind_signup_eligibility_ticket(uuid, text) to service_role;

create or replace function public.apply_bound_signup_eligibility()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.eligibility_tickets%rowtype;
  current_status text;
  confirmed_at timestamptz;
  is_anon boolean := false;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select coalesce(u.is_anonymous, false), coalesce(u.email_confirmed_at, u.confirmed_at)
    into is_anon, confirmed_at
  from auth.users u
  where u.id = uid;

  if is_anon or confirmed_at is null then
    return jsonb_build_object('ok', false, 'error', 'unconfirmed');
  end if;

  select eligibility_status into current_status
  from public.profiles
  where id = uid;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'age_band', (select age_band from public.profiles where id = uid),
      'practice_eligible', true,
      'already_cleared', true
    );
  end if;

  if current_status is distinct from 'unverified' then
    return jsonb_build_object('ok', false, 'error', 'already_screened');
  end if;

  select * into rec
  from public.eligibility_tickets
  where attached_user_id = uid
  order by created_at desc
  limit 1;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  if not public.is_practice_eligible_status(rec.status) then
    return jsonb_build_object('ok', false, 'error', 'not_eligible', 'status', rec.status);
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = rec.age_band,
    birth_year = rec.birth_year,
    birth_month = rec.birth_month,
    eligibility_status = rec.status,
    eligibility_cleared_at = coalesce(eligibility_cleared_at, now()),
    adult_attested_at = case
      when rec.age_band = '18_plus' then coalesce(adult_attested_at, now())
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', true
  );
end;
$$;

revoke all on function public.apply_bound_signup_eligibility() from public;
revoke all on function public.apply_bound_signup_eligibility() from anon;
grant execute on function public.apply_bound_signup_eligibility() to authenticated;

create or replace function public.attach_eligibility_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.eligibility_tickets%rowtype;
  current_status text;
  is_anon boolean := false;
  created_at timestamptz;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select eligibility_status into current_status
  from public.profiles
  where id = uid;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'age_band', (select age_band from public.profiles where id = uid),
      'practice_eligible', true,
      'already_cleared', true
    );
  end if;

  if current_status is distinct from 'unverified' then
    return jsonb_build_object('ok', false, 'error', 'already_screened');
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.attached_user_id is not null and rec.attached_user_id is distinct from uid then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = uid;

  if not is_anon and rec.attached_user_id is distinct from uid then
    if created_at is null or created_at < now() - interval '2 hours' then
      return jsonb_build_object('ok', false, 'error', 'existing_account');
    end if;
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = rec.age_band,
    birth_year = rec.birth_year,
    birth_month = rec.birth_month,
    eligibility_status = rec.status,
    eligibility_cleared_at = case
      when public.is_practice_eligible_status(rec.status) then coalesce(eligibility_cleared_at, now())
      else eligibility_cleared_at
    end,
    adult_attested_at = case
      when rec.age_band = '18_plus' then coalesce(adult_attested_at, now())
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  update public.eligibility_tickets
  set attached_user_id = uid
  where id = rec.id
    and (attached_user_id is null or attached_user_id = uid);

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', public.is_practice_eligible_status(rec.status)
  );
end;
$$;

revoke all on function public.attach_eligibility_ticket(text) from public;
grant execute on function public.attach_eligibility_ticket(text) to authenticated;
