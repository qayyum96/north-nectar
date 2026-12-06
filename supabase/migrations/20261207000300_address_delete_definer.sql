-- Deleting a customer through Supabase Auth runs the address cascade as the auth service's
-- database role (supabase_auth_admin), which has no rights on customer_addresses, so the
-- "promote the newest address to default" trigger failed and the user couldn't be deleted.
-- The trigger now runs with the table owner's rights. It only ever touches the addresses of the
-- customer whose address was just deleted.
create or replace function public.customer_addresses_after_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_default and pg_trigger_depth() = 1 then
    update public.customer_addresses
    set is_default = true
    where id = (
      select id from public.customer_addresses
      where user_id = old.user_id
      order by created_at desc
      limit 1
    );
  end if;
  return old;
end
$$;

revoke all on function public.customer_addresses_after_delete() from public, anon, authenticated;
