-- Audited administration for event settings, group names and membership.

drop policy if exists event_settings_admin_update on public.event_settings;
revoke insert, update, delete on public.event_settings from anon, authenticated;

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

  if v_registrations_open and (v_price is null or v_starts_at is null or v_venue_name is null or v_venue_address is null or v_terms is null or v_privacy is null) then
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

create or replace function public.admin_rename_group(p_group_id uuid, p_display_name text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before public.groups%rowtype;
  v_after public.groups%rowtype;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_display_name is null or length(btrim(p_display_name)) not between 2 and 80 then
    raise exception using errcode = '22023', message = 'INVALID_GROUP_NAME';
  end if;
  select * into v_before from public.groups where id = p_group_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'GROUP_NOT_FOUND'; end if;
  update public.groups set display_name = btrim(p_display_name) where id = p_group_id returning * into v_after;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'rename_group', 'group', p_group_id::text, to_jsonb(v_before), to_jsonb(v_after));
end;
$$;

create or replace function public.admin_move_registration(
  p_registration_id uuid,
  p_group_name text,
  p_preserve_existing_discounts boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old_group_id uuid;
  v_new_group_id uuid;
  v_registration public.registrations%rowtype;
  v_settings public.event_settings%rowtype;
  v_count integer;
  v_before jsonb;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_preserve_existing_discounts is null then raise exception using errcode = '22023', message = 'DISCOUNT_DECISION_REQUIRED'; end if;
  if p_group_name is not null and length(public.normalize_group_label(p_group_name)) not between 2 and 80 then
    raise exception using errcode = '22023', message = 'INVALID_GROUP_NAME';
  end if;

  -- Keep the lock order aligned with registrations and settings reconciliation.
  select * into v_settings from public.event_settings where id = true for share;

  select r.group_id into v_old_group_id from public.registrations r where r.id = p_registration_id;
  if not found then raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND'; end if;

  if p_group_name is not null then
    insert into public.groups(display_name, normalized_name)
    values (btrim(p_group_name), public.normalize_group_label(p_group_name))
    on conflict (normalized_name) do nothing;
    select g.id into v_new_group_id from public.groups g
      where g.normalized_name = public.normalize_group_label(p_group_name);
  end if;

  perform g.id from public.groups g where g.id in (v_old_group_id, v_new_group_id) order by g.id for update;
  select * into v_registration from public.registrations r where r.id = p_registration_id for update;
  if v_registration.status <> 'confirmed' then raise exception using errcode = 'P0001', message = 'REGISTRATION_NOT_ACTIVE'; end if;
  if v_registration.group_id is distinct from v_old_group_id then raise exception using errcode = '40001', message = 'REGISTRATION_CHANGED_RETRY'; end if;
  if v_registration.group_id is not distinct from v_new_group_id then
    return jsonb_build_object('registration_id', p_registration_id, 'group_id', v_new_group_id, 'replayed', true);
  end if;

  if v_new_group_id is not null then
    if not v_settings.group_enabled then raise exception using errcode = 'P0001', message = 'GROUP_REGISTRATION_DISABLED'; end if;
    select count(*)::integer into v_count from public.registrations r where r.group_id = v_new_group_id and r.status = 'confirmed';
    if v_count >= v_settings.group_size_limit then raise exception using errcode = 'P0001', message = 'GROUP_FULL'; end if;
  end if;

  v_before := to_jsonb(v_registration);
  update public.registrations set
    group_id = v_new_group_id,
    registration_type = case when v_new_group_id is null then 'individual' else 'group' end,
    updated_at = now()
  where id = p_registration_id;

  if v_old_group_id is not null then
    perform public.reconcile_group_discount(v_old_group_id, null);
    if not p_preserve_existing_discounts and not exists(select 1 from public.group_discount_events e where e.group_id = v_old_group_id and e.ended_at is null) then
      update public.registrations set discount_cents = 0, amount_due_cents = base_price_cents, updated_at = now()
      where group_id = v_old_group_id and status = 'confirmed';
    end if;
  end if;
  if v_new_group_id is not null then
    perform public.reconcile_group_discount(v_new_group_id, null);
    if not p_preserve_existing_discounts and not exists(select 1 from public.group_discount_events e where e.group_id = v_new_group_id and e.ended_at is null) then
      update public.registrations set discount_cents = 0, amount_due_cents = base_price_cents, updated_at = now()
      where id = p_registration_id;
    end if;
  elsif not p_preserve_existing_discounts then
    update public.registrations set discount_cents = 0, amount_due_cents = base_price_cents, updated_at = now()
    where id = p_registration_id;
  end if;

  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'move_registration_group', 'registration', p_registration_id::text, v_before,
    jsonb_build_object('group_id', v_new_group_id, 'registration_type', case when v_new_group_id is null then 'individual' else 'group' end,
      'preserve_existing_discounts', p_preserve_existing_discounts));
  return jsonb_build_object('registration_id', p_registration_id, 'group_id', v_new_group_id, 'replayed', false);
end;
$$;

create or replace function public.admin_cancel_registration(
  p_registration_id uuid,
  p_note text,
  p_preserve_existing_discounts boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_registration public.registrations%rowtype;
  v_group_id uuid;
  v_active_count integer;
  v_has_active_discount boolean;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_preserve_existing_discounts is null then raise exception using errcode = '22023', message = 'DISCOUNT_DECISION_REQUIRED'; end if;
  -- Settings changes lock event_settings before reconciling groups.
  perform 1 from public.event_settings where id = true for share;
  select group_id into v_group_id from public.registrations where id = p_registration_id;
  if not found then raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND'; end if;
  if v_group_id is not null then perform 1 from public.groups where id = v_group_id for update; end if;
  select * into v_registration from public.registrations where id = p_registration_id for update;
  if v_registration.status = 'cancelled' then
    return jsonb_build_object('registration_id', p_registration_id, 'status', 'cancelled', 'replayed', true);
  end if;

  update public.registrations set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(),
    cancellation_note = nullif(left(btrim(coalesce(p_note, '')), 500), ''), updated_at = now()
  where id = p_registration_id;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'cancel_registration', 'registration', p_registration_id::text,
    to_jsonb(v_registration), jsonb_build_object('status', 'cancelled', 'preserve_existing_discounts', p_preserve_existing_discounts,
      'note', nullif(left(btrim(coalesce(p_note, '')), 500), '')));

  if v_registration.group_id is not null then
    perform public.reconcile_group_discount(v_registration.group_id, null);
    select count(*)::integer into v_active_count from public.registrations r
      where r.group_id = v_registration.group_id and r.status = 'confirmed';
    select exists(select 1 from public.group_discount_events e where e.group_id = v_registration.group_id and e.ended_at is null)
      into v_has_active_discount;
    if not v_has_active_discount and not p_preserve_existing_discounts then
      update public.registrations set discount_cents = 0, amount_due_cents = base_price_cents, updated_at = now()
      where group_id = v_registration.group_id and status = 'confirmed';
    end if;
  end if;
  return jsonb_build_object('registration_id', p_registration_id, 'status', 'cancelled', 'active_group_count', v_active_count,
    'preserved_existing_discounts', p_preserve_existing_discounts, 'replayed', false);
end;
$$;

create or replace function public.admin_group_discount_history(p_group_id uuid)
returns table (
  event_id uuid,
  occurrence integer,
  threshold_at_event integer,
  discount_at_event_cents integer,
  started_at timestamptz,
  ended_at timestamptz,
  grants_count bigint,
  sent_messages_count bigint,
  failed_messages_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if not exists(select 1 from public.groups g where g.id = p_group_id) then
    raise exception using errcode = 'P0002', message = 'GROUP_NOT_FOUND';
  end if;
  return query
  select e.id, e.occurrence, e.threshold_at_event::integer, e.discount_at_event_cents,
    e.started_at, e.ended_at,
    (select count(*) from public.discount_grants d where d.first_event_id = e.id),
    (select count(*) from public.email_outbox o where o.mail_type = 'group_discount' and o.status = 'sent'
      and o.idempotency_key in (select 'discount-entitlement:' || d.registration_id::text from public.discount_grants d where d.first_event_id = e.id)),
    (select count(*) from public.email_outbox o where o.mail_type = 'group_discount' and o.status = 'failed'
      and o.idempotency_key in (select 'discount-entitlement:' || d.registration_id::text from public.discount_grants d where d.first_event_id = e.id))
  from public.group_discount_events e where e.group_id = p_group_id order by e.occurrence desc;
end;
$$;

grant execute on function public.admin_update_event_settings(jsonb) to authenticated;
grant execute on function public.admin_rename_group(uuid, text) to authenticated;
grant execute on function public.admin_move_registration(uuid, text, boolean) to authenticated;
grant execute on function public.admin_group_discount_history(uuid) to authenticated;
grant execute on function public.admin_cancel_registration(uuid, text, boolean) to authenticated;
revoke all on function public.admin_update_event_settings(jsonb) from public, anon;
revoke all on function public.admin_rename_group(uuid, text) from public, anon;
revoke all on function public.admin_move_registration(uuid, text, boolean) from public, anon;
revoke all on function public.admin_group_discount_history(uuid) from public, anon;
revoke all on function public.admin_cancel_registration(uuid, text, boolean) from public, anon;
revoke all on function public.reconcile_group_discount(uuid, uuid) from public, anon, authenticated;
