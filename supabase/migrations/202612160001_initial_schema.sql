-- Hollywood Gala: initial schema and transactional registration primitives.
-- Apply once to a new Supabase project. Keep all later changes in new migrations.

create or replace function public.normalize_group_label(p_name text)
returns text
language sql
immutable
strict
set search_path = public, pg_temp
as $$
  select lower(normalize(regexp_replace(p_name, '^[[:space:]]+|[[:space:]]+$', '', 'g'), NFC));
$$;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create or replace function public.is_event_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid() and a.enabled
  );
$$;

create table if not exists public.event_settings (
  id boolean primary key default true check (id),
  event_name text not null default 'Hollywood Gala' check (length(btrim(event_name)) between 1 and 120),
  subtitle text,
  description text,
  starts_at timestamptz,
  venue_name text,
  venue_address text,
  contact_email text,
  announcement text,
  registration_rules_text text,
  terms_text text,
  privacy_text text,
  guardian_consent_text text,
  required_statements jsonb not null default '[]'::jsonb check (jsonb_typeof(required_statements) = 'array'),
  individual_price_cents integer check (individual_price_cents is null or individual_price_cents >= 0),
  group_enabled boolean not null default true,
  group_size_limit smallint not null default 10 check (group_size_limit between 2 and 1000),
  discount_threshold smallint not null default 10 check (discount_threshold between 2 and 1000),
  discount_amount_cents integer not null default 500 check (discount_amount_cents >= 0),
  registrations_open boolean not null default false,
  minor_document_required boolean not null default true,
  max_document_size_bytes integer not null default 10485760 check (max_document_size_bytes between 1 and 52428800),
  allowed_document_mime_types text[] not null default array['application/pdf', 'image/jpeg', 'image/png']::text[],
  hero_image_path text,
  additional_image_paths text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  check (discount_threshold <= group_size_limit)
);

insert into public.event_settings (id) values (true) on conflict (id) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(display_name) between 1 and 80),
  normalized_name text not null unique check (normalized_name <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.normalize_group_before_write()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.display_name := regexp_replace(new.display_name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  new.normalized_name := public.normalize_group_label(new.display_name);
  if new.normalized_name = '' then
    raise exception using errcode = '22023', message = 'GROUP_NAME_REQUIRED';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists groups_normalize_before_write on public.groups;
create trigger groups_normalize_before_write
before insert or update of display_name on public.groups
for each row execute function public.normalize_group_before_write();

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(btrim(first_name)) between 1 and 80),
  last_name text not null check (length(btrim(last_name)) between 1 and 100),
  email text not null check (length(btrim(email)) between 3 and 254),
  parish_name text not null check (length(btrim(parish_name)) between 1 and 160),
  age smallint not null check (age between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants(id) on delete restrict,
  group_id uuid references public.groups(id) on delete restrict,
  registration_type text not null check (registration_type in ('individual', 'group')),
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  idempotency_key uuid not null unique,
  base_price_cents integer not null check (base_price_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  amount_due_cents integer not null check (amount_due_cents >= 0),
  amount_paid_cents integer not null default 0 check (amount_paid_cents >= 0),
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refund_cancelled')),
  terms_accepted_at timestamptz not null,
  privacy_notice_acknowledged_at timestamptz not null,
  terms_text_snapshot text not null,
  privacy_text_snapshot text not null,
  communications_consent_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id) on delete set null,
  cancellation_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((registration_type = 'group') = (group_id is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null)),
  check (discount_cents <= base_price_cents),
  check (amount_due_cents = greatest(0, base_price_cents - discount_cents)),
  check (refunded_cents <= amount_paid_cents)
);

create index if not exists registrations_group_status_idx
  on public.registrations(group_id, status) where group_id is not null;
create index if not exists registrations_created_idx on public.registrations(created_at desc);
create index if not exists participants_name_idx on public.participants(lower(last_name), lower(first_name));
create index if not exists participants_email_idx on public.participants(lower(email));

create table if not exists public.registration_requests (
  idempotency_key uuid primary key,
  request_fingerprint text not null,
  registration_id uuid unique references public.registrations(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.upload_tickets (
  id uuid primary key default gen_random_uuid(),
  object_path text not null unique check (object_path ~ '^staging/[0-9a-fA-F-]{36}$'),
  expected_filename text not null check (length(expected_filename) between 1 and 180),
  expected_content_type text not null check (expected_content_type in ('application/pdf', 'image/jpeg', 'image/png')),
  expected_size_bytes integer not null check (expected_size_bytes > 0),
  actual_content_type text,
  actual_size_bytes integer,
  actual_sha256_hex text check (actual_sha256_hex is null or actual_sha256_hex ~ '^[0-9a-f]{64}$'),
  status text not null default 'issued' check (status in ('issued', 'uploaded', 'linked')),
  linked_registration_id uuid unique references public.registrations(id) on delete restrict,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check ((status = 'linked') = (linked_registration_id is not null)),
  check (actual_size_bytes is null or actual_size_bytes > 0)
);
create index if not exists upload_tickets_expiry_idx on public.upload_tickets(expires_at) where status <> 'linked';

create table if not exists public.minor_documents (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete restrict,
  bucket_id text not null default 'minor-consents' check (bucket_id = 'minor-consents'),
  object_path text not null unique,
  original_filename text not null check (length(original_filename) between 1 and 180),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes integer not null check (file_size_bytes > 0),
  sha256_hex text check (sha256_hex is null or sha256_hex ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.group_discount_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete restrict,
  occurrence integer not null check (occurrence > 0),
  threshold_at_event smallint not null check (threshold_at_event > 0),
  discount_at_event_cents integer not null check (discount_at_event_cents >= 0),
  started_by_registration_id uuid references public.registrations(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  unique (group_id, occurrence),
  check (ended_at is null or ended_at >= started_at)
);
create unique index if not exists one_open_discount_event_per_group
  on public.group_discount_events(group_id) where ended_at is null;

create table if not exists public.discount_grants (
  registration_id uuid primary key references public.registrations(id) on delete restrict,
  first_event_id uuid not null references public.group_discount_events(id) on delete restrict,
  amount_cents integer not null check (amount_cents >= 0),
  granted_at timestamptz not null default now()
);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient text not null check (length(btrim(recipient)) between 3 and 254),
  mail_type text not null check (mail_type in ('registration_confirmation', 'group_discount', 'organizer_message')),
  participant_id uuid references public.participants(id) on delete set null,
  registration_id uuid references public.registrations(id) on delete set null,
  group_id uuid references public.groups(id) on delete set null,
  idempotency_key text not null unique,
  template_data jsonb not null default '{}'::jsonb check (jsonb_typeof(template_data) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  attempts smallint not null default 0 check (attempts >= 0),
  result_unknown boolean not null default false,
  resend_id text,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  lease_token uuid,
  queued_at timestamptz not null default now(),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists email_outbox_ready_idx
  on public.email_outbox(status, next_attempt_at, queued_at)
  where status in ('pending', 'failed', 'sending');

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (length(action) between 1 and 100),
  entity_type text not null check (length(entity_type) between 1 and 80),
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_log(created_at desc);

create table if not exists public.registration_rate_limits (
  identity_hash text primary key check (identity_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create or replace function public.write_settings_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'update_event_settings', 'event_settings', 'true', to_jsonb(old), to_jsonb(new));
  return new;
end;
$$;

drop trigger if exists event_settings_updated_at on public.event_settings;
create trigger event_settings_updated_at before update on public.event_settings
for each row execute function public.set_updated_at();
drop trigger if exists event_settings_audit on public.event_settings;
create trigger event_settings_audit after update on public.event_settings
for each row execute function public.write_settings_audit();

create or replace function public.public_event_settings()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'event_name', s.event_name,
    'subtitle', s.subtitle,
    'description', s.description,
    'starts_at', s.starts_at,
    'venue_name', s.venue_name,
    'venue_address', s.venue_address,
    'individual_price_cents', s.individual_price_cents,
    'group_enabled', s.group_enabled,
    'group_size_limit', s.group_size_limit,
    'discount_threshold', s.discount_threshold,
    'discount_amount_cents', s.discount_amount_cents,
    'registrations_open', s.registrations_open,
    'contact_email', s.contact_email,
    'announcement', s.announcement,
    'registration_rules_text', s.registration_rules_text,
    'terms_text', s.terms_text,
    'privacy_text', s.privacy_text,
    'guardian_consent_text', s.guardian_consent_text,
    'required_statements', s.required_statements,
    'minor_document_required', s.minor_document_required,
    'max_document_size_bytes', s.max_document_size_bytes,
    'allowed_document_mime_types', s.allowed_document_mime_types,
    'hero_image_path', s.hero_image_path,
    'additional_image_paths', s.additional_image_paths
  )
  from public.event_settings s where s.id = true;
$$;

create or replace function public.consume_registration_rate_limit(
  p_identity_hash text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_identity_hash !~ '^[0-9a-f]{64}$' or p_max_requests < 1 or p_window_seconds < 1 then
    raise exception using errcode = '22023', message = 'INVALID_RATE_LIMIT';
  end if;

  insert into public.registration_rate_limits(identity_hash, window_started_at, request_count)
  values (p_identity_hash, now(), 1)
  on conflict (identity_hash) do update set
    window_started_at = case
      when public.registration_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
        then now()
      else public.registration_rate_limits.window_started_at
    end,
    request_count = case
      when public.registration_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
        then 1
      else public.registration_rate_limits.request_count + 1
    end,
    updated_at = now()
  returning request_count into v_count;
  return v_count <= p_max_requests;
end;
$$;

create or replace function public.mark_upload_ticket_verified(
  p_object_path text,
  p_content_type text,
  p_size_bytes integer,
  p_sha256_hex text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ticket public.upload_tickets%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_ticket from public.upload_tickets where object_path = p_object_path for update;
  if not found or v_ticket.expires_at <= now() then raise exception using errcode = 'P0002', message = 'UPLOAD_TICKET_EXPIRED'; end if;
  if v_ticket.status = 'linked' then raise exception using errcode = 'P0001', message = 'UPLOAD_TICKET_ALREADY_USED'; end if;
  if p_content_type <> v_ticket.expected_content_type or p_size_bytes <> v_ticket.expected_size_bytes
    or p_size_bytes < 1 or p_sha256_hex !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'UPLOAD_METADATA_MISMATCH';
  end if;
  if v_ticket.status = 'uploaded' and (v_ticket.actual_sha256_hex <> p_sha256_hex
    or v_ticket.actual_content_type <> p_content_type or v_ticket.actual_size_bytes <> p_size_bytes) then
    raise exception using errcode = 'P0001', message = 'UPLOAD_TICKET_CONTENT_CHANGED';
  end if;
  update public.upload_tickets set status = 'uploaded', actual_content_type = p_content_type,
    actual_size_bytes = p_size_bytes, actual_sha256_hex = p_sha256_hex
  where id = v_ticket.id;
end;
$$;

create or replace function public.preview_registration_group(p_name text)
returns table (
  display_name text,
  active_count integer,
  group_limit integer,
  open_places integer,
  discount_threshold integer,
  people_missing_for_discount integer,
  discount_amount_cents integer,
  discount_eligible boolean,
  can_join boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_normalized text;
  v_group_id uuid;
  v_display text;
  v_count integer := 0;
  v_discount_threshold integer;
  v_discount_amount integer;
  v_settings public.event_settings%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  if p_name is null or length(public.normalize_group_label(p_name)) not between 2 and 80 then
    raise exception using errcode = '22023', message = 'INVALID_GROUP_NAME';
  end if;
  select * into v_settings from public.event_settings where id = true;
  v_normalized := public.normalize_group_label(p_name);
  select g.id, g.display_name into v_group_id, v_display
  from public.groups g where g.normalized_name = v_normalized;
  if v_group_id is not null then
    select count(*)::integer into v_count from public.registrations r
    where r.group_id = v_group_id and r.status = 'confirmed';
    select e.threshold_at_event, e.discount_at_event_cents into v_discount_threshold, v_discount_amount
    from public.group_discount_events e where e.group_id = v_group_id and e.ended_at is null;
  else
    v_display := regexp_replace(p_name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  end if;
  v_discount_threshold := coalesce(v_discount_threshold, v_settings.discount_threshold);
  v_discount_amount := coalesce(v_discount_amount, v_settings.discount_amount_cents);

  return query select
    v_display,
    v_count,
    v_settings.group_size_limit::integer,
    greatest(0, v_settings.group_size_limit - v_count),
    v_discount_threshold::integer,
    greatest(0, v_discount_threshold - v_count),
    v_discount_amount,
    v_count >= v_discount_threshold,
    v_settings.group_enabled and v_settings.registrations_open and v_count < v_settings.group_size_limit;
end;
$$;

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
  if p_terms_accepted is distinct from true or p_privacy_notice_acknowledged is distinct from true then raise exception using errcode = '22023', message = 'REQUIRED_ACKNOWLEDGEMENT_MISSING'; end if;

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
  if v_settings.individual_price_cents is null then raise exception using errcode = 'P0001', message = 'PRICE_NOT_CONFIGURED'; end if;
  if v_settings.starts_at is null or nullif(btrim(coalesce(v_settings.venue_name, '')), '') is null
    or nullif(btrim(coalesce(v_settings.venue_address, '')), '') is null
    or nullif(btrim(coalesce(v_settings.terms_text, '')), '') is null
    or nullif(btrim(coalesce(v_settings.privacy_text, '')), '') is null then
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
    now(), now(), coalesce(v_settings.terms_text, ''), coalesce(v_settings.privacy_text, ''),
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

create or replace function public.reconcile_group_discount(
  p_group_id uuid,
  p_started_by_registration_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.event_settings%rowtype;
  v_event_id uuid;
  v_event_threshold integer;
  v_event_discount integer;
  v_active_count integer;
  v_occurrence integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_event_admin() then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  -- Keep the global settings lock before per-group locks in every writer.
  select * into v_settings from public.event_settings where id = true for share;
  perform 1 from public.groups where id = p_group_id for update;
  if not found then return; end if;
  select count(*)::integer into v_active_count from public.registrations r
    where r.group_id = p_group_id and r.status = 'confirmed';

  select e.id, e.threshold_at_event, e.discount_at_event_cents
  into v_event_id, v_event_threshold, v_event_discount
  from public.group_discount_events e where e.group_id = p_group_id and e.ended_at is null for update;

  if v_event_id is not null and v_active_count < v_event_threshold then
    update public.group_discount_events set ended_at = now() where id = v_event_id;
    v_event_id := null;
  end if;

  if v_event_id is null and v_active_count >= v_settings.discount_threshold then
    select coalesce(max(e.occurrence), 0) + 1 into v_occurrence
      from public.group_discount_events e where e.group_id = p_group_id;
    insert into public.group_discount_events(group_id, occurrence, threshold_at_event, discount_at_event_cents, started_by_registration_id)
    values (p_group_id, v_occurrence, v_settings.discount_threshold, v_settings.discount_amount_cents, p_started_by_registration_id)
    returning id, threshold_at_event, discount_at_event_cents into v_event_id, v_event_threshold, v_event_discount;
  end if;

  if v_event_id is null or v_active_count < v_event_threshold then return; end if;

  with eligible as (
    select r.id, r.base_price_cents, r.participant_id, r.group_id
    from public.registrations r where r.group_id = p_group_id and r.status = 'confirmed'
  ), newly_granted as (
    insert into public.discount_grants(registration_id, first_event_id, amount_cents)
    select e.id, v_event_id, least(e.base_price_cents, v_event_discount)
    from eligible e on conflict (registration_id) do nothing
    returning registration_id
  ), updated_registrations as (
    update public.registrations r
    set discount_cents = least(r.base_price_cents, v_event_discount),
        amount_due_cents = greatest(0, r.base_price_cents - least(r.base_price_cents, v_event_discount)),
        updated_at = now()
    from eligible e where r.id = e.id
    returning r.id, r.participant_id, r.group_id, r.discount_cents, r.amount_due_cents
  )
  insert into public.email_outbox(recipient, mail_type, participant_id, registration_id, group_id, idempotency_key, template_data)
  select p.email, 'group_discount', u.participant_id, u.id, u.group_id,
    'discount-entitlement:' || u.id::text,
    jsonb_build_object('first_name', p.first_name, 'event_name', v_settings.event_name,
      'discount_cents', u.discount_cents, 'amount_due_cents', u.amount_due_cents)
  from updated_registrations u
  join newly_granted n on n.registration_id = u.id
  join public.participants p on p.id = u.participant_id
  on conflict (idempotency_key) do nothing;
end;
$$;

create or replace function public.reconcile_all_group_discounts_after_settings()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_group_id uuid;
begin
  for v_group_id in select g.id from public.groups g order by g.id for update loop
    perform public.reconcile_group_discount(v_group_id, null);
  end loop;
  return new;
end;
$$;

drop trigger if exists event_settings_reconcile_group_discounts on public.event_settings;
create trigger event_settings_reconcile_group_discounts
after update of discount_threshold, discount_amount_cents on public.event_settings
for each row execute function public.reconcile_all_group_discounts_after_settings();

grant execute on function public.reconcile_group_discount(uuid, uuid) to authenticated, service_role;
revoke all on function public.reconcile_group_discount(uuid, uuid) from public, anon;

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
  select group_id into v_group_id from public.registrations where id = p_registration_id;
  if not found then raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND'; end if;
  if v_group_id is not null then
    perform 1 from public.groups where id = v_group_id for update;
  end if;
  select * into v_registration from public.registrations where id = p_registration_id for update;
  if v_registration.status = 'cancelled' then
    return jsonb_build_object('registration_id', p_registration_id, 'status', 'cancelled', 'replayed', true);
  end if;

  update public.registrations set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(),
    cancellation_note = nullif(left(btrim(coalesce(p_note, '')), 500), ''), updated_at = now()
  where id = p_registration_id;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'cancel_registration', 'registration', p_registration_id::text,
    to_jsonb(v_registration), jsonb_build_object('status', 'cancelled', 'preserve_existing_discounts', p_preserve_existing_discounts, 'note', nullif(left(btrim(coalesce(p_note, '')), 500), '')));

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

create or replace function public.admin_update_payment(
  p_registration_id uuid,
  p_payment_status text,
  p_amount_paid_cents integer,
  p_refunded_cents integer
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_payment_status not in ('unpaid', 'paid', 'refund_cancelled') or p_amount_paid_cents < 0 or p_refunded_cents < 0 or p_refunded_cents > p_amount_paid_cents then
    raise exception using errcode = '22023', message = 'INVALID_PAYMENT_UPDATE';
  end if;
  select to_jsonb(r) into v_before from public.registrations r where r.id = p_registration_id for update;
  if v_before is null then raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND'; end if;
  update public.registrations set payment_status = p_payment_status, amount_paid_cents = p_amount_paid_cents,
    refunded_cents = p_refunded_cents, updated_at = now() where id = p_registration_id;
  select to_jsonb(r) into v_after from public.registrations r where r.id = p_registration_id;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'update_payment', 'registration', p_registration_id::text, v_before, v_after);
end;
$$;

create or replace function public.admin_update_participant_details(
  p_registration_id uuid,
  p_first_name text,
  p_last_name text,
  p_email text,
  p_parish_name text,
  p_age smallint
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant_id uuid;
  v_before jsonb;
  v_after jsonb;
  v_settings public.event_settings%rowtype;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_first_name is null or length(btrim(p_first_name)) not between 1 and 80
    or p_last_name is null or length(btrim(p_last_name)) not between 1 and 100
    or p_email is null or length(btrim(p_email)) not between 3 and 254 or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or p_parish_name is null or length(btrim(p_parish_name)) not between 1 and 160
    or p_age is null or p_age not between 1 and 120 then
    raise exception using errcode = '22023', message = 'INVALID_PARTICIPANT_DETAILS';
  end if;
  select p.id, to_jsonb(p) into v_participant_id, v_before
  from public.participants p join public.registrations r on r.participant_id = p.id
  where r.id = p_registration_id for update of p;
  if not found then raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND'; end if;

  select * into v_settings from public.event_settings where id = true;
  if p_age < 18 and v_settings.minor_document_required
    and not exists(select 1 from public.minor_documents d where d.registration_id = p_registration_id) then
    raise exception using errcode = 'P0001', message = 'MINOR_DOCUMENT_REQUIRED';
  end if;

  update public.participants set first_name = btrim(p_first_name), last_name = btrim(p_last_name),
    email = lower(btrim(p_email)), parish_name = btrim(p_parish_name), age = p_age
  where id = v_participant_id;
  select to_jsonb(p) into v_after from public.participants p where p.id = v_participant_id;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'update_participant_details', 'participant', v_participant_id::text, v_before, v_after);
end;
$$;

create or replace function public.admin_log_export(p_filter_summary jsonb, p_row_count integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_row_count < 0 then raise exception using errcode = '22023', message = 'INVALID_EXPORT_COUNT'; end if;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, after_data)
  values (auth.uid(), 'export_participants_csv', 'participant_export',
    jsonb_build_object('filters', coalesce(p_filter_summary, '{}'::jsonb), 'row_count', p_row_count));
end;
$$;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  with active_groups as (
    select g.id, count(r.id)::integer as member_count
    from public.groups g
    left join public.registrations r on r.group_id = g.id and r.status = 'confirmed'
    group by g.id
  )
  select jsonb_build_object(
    'total_participants', (select count(*) from public.registrations r where r.status = 'confirmed'),
    'individual_registrations', (select count(*) from public.registrations r where r.status = 'confirmed' and r.registration_type = 'individual'),
    'group_registrations', (select count(*) from public.registrations r where r.status = 'confirmed' and r.registration_type = 'group'),
    'full_groups', (select count(*) from active_groups ag cross join public.event_settings s where s.id = true and ag.member_count >= s.group_size_limit),
    'incomplete_groups', (select count(*) from active_groups ag cross join public.event_settings s where s.id = true and ag.member_count > 0 and ag.member_count < s.group_size_limit),
    'minors', (select count(*) from public.registrations r join public.participants p on p.id = r.participant_id where r.status = 'confirmed' and p.age < 18),
    'missing_minor_consents', (select count(*) from public.registrations r join public.participants p on p.id = r.participant_id
      cross join public.event_settings s where s.id = true and s.minor_document_required and r.status = 'confirmed' and p.age < 18
      and not exists(select 1 from public.minor_documents d where d.registration_id = r.id)),
    'expected_revenue_cents', (select coalesce(sum(r.amount_due_cents), 0) from public.registrations r where r.status = 'confirmed'),
    'discount_eligible_participants', (select count(*) from public.registrations r where r.status = 'confirmed' and r.discount_cents > 0),
    'unpaid_participants', (select count(*) from public.registrations r where r.status = 'confirmed' and r.payment_status = 'unpaid'),
    'failed_emails', (select count(*) from public.email_outbox o where o.status = 'failed')
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.admin_list_registrations(
  p_search text default null,
  p_status text default null,
  p_registration_type text default null,
  p_payment_status text default null,
  p_missing_consent boolean default false,
  p_group_id uuid default null,
  p_sort text default 'created_at',
  p_direction text default 'desc',
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  registration_id uuid,
  first_name text,
  last_name text,
  email text,
  parish_name text,
  age smallint,
  registration_type text,
  group_id uuid,
  group_name text,
  amount_due_cents integer,
  amount_paid_cents integer,
  refunded_cents integer,
  payment_status text,
  registration_status text,
  registered_at timestamptz,
  has_minor_document boolean,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_limit not between 1 and 100 or p_offset < 0 or p_offset > 100000
    or (p_search is not null and length(p_search) > 100) then
    raise exception using errcode = '22023', message = 'INVALID_PAGE';
  end if;
  if p_status is not null and p_status not in ('confirmed', 'cancelled') then raise exception using errcode = '22023', message = 'INVALID_STATUS_FILTER'; end if;
  if p_registration_type is not null and p_registration_type not in ('individual', 'group') then raise exception using errcode = '22023', message = 'INVALID_TYPE_FILTER'; end if;
  if p_payment_status is not null and p_payment_status not in ('unpaid', 'paid', 'refund_cancelled') then raise exception using errcode = '22023', message = 'INVALID_PAYMENT_FILTER'; end if;
  if p_sort not in ('created_at', 'name', 'amount_due') or p_direction not in ('asc', 'desc') then raise exception using errcode = '22023', message = 'INVALID_SORT'; end if;

  return query
  select r.id, p.first_name, p.last_name, p.email, p.parish_name, p.age,
    r.registration_type, r.group_id, g.display_name, r.amount_due_cents, r.amount_paid_cents,
    r.refunded_cents, r.payment_status, r.status, r.created_at,
    exists(select 1 from public.minor_documents d where d.registration_id = r.id),
    count(*) over()::bigint
  from public.registrations r
  join public.participants p on p.id = r.participant_id
  left join public.groups g on g.id = r.group_id
  where (p_status is null or r.status = p_status)
    and (p_registration_type is null or r.registration_type = p_registration_type)
    and (p_payment_status is null or r.payment_status = p_payment_status)
    and (p_group_id is null or r.group_id = p_group_id)
    and (not p_missing_consent or (p.age < 18 and not exists(select 1 from public.minor_documents d where d.registration_id = r.id)))
    and (p_search is null or p_search = '' or
      concat_ws(' ', p.first_name, p.last_name, p.email, p.parish_name, g.display_name) ilike '%' || p_search || '%')
  order by
    case when p_sort = 'created_at' and p_direction = 'asc' then r.created_at end asc,
    case when p_sort = 'created_at' and p_direction = 'desc' then r.created_at end desc,
    case when p_sort = 'name' and p_direction = 'asc' then lower(p.last_name || ' ' || p.first_name) end asc,
    case when p_sort = 'name' and p_direction = 'desc' then lower(p.last_name || ' ' || p.first_name) end desc,
    case when p_sort = 'amount_due' and p_direction = 'asc' then r.amount_due_cents end asc,
    case when p_sort = 'amount_due' and p_direction = 'desc' then r.amount_due_cents end desc,
    r.id desc
  limit p_limit offset p_offset;
end;
$$;

create or replace function public.admin_group_overview(p_search text default null)
returns table (
  group_id uuid,
  group_name text,
  active_count integer,
  group_limit integer,
  open_places integer,
  status text,
  discount_eligible boolean,
  people_missing_for_discount integer,
  discount_amount_cents integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_search is not null and length(p_search) > 100 then raise exception using errcode = '22023', message = 'INVALID_SEARCH'; end if;
  return query
  select g.id, g.display_name, counts.member_count, s.group_size_limit::integer,
    greatest(0, s.group_size_limit - counts.member_count),
    case when counts.member_count >= s.group_size_limit then 'full' else 'open' end,
    counts.member_count >= coalesce(active_discount.threshold_at_event, s.discount_threshold),
    greatest(0, coalesce(active_discount.threshold_at_event, s.discount_threshold) - counts.member_count),
    coalesce(active_discount.discount_at_event_cents, s.discount_amount_cents)
  from public.groups g
  cross join public.event_settings s
  cross join lateral (
    select count(*)::integer as member_count from public.registrations r
    where r.group_id = g.id and r.status = 'confirmed'
  ) counts
  left join lateral (
    select e.threshold_at_event, e.discount_at_event_cents from public.group_discount_events e
    where e.group_id = g.id and e.ended_at is null limit 1
  ) active_discount on true
  where s.id = true and (p_search is null or g.display_name ilike '%' || p_search || '%')
  order by g.display_name, g.id;
end;
$$;

create or replace function public.admin_document_path(p_registration_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select d.object_path into v_path from public.minor_documents d where d.registration_id = p_registration_id;
  if v_path is null then raise exception using errcode = 'P0002', message = 'DOCUMENT_NOT_FOUND'; end if;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id)
  values (auth.uid(), 'create_document_download_link', 'minor_document', p_registration_id::text);
  return v_path;
end;
$$;

create or replace function public.admin_retry_email(p_outbox_id uuid, p_confirm_not_accepted boolean default false)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before jsonb;
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select to_jsonb(o) into v_before from public.email_outbox o where id = p_outbox_id for update;
  if v_before is null then raise exception using errcode = 'P0002', message = 'OUTBOX_ITEM_NOT_FOUND'; end if;
  if (coalesce((v_before->>'result_unknown')::boolean, false)
    and (v_before->>'last_attempt_at')::timestamptz < now() - interval '24 hours'
    and p_confirm_not_accepted is distinct from true) then
    raise exception using errcode = 'P0001', message = 'EMAIL_RESULT_REQUIRES_RECONCILIATION';
  end if;
  update public.email_outbox set status = 'pending', attempts = 0, next_attempt_at = now(), locked_at = null,
    lease_token = null, last_error = null, result_unknown = false, updated_at = now()
  where id = p_outbox_id and status = 'failed';
  if not found then raise exception using errcode = 'P0001', message = 'EMAIL_NOT_RETRYABLE'; end if;
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (auth.uid(), 'retry_email', 'email_outbox', p_outbox_id::text, v_before,
    jsonb_build_object('status', 'pending', 'confirmed_not_accepted', p_confirm_not_accepted));
end;
$$;

create or replace function public.claim_email_outbox(p_limit integer default 25)
returns setof public.email_outbox
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if p_limit < 1 or p_limit > 100 then raise exception using errcode = '22023', message = 'INVALID_BATCH_SIZE'; end if;
  return query
  with picked as (
    select o.id from public.email_outbox o
    where ((o.status in ('pending', 'failed') and o.next_attempt_at <= now() and o.attempts < 8)
      or (o.status = 'sending' and o.locked_at < now() - interval '15 minutes'))
    order by o.next_attempt_at, o.queued_at
    for update skip locked
    limit p_limit
  )
  update public.email_outbox o set status = 'sending', attempts = o.attempts + 1,
    locked_at = now(), last_attempt_at = now(), lease_token = gen_random_uuid(), updated_at = now()
  from picked p where o.id = p.id returning o.*;
end;
$$;

create or replace function public.finish_email_outbox(
  p_outbox_id uuid,
  p_lease_token uuid,
  p_succeeded boolean,
  p_resend_id text default null,
  p_error text default null,
  p_result_unknown boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_attempts integer;
  v_current_lease uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select attempts, lease_token into v_attempts, v_current_lease from public.email_outbox
    where id = p_outbox_id and status = 'sending' for update;
  if not found then raise exception using errcode = 'P0002', message = 'OUTBOX_ITEM_NOT_FOUND'; end if;
  if p_lease_token is null or p_lease_token <> v_current_lease then raise exception using errcode = 'P0001', message = 'EMAIL_LEASE_LOST'; end if;
  if p_succeeded then
    update public.email_outbox set status = 'sent', resend_id = p_resend_id, last_error = null,
      result_unknown = false, sent_at = now(), locked_at = null, lease_token = null, updated_at = now()
    where id = p_outbox_id;
  else
    update public.email_outbox set
      status = case when v_attempts >= 8 then 'failed' else 'pending' end,
      last_error = left(coalesce(p_error, 'Unknown provider error'), 1000),
      result_unknown = p_result_unknown, locked_at = null, lease_token = null,
      next_attempt_at = now() + make_interval(secs => least(3600, 30 * power(2, greatest(0, v_attempts - 1))::integer)),
      updated_at = now()
    where id = p_outbox_id;
  end if;
end;
$$;

create or replace function public.grant_event_admin(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_event_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  if not exists(select 1 from auth.users where id = p_user_id) then raise exception using errcode = 'P0002', message = 'AUTH_USER_NOT_FOUND'; end if;
  insert into public.admin_users(user_id, enabled, created_by) values (p_user_id, true, auth.uid())
  on conflict (user_id) do update set enabled = true, created_by = auth.uid();
  insert into public.admin_audit_log(actor_user_id, action, entity_type, entity_id, after_data)
  values (auth.uid(), 'grant_admin', 'admin_user', p_user_id::text, jsonb_build_object('enabled', true));
end;
$$;

-- RLS is enabled everywhere, including server-only tables. Missing policies deny access.
alter table public.admin_users enable row level security;
alter table public.event_settings enable row level security;
alter table public.groups enable row level security;
alter table public.participants enable row level security;
alter table public.registrations enable row level security;
alter table public.registration_requests enable row level security;
alter table public.upload_tickets enable row level security;
alter table public.minor_documents enable row level security;
alter table public.group_discount_events enable row level security;
alter table public.discount_grants enable row level security;
alter table public.email_outbox enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.registration_rate_limits enable row level security;

drop policy if exists admin_users_read on public.admin_users;
create policy admin_users_read on public.admin_users for select to authenticated
  using (user_id = auth.uid() or public.is_event_admin());
drop policy if exists event_settings_admin_read on public.event_settings;
create policy event_settings_admin_read on public.event_settings for select to authenticated using (public.is_event_admin());
drop policy if exists event_settings_admin_update on public.event_settings;
create policy event_settings_admin_update on public.event_settings for update to authenticated using (public.is_event_admin()) with check (public.is_event_admin());

do $$
declare t text;
begin
  foreach t in array array['groups','participants','registrations','minor_documents','group_discount_events','discount_grants','email_outbox','admin_audit_log'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_event_admin())', t || '_admin_read', t);
  end loop;
end $$;

grant execute on function public.public_event_settings() to anon, authenticated;
grant execute on function public.preview_registration_group(text) to service_role;
grant execute on function public.consume_registration_rate_limit(text, integer, integer) to service_role;
grant execute on function public.mark_upload_ticket_verified(text, text, integer, text) to service_role;
grant execute on function public.register_participant(uuid, text, text, text, text, text, smallint, text, boolean, boolean, boolean, text, text, text, integer, text) to service_role;
grant execute on function public.admin_cancel_registration(uuid, text, boolean) to authenticated;
grant execute on function public.admin_update_payment(uuid, text, integer, integer) to authenticated;
grant execute on function public.admin_update_participant_details(uuid, text, text, text, text, smallint) to authenticated;
grant execute on function public.admin_log_export(jsonb, integer) to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_registrations(text, text, text, text, boolean, uuid, text, text, integer, integer) to authenticated;
grant execute on function public.admin_group_overview(text) to authenticated;
grant execute on function public.admin_document_path(uuid) to authenticated;
grant execute on function public.admin_retry_email(uuid, boolean) to authenticated;
grant execute on function public.grant_event_admin(uuid) to authenticated;
grant execute on function public.claim_email_outbox(integer) to service_role;
grant execute on function public.finish_email_outbox(uuid, uuid, boolean, text, text, boolean) to service_role;

revoke all on function public.consume_registration_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.mark_upload_ticket_verified(text, text, integer, text) from public, anon, authenticated;
revoke all on function public.preview_registration_group(text) from public, anon, authenticated;
revoke all on function public.register_participant(uuid, text, text, text, text, text, smallint, text, boolean, boolean, boolean, text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.claim_email_outbox(integer) from public, anon, authenticated;
revoke all on function public.finish_email_outbox(uuid, uuid, boolean, text, text, boolean) from public, anon, authenticated;

-- A private bucket. Uploads are server-only (service_role); authenticated admins can read/delete.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('minor-consents', 'minor-consents', false, 52428800, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('event-assets', 'event-assets', true, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists event_assets_public_read on storage.objects;
create policy event_assets_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'event-assets');
drop policy if exists event_assets_admin_insert on storage.objects;
create policy event_assets_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'event-assets' and public.is_event_admin());
drop policy if exists event_assets_admin_update on storage.objects;
create policy event_assets_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'event-assets' and public.is_event_admin())
  with check (bucket_id = 'event-assets' and public.is_event_admin());
drop policy if exists event_assets_admin_delete on storage.objects;
create policy event_assets_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'event-assets' and public.is_event_admin());

drop policy if exists minor_consents_admin_read on storage.objects;
create policy minor_consents_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'minor-consents' and public.is_event_admin());
drop policy if exists minor_consents_admin_delete on storage.objects;
create policy minor_consents_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'minor-consents' and public.is_event_admin());

comment on table public.registrations is 'A durable registration record. Cancellation is a status change, never a hard delete.';
comment on table public.upload_tickets is 'Short-lived server-issued upload capabilities. Uploaded files are verified before the transactional registration RPC links them.';
comment on table public.email_outbox is 'Transactional outbox. A sent status means provider acceptance, not mailbox delivery.';
comment on table public.discount_grants is 'Immutable first grant record; admin cancellation can choose whether applied prices remain.';
