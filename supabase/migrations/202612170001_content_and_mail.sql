create table if not exists public.site_customization (
  id boolean primary key default true check (id),
  config jsonb not null default '{}'::jsonb
);
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('minor-consents', 'minor-consents', false, 52428800, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;
grant select, insert, update, delete on public.upload_tickets to service_role;
insert into public.site_customization(id) values (true) on conflict do nothing;
alter table public.site_customization enable row level security;
revoke all on public.site_customization from anon, authenticated;
grant select, update on public.site_customization to service_role;

create or replace function public.public_site_customization()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select config->'site' from public.site_customization where id), '{}'::jsonb);
$$;
revoke all on function public.public_site_customization() from public;
grant execute on function public.public_site_customization() to anon, authenticated, service_role;

create or replace function public.check_registration_age_range()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare cfg jsonb; lo integer; hi integer;
begin
  select config into cfg from public.site_customization where id;
  lo := coalesce((cfg->>'minAge')::integer, 1);
  hi := coalesce((cfg->>'maxAge')::integer, 120);
  if new.age < lo or new.age > hi then
    raise exception using errcode = '22023', message = 'INVALID_AGE_RANGE';
  end if;
  return new;
end $$;
drop trigger if exists participant_age_range on public.participants;
create trigger participant_age_range before insert on public.participants
for each row execute function public.check_registration_age_range();

create or replace function public.configure_registration_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare cfg jsonb;
begin
  if new.mail_type = 'registration_confirmation' then
    select config into cfg from public.site_customization where id;
    if coalesce((cfg->>'autoEmail')::boolean, true) = false then
      new.status := 'cancelled';
    end if;
    if cfg ? 'confirmation' then
      new.template_data := new.template_data || jsonb_build_object('custom', cfg->'confirmation');
    end if;
  end if;
  if new.mail_type = 'group_discount' then
    select config into cfg from public.site_customization where id;
    if cfg ? 'discount' then
      new.template_data := new.template_data || jsonb_build_object('custom', cfg->'discount');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists configure_registration_email on public.email_outbox;
create trigger configure_registration_email before insert on public.email_outbox
for each row execute function public.configure_registration_email();
grant select, insert, update, delete on public.email_outbox to service_role;
grant select on public.event_settings, public.admin_users to service_role;
grant select on public.admin_users, public.event_settings, public.registrations,
  public.participants, public.groups, public.minor_documents to authenticated;
