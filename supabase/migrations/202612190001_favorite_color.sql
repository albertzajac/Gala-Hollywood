begin;

-- Save the colour alongside the queued confirmation in the same transaction.
create or replace function public.register_participant_with_color(
  p_idempotency_key uuid, p_registration_type text, p_first_name text,
  p_last_name text, p_email text, p_parish_name text, p_age smallint,
  p_group_name text, p_terms_accepted boolean, p_privacy_notice_acknowledged boolean,
  p_communications_consent boolean, p_document_path text, p_document_filename text,
  p_document_mime_type text, p_document_size_bytes integer, p_document_sha256_hex text,
  p_consent_on_site boolean, p_favorite_color_hex text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
  v_existing_color text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_favorite_color_hex is null or p_favorite_color_hex !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception using errcode = '22023', message = 'INVALID_COLOR';
  end if;
  v_result := public.register_participant(
    p_idempotency_key, p_registration_type, p_first_name, p_last_name, p_email,
    p_parish_name, p_age, p_group_name, p_terms_accepted, p_privacy_notice_acknowledged,
    p_communications_consent, p_document_path, p_document_filename, p_document_mime_type,
    p_document_size_bytes, p_document_sha256_hex, p_consent_on_site
  );
  if (v_result->>'replayed')::boolean then
    select coalesce(o.template_data->>'favorite_color_hex', '#6A202A') into v_existing_color
    from public.email_outbox o
    where o.idempotency_key = 'registration-confirmation:' || (v_result->>'registration_id');
    if found and upper(v_existing_color) <> upper(p_favorite_color_hex) then
      raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED';
    end if;
  else
    update public.email_outbox
    set template_data = coalesce(template_data, '{}'::jsonb) || jsonb_build_object('favorite_color_hex', upper(p_favorite_color_hex)),
        updated_at = now()
    where idempotency_key = 'registration-confirmation:' || (v_result->>'registration_id');
  end if;
  return v_result;
end;
$$;

revoke all on function public.register_participant_with_color(uuid,text,text,text,text,text,smallint,text,boolean,boolean,boolean,text,text,text,integer,text,boolean,text) from public, anon, authenticated;
grant execute on function public.register_participant_with_color(uuid,text,text,text,text,text,smallint,text,boolean,boolean,boolean,text,text,text,integer,text,boolean,text) to service_role;

commit;
