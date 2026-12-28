-- Require the first-recording notice before practice writes.
-- Apply to halo-testing first. Do not apply to production without owner approval.

create or replace function public.current_user_recording_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and public.is_practice_eligible_status(p.eligibility_status)
      and p.recording_disclosure_accepted_at is not null
  );
$$;

revoke all on function public.current_user_recording_allowed() from public;
grant execute on function public.current_user_recording_allowed() to authenticated;

drop policy if exists "Users can insert own sessions" on public.sessions;
create policy "Users can insert own sessions"
  on public.sessions
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_recording_allowed()
  );

drop policy if exists "Users can insert own session attempts" on public.session_attempts;
create policy "Users can insert own session attempts"
  on public.session_attempts
  for insert
  with check (
    exists (
      select 1 from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
    and public.current_user_recording_allowed()
  );

drop policy if exists "Users can insert own reflections" on public.reflections;
create policy "Users can insert own reflections"
  on public.reflections
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_recording_allowed()
  );

drop policy if exists "Users can upload own reflection audio" on storage.objects;
create policy "Users can upload own reflection audio"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.current_user_recording_allowed()
  );
