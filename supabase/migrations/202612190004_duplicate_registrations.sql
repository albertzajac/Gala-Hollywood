begin;

create or replace function public.participant_identity_key(p_value text)
returns text
language sql immutable parallel safe
set search_path = public, pg_temp
as $$
  select lower(btrim(regexp_replace(normalize(coalesce(p_value, ''), NFC), '[[:space:]]+', ' ', 'g')));
$$;

-- Non-unique indexes preserve any historical duplicates for the organizer to review.
create index if not exists participants_identity_email_idx
  on public.participants (public.participant_identity_key(email));
create index if not exists participants_identity_name_idx
  on public.participants (public.participant_identity_key(first_name), public.participant_identity_key(last_name));

create or replace function public.prevent_duplicate_participant()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := public.participant_identity_key(new.email);
  v_first text := public.participant_identity_key(new.first_name);
  v_last text := public.participant_identity_key(new.last_name);
  v_email_lock bigint;
  v_name_lock bigint;
begin
  if tg_op = 'UPDATE' then
    if v_email = public.participant_identity_key(old.email)
      and v_first = public.participant_identity_key(old.first_name)
      and v_last = public.participant_identity_key(old.last_name) then
      return new;
    end if;
  end if;
  v_email_lock := hashtextextended('gala-email:' || v_email, 0);
  v_name_lock := hashtextextended('gala-name:' || jsonb_build_array(v_first, v_last)::text, 0);
  -- Consistent lock order also protects simultaneous registrations.
  perform pg_advisory_xact_lock(least(v_email_lock, v_name_lock));
  if v_email_lock <> v_name_lock then
    perform pg_advisory_xact_lock(greatest(v_email_lock, v_name_lock));
  end if;
  if exists (select 1 from public.participants p
    where p.id <> new.id and public.participant_identity_key(p.email) = v_email) then
    raise exception using errcode = '23505', message = 'DUPLICATE_PARTICIPANT_EMAIL';
  end if;
  if exists (select 1 from public.participants p
    where p.id <> new.id and public.participant_identity_key(p.first_name) = v_first
      and public.participant_identity_key(p.last_name) = v_last) then
    raise exception using errcode = '23505', message = 'DUPLICATE_PARTICIPANT_NAME';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_duplicate_participant on public.participants;
create trigger prevent_duplicate_participant
before insert or update of first_name, last_name, email on public.participants
for each row execute function public.prevent_duplicate_participant();

revoke all on function public.prevent_duplicate_participant() from public, anon, authenticated;
commit;
