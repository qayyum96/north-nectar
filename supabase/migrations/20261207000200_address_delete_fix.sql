-- Deleting a customer (auth user) removes their addresses through ON DELETE CASCADE. The
-- "promote the newest address to default" trigger then tried to update rows that the same
-- cascade was deleting, which failed and blocked deleting the user. Cascaded deletes run one
-- trigger level deeper, so the promotion now only happens when the customer deletes an address
-- themselves.
create or replace function public.customer_addresses_after_delete()
returns trigger
language plpgsql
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
