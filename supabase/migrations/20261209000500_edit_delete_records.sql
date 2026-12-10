-- Edit and delete purchases and other sales, delete customers and website messages.
--
-- Purchases and sales change stock, so each edit or delete corrects it in the same transaction and
-- writes a stock movement, the same way recording them does:
--   * Deleting a purchase takes its units off stock again. Refused when they are no longer there
--     (sold, or held by open website orders): STOCK_ALREADY_USED:<sku>:<units that can come off>.
--   * Editing a purchase or a sale only moves the difference, size by size, so changing a price or a
--     date moves no stock at all.
--   * Deleting a sale puts its units back (a voided sale already did).
--   * The movements stay in the ledger with the purchase or sale number as their reference.
-- Records from an import: edits keep the import's link, so Undo import still reverses exactly what
-- is left; a deleted record is unlinked from its import, because its stock is already settled.
-- Owners and managers only.

-- Each size's cost from its latest purchase, leaving out one purchase (being deleted), for profit.
-- Without another purchase, a cost that came from the left-out purchase is cleared; a cost set some
-- other way (stock count, product editor) stays.
create or replace function public.refresh_unit_costs(p_variants text[], p_exclude uuid default null)
returns void language sql security definer set search_path = public as $$
  update public.product_variants v set unit_cost = coalesce((
    select l.unit_cost from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
    where l.variant_id = v.id and p.id is distinct from p_exclude
    order by p.purchase_date desc, p.created_at desc limit 1
  ), case when exists (
    select 1 from public.purchase_lines x
    where x.purchase_id = p_exclude and x.variant_id = v.id and x.unit_cost = v.unit_cost
  ) then null else v.unit_cost end)
  where v.id = any (p_variants)
$$;
revoke all on function public.refresh_unit_costs(text[], uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Purchases
-- ---------------------------------------------------------------------------------------------

-- Returns the bill's storage path (or null), so the admin can remove the file.
create or replace function public.admin_delete_purchase(p_purchase uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.purchases%rowtype;
  l record;
  v_row public.product_variants%rowtype;
  v_variants text[];
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_purchase from public.purchases where id = p_purchase for update;
  if not found then raise exception 'PURCHASE_NOT_FOUND'; end if;

  for l in select variant_id, sum(quantity)::integer as qty, max(unit_cost) as unit_cost
           from public.purchase_lines
           where purchase_id = p_purchase and item_type = 'catalogue' and variant_id is not null
           group by variant_id order by variant_id loop
    select * into v_row from public.product_variants where id = l.variant_id for update;
    if not found then continue; end if;
    if v_row.stock - l.qty < v_row.reserved or v_row.stock - l.qty < 0 then
      raise exception 'STOCK_ALREADY_USED:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0);
    end if;
    update public.product_variants set stock = stock - l.qty where id = l.variant_id;
    insert into public.stock_movements
      (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id, purchase_id)
    values (l.variant_id, 'adjustment', -l.qty, v_row.stock - l.qty, l.unit_cost,
      v_purchase.number, 'Purchase deleted', auth.uid(), p_purchase);
    v_variants := array_append(v_variants, l.variant_id);
  end loop;

  update public.stock_movements set import_id = null
    where purchase_id = p_purchase and import_id is not null;
  if v_variants is not null then perform public.refresh_unit_costs(v_variants, p_purchase); end if;
  delete from public.purchases where id = p_purchase;
  return v_purchase.bill_path;
end $$;

-- p has the same shape as for admin_record_purchase. The number, import and creator stay.
create or replace function public.admin_update_purchase(p_purchase uuid, p jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.purchases%rowtype;
  v_line jsonb;
  v_items integer := 0;
  v_idx integer := 0;
  v_qty numeric;
  v_cost integer;
  v_desc text;
  v_size text;
  v_type text;
  v_variant text;
  d record;
  v_row public.product_variants%rowtype;
  v_variants text[];
  v_delivery integer := greatest(coalesce((p ->> 'delivery_cost')::integer, 0), 0);
  v_paid_by text := nullif(btrim(coalesce(p ->> 'paid_by', '')), '');
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_purchase from public.purchases where id = p_purchase for update;
  if not found then raise exception 'PURCHASE_NOT_FOUND'; end if;
  if jsonb_typeof(p -> 'lines') is distinct from 'array' or jsonb_array_length(p -> 'lines') = 0 then
    raise exception 'NO_LINES';
  end if;
  if v_paid_by is not null and v_paid_by not in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque') then
    raise exception 'BAD_PAYMENT_METHOD';
  end if;

  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_cost := (v_line ->> 'unit_cost')::integer;
    if v_type not in ('catalogue', 'custom') then raise exception 'BAD_ITEM_TYPE'; end if;
    if v_qty is null or v_qty <= 0 then raise exception 'BAD_QUANTITY'; end if;
    if v_cost is null or v_cost < 0 then raise exception 'BAD_UNIT_COST'; end if;
    if v_type = 'catalogue' then
      if v_variant is null then raise exception 'NO_VARIANT'; end if;
      if v_qty <> trunc(v_qty) then raise exception 'WHOLE_UNITS_ONLY'; end if;
    else
      if v_variant is not null then raise exception 'CUSTOM_WITH_VARIANT'; end if;
      if nullif(btrim(coalesce(v_line ->> 'description', '')), '') is null then raise exception 'NO_NAME'; end if;
    end if;
    v_items := v_items + round(v_qty * v_cost)::integer;
  end loop;

  -- The difference in units per size: new lines minus the lines saved now.
  for d in
    with old as (
      select variant_id as id, sum(quantity)::integer as qty from public.purchase_lines
      where purchase_id = p_purchase and item_type = 'catalogue' and variant_id is not null
      group by 1
    ), new as (
      select l ->> 'variant_id' as id, sum((l ->> 'quantity')::numeric)::integer as qty,
             max((l ->> 'unit_cost')::integer) as cost
      from jsonb_array_elements(p -> 'lines') l
      where nullif(l ->> 'variant_id', '') is not null
      group by 1
    )
    select coalesce(n.id, o.id) as id, coalesce(n.qty, 0) - coalesce(o.qty, 0) as delta, n.cost
    from new n full join old o on o.id = n.id
    order by 1
  loop
    select * into v_row from public.product_variants where id = d.id for update;
    if not found then
      if d.delta > 0 then raise exception 'VARIANT_NOT_FOUND:%', d.id; end if;
      continue;
    end if;
    v_variants := array_append(v_variants, d.id);
    if d.delta = 0 then continue; end if;
    if d.delta < 0 and (v_row.stock + d.delta < v_row.reserved or v_row.stock + d.delta < 0) then
      raise exception 'STOCK_ALREADY_USED:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0);
    end if;
    update public.product_variants set stock = stock + d.delta where id = d.id;
    insert into public.stock_movements
      (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id, purchase_id, import_id)
    values (d.id, case when d.delta > 0 then 'purchase' else 'adjustment' end::public.stock_movement_type,
      d.delta, v_row.stock + d.delta, coalesce(d.cost, v_row.unit_cost), v_purchase.number,
      'Purchase edited', auth.uid(), p_purchase, v_purchase.import_id);
  end loop;

  update public.purchases set
    supplier_id = nullif(p ->> 'supplier_id', '')::uuid,
    purchase_date = coalesce(nullif(p ->> 'purchase_date', '')::date, purchase_date),
    reference = nullif(btrim(coalesce(p ->> 'reference', '')), ''),
    items_total = v_items,
    delivery_cost = v_delivery,
    total = v_items + v_delivery,
    amount_paid = least(greatest(coalesce((p ->> 'amount_paid')::integer, 0), 0), v_items + v_delivery),
    paid_by = case when coalesce((p ->> 'amount_paid')::integer, 0) > 0 then v_paid_by end,
    notes = coalesce(p ->> 'notes', ''),
    bill_path = nullif(p ->> 'bill_path', ''),
    bill_name = nullif(p ->> 'bill_name', ''),
    bill_size = nullif(p ->> 'bill_size', '')::integer
  where id = p_purchase;

  delete from public.purchase_lines where purchase_id = p_purchase;
  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_idx := v_idx + 1;
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_cost := (v_line ->> 'unit_cost')::integer;
    v_desc := btrim(coalesce(v_line ->> 'description', ''));
    v_size := nullif(btrim(coalesce(v_line ->> 'size', '')), '');
    if v_type = 'catalogue' then
      select pr.name || ' · ' || v.label, v.label into v_desc, v_size
        from public.product_variants v join public.products pr on pr.id = v.product_id
        where v.id = v_variant;
    end if;
    insert into public.purchase_lines
      (purchase_id, variant_id, item_type, description, size, unit, detail, quantity, unit_cost,
       line_total, add_to_inventory, sort_order)
    values (p_purchase, v_variant, v_type, v_desc, v_size,
      nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), nullif(btrim(coalesce(v_line ->> 'detail', '')), ''),
      v_qty, v_cost, round(v_qty * v_cost)::integer,
      case when v_type = 'catalogue' then true else coalesce((v_line ->> 'add_to_inventory')::boolean, false) end,
      v_idx);
  end loop;

  if v_variants is not null then perform public.refresh_unit_costs(v_variants); end if;
  return v_purchase.number;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Other sales
-- ---------------------------------------------------------------------------------------------

create or replace function public.admin_delete_sale(p_sale uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  l record;
  v_balance integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sale from public.sales where id = p_sale for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;

  -- A voided sale, or one recorded without taking stock, has nothing to put back.
  if v_sale.status = 'completed' and v_sale.stock_applied then
    for l in select variant_id, sum(quantity)::integer as qty, max(unit_cost) as unit_cost,
                    max(unit_price) as unit_price
             from public.sale_lines
             where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
             group by variant_id order by variant_id loop
      update public.product_variants set stock = stock + l.qty where id = l.variant_id
        returning stock into v_balance;
      if found then
        insert into public.stock_movements
          (variant_id, type, quantity, balance_after, unit_cost, unit_price, reference, reason, actor_id)
        values (l.variant_id, 'return', l.qty, v_balance, l.unit_cost, l.unit_price, v_sale.number,
          'Sale deleted', auth.uid());
      end if;
    end loop;
  end if;

  update public.stock_movements set import_id = null where sale_id = p_sale and import_id is not null;
  delete from public.sales where id = p_sale;
end $$;

-- p has the same shape as for admin_record_sale (reduce_stock is ignored: it stays as recorded).
-- Voided sales can't be edited. Lines that keep their size keep the unit cost of when they were sold.
create or replace function public.admin_update_sale(p_sale uuid, p jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  v_line jsonb;
  v_subtotal integer := 0;
  v_idx integer := 0;
  v_qty numeric;
  v_price integer;
  v_type text;
  v_variant text;
  v_cost integer;
  d record;
  v_row public.product_variants%rowtype;
  v_old_costs jsonb;
  v_discount integer := greatest(coalesce((p ->> 'discount')::integer, 0), 0);
  v_delivery integer := greatest(coalesce((p ->> 'delivery_fee')::integer, 0), 0);
  v_paid integer := greatest(coalesce((p ->> 'amount_paid')::integer, 0), 0);
  v_paid_by text := nullif(btrim(coalesce(p ->> 'paid_by', '')), '');
  v_channel text := p ->> 'channel';
  v_labels constant jsonb := '{"store": "Rawalpindi store", "wholesale": "Wholesale", "whatsapp": "WhatsApp or phone", "marketplace": "Marketplace"}';
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sale from public.sales where id = p_sale for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
  if v_sale.status = 'void' then raise exception 'SALE_VOID'; end if;
  if v_channel is null or not (v_labels ? v_channel) then raise exception 'BAD_CHANNEL'; end if;
  if jsonb_typeof(p -> 'lines') is distinct from 'array' or jsonb_array_length(p -> 'lines') = 0 then
    raise exception 'NO_LINES';
  end if;
  if v_paid_by is not null and v_paid_by not in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque') then
    raise exception 'BAD_PAYMENT_METHOD';
  end if;

  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_price := (v_line ->> 'unit_price')::integer;
    if v_type not in ('catalogue', 'custom') then raise exception 'BAD_ITEM_TYPE'; end if;
    if v_qty is null or v_qty <= 0 then raise exception 'BAD_QUANTITY'; end if;
    if v_price is null or v_price < 0 then raise exception 'BAD_PRICE'; end if;
    if v_type = 'catalogue' then
      if v_variant is null then raise exception 'NO_VARIANT'; end if;
      if v_qty <> trunc(v_qty) then raise exception 'WHOLE_UNITS_ONLY'; end if;
    else
      if v_variant is not null then raise exception 'CUSTOM_WITH_VARIANT'; end if;
      if nullif(btrim(coalesce(v_line ->> 'description', '')), '') is null then raise exception 'NO_NAME'; end if;
    end if;
    v_subtotal := v_subtotal + round(v_qty * v_price)::integer;
  end loop;
  if v_discount > v_subtotal then raise exception 'DISCOUNT_TOO_HIGH'; end if;

  select coalesce(jsonb_object_agg(variant_id, unit_cost), '{}') into v_old_costs from (
    select distinct on (variant_id) variant_id, unit_cost from public.sale_lines
    where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
    order by variant_id, sort_order
  ) c;

  -- Units more (or fewer) than the saved lines took, per size.
  for d in
    with old as (
      select variant_id as id, sum(quantity)::integer as qty from public.sale_lines
      where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
      group by 1
    ), new as (
      select l ->> 'variant_id' as id, sum((l ->> 'quantity')::numeric)::integer as qty,
             max((l ->> 'unit_price')::integer) as price
      from jsonb_array_elements(p -> 'lines') l
      where nullif(l ->> 'variant_id', '') is not null
      group by 1
    )
    select coalesce(n.id, o.id) as id, coalesce(n.qty, 0) - coalesce(o.qty, 0) as more,
           coalesce(o.qty, 0) as old_qty, n.price
    from new n full join old o on o.id = n.id
    order by 1
  loop
    select * into v_row from public.product_variants where id = d.id for update;
    if not found then
      if d.more + d.old_qty > 0 then raise exception 'VARIANT_NOT_FOUND:%', d.id; end if;
      continue;
    end if;
    if not v_sale.stock_applied or d.more = 0 then continue; end if;
    if d.more > 0 and v_row.stock - v_row.reserved < d.more then
      raise exception 'NOT_ENOUGH_STOCK:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0) + d.old_qty;
    end if;
    update public.product_variants set stock = stock - d.more where id = d.id;
    insert into public.stock_movements
      (variant_id, type, quantity, balance_after, unit_cost, unit_price, reference, reason, actor_id, sale_id, import_id)
    values (d.id, case when d.more > 0 then 'sale' else 'return' end::public.stock_movement_type,
      -d.more, v_row.stock - d.more, coalesce((v_old_costs ->> d.id)::integer, v_row.unit_cost),
      d.price, v_sale.number, 'Sale edited', auth.uid(), p_sale, v_sale.import_id);
  end loop;

  update public.sales set
    sale_date = coalesce(nullif(p ->> 'sale_date', '')::date, sale_date),
    channel = v_channel,
    customer_name = nullif(btrim(coalesce(p ->> 'customer_name', '')), ''),
    customer_phone = nullif(btrim(coalesce(p ->> 'customer_phone', '')), ''),
    city = nullif(btrim(coalesce(p ->> 'city', '')), ''),
    reference = nullif(btrim(coalesce(p ->> 'reference', '')), ''),
    subtotal = v_subtotal,
    discount = v_discount,
    delivery_fee = v_delivery,
    total = v_subtotal - v_discount + v_delivery,
    amount_paid = least(v_paid, v_subtotal - v_discount + v_delivery),
    paid_by = case when v_paid > 0 then v_paid_by end,
    notes = coalesce(p ->> 'notes', '')
  where id = p_sale;

  delete from public.sale_lines where sale_id = p_sale;
  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_idx := v_idx + 1;
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_price := (v_line ->> 'unit_price')::integer;
    if v_type = 'catalogue' then
      select v.* into v_row from public.product_variants v where v.id = v_variant;
      v_cost := coalesce((v_old_costs ->> v_variant)::integer, v_row.unit_cost);
      insert into public.sale_lines
        (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
      values (p_sale, 'catalogue', v_variant,
        coalesce((select pr.name from public.products pr where pr.id = v_row.product_id) || ' · ' || v_row.label, v_row.label),
        v_row.label, null, v_qty, v_price, round(v_qty * v_price)::integer, v_cost, v_idx);
    else
      insert into public.sale_lines
        (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
      values (p_sale, 'custom', null, btrim(v_line ->> 'description'),
        nullif(btrim(coalesce(v_line ->> 'size', '')), ''),
        nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), v_qty, v_price, round(v_qty * v_price)::integer,
        case when nullif(v_line ->> 'unit_cost', '') is null then null
             else greatest((v_line ->> 'unit_cost')::integer, 0) end,
        v_idx);
    end if;
  end loop;

  return v_sale.number;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Customers: only those without orders (orders keep their customer for reports and history).
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_delete_customer(p_customer uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_orders integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  perform 1 from public.customers where id = p_customer for update;
  if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
  select count(*) into v_orders from public.orders where customer_id = p_customer;
  if v_orders > 0 then raise exception 'CUSTOMER_HAS_ORDERS:%', v_orders; end if;
  delete from public.customers where id = p_customer;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Website messages: owners and managers may delete them (spam, tests).
-- ---------------------------------------------------------------------------------------------
drop policy if exists messages_delete on public.contact_messages;
create policy messages_delete on public.contact_messages for delete to authenticated
  using (public.has_role('{owner,manager}'));

revoke all on function public.admin_delete_purchase(uuid) from public, anon;
revoke all on function public.admin_update_purchase(uuid, jsonb) from public, anon;
revoke all on function public.admin_delete_sale(uuid) from public, anon;
revoke all on function public.admin_update_sale(uuid, jsonb) from public, anon;
revoke all on function public.admin_delete_customer(uuid) from public, anon;
grant execute on function public.admin_delete_purchase(uuid) to authenticated;
grant execute on function public.admin_update_purchase(uuid, jsonb) to authenticated;
grant execute on function public.admin_delete_sale(uuid) to authenticated;
grant execute on function public.admin_update_sale(uuid, jsonb) to authenticated;
grant execute on function public.admin_delete_customer(uuid) to authenticated;
