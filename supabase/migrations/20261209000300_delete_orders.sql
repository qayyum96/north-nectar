-- Delete orders for good (test orders, duplicates, spam). Owners only. Real orders that don't go
-- ahead should be cancelled instead, which keeps the record.
--
-- Stock follows the order's status, read under a lock:
--   pending, confirmed   the units it was holding are released
--   shipped, delivered   the units have left stock; p_restock puts them back (with a movement)
--   cancelled, returned  nothing to do, that was settled at the time
-- Lines and timeline go with the order; a linked contact message stays. Earlier stock movements stay
-- too, so each size's stock history still adds up.
create or replace function public.admin_delete_orders(p_orders uuid[], p_restock boolean default false)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  o record;
  l record;
  v_balance integer;
  v_count integer := 0;
begin
  if not public.has_role('{owner}') then raise exception 'NOT_ALLOWED'; end if;

  for o in select id, number, fulfilment_status from public.orders
           where id = any (p_orders) order by id for update loop
    for l in select variant_id, sum(quantity)::integer as qty, max(unit_cost) as unit_cost
             from public.order_lines
             where order_id = o.id and variant_id is not null
             group by variant_id order by variant_id loop
      if o.fulfilment_status in ('pending', 'confirmed') then
        update public.product_variants set reserved = greatest(reserved - l.qty, 0)
          where id = l.variant_id;
      elsif o.fulfilment_status in ('shipped', 'delivered') and coalesce(p_restock, false) then
        update public.product_variants set stock = stock + l.qty
          where id = l.variant_id returning stock into v_balance;
        if found then
          insert into public.stock_movements
            (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id)
          values (l.variant_id, 'return', l.qty, v_balance, l.unit_cost, '#' || o.number,
            'Order deleted', auth.uid());
        end if;
      end if;
    end loop;
    delete from public.orders where id = o.id;
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then raise exception 'ORDER_NOT_FOUND'; end if;
  return v_count;
end $$;
revoke all on function public.admin_delete_orders(uuid[], boolean) from public, anon;
grant execute on function public.admin_delete_orders(uuid[], boolean) to authenticated;
