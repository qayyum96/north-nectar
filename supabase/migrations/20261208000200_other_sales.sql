-- Sales made outside the website (Rawalpindi store, wholesale, WhatsApp or phone, marketplaces),
-- recorded item by item so totals, profit and product reports include every channel.
--
-- * sales (SL-0001…) + sale_lines: a catalogue size (takes the units off stock, keeps the size's
--   unit cost for profit) or a custom item (no stock). Prices are what was actually charged.
-- * Stock can't go below what open website orders hold (reserved). Imported past sales can be
--   recorded without touching stock (reduce_stock false) when stock was counted after them.
-- * A sale is voided, not deleted: voiding puts its units back and drops it from the totals.
-- * Payment status and outstanding are worked out from the amounts; paid_by is the method only.
-- * Imports can bring in sales (imports.kind 'sales') and Undo removes them and returns the stock.

create sequence if not exists public.sale_number_seq;

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('SL-' || lpad(nextval('public.sale_number_seq')::text, 4, '0')),
  sale_date date not null default (now() at time zone 'Asia/Karachi')::date,
  channel text not null check (channel in ('store', 'wholesale', 'whatsapp', 'marketplace')),
  customer_name text,
  customer_phone text,
  city text,
  -- Receipt, invoice or marketplace order number.
  reference text,
  subtotal integer not null default 0 check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  total integer not null default 0 check (total >= 0),
  amount_paid integer not null default 0 check (amount_paid >= 0),
  paid_by text check (paid_by is null or paid_by in ('Cash', 'Bank transfer', 'JazzCash', 'Easypaisa', 'Cheque')),
  payment_status text generated always as (
    case when amount_paid >= total then 'paid' when amount_paid > 0 then 'partly_paid' else 'unpaid' end
  ) stored,
  outstanding integer generated always as (greatest(total - amount_paid, 0)) stored,
  status text not null default 'completed' check (status in ('completed', 'void')),
  -- False for past sales imported after stock was already counted: nothing came off stock, so
  -- voiding puts nothing back.
  stock_applied boolean not null default true,
  void_reason text,
  voided_at timestamptz,
  notes text not null default '',
  import_id uuid references public.imports (id) on delete set null,
  actor_id uuid references public.staff (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount <= subtotal)
);
create index sales_date_idx on public.sales (sale_date desc, created_at desc);
create index sales_channel_idx on public.sales (channel);
create index sales_import_idx on public.sales (import_id);

create table public.sale_lines (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete cascade,
  item_type text not null check (item_type in ('catalogue', 'custom')),
  variant_id text references public.product_variants (id) on delete set null,
  -- Catalogue: "Product · size". Custom: the item name.
  description text not null,
  size text,
  unit text,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0),
  line_total integer not null,
  -- Cost per unit when sold (catalogue: the size's unit cost; custom: as entered), for profit.
  unit_cost integer check (unit_cost is null or unit_cost >= 0),
  sort_order integer not null default 0,
  check (item_type = 'catalogue' or variant_id is null),
  check (item_type = 'custom' or quantity = trunc(quantity))
);
create index sale_lines_sale_idx on public.sale_lines (sale_id);
create index sale_lines_variant_idx on public.sale_lines (variant_id);

alter table public.stock_movements
  add column if not exists sale_id uuid references public.sales (id) on delete set null;

create trigger sales_touch before update on public.sales
  for each row execute function public.touch_updated_at();

-- Staff read them; changes go through the functions below.
alter table public.sales enable row level security;
alter table public.sale_lines enable row level security;
create policy sales_staff_read on public.sales for select to authenticated using (public.is_staff());
create policy sale_lines_staff_read on public.sale_lines for select to authenticated using (public.is_staff());
grant select on public.sales, public.sale_lines to authenticated;
grant all on public.sales, public.sale_lines to service_role;
grant usage on sequence public.sale_number_seq to service_role;

alter table public.imports drop constraint if exists imports_kind_check;
alter table public.imports add constraint imports_kind_check
  check (kind in ('products', 'purchases', 'movements', 'sales'));

-- ---------------------------------------------------------------------------------------------
-- Record a sale: p = { sale_date, channel, customer_name, customer_phone, city, reference,
--   discount, delivery_fee, amount_paid, paid_by, notes, import_id,
--   lines: [{ item_type, variant_id, description, size, unit, quantity, unit_price, unit_cost }] }
-- Every line is checked, and every size has the stock, before anything is saved.
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_record_sale(p jsonb)
returns table (sale_id uuid, sale_number text)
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
  v_need record;
  v_row public.product_variants%rowtype;
  v_desc text;
  v_size text;
  v_balance integer;
  v_discount integer := greatest(coalesce((p ->> 'discount')::integer, 0), 0);
  v_delivery integer := greatest(coalesce((p ->> 'delivery_fee')::integer, 0), 0);
  v_paid integer := greatest(coalesce((p ->> 'amount_paid')::integer, 0), 0);
  v_paid_by text := nullif(btrim(coalesce(p ->> 'paid_by', '')), '');
  v_apply boolean := coalesce((p ->> 'reduce_stock')::boolean, true);
  v_channel text := p ->> 'channel';
  v_actor uuid := auth.uid();
  v_labels constant jsonb := '{"store": "Rawalpindi store", "wholesale": "Wholesale", "whatsapp": "WhatsApp or phone", "marketplace": "Marketplace"}';
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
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

  -- Stock for each size (same size on two lines counts once), locked in a fixed order.
  for v_need in
    select l ->> 'variant_id' as id, sum((l ->> 'quantity')::numeric)::integer as qty
      from jsonb_array_elements(p -> 'lines') l
      where nullif(l ->> 'variant_id', '') is not null
      group by 1 order by 1
  loop
    select * into v_row from public.product_variants where id = v_need.id for update;
    if not found then raise exception 'VARIANT_NOT_FOUND:%', v_need.id; end if;
    if v_apply and v_row.stock - v_row.reserved < v_need.qty then
      raise exception 'NOT_ENOUGH_STOCK:%:%', v_row.sku, greatest(v_row.stock - v_row.reserved, 0);
    end if;
  end loop;

  insert into public.sales (
    sale_date, channel, customer_name, customer_phone, city, reference, subtotal, discount,
    delivery_fee, total, amount_paid, paid_by, notes, import_id, actor_id, stock_applied
  ) values (
    coalesce(nullif(p ->> 'sale_date', '')::date, (now() at time zone 'Asia/Karachi')::date),
    v_channel,
    nullif(btrim(coalesce(p ->> 'customer_name', '')), ''),
    nullif(btrim(coalesce(p ->> 'customer_phone', '')), ''),
    nullif(btrim(coalesce(p ->> 'city', '')), ''),
    nullif(btrim(coalesce(p ->> 'reference', '')), ''),
    v_subtotal, v_discount, v_delivery, v_subtotal - v_discount + v_delivery,
    least(v_paid, v_subtotal - v_discount + v_delivery),
    case when v_paid > 0 then v_paid_by end,
    coalesce(p ->> 'notes', ''), nullif(p ->> 'import_id', '')::uuid, v_actor, v_apply
  ) returning * into v_sale;

  for v_line in select * from jsonb_array_elements(p -> 'lines') loop
    v_idx := v_idx + 1;
    v_variant := nullif(v_line ->> 'variant_id', '');
    v_type := coalesce(nullif(v_line ->> 'item_type', ''), case when v_variant is null then 'custom' else 'catalogue' end);
    v_qty := round((v_line ->> 'quantity')::numeric, 3);
    v_price := (v_line ->> 'unit_price')::integer;
    if v_type = 'catalogue' then
      select v.* into v_row from public.product_variants v where v.id = v_variant;
      select pr.name || ' · ' || v_row.label into v_desc from public.products pr where pr.id = v_row.product_id;
      if v_apply then
        update public.product_variants set stock = stock - v_qty::integer
          where id = v_variant returning stock into v_balance;
        insert into public.stock_movements
          (variant_id, type, quantity, balance_after, unit_cost, unit_price, reference, reason, actor_id, sale_id, import_id)
        values (v_variant, 'sale', -v_qty::integer, v_balance, v_row.unit_cost, v_price, v_sale.number,
          v_labels ->> v_channel, v_actor, v_sale.id, v_sale.import_id);
      end if;
      insert into public.sale_lines
        (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
      values (v_sale.id, 'catalogue', v_variant, coalesce(v_desc, v_row.label), v_row.label, null,
        v_qty, v_price, round(v_qty * v_price)::integer, v_row.unit_cost, v_idx);
    else
      v_size := nullif(btrim(coalesce(v_line ->> 'size', '')), '');
      insert into public.sale_lines
        (sale_id, item_type, variant_id, description, size, unit, quantity, unit_price, line_total, unit_cost, sort_order)
      values (v_sale.id, 'custom', null, btrim(v_line ->> 'description'), v_size,
        nullif(btrim(coalesce(v_line ->> 'unit', '')), ''), v_qty, v_price, round(v_qty * v_price)::integer,
        case when nullif(v_line ->> 'unit_cost', '') is null then null
             else greatest((v_line ->> 'unit_cost')::integer, 0) end,
        v_idx);
    end if;
  end loop;

  return query select v_sale.id, v_sale.number;
end $$;

-- Add a payment to a sale (never more than the total).
create or replace function public.admin_record_sale_payment(p_sale uuid, p_amount integer, p_paid_by text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'BAD_AMOUNT'; end if;
  update public.sales
    set amount_paid = least(total, amount_paid + p_amount),
        paid_by = coalesce(nullif(p_paid_by, ''), paid_by)
    where id = p_sale and status = 'completed';
  if not found then raise exception 'SALE_NOT_FOUND'; end if;
end $$;

-- Void a sale: its units go back on stock and it leaves the totals. Kept for the record.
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
             and v_sale.stock_applied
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

-- ---------------------------------------------------------------------------------------------
-- Undo an import: also removes the sales it added (their stock comes back with the movements).
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_undo_import(p_import uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_import public.imports%rowtype;
  m record;
  v_stock integer;
  v_reserved integer;
  v_cost integer;
  v_variants text[];
begin
  if not public.has_role('{owner,manager}') then raise exception 'NOT_ALLOWED'; end if;
  select * into v_import from public.imports where id = p_import for update;
  if not found then raise exception 'IMPORT_NOT_FOUND'; end if;
  if v_import.status = 'undone' then return; end if;
  if v_import.kind = 'products' then raise exception 'CANNOT_UNDO_PRODUCTS'; end if;
  -- Sales voided since the import already put their stock back, so their movements are skipped.
  select array_agg(distinct variant_id) into v_variants from public.stock_movements where import_id = p_import;

  for m in select variant_id, sum(quantity)::integer as qty from public.stock_movements
           where import_id = p_import
             and (sale_id is null or not exists (
               select 1 from public.sales s where s.id = sale_id and s.status = 'void'))
           group by variant_id order by variant_id loop
    select stock, reserved, unit_cost into v_stock, v_reserved, v_cost from public.product_variants
      where id = m.variant_id for update;
    if v_stock - m.qty < v_reserved or v_stock - m.qty < 0 then
      raise exception 'STOCK_ALREADY_USED:%', m.variant_id;
    end if;
    if m.qty <> 0 then
      update public.product_variants set stock = stock - m.qty where id = m.variant_id;
      insert into public.stock_movements
        (variant_id, type, quantity, balance_after, unit_cost, reference, reason, actor_id, import_id)
      values (m.variant_id, 'adjustment', -m.qty, v_stock - m.qty, v_cost, 'Import undone',
        'Reverses an undone import', auth.uid(), p_import);
    end if;
  end loop;

  delete from public.purchases where import_id = p_import;
  delete from public.sales where import_id = p_import;

  if v_import.kind = 'purchases' and v_variants is not null then
    update public.product_variants v set unit_cost = coalesce((
      select l.unit_cost from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
      where l.variant_id = v.id order by p.purchase_date desc, p.created_at desc limit 1
    ), (
      select s.unit_cost from public.stock_movements s
      where s.variant_id = v.id and s.unit_cost is not null
        and s.import_id is distinct from p_import
      order by s.created_at desc limit 1
    ))
    where v.id = any (v_variants);
  end if;

  update public.imports set status = 'undone', undone_at = now() where id = p_import;
end $$;

revoke all on function public.admin_record_sale(jsonb) from public, anon;
revoke all on function public.admin_record_sale_payment(uuid, integer, text) from public, anon;
revoke all on function public.admin_void_sale(uuid, text) from public, anon;
revoke all on function public.admin_undo_import(uuid) from public, anon;
grant execute on function public.admin_record_sale(jsonb) to authenticated, service_role;
grant execute on function public.admin_record_sale_payment(uuid, integer, text) to authenticated, service_role;
grant execute on function public.admin_void_sale(uuid, text) to authenticated, service_role;
grant execute on function public.admin_undo_import(uuid) to authenticated;
