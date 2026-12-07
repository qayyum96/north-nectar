-- Live notifications in the admin: the open page is told when an order or a contact message is
-- added or changed (Supabase Realtime). Row level security still applies to every listener: only
-- staff can read these two tables, so nobody else receives anything.
do $$
declare
  t text;
begin
  foreach t in array array['orders', 'contact_messages'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
