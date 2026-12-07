-- Live notifications over a private, staff-only channel.
--
-- 20261209000100 published orders and contact_messages to Realtime. Row level security kept the
-- rows themselves private, but a visitor without access still got an empty event for each change,
-- so anyone could count orders as they came in. Both tables leave the publication, and a trigger
-- sends a bare "changed" signal (no data) to the private channel "admin-live" instead. Only staff
-- can join it; the page then asks the admin server for the current figures.

do $$
declare
  t text;
begin
  foreach t in array array['orders', 'contact_messages'] loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.notify_admin_live()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A signal that can't be sent must never stop an order or a message from being saved.
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'admin-live', true);
  exception when others then
    raise warning 'admin-live signal failed: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_admin_live() from public, anon, authenticated;

drop trigger if exists orders_admin_live on public.orders;
create trigger orders_admin_live
  after insert or update or delete on public.orders
  for each statement execute function public.notify_admin_live();

drop trigger if exists contact_messages_admin_live on public.contact_messages;
create trigger contact_messages_admin_live
  after insert or update or delete on public.contact_messages
  for each statement execute function public.notify_admin_live();

-- Who may listen. There is no insert policy, so nobody can send to the channel from a browser.
drop policy if exists admin_live_staff_listen on realtime.messages;
create policy admin_live_staff_listen on realtime.messages for select to authenticated
  using (
    (select realtime.topic()) = 'admin-live'
    and realtime.messages.extension = 'broadcast'
    and (select public.is_staff())
  );
