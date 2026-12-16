begin;
select plan(15);
select set_config('request.jwt.claim.role', 'service_role', true);

select is(
  public.normalize_group_label('  GOŁĘBIE  '),
  public.normalize_group_label('gołębie'),
  'Polish names ignore case and surrounding whitespace'
);
select is(
  public.normalize_group_label('gołębie'),
  public.normalize_group_label('gołębie'),
  'Polish names use Unicode NFC normalization'
);

insert into public.groups(display_name, normalized_name) values ('Gołębie', public.normalize_group_label('Gołębie'));
select throws_ok(
  $$insert into public.groups(display_name, normalized_name) values ('GOŁĘBIE', public.normalize_group_label('GOŁĘBIE'))$$,
  '23505',
  'duplicate key value violates unique constraint "groups_normalized_name_key"',
  'case-only group duplicates are rejected by the database'
);

update public.event_settings set
  event_name = 'Test Gala', starts_at = now() + interval '30 days', venue_name = 'Testowa sala', venue_address = 'Ulica Testowa 1',
  individual_price_cents = 1000, group_size_limit = 10, discount_threshold = 10, discount_amount_cents = 500,
  registrations_open = true, group_enabled = true, minor_document_required = true,
  guardian_consent_text = 'Testowa zgoda', terms_text = 'Testowy regulamin', privacy_text = 'Testowa informacja prywatności'
where id = true;

create temporary table test_registration_ids(kind text primary key, registration_id uuid, idempotency_key uuid);
insert into test_registration_ids values (
  'individual',
  (public.register_participant('11111111-1111-4111-8111-111111111111', 'individual', 'Anna', 'Testowa', 'anna@example.invalid', 'Parafia testowa', 24, null, true, true, false, null, null, null, null, null)->>'registration_id')::uuid,
  '11111111-1111-4111-8111-111111111111'
);
select is((select count(*)::integer from test_registration_ids where kind = 'individual'), 1, 'individual registration is accepted');
update public.event_settings set registrations_open = false where id = true;
select ok(((public.register_participant('11111111-1111-4111-8111-111111111111', 'individual', 'Anna', 'Testowa', 'anna@example.invalid', 'Parafia testowa', 24, null, true, true, false, null, null, null, null, null)->>'replayed')::boolean), 'saved registration retries work after registrations close');
select throws_ok(
  $$select public.register_participant('11111111-1111-4111-8111-111111111111', 'individual', 'Inna', 'Testowa', 'anna@example.invalid', 'Parafia testowa', 24, null, true, true, false, null, null, null, null, null)$$,
  '22023', 'IDEMPOTENCY_KEY_REUSED', 'the same idempotency key cannot be reused for changed participant data'
);
update public.event_settings set registrations_open = true where id = true;

do $$
declare
  i integer;
  v_key uuid;
  v_registration_id uuid;
begin
  for i in 1..10 loop
    v_key := gen_random_uuid();
    v_registration_id := (public.register_participant(v_key, 'group', 'Osoba ' || i, 'Grupowa', 'osoba' || i || '@example.invalid', 'Parafia testowa', 25, case when i = 1 then '  Gołębie  ' when i = 2 then 'gołębie' else 'GOŁĘBIE' end, true, true, false, null, null, null, null, null)->>'registration_id')::uuid;
    insert into test_registration_ids values ('group-' || i, v_registration_id, v_key);
  end loop;
end;
$$;
select is((select count(*)::integer from public.groups where normalized_name = public.normalize_group_label('Gołębie')), 1, 'case and whitespace variants join the same group');
select is((select count(*)::integer from public.registrations r join public.groups g on g.id = r.group_id where g.normalized_name = public.normalize_group_label('Gołębie') and r.status = 'confirmed'), 10, 'the tenth registration fills the group');
select is((select count(*)::integer from public.discount_grants d join public.registrations r on r.id = d.registration_id join public.groups g on g.id = r.group_id where g.normalized_name = public.normalize_group_label('Gołębie')), 10, 'every member receives the discount when the group reaches ten');
select is((select count(*)::integer from public.email_outbox o join public.groups g on g.id = o.group_id where g.normalized_name = public.normalize_group_label('Gołębie') and o.mail_type = 'group_discount'), 10, 'ten discount messages are queued in the entitlement transaction');

select throws_ok(
  $$select public.register_participant('55555555-5555-4555-8555-555555555555', 'group', 'Ola', 'Grupowa', 'ola@example.invalid', 'Parafia testowa', 28, 'Gołębie', true, true, false, null, null, null, null, null)$$,
  'P0001', 'GROUP_FULL', 'the group size limit blocks the next registration'
);
select ok((select not can_join from public.preview_registration_group('Gołębie')), 'full capacity blocks another join');
update public.registrations set status = 'cancelled', cancelled_at = now() where id = (select registration_id from test_registration_ids where kind = 'group-10');
select public.reconcile_group_discount((select g.id from public.groups g where g.normalized_name = public.normalize_group_label('Gołębie')), null);
select is((select count(*)::integer from public.discount_grants d where d.registration_id = (select registration_id from test_registration_ids where kind = 'group-1')), 1, 'discount grant history remains after a registration is cancelled');
select ok((select can_join from public.preview_registration_group('Gołębie')), 'cancelling a registration reopens the group');

select throws_ok(
  $$select public.register_participant('66666666-6666-4666-8666-666666666666', 'individual', 'Maja', 'Niepełnoletnia', 'maja@example.invalid', 'Parafia testowa', 17, null, true, true, false, null, null, null, null, null)$$,
  'P0001', 'MINOR_DOCUMENT_REQUIRED', 'a minor cannot register without required guardian consent'
);

select * from finish();
rollback;
