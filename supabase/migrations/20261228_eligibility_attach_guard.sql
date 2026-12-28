-- Prevent leftover pre-auth tickets from overwriting an existing account's
-- eligibility. Guests and brand-new signups may still attach a ticket.
-- Existing registered users must complete their own age check.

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

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = uid;

  if not is_anon then
    if created_at is null or created_at < now() - interval '2 hours' then
      return jsonb_build_object('ok', false, 'error', 'existing_account');
    end if;
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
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
  where id = rec.id;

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

create or replace function public.screen_own_eligibility(
  p_birth_year integer,
  p_birth_month integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  band text;
  next_status text;
  current_status text;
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
      'already_cleared', true,
      'practice_eligible', true
    );
  end if;

  if current_status in ('blocked_under_13', 'awaiting_parent') then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'age_band', (select age_band from public.profiles where id = uid),
      'practice_eligible', false
    );
  end if;

  band := public.age_band_from_birth(p_birth_year, p_birth_month);
  if band is null or p_birth_year > extract(year from current_date)::integer then
    return jsonb_build_object('ok', false, 'error', 'invalid_birth');
  end if;

  next_status := case band
    when 'under_13' then 'blocked_under_13'
    when '13_17' then 'awaiting_parent'
    else 'cleared_18_plus'
  end;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = band,
    birth_year = p_birth_year,
    birth_month = p_birth_month,
    eligibility_status = next_status,
    eligibility_cleared_at = case
      when next_status = 'cleared_18_plus' then now()
      else eligibility_cleared_at
    end,
    adult_attested_at = case
      when band = '18_plus' then now()
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  return jsonb_build_object(
    'ok', true,
    'status', next_status,
    'age_band', band,
    'practice_eligible', public.is_practice_eligible_status(next_status)
  );
end;
$$;

revoke all on function public.screen_own_eligibility(integer, integer) from public;
grant execute on function public.screen_own_eligibility(integer, integer) to authenticated;
