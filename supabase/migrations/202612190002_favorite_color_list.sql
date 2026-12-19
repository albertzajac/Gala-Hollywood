begin;

alter table public.participants
  add column if not exists favorite_color_name text check (char_length(favorite_color_name) between 1 and 60),
  add column if not exists favorite_color_hex text check (favorite_color_hex ~ '^#[0-9A-Fa-f]{6}$');

create or replace function public.register_participant_with_favorite_color(
  p_idempotency_key uuid, p_registration_type text, p_first_name text,
  p_last_name text, p_email text, p_parish_name text, p_age smallint,
  p_group_name text, p_terms_accepted boolean, p_privacy_notice_acknowledged boolean,
  p_communications_consent boolean, p_document_path text, p_document_filename text,
  p_document_mime_type text, p_document_size_bytes integer, p_document_sha256_hex text,
  p_consent_on_site boolean, p_favorite_color_hex text, p_favorite_color_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
  v_name text := nullif(btrim(p_favorite_color_name), '');
  v_existing_name text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if char_length(v_name) > 60 or
    (p_favorite_color_hex is not null and (v_name is null or p_favorite_color_hex !~ '^#[0-9A-Fa-f]{6}$')) then
    raise exception using errcode = '22023', message = 'INVALID_COLOR';
  end if;
  v_result := public.register_participant_with_color(
    p_idempotency_key, p_registration_type, p_first_name, p_last_name, p_email,
    p_parish_name, p_age, p_group_name, p_terms_accepted, p_privacy_notice_acknowledged,
    p_communications_consent, p_document_path, p_document_filename, p_document_mime_type,
    p_document_size_bytes, p_document_sha256_hex, p_consent_on_site, coalesce(p_favorite_color_hex, '#6A202A')
  );
  if (v_result->>'replayed')::boolean then
    select p.favorite_color_name into v_existing_name
    from public.participants p join public.registrations r on r.participant_id = p.id
    where r.id = (v_result->>'registration_id')::uuid;
    if v_existing_name is distinct from v_name then
      raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED';
    end if;
  else
    update public.participants p
    set favorite_color_name = v_name, favorite_color_hex = upper(p_favorite_color_hex)
    from public.registrations r
    where r.participant_id = p.id and r.id = (v_result->>'registration_id')::uuid;
  end if;
  return v_result;
end;
$$;

revoke all on function public.register_participant_with_favorite_color(uuid,text,text,text,text,text,smallint,text,boolean,boolean,boolean,text,text,text,integer,text,boolean,text,text) from public, anon, authenticated;
grant execute on function public.register_participant_with_favorite_color(uuid,text,text,text,text,text,smallint,text,boolean,boolean,boolean,text,text,text,integer,text,boolean,text,text) to service_role;

commit;
