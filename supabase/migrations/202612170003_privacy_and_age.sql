begin;
alter table public.registrations alter column privacy_notice_acknowledged_at drop not null;

create or replace function public.public_registration_age_limits()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  cfg jsonb;
  min_age integer := 1;
  max_age integer := 120;
begin
  select config into cfg from public.site_customization where id = true;
  if jsonb_typeof(cfg->'minAge') = 'number' and (cfg->>'minAge') ~ '^[0-9]{1,3}$'
     and jsonb_typeof(cfg->'maxAge') = 'number' and (cfg->>'maxAge') ~ '^[0-9]{1,3}$' then
    min_age := (cfg->>'minAge')::integer;
    max_age := (cfg->>'maxAge')::integer;
    if min_age < 1 or max_age > 120 or min_age > max_age then
      raise exception using errcode = '22023', message = 'INVALID_AGE_SETTINGS';
    end if;
  end if;
  return jsonb_build_object('minAge', min_age, 'maxAge', max_age);
end;
$$;
revoke all on function public.public_registration_age_limits() from public;
grant execute on function public.public_registration_age_limits() to anon, authenticated, service_role;

create or replace function public.register_participant(
  p_idempotency_key uuid,
  p_registration_type text,
  p_first_name text,
  p_last_name text,
  p_email text,
  p_parish_name text,
  p_age smallint,
  p_group_name text default null,
  p_terms_accepted boolean default false,
  p_privacy_notice_acknowledged boolean default false,
  p_communications_consent boolean default false,
  p_document_path text default null,
  p_document_filename text default null,
  p_document_mime_type text default null,
  p_document_size_bytes integer default null,
  p_document_sha256_hex text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.event_settings%rowtype;
  v_group_id uuid;
  v_group_name text;
  v_before_count integer := 0;
  v_participant_id uuid;
  v_registration_id uuid;
  v_existing_registration_id uuid;
  v_fingerprint text;
  v_existing_fingerprint text;
  v_existing_status text;
  v_existing_amount integer;
  v_ticket public.upload_tickets%rowtype;
  v_price integer;
  v_terms_enabled boolean := true;
  v_privacy_ack_enabled boolean := true;
  v_privacy_form_enabled boolean := true;
  v_privacy_public_enabled boolean := true;
  v_age_limits jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_idempotency_key is null then raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REQUIRED'; end if;
  if p_registration_type is null or p_registration_type not in ('individual', 'group') then raise exception using errcode = '22023', message = 'INVALID_REGISTRATION_TYPE'; end if;
  if p_first_name is null or length(btrim(p_first_name)) not between 1 and 80 then raise exception using errcode = '22023', message = 'INVALID_FIRST_NAME'; end if;
  if p_last_name is null or length(btrim(p_last_name)) not between 1 and 100 then raise exception using errcode = '22023', message = 'INVALID_LAST_NAME'; end if;
  if p_email is null or length(btrim(p_email)) not between 3 and 254 or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception using errcode = '22023', message = 'INVALID_EMAIL'; end if;
  if p_parish_name is null or length(btrim(p_parish_name)) not between 1 and 160 then raise exception using errcode = '22023', message = 'INVALID_PARISH'; end if;
  if p_age is null or p_age not between 1 and 120 then raise exception using errcode = '22023', message = 'INVALID_AGE'; end if;

  if p_registration_type = 'group' then
    if p_group_name is null or length(public.normalize_group_label(p_group_name)) not between 2 and 80 then raise exception using errcode = '22023', message = 'INVALID_GROUP_NAME'; end if;
  elsif p_group_name is not null then
    raise exception using errcode = '22023', message = 'UNEXPECTED_GROUP_NAME';
  end if;

  -- Resolve retries before checking event state or temporary upload-ticket validity.
  v_fingerprint := md5(jsonb_build_array(
    p_registration_type, lower(btrim(p_email)), btrim(p_first_name), btrim(p_last_name), btrim(p_parish_name),
    p_age::integer, coalesce(public.normalize_group_label(p_group_name), ''), p_terms_accepted,
    p_privacy_notice_acknowledged, p_communications_consent, p_document_path, p_document_filename,
    p_document_mime_type, p_document_size_bytes, p_document_sha256_hex
  )::text);
  insert into public.registration_requests(idempotency_key, request_fingerprint)
  values (p_idempotency_key, v_fingerprint)
  on conflict (idempotency_key) do nothing;
  select request_fingerprint, registration_id into v_existing_fingerprint, v_existing_registration_id
  from public.registration_requests where idempotency_key = p_idempotency_key for update;
  if v_existing_fingerprint <> v_fingerprint then raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED'; end if;
  if v_existing_registration_id is not null then
    select r.status, r.amount_due_cents into v_existing_status, v_existing_amount
    from public.registrations r where r.id = v_existing_registration_id;
    return jsonb_build_object('registration_id', v_existing_registration_id, 'status', v_existing_status, 'replayed', true,
      'amount_due_cents', v_existing_amount);
  end if;

  select * into v_settings from public.event_settings where id = true for share;
  if not found or not v_settings.registrations_open then raise exception using errcode = 'P0001', message = 'REGISTRATIONS_CLOSED'; end if;
  select coalesce((select config->'site'->>'moduleTerms' from public.site_customization where id), 'true') <> 'false'
    into v_terms_enabled;
  select
    coalesce((select config->'site'->>'modulePrivacyAcknowledgement' from public.site_customization where id), 'true') <> 'false',
    coalesce((select config->'site'->>'modulePrivacyForm' from public.site_customization where id), 'true') <> 'false',
    coalesce((select config->'site'->>'modulePrivacyPublic' from public.site_customization where id), 'true') <> 'false'
    into v_privacy_ack_enabled, v_privacy_form_enabled, v_privacy_public_enabled;
  v_age_limits := public.public_registration_age_limits();
  if p_age < (v_age_limits->>'minAge')::integer or p_age > (v_age_limits->>'maxAge')::integer then
    raise exception using errcode = '22023', message = 'AGE_NOT_ALLOWED';
  end if;
  if v_privacy_ack_enabled and p_privacy_notice_acknowledged is distinct from true then
    raise exception using errcode = '22023', message = 'REQUIRED_ACKNOWLEDGEMENT_MISSING';
  end if;
  if v_terms_enabled and p_terms_accepted is distinct from true then
    raise exception using errcode = '22023', message = 'REQUIRED_ACKNOWLEDGEMENT_MISSING';
  end if;
  if v_settings.individual_price_cents is null then raise exception using errcode = 'P0001', message = 'PRICE_NOT_CONFIGURED'; end if;
  if v_settings.starts_at is null or nullif(btrim(coalesce(v_settings.venue_name, '')), '') is null
    or nullif(btrim(coalesce(v_settings.venue_address, '')), '') is null
    or (v_terms_enabled and nullif(btrim(coalesce(v_settings.terms_text, '')), '') is null)
    or ((v_privacy_ack_enabled or v_privacy_form_enabled or v_privacy_public_enabled)
      and nullif(btrim(coalesce(v_settings.privacy_text, '')), '') is null) then
    raise exception using errcode = 'P0001', message = 'EVENT_NOT_CONFIGURED';
  end if;
  if p_registration_type = 'group' then
    if not v_settings.group_enabled then raise exception using errcode = 'P0001', message = 'GROUP_REGISTRATIONS_DISABLED'; end if;
  end if;

  if p_age < 18 and v_settings.minor_document_required then
    if nullif(btrim(coalesce(v_settings.guardian_consent_text, '')), '') is null then
      raise exception using errcode = 'P0001', message = 'GUARDIAN_CONSENT_NOT_CONFIGURED';
    end if;
    if p_document_path is null or p_document_filename is null or p_document_mime_type is null or p_document_size_bytes is null then
      raise exception using errcode = 'P0001', message = 'MINOR_DOCUMENT_REQUIRED';
    end if;
    if p_document_path !~ '^staging/[0-9a-fA-F-]{36}$' or position('..' in p_document_path) > 0 then raise exception using errcode = '22023', message = 'INVALID_DOCUMENT_PATH'; end if;
    if not (p_document_mime_type = any(v_settings.allowed_document_mime_types)) or p_document_size_bytes < 1 or p_document_size_bytes > v_settings.max_document_size_bytes then
      raise exception using errcode = '22023', message = 'INVALID_DOCUMENT';
    end if;
    if p_document_sha256_hex is not null and p_document_sha256_hex !~ '^[0-9a-f]{64}$' then raise exception using errcode = '22023', message = 'INVALID_DOCUMENT_HASH'; end if;
  end if;

  if p_age < 18 and v_settings.minor_document_required then
    select * into v_ticket from public.upload_tickets where object_path = p_document_path for update;
    if not found or v_ticket.status <> 'uploaded' or v_ticket.expires_at <= now()
      or v_ticket.expected_filename <> left(btrim(p_document_filename), 180)
      or v_ticket.expected_content_type <> p_document_mime_type
      or v_ticket.expected_size_bytes <> p_document_size_bytes
      or v_ticket.actual_content_type <> p_document_mime_type
      or v_ticket.actual_size_bytes <> p_document_size_bytes
      or v_ticket.actual_sha256_hex is distinct from p_document_sha256_hex then
      raise exception using errcode = 'P0001', message = 'DOCUMENT_UPLOAD_NOT_VERIFIED';
    end if;
  end if;

  if p_registration_type = 'group' then
    v_group_name := regexp_replace(p_group_name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    insert into public.groups(display_name, normalized_name)
    values (v_group_name, public.normalize_group_label(v_group_name))
    on conflict (normalized_name) do nothing;
    select g.id, g.display_name into v_group_id, v_group_name
    from public.groups g where g.normalized_name = public.normalize_group_label(p_group_name) for update;
    select count(*)::integer into v_before_count from public.registrations r
    where r.group_id = v_group_id and r.status = 'confirmed';
    if v_before_count >= v_settings.group_size_limit then raise exception using errcode = 'P0001', message = 'GROUP_FULL'; end if;
  end if;

  v_price := v_settings.individual_price_cents;
  insert into public.participants(first_name, last_name, email, parish_name, age)
  values (btrim(p_first_name), btrim(p_last_name), lower(btrim(p_email)), btrim(p_parish_name), p_age)
  returning id into v_participant_id;

  insert into public.registrations(
    participant_id, group_id, registration_type, idempotency_key,
    base_price_cents, discount_cents, amount_due_cents,
    terms_accepted_at, privacy_notice_acknowledged_at, terms_text_snapshot,
    privacy_text_snapshot, communications_consent_at
  ) values (
    v_participant_id, v_group_id, p_registration_type, p_idempotency_key,
    v_price, 0, v_price,
    case when v_terms_enabled and p_terms_accepted then now() else null end,
    case when v_privacy_ack_enabled and p_privacy_notice_acknowledged then now() else null end,
    case when v_terms_enabled then coalesce(v_settings.terms_text, '') else '' end, coalesce(v_settings.privacy_text, ''),
    case when p_communications_consent then now() else null end
  ) returning id into v_registration_id;

  update public.registration_requests set registration_id = v_registration_id where idempotency_key = p_idempotency_key;

  if p_age < 18 and v_settings.minor_document_required then
    insert into public.minor_documents(registration_id, object_path, original_filename, content_type, file_size_bytes, sha256_hex)
    values (v_registration_id, p_document_path, p_document_filename, p_document_mime_type, p_document_size_bytes, p_document_sha256_hex);
    update public.upload_tickets set status = 'linked', linked_registration_id = v_registration_id
      where object_path = p_document_path and status = 'uploaded';
    if not found then raise exception using errcode = 'P0001', message = 'DOCUMENT_UPLOAD_NOT_VERIFIED'; end if;
  end if;

  insert into public.email_outbox(recipient, mail_type, participant_id, registration_id, group_id, idempotency_key, template_data)
  values (
    lower(btrim(p_email)), 'registration_confirmation', v_participant_id, v_registration_id, v_group_id,
    'registration-confirmation:' || v_registration_id::text,
    jsonb_build_object('first_name', btrim(p_first_name), 'event_name', v_settings.event_name, 'amount_due_cents', v_price)
  ) on conflict (idempotency_key) do nothing;

  if v_group_id is not null then perform public.reconcile_group_discount(v_group_id, v_registration_id); end if;

  update public.email_outbox o
  set template_data = jsonb_set(o.template_data, '{amount_due_cents}',
    to_jsonb((select r.amount_due_cents from public.registrations r where r.id = v_registration_id)), true),
    updated_at = now()
  where o.idempotency_key = 'registration-confirmation:' || v_registration_id::text;

  return jsonb_build_object(
    'registration_id', v_registration_id,
    'status', 'confirmed',
    'replayed', false,
    'amount_due_cents', (select r.amount_due_cents from public.registrations r where r.id = v_registration_id)
  );
end;
$$;

create or replace function public.admin_update_event_settings(p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_allowed_types text[];
  v_before public.event_settings%rowtype;
  v_group_limit integer;
  v_discount_threshold integer;
  v_price integer;
  v_starts_at timestamptz;
  v_event_name text;
  v_venue_name text;
  v_venue_address text;
  v_terms text;
  v_privacy text;
  v_registrations_open boolean;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception using errcode = '22023', message = 'INVALID_SETTINGS';
  end if;

  v_event_name := nullif(btrim(p_settings->>'event_name'), '');
  v_venue_name := nullif(btrim(p_settings->>'venue_name'), '');
  v_venue_address := nullif(btrim(p_settings->>'venue_address'), '');
  v_terms := nullif(btrim(p_settings->>'terms_text'), '');
  v_privacy := nullif(btrim(p_settings->>'privacy_text'), '');
  v_registrations_open := coalesce((p_settings->>'registrations_open')::boolean, false);
  v_group_limit := (p_settings->>'group_size_limit')::integer;
  v_discount_threshold := (p_settings->>'discount_threshold')::integer;
  v_price := nullif(p_settings->>'individual_price_cents', '')::integer;
  v_starts_at := nullif(p_settings->>'starts_at', '')::timestamptz;
  select * into v_before from public.event_settings where id = true for update;

  if v_group_limit not between 2 and 1000 or v_discount_threshold not between 2 and v_group_limit
     or v_price is not null and v_price < 0
     or (p_settings->>'discount_amount_cents')::integer < 0
     or (p_settings->>'max_document_size_bytes')::integer not between 1 and 52428800
     or jsonb_typeof(p_settings->'required_statements') <> 'array'
     or jsonb_array_length(p_settings->'required_statements') > 12
     or jsonb_typeof(p_settings->'allowed_document_mime_types') <> 'array'
     or jsonb_typeof(p_settings->'additional_image_paths') <> 'array'
     or jsonb_array_length(p_settings->'additional_image_paths') > 5 then
    raise exception using errcode = '22023', message = 'INVALID_SETTINGS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_settings->'required_statements') as entries(value)
    where jsonb_typeof(entries.value) <> 'object'
      or length(btrim(coalesce(entries.value->>'text', ''))) not between 1 and 1000
      or coalesce((entries.value->>'required')::boolean, false) is not true
      or length(coalesce(entries.value->>'id', '')) not between 1 and 80
  ) then raise exception using errcode = '22023', message = 'INVALID_REQUIRED_STATEMENTS'; end if;

  select array_agg(types.value) into v_allowed_types
  from jsonb_array_elements_text(p_settings->'allowed_document_mime_types') as types(value);
  if coalesce(cardinality(v_allowed_types), 0) not between 1 and 3
     or exists(select 1 from unnest(v_allowed_types) t where t not in ('application/pdf', 'image/jpeg', 'image/png')) then
    raise exception using errcode = '22023', message = 'INVALID_DOCUMENT_TYPES';
  end if;

  if length(v_event_name) > 120
     or length(coalesce(p_settings->>'subtitle', '')) > 240
     or length(coalesce(p_settings->>'description', '')) > 5000
     or length(coalesce(v_venue_name, '')) > 180
     or length(coalesce(v_venue_address, '')) > 300
     or length(coalesce(p_settings->>'announcement', '')) > 2000
     or length(coalesce(p_settings->>'registration_rules_text', '')) > 5000
     or length(coalesce(v_terms, '')) > 15000
     or length(coalesce(v_privacy, '')) > 15000
     or length(coalesce(p_settings->>'guardian_consent_text', '')) > 5000
     or length(coalesce(p_settings->>'contact_email', '')) > 254
     or (nullif(p_settings->>'contact_email', '') is not null and (p_settings->>'contact_email') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception using errcode = '22023', message = 'INVALID_SETTINGS_TEXT';
  end if;

  if v_registrations_open and (v_price is null or v_starts_at is null or v_venue_name is null or v_venue_address is null or (v_terms is null and coalesce((select config->'site'->>'moduleTerms' from public.site_customization where id), 'true') <> 'false')
    or (v_privacy is null and (
      coalesce((select config->'site'->>'modulePrivacyPublic' from public.site_customization where id), 'true') <> 'false'
      or coalesce((select config->'site'->>'modulePrivacyForm' from public.site_customization where id), 'true') <> 'false'
      or coalesce((select config->'site'->>'modulePrivacyAcknowledgement' from public.site_customization where id), 'true') <> 'false'
    ))) then
    raise exception using errcode = '22023', message = 'REGISTRATION_SETUP_INCOMPLETE';
  end if;

  if exists (
    select 1 from public.groups g
    join lateral (select count(*)::integer n from public.registrations r where r.group_id = g.id and r.status = 'confirmed') c on true
    where c.n > v_group_limit
  ) then raise exception using errcode = '22023', message = 'GROUP_LIMIT_BELOW_ACTIVE_COUNT'; end if;

  update public.event_settings set
    event_name = v_event_name,
    subtitle = nullif(btrim(p_settings->>'subtitle'), ''),
    description = nullif(btrim(p_settings->>'description'), ''),
    starts_at = v_starts_at,
    venue_name = v_venue_name,
    venue_address = v_venue_address,
    contact_email = nullif(lower(btrim(p_settings->>'contact_email')), ''),
    announcement = nullif(btrim(p_settings->>'announcement'), ''),
    registration_rules_text = nullif(btrim(p_settings->>'registration_rules_text'), ''),
    terms_text = v_terms,
    privacy_text = v_privacy,
    guardian_consent_text = nullif(btrim(p_settings->>'guardian_consent_text'), ''),
    required_statements = p_settings->'required_statements',
    individual_price_cents = v_price,
    group_enabled = coalesce((p_settings->>'group_enabled')::boolean, false),
    group_size_limit = v_group_limit,
    discount_threshold = v_discount_threshold,
    discount_amount_cents = (p_settings->>'discount_amount_cents')::integer,
    registrations_open = v_registrations_open,
    minor_document_required = coalesce((p_settings->>'minor_document_required')::boolean, false),
    max_document_size_bytes = (p_settings->>'max_document_size_bytes')::integer,
    allowed_document_mime_types = v_allowed_types,
    hero_image_path = nullif(p_settings->>'hero_image_path', ''),
    additional_image_paths = array(select jsonb_array_elements_text(p_settings->'additional_image_paths'))
  where id = true;

  if exists (
    select 1 from unnest(array[coalesce(p_settings->>'hero_image_path','')] || coalesce(array(select jsonb_array_elements_text(p_settings->'additional_image_paths')), '{}'::text[])) as paths(path)
    where paths.path <> '' and (paths.path !~ '^event/[A-Za-z0-9._/-]{1,240}$' or paths.path like '%..%')
  ) then raise exception using errcode = '22023', message = 'INVALID_EVENT_IMAGE_PATH'; end if;
end;
$$;

commit;
