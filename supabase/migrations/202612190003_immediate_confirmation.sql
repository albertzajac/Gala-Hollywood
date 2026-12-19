begin;

-- Claim only this registration's confirmation, with the same lease rules as the worker.
create or replace function public.claim_registration_confirmation(p_registration_id uuid)
returns setof public.email_outbox
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  return query
  with picked as (
    select o.id from public.email_outbox o
    where o.registration_id = p_registration_id and o.mail_type = 'registration_confirmation'
      and ((o.status in ('pending', 'failed') and o.next_attempt_at <= now() and o.attempts < 8)
        or (o.status = 'sending' and o.locked_at < now() - interval '15 minutes'))
    order by o.queued_at
    for update skip locked
    limit 1
  )
  update public.email_outbox o
  set status = 'sending', attempts = o.attempts + 1, locked_at = now(),
      last_attempt_at = now(), lease_token = gen_random_uuid(), updated_at = now()
  from picked p where o.id = p.id returning o.*;
end;
$$;

revoke all on function public.claim_registration_confirmation(uuid) from public, anon, authenticated;
grant execute on function public.claim_registration_confirmation(uuid) to service_role;

commit;
