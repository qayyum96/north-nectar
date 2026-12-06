-- Custom purchase items, and payment status kept apart from the payment method.
--
-- * purchase_lines.item_type: 'catalogue' (a size from the catalogue: adds to stock, as before) or
--   'custom' (anything else: e.g. honey bought for a trial, packaging, cargo; never touches stock and
--   never creates a product). Custom lines carry their own name, size or packaging and unit.
-- * purchase_lines.add_to_inventory: a custom line bought as goods to keep (inventory) rather than
--   an expense (cargo, delivery, packaging). Catalogue lines are always inventory.
-- * Quantities may have decimals for custom items (2.5 kg); catalogue sizes stay whole units.
-- * purchases.payment_status (paid | partly_paid | unpaid) and purchases.outstanding are worked out
--   from the amounts, so they can never disagree with them. purchases.paid_by is the method only.
--
-- Existing rows keep their meaning: lines with a size are catalogue lines, lines without one were
-- "Other item (packaging, labels…)" and become custom expense lines.

alter table public.purchase_lines
  add column if not exists item_type text not null default 'catalogue',
  add column if not exists size text,
  add column if not exists unit text,
  add column if not exists add_to_inventory boolean not null default true;

update public.purchase_lines set item_type = 'custom', add_to_inventory = false
  -- Catalogue lines are saved as "Product · size"; a size deleted later leaves variant_id empty.
  where variant_id is null and item_type = 'catalogue' and position(' · ' in description) = 0;
update public.purchase_lines l set size = v.label
  from public.product_variants v where v.id = l.variant_id and l.size is null;

alter table public.purchase_lines alter column quantity type numeric(14, 3);

alter table public.purchase_lines
  add constraint purchase_lines_item_type check (item_type in ('catalogue', 'custom')),
  add constraint purchase_lines_custom_no_variant check (item_type = 'catalogue' or variant_id is null),
  add constraint purchase_lines_catalogue_whole check (item_type = 'custom' or quantity = trunc(quantity)),
  add constraint purchase_lines_catalogue_inventory check (item_type = 'custom' or add_to_inventory);
create index if not exists purchase_lines_item_type_idx on public.purchase_lines (item_type);

alter table public.purchases
  add column if not exists payment_status text generated always as (
    case when amount_paid >= total then 'paid' when amount_paid > 0 then 'partly_paid' else 'unpaid' end
  ) stored,
  add column if not exists outstanding integer generated always as (greatest(total - amount_paid, 0)) stored;

-- The method only: "Paid" is a status, not a method.
update public.purchases set paid_by = null where paid_by is not null
  and paid_by not in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque');
alter table public.purchases add constraint purchases_payment_method
  check (paid_by is null or paid_by in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque'));

-- ---------------------------------------------------------------------------------------------
-- Record a purchase: p = { supplier_id, purchase_date, reference, delivery_cost, amount_paid,
--   paid_by, notes, bill_path, bill_name, bill_size, import_id,
--   lines: [{ item_type, variant_id, description, size, unit, detail, quantity, unit_cost,
--             add_to_inventory }] }
-- item_type defaults to 'catalogue' when variant_id is given and 'custom' otherwise, so older
-- callers keep working. Every line is checked before anything is saved.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_record_purchase(p jsonb)
returns table (purchase_id uuid, purchase_number text)
language plpgsql security definer set search_path = public as $$
declare
  v_purchase public.purchases%rowtype;
  v_line jsonb;
  v_items integer := 0;
  v_idx integer := 0;
  v_qty numeric;
  v_cost integer;
  v_balance integer;
  v_desc text;
  v_size text;
  v_type text;
  v_variant text;
  v_delivery integer := greatest(coalesce((p ->> 'delivery_cost')::integer, 0), 0);
  v_paid_by text := nullif(btrim(coalesce(p ->> 'paid_by', '')), '');
  v_actor uuid := auth.uid();
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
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

  insert into public.purchases (
    supplier_id, purchase_date, reference, items_total, delivery_cost, total, amount_paid,
    paid_by, notes, bill_path, bill_name, bill_size, import_id, actor_id
  ) values (
    nullif(p ->> 'supplier_id', '')::uuid,
    coalesce(nullif(p ->> 'purchase_date', '')::date, (now() at time zone 'Asia/Karachi')::date),
    nullif(btrim(coalesce(p ->> 'reference', '')), ''), v_items, v_delivery, v_items + v_delivery,
    least(greatest(coalesce((p ->> 'amount_paid')::integer, 0), 0), v_items + v_delivery),
    case when coalesce((p ->> 'amount_paid')::integer, 0) > 0 then v_paid_by end,
    coalesce(p ->> 'notes', ''), nullif(p ->> 'bill_path', ''),
    nullif(p ->> 'bill_name', ''), nullif(p ->> 'bill_size', '')::integer,
    nullif(p ->> 'import_id', '')::uuid, v_actor
  ) returning * into v_purchase;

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
      if not found then raise exception 'VARIANT_NOT_FOUND:%', v_variant; end if;
      update public.product_variants set stock = stock + v_qty::integer, unit_cost = v_cost
        where id = v_variant returning stock into v_balance;
      insert into public.stock_movements
        (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id, purchase_id, import_id)
      values (v_variant, 'purchase', v_qty::integer, v_balance, v_cost, v_purchase.number,
        'Purchase', v_actor, v_purchase.id, v_purchase.import_id);
    end if;
    insert into public.purchase_lines
      (purchase_id, variant_id, item_type, description, size, unit, detail, quantity, unit_cost,
       line_total, add_to_inventory, sort_order)
    values (v_purchase.id, v_variant, v_type, v_desc, v_size,
      nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), nullif(btrim(coalesce(v_line ->> 'detail', '')), ''),
      v_qty, v_cost, round(v_qty * v_cost)::integer,
      v_type = 'catalogue' or coalesce((v_line ->> 'add_to_inventory')::boolean, false), v_idx);
  end loop;

  return query select v_purchase.id, v_purchase.number;
end $$;

revoke all on function public.admin_record_purchase(jsonb) from public, anon;
grant execute on function public.admin_record_purchase(jsonb) to authenticated, service_role;
