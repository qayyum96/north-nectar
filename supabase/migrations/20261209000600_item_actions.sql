-- Item by item on sales and purchases: payments, edits and archiving.
--
-- * sale_lines.amount_paid / purchase_lines.amount_paid: how much of a sale's received (or a
--   purchase's paid) money is for that item. The sale's or purchase's amount_paid stays the total
--   received; the items share it out. A payment for one item goes to that item; a payment for the
--   whole record goes to the items still owed, largest first. Money beyond the items (delivery) is
--   kept on the record. Shared out again automatically after every change (triggers below).
-- * archived_at: an archived item stays on the record, greyed, but no longer counts: the totals are
--   worked out again and its stock change is undone (a sale's units go back, a purchase's come off).
--   It can be restored. Every list, report and export leaves archived items out.
-- * The edit functions now keep each item's id, so an edited item keeps its payments.
-- Owners and managers only.

alter table public.sale_lines
  add column if not exists amount_paid integer not null default 0 check (amount_paid >= 0),
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references public.staff (user_id) on delete set null;
alter table public.purchase_lines
  add column if not exists amount_paid integer not null default 0 check (amount_paid >= 0),
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references public.staff (user_id) on delete set null;

-- ---------------------------------------------------------------------------------------------
-- Sharing a record's payments out over its items
-- ---------------------------------------------------------------------------------------------
create or replace function public.allocate_sale_payments(p_sale uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_paid integer;
  v_diff integer;
  v_take integer;
  l record;
begin
  select amount_paid into v_paid from public.sales where id = p_sale;
  if not found then return; end if;
  update public.sale_lines set amount_paid = 0
    where sale_id = p_sale and archived_at is not null and amount_paid <> 0;
  update public.sale_lines set amount_paid = line_total
    where sale_id = p_sale and archived_at is null and amount_paid > line_total;
  select coalesce(sum(amount_paid), 0) - v_paid into v_diff
    from public.sale_lines where sale_id = p_sale and archived_at is null;
  if v_diff > 0 then
    -- More shared out than received: take it back from the last items first.
    for l in select id, amount_paid from public.sale_lines
             where sale_id = p_sale and archived_at is null and amount_paid > 0
             order by sort_order desc loop
      exit when v_diff <= 0;
      v_take := least(v_diff, l.amount_paid);
      update public.sale_lines set amount_paid = amount_paid - v_take where id = l.id;
      v_diff := v_diff - v_take;
    end loop;
  elsif v_diff < 0 then
    v_diff := -v_diff;
    for l in select id, line_total - amount_paid as due from public.sale_lines
             where sale_id = p_sale and archived_at is null and line_total > amount_paid
             order by line_total - amount_paid desc, sort_order loop
      exit when v_diff <= 0;
      v_take := least(v_diff, l.due);
      update public.sale_lines set amount_paid = amount_paid + v_take where id = l.id;
      v_diff := v_diff - v_take;
    end loop;
  end if;
end $$;

create or replace function public.allocate_purchase_payments(p_purchase uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_paid integer;
  v_diff integer;
  v_take integer;
  l record;
begin
  select amount_paid into v_paid from public.purchases where id = p_purchase;
  if not found then return; end if;
  update public.purchase_lines set amount_paid = 0
    where purchase_id = p_purchase and archived_at is not null and amount_paid <> 0;
  update public.purchase_lines set amount_paid = line_total
    where purchase_id = p_purchase and archived_at is null and amount_paid > line_total;
  select coalesce(sum(amount_paid), 0) - v_paid into v_diff
    from public.purchase_lines where purchase_id = p_purchase and archived_at is null;
  if v_diff > 0 then
    for l in select id, amount_paid from public.purchase_lines
             where purchase_id = p_purchase and archived_at is null and amount_paid > 0
             order by sort_order desc loop
      exit when v_diff <= 0;
      v_take := least(v_diff, l.amount_paid);
      update public.purchase_lines set amount_paid = amount_paid - v_take where id = l.id;
      v_diff := v_diff - v_take;
    end loop;
  elsif v_diff < 0 then
    v_diff := -v_diff;
    for l in select id, line_total - amount_paid as due from public.purchase_lines
             where purchase_id = p_purchase and archived_at is null and line_total > amount_paid
             order by line_total - amount_paid desc, sort_order loop
      exit when v_diff <= 0;
      v_take := least(v_diff, l.due);
      update public.purchase_lines set amount_paid = amount_paid + v_take where id = l.id;
      v_diff := v_diff - v_take;
    end loop;
  end if;
end $$;
revoke all on function public.allocate_sale_payments(uuid) from public, anon, authenticated;
revoke all on function public.allocate_purchase_payments(uuid) from public, anon, authenticated;

-- Runs after any change to an amount, an item's total or whether it is archived, so the items always
-- add up to what was received. The functions above only change lines.amount_paid, which doesn't
-- fire these triggers again.
create or replace function public.sale_lines_allocate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.allocate_sale_payments(coalesce(new.sale_id, old.sale_id));
  return null;
end $$;
create or replace function public.sales_allocate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.allocate_sale_payments(new.id);
  return null;
end $$;
create or replace function public.purchase_lines_allocate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.allocate_purchase_payments(coalesce(new.purchase_id, old.purchase_id));
  return null;
end $$;
create or replace function public.purchases_allocate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.allocate_purchase_payments(new.id);
  return null;
end $$;
revoke all on function public.sale_lines_allocate() from public, anon, authenticated;
revoke all on function public.sales_allocate() from public, anon, authenticated;
revoke all on function public.purchase_lines_allocate() from public, anon, authenticated;
revoke all on function public.purchases_allocate() from public, anon, authenticated;

drop trigger if exists sale_lines_allocate on public.sale_lines;
create trigger sale_lines_allocate
  after insert or delete or update of line_total, archived_at on public.sale_lines
  for each row execute function public.sale_lines_allocate();
drop trigger if exists sales_allocate on public.sales;
create trigger sales_allocate after update of amount_paid, total on public.sales
  for each row execute function public.sales_allocate();
drop trigger if exists purchase_lines_allocate on public.purchase_lines;
create trigger purchase_lines_allocate
  after insert or delete or update of line_total, archived_at on public.purchase_lines
  for each row execute function public.purchase_lines_allocate();
drop trigger if exists purchases_allocate on public.purchases;
create trigger purchases_allocate after update of amount_paid, total on public.purchases
  for each row execute function public.purchases_allocate();

-- Payments recorded so far, shared out once.
do $$
declare r record;
begin
  for r in select id from public.sales where amount_paid > 0 loop
    perform public.allocate_sale_payments(r.id);
  end loop;
  for r in select id from public.purchases where amount_paid > 0 loop
    perform public.allocate_purchase_payments(r.id);
  end loop;
end $$;

-- Totals from the items that still count. Refused when the discount or what was already received
-- would be more than the new total.
create or replace function public.sale_recalc(p_sale uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  v_sub integer;
begin
  select * into v_sale from public.sales where id = p_sale;
  select coalesce(sum(line_total), 0) into v_sub from public.sale_lines
    where sale_id = p_sale and archived_at is null;
  if v_sale.discount > v_sub then raise exception 'DISCOUNT_TOO_HIGH'; end if;
  if v_sale.amount_paid > v_sub - v_sale.discount + v_sale.delivery_fee then
    raise exception 'PAID_MORE_THAN_TOTAL:%', v_sale.amount_paid;
  end if;
  update public.sales set subtotal = v_sub, total = v_sub - discount + delivery_fee where id = p_sale;
end $$;

create or replace function public.purchase_recalc(p_purchase uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_p public.purchases%rowtype;
  v_items integer;
begin
  select * into v_p from public.purchases where id = p_purchase;
  select coalesce(sum(line_total), 0) into v_items from public.purchase_lines
    where purchase_id = p_purchase and archived_at is null;
  if v_p.amount_paid > v_items + v_p.delivery_cost then
    raise exception 'PAID_MORE_THAN_TOTAL:%', v_p.amount_paid;
  end if;
  update public.purchases set items_total = v_items, total = v_items + delivery_cost
    where id = p_purchase;
end $$;
revoke all on function public.sale_recalc(uuid) from public, anon, authenticated;
revoke all on function public.purchase_recalc(uuid) from public, anon, authenticated;

-- Archived purchase items don't set a size's cost.
create or replace function public.refresh_unit_costs(p_variants text[], p_exclude uuid default null)
returns void language sql security definer set search_path = public as $$
  update public.product_variants v set unit_cost = coalesce((
    select l.unit_cost from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
    where l.variant_id = v.id and p.id is distinct from p_exclude and l.archived_at is null
    order by p.purchase_date desc, p.created_at desc limit 1
  ), case when exists (
    select 1 from public.purchase_lines x
    where (x.purchase_id = p_exclude or x.archived_at is not null)
      and x.variant_id = v.id and x.unit_cost = v.unit_cost
  ) then null else v.unit_cost end)
  where v.id = any (p_variants)
$$;
revoke all on function public.refresh_unit_costs(text[], uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Payment for one item
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_record_sale_line_payment(p_line uuid, p_amount integer, p_paid_by text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_line public.sale_lines%rowtype;
  v_sale public.sales%rowtype;
  v_amount integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'BAD_AMOUNT'; end if;
  if nullif(p_paid_by, '') is not null and p_paid_by not in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque') then
    raise exception 'BAD_PAYMENT_METHOD';
  end if;
  select * into v_line from public.sale_lines where id = p_line;
  if not found then raise exception 'LINE_NOT_FOUND'; end if;
  select * into v_sale from public.sales where id = v_line.sale_id for update;
  select * into v_line from public.sale_lines where id = p_line for update;
  if v_sale.status = 'void' then raise exception 'SALE_VOID'; end if;
  if v_line.archived_at is not null then raise exception 'LINE_ARCHIVED'; end if;
  v_amount := least(p_amount, v_line.line_total - v_line.amount_paid, v_sale.total - v_sale.amount_paid);
  if v_amount <= 0 then raise exception 'NOTHING_DUE'; end if;
  update public.sale_lines set amount_paid = amount_paid + v_amount where id = p_line;
  update public.sales set amount_paid = amount_paid + v_amount,
    paid_by = coalesce(nullif(p_paid_by, ''), paid_by) where id = v_sale.id;
  return v_amount;
end $$;

create or replace function public.admin_record_purchase_line_payment(p_line uuid, p_amount integer, p_paid_by text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_line public.purchase_lines%rowtype;
  v_p public.purchases%rowtype;
  v_amount integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'BAD_AMOUNT'; end if;
  if nullif(p_paid_by, '') is not null and p_paid_by not in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque') then
    raise exception 'BAD_PAYMENT_METHOD';
  end if;
  select * into v_line from public.purchase_lines where id = p_line;
  if not found then raise exception 'LINE_NOT_FOUND'; end if;
  select * into v_p from public.purchases where id = v_line.purchase_id for update;
  select * into v_line from public.purchase_lines where id = p_line for update;
  if v_line.archived_at is not null then raise exception 'LINE_ARCHIVED'; end if;
  v_amount := least(p_amount, v_line.line_total - v_line.amount_paid, v_p.total - v_p.amount_paid);
  if v_amount <= 0 then raise exception 'NOTHING_DUE'; end if;
  update public.purchase_lines set amount_paid = amount_paid + v_amount where id = p_line;
  update public.purchases set amount_paid = amount_paid + v_amount,
    paid_by = coalesce(nullif(p_paid_by, ''), paid_by) where id = v_p.id;
  return v_amount;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Archive or restore one item
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_archive_sale_line(p_line uuid, p_archive boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_line public.sale_lines%rowtype;
  v_sale public.sales%rowtype;
  v_row public.product_variants%rowtype;
  v_qty integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_line from public.sale_lines where id = p_line;
  if not found then raise exception 'LINE_NOT_FOUND'; end if;
  select * into v_sale from public.sales where id = v_line.sale_id for update;
  select * into v_line from public.sale_lines where id = p_line for update;
  if v_sale.status = 'void' then raise exception 'SALE_VOID'; end if;
  if p_archive = (v_line.archived_at is not null) then return; end if;
  if p_archive and (select count(*) from public.sale_lines
                    where sale_id = v_sale.id and archived_at is null) <= 1 then
    raise exception 'LAST_ITEM';
  end if;

  v_qty := v_line.quantity::integer;
  if v_sale.stock_applied and v_line.item_type = 'catalogue' and v_line.variant_id is not null then
    select * into v_row from public.product_variants where id = v_line.variant_id for update;
    if found then
      if not p_archive and v_row.stock - v_row.reserved < v_qty then
        raise exception 'NOT_ENOUGH_STOCK:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0);
      end if;
      update public.product_variants
        set stock = stock + case when p_archive then v_qty else -v_qty end where id = v_row.id;
      insert into public.stock_movements
        (variant_id, type, quantity, balance_after, unit_cost, unit_price, reference, reason, actor_id, sale_id, import_id)
      values (v_row.id, case when p_archive then 'return' else 'sale' end::public.stock_movement_type,
        case when p_archive then v_qty else -v_qty end,
        v_row.stock + case when p_archive then v_qty else -v_qty end,
        v_line.unit_cost, v_line.unit_price, v_sale.number,
        case when p_archive then 'Item archived' else 'Item restored' end,
        auth.uid(), v_sale.id, v_sale.import_id);
    end if;
  end if;

  update public.sale_lines set
    archived_at = case when p_archive then now() end,
    archived_by = case when p_archive then auth.uid() end
  where id = p_line;
  perform public.sale_recalc(v_sale.id);
end $$;

create or replace function public.admin_archive_purchase_line(p_line uuid, p_archive boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_line public.purchase_lines%rowtype;
  v_p public.purchases%rowtype;
  v_row public.product_variants%rowtype;
  v_qty integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_line from public.purchase_lines where id = p_line;
  if not found then raise exception 'LINE_NOT_FOUND'; end if;
  select * into v_p from public.purchases where id = v_line.purchase_id for update;
  select * into v_line from public.purchase_lines where id = p_line for update;
  if p_archive = (v_line.archived_at is not null) then return; end if;
  if p_archive and (select count(*) from public.purchase_lines
                    where purchase_id = v_p.id and archived_at is null) <= 1 then
    raise exception 'LAST_ITEM';
  end if;

  v_qty := v_line.quantity::integer;
  if v_line.item_type = 'catalogue' and v_line.variant_id is not null then
    select * into v_row from public.product_variants where id = v_line.variant_id for update;
    if found then
      if p_archive and (v_row.stock - v_qty < v_row.reserved or v_row.stock - v_qty < 0) then
        raise exception 'STOCK_ALREADY_USED:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0);
      end if;
      update public.product_variants
        set stock = stock + case when p_archive then -v_qty else v_qty end where id = v_row.id;
      insert into public.stock_movements
        (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id, purchase_id, import_id)
      values (v_row.id, case when p_archive then 'adjustment' else 'purchase' end::public.stock_movement_type,
        case when p_archive then -v_qty else v_qty end,
        v_row.stock + case when p_archive then -v_qty else v_qty end,
        v_line.unit_cost, v_p.number,
        case when p_archive then 'Item archived' else 'Item restored' end,
        auth.uid(), v_p.id, v_p.import_id);
    end if;
  end if;

  update public.purchase_lines set
    archived_at = case when p_archive then now() end,
    archived_by = case when p_archive then auth.uid() end
  where id = p_line;
  perform public.purchase_recalc(v_p.id);
  if v_line.variant_id is not null then perform public.refresh_unit_costs(array[v_line.variant_id]); end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Void and delete: archived items already had their stock change undone.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_void_sale(p_sale uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  l record;
  v_balance integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sale from public.sales where id = p_sale for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
  if v_sale.status = 'void' then return; end if;
  for l in select variant_id, sum(quantity)::integer as qty, max(unit_cost) as unit_cost,
                  max(unit_price) as unit_price
           from public.sale_lines
           where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
             and archived_at is null and v_sale.stock_applied
           group by variant_id order by variant_id loop
    update public.product_variants set stock = stock + l.qty where id = l.variant_id
      returning stock into v_balance;
    if found then
      insert into public.stock_movements
        (variant_id, type, quantity, balance_after, unit_cost, unit_price, reference, reason, note, actor_id, sale_id)
      values (l.variant_id, 'return', l.qty, v_balance, l.unit_cost, l.unit_price, v_sale.number, 'Sale voided',
        nullif(btrim(coalesce(p_reason, '')), ''), auth.uid(), p_sale);
    end if;
  end loop;
  update public.sales set status = 'void', voided_at = now(),
    void_reason = nullif(btrim(coalesce(p_reason, '')), '') where id = p_sale;
end $$;

create or replace function public.admin_delete_sale(p_sale uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  l record;
  v_balance integer;
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sale from public.sales where id = p_sale for update;
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
  if v_sale.status = 'completed' and v_sale.stock_applied then
    for l in select variant_id, sum(quantity)::integer as qty, max(unit_cost) as unit_cost,
                    max(unit_price) as unit_price
             from public.sale_lines
             where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
               and archived_at is null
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

create or replace function public.admin_delete_purchase(p_purchase uuid)
returns text language plpgsql security definer set search_path = public as $$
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
             and archived_at is null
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
  select array_agg(distinct variant_id) into v_variants from public.purchase_lines
    where purchase_id = p_purchase and variant_id is not null;
  update public.stock_movements set import_id = null
    where purchase_id = p_purchase and import_id is not null;
  if v_variants is not null then perform public.refresh_unit_costs(v_variants, p_purchase); end if;
  delete from public.purchases where id = p_purchase;
  return v_purchase.bill_path;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Edit a whole purchase or sale. Lines with an "id" are the items already saved (they keep their
-- payments); lines without one are new; saved items left out are removed. Archived items are never
-- in the form and stay as they are.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_update_purchase(p_purchase uuid, p jsonb)
returns text language plpgsql security definer set search_path = public as $$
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
  v_id uuid;
  v_keep uuid[] := '{}';
  d record;
  v_row public.product_variants%rowtype;
  v_variants text[];
  v_delivery integer := greatest(coalesce((p ->> 'delivery_cost')::integer, 0), 0);
  v_paid_by text := nullif(btrim(coalesce(p ->> 'paid_by', '')), '');
  v_archived integer;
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
    v_id := nullif(v_line ->> 'id', '')::uuid;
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
    if v_id is not null and not exists (
      select 1 from public.purchase_lines where id = v_id and purchase_id = p_purchase and archived_at is null
    ) then
      raise exception 'LINE_NOT_FOUND';
    end if;
    v_items := v_items + round(v_qty * v_cost)::integer;
  end loop;

  for d in
    with old as (
      select variant_id as id, sum(quantity)::integer as qty from public.purchase_lines
      where purchase_id = p_purchase and item_type = 'catalogue' and variant_id is not null
        and archived_at is null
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

  select coalesce(sum(line_total), 0) into v_archived from public.purchase_lines
    where purchase_id = p_purchase and archived_at is not null;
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

  select coalesce(array_agg(nullif(l ->> 'id', '')::uuid), '{}') into v_keep
    from jsonb_array_elements(p -> 'lines') l where nullif(l ->> 'id', '') is not null;
  delete from public.purchase_lines
    where purchase_id = p_purchase and archived_at is null and not (id = any (v_keep));
  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_idx := v_idx + 1;
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_cost := (v_line ->> 'unit_cost')::integer;
    v_desc := btrim(coalesce(v_line ->> 'description', ''));
    v_size := nullif(btrim(coalesce(v_line ->> 'size', '')), '');
    v_id := nullif(v_line ->> 'id', '')::uuid;
    if v_type = 'catalogue' then
      select pr.name || ' · ' || v.label, v.label into v_desc, v_size
        from public.product_variants v join public.products pr on pr.id = v.product_id
        where v.id = v_variant;
    end if;
    if v_id is not null then
      update public.purchase_lines set variant_id = v_variant, item_type = v_type, description = v_desc,
        size = v_size, unit = nullif(btrim(coalesce(v_line ->> 'unit', '')), ''),
        detail = nullif(btrim(coalesce(v_line ->> 'detail', '')), ''), quantity = v_qty, unit_cost = v_cost,
        line_total = round(v_qty * v_cost)::integer,
        add_to_inventory = case when v_type = 'catalogue' then true else coalesce((v_line ->> 'add_to_inventory')::boolean, false) end,
        sort_order = v_idx
      where id = v_id;
    else
      insert into public.purchase_lines
        (purchase_id, variant_id, item_type, description, size, unit, detail, quantity, unit_cost,
         line_total, add_to_inventory, sort_order)
      values (p_purchase, v_variant, v_type, v_desc, v_size,
        nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), nullif(btrim(coalesce(v_line ->> 'detail', '')), ''),
        v_qty, v_cost, round(v_qty * v_cost)::integer,
        case when v_type = 'catalogue' then true else coalesce((v_line ->> 'add_to_inventory')::boolean, false) end,
        v_idx);
    end if;
  end loop;
  -- Archived items go after the ones that count.
  update public.purchase_lines set sort_order = sort_order + 1000
    where purchase_id = p_purchase and archived_at is not null and sort_order < 1000;
  perform public.allocate_purchase_payments(p_purchase);

  if v_variants is not null then perform public.refresh_unit_costs(v_variants); end if;
  return v_purchase.number;
end $$;

create or replace function public.admin_update_sale(p_sale uuid, p jsonb)
returns text language plpgsql security definer set search_path = public as $$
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
  v_id uuid;
  v_keep uuid[] := '{}';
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
    v_id := nullif(v_line ->> 'id', '')::uuid;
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
    if v_id is not null and not exists (
      select 1 from public.sale_lines where id = v_id and sale_id = p_sale and archived_at is null
    ) then
      raise exception 'LINE_NOT_FOUND';
    end if;
    v_subtotal := v_subtotal + round(v_qty * v_price)::integer;
  end loop;
  if v_discount > v_subtotal then raise exception 'DISCOUNT_TOO_HIGH'; end if;

  select coalesce(jsonb_object_agg(variant_id, unit_cost), '{}') into v_old_costs from (
    select distinct on (variant_id) variant_id, unit_cost from public.sale_lines
    where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
    order by variant_id, sort_order
  ) c;

  for d in
    with old as (
      select variant_id as id, sum(quantity)::integer as qty from public.sale_lines
      where sale_id = p_sale and item_type = 'catalogue' and variant_id is not null
        and archived_at is null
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

  select coalesce(array_agg(nullif(l ->> 'id', '')::uuid), '{}') into v_keep
    from jsonb_array_elements(p -> 'lines') l where nullif(l ->> 'id', '') is not null;
  delete from public.sale_lines
    where sale_id = p_sale and archived_at is null and not (id = any (v_keep));
  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_idx := v_idx + 1;
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_price := (v_line ->> 'unit_price')::integer;
    v_id := nullif(v_line ->> 'id', '')::uuid;
    if v_type = 'catalogue' then
      select v.* into v_row from public.product_variants v where v.id = v_variant;
      v_cost := coalesce((v_old_costs ->> v_variant)::integer, v_row.unit_cost);
      if v_id is not null then
        update public.sale_lines set item_type = 'catalogue', variant_id = v_variant,
          description = coalesce((select pr.name from public.products pr where pr.id = v_row.product_id) || ' · ' || v_row.label, v_row.label),
          size = v_row.label, unit = null, quantity = v_qty, unit_price = v_price,
          line_total = round(v_qty * v_price)::integer, unit_cost = v_cost, sort_order = v_idx
        where id = v_id;
      else
        insert into public.sale_lines
          (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
        values (p_sale, 'catalogue', v_variant,
          coalesce((select pr.name from public.products pr where pr.id = v_row.product_id) || ' · ' || v_row.label, v_row.label),
          v_row.label, null, v_qty, v_price, round(v_qty * v_price)::integer, v_cost, v_idx);
      end if;
    else
      v_cost := case when nullif(v_line ->> 'unit_cost', '') is null then null
                     else greatest((v_line ->> 'unit_cost')::integer, 0) end;
      if v_id is not null then
        update public.sale_lines set item_type = 'custom', variant_id = null,
          description = btrim(v_line ->> 'description'),
          size = nullif(btrim(coalesce(v_line ->> 'size', '')), ''),
          unit = nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), quantity = v_qty, unit_price = v_price,
          line_total = round(v_qty * v_price)::integer, unit_cost = v_cost, sort_order = v_idx
        where id = v_id;
      else
        insert into public.sale_lines
          (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
        values (p_sale, 'custom', null, btrim(v_line ->> 'description'),
          nullif(btrim(coalesce(v_line ->> 'size', '')), ''),
          nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), v_qty, v_price, round(v_qty * v_price)::integer,
          v_cost, v_idx);
      end if;
    end if;
  end loop;
  update public.sale_lines set sort_order = sort_order + 1000
    where sale_id = p_sale and archived_at is not null and sort_order < 1000;
  perform public.allocate_sale_payments(p_sale);

  return v_sale.number;
end $$;

revoke all on function public.admin_record_sale_line_payment(uuid, integer, text) from public, anon;
revoke all on function public.admin_record_purchase_line_payment(uuid, integer, text) from public, anon;
revoke all on function public.admin_archive_sale_line(uuid, boolean) from public, anon;
revoke all on function public.admin_archive_purchase_line(uuid, boolean) from public, anon;
grant execute on function public.admin_record_sale_line_payment(uuid, integer, text) to authenticated;
grant execute on function public.admin_record_purchase_line_payment(uuid, integer, text) to authenticated;
grant execute on function public.admin_archive_sale_line(uuid, boolean) to authenticated;
grant execute on function public.admin_archive_purchase_line(uuid, boolean) to authenticated;
