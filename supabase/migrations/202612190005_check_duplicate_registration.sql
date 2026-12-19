begin;

-- Only the server may check for a match. Return no participant details.
create or replace function public.check_duplicate_registration(
  p_first_name text, p_last_name text, p_email text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  return exists (
    select 1 from public.participants p
    where public.participant_identity_key(p.email) = public.participant_identity_key(p_email)
  ) or exists (
    select 1 from public.participants p
    where public.participant_identity_key(p.first_name) = public.participant_identity_key(p_first_name)
      and public.participant_identity_key(p.last_name) = public.participant_identity_key(p_last_name)
  );
end;
$$;

revoke all on function public.check_duplicate_registration(text, text, text) from public, anon, authenticated;
grant execute on function public.check_duplicate_registration(text, text, text) to service_role;
commit;
