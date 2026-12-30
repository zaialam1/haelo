-- Deleting an account detaches its age-check ticket. A used check or parental
-- approval must not carry over to another account.
-- Under-18 tickets stay live so the recorded age still applies, but they need
-- a new parental approval. Other tickets expire.
create or replace function public.expire_detached_eligibility_ticket()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.age_band = '13_17' and new.status in ('parent_approved', 'awaiting_parent') then
    new.status := 'awaiting_parent';
    new.approved_at := null;
    new.parent_token_hash := null;
    new.parent_token_expires_at := null;
  else
    new.expires_at := least(new.expires_at, now());
  end if;
  return new;
end;
$$;

revoke all on function public.expire_detached_eligibility_ticket() from public, anon, authenticated;

-- Named to run after eligibility_ticket_guardian_guard where that trigger exists.
drop trigger if exists eligibility_tickets_expire_detached on public.eligibility_tickets;
drop trigger if exists eligibility_tickets_reset_detached on public.eligibility_tickets;
create trigger eligibility_tickets_reset_detached
  before update of attached_user_id on public.eligibility_tickets
  for each row
  when (old.attached_user_id is not null and new.attached_user_id is null)
  execute function public.expire_detached_eligibility_ticket();
