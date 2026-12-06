-- Customer portal: vouchers, customer profiles and saved addresses.
--
-- Security model (same as 20261206000100_customer_orders.sql):
--  * Customers never read vouchers or orders directly. They call SECURITY DEFINER functions
--    (my_vouchers, my_used_vouchers) that only return rows for their own CONFIRMED email.
--  * Profiles and addresses are the customer's own rows (row level security: user_id = auth.uid()).
--  * The shop's server checks a voucher with voucher_check (service role only), and a trigger on
--    orders enforces usage limits inside the order transaction, so two orders racing for the last
--    use of a voucher can't both get it.
--  * Staff manage vouchers in the admin: everyone on the team can see them, owners and managers
--    can create and change them.

-- ---------------------------------------------------------------------------------------------
-- Vouchers
-- ---------------------------------------------------------------------------------------------
create type public.voucher_type as enum ('percent', 'fixed');

create table public.vouchers (
  id uuid primary key default gen_random_uuid(),
  -- What the customer types; stored upper case. Letters, digits, - and _, 3 to 30 characters.
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,29}$'),
  -- Short description shown to customers, e.g. "10% off your next order".
  title text not null default '' check (char_length(title) <= 80),
  type public.voucher_type not null,
  -- Percent (1 to 100) or a fixed amount in PKR.
  value integer not null check (value > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  -- Optional cap for percent vouchers, in PKR.
  max_discount integer check (max_discount is null or max_discount > 0),
  starts_at timestamptz,
  expires_at timestamptz,
  -- Total uses across all customers (null = unlimited).
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  -- Uses per customer email (null = unlimited).
  per_customer_limit integer default 1 check (per_customer_limit is null or per_customer_limit > 0),
  -- Set = a personal voucher for this one customer (lower case). Null = for everyone.
  customer_email text check (customer_email is null or customer_email = lower(btrim(customer_email))),
  -- Vouchers for everyone are listed in customers' accounts only when this is on (keep it off for
  -- codes you share elsewhere, e.g. with an influencer). Personal vouchers are always listed.
  show_in_account boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vouchers_percent_range check (type <> 'percent' or value <= 100),
  constraint vouchers_dates check (starts_at is null or expires_at is null or starts_at < expires_at)
);

create trigger vouchers_touch before update on public.vouchers
  for each row execute function public.touch_updated_at();

create index if not exists orders_discount_code_idx on public.orders (discount_code)
  where discount_code is not null;

alter table public.vouchers enable row level security;
create policy vouchers_staff_read on public.vouchers for select to authenticated
  using (public.is_staff());
create policy vouchers_edit on public.vouchers for all to authenticated
  using (public.has_role('{owner,manager}')) with check (public.has_role('{owner,manager}'));
revoke all on public.vouchers from anon;
grant select, insert, update, delete on public.vouchers to authenticated;
grant all on public.vouchers to service_role;

-- Times a voucher has been used (cancelled orders don't count), optionally by one email.
create or replace function public.voucher_uses(p_code text, p_email text default null)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.orders o
  where o.discount_code = p_code
    and o.fulfilment_status <> 'cancelled'
    and (p_email is null or lower(o.email) = lower(btrim(p_email)))
$$;

-- Server-side check of a code (the shop's cart and order Server Actions, with the secret key).
-- p_email: the customer's email when known (signed-in email in the cart, order email at
-- checkout); personal vouchers and per-customer limits are checked against it.
-- Returns {"ok": true, "voucher": {...rule}} or {"ok": false, "reason": "..."}.
-- The minimum order is NOT a failure: the rule is returned and the totals give no discount until
-- the cart reaches it, so the cart can say how much more to add.
create or replace function public.voucher_check(p_code text, p_email text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v public.vouchers;
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  select * into v from public.vouchers
  where code = upper(btrim(coalesce(p_code, ''))) and active;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
  end if;
  if v.starts_at is not null and v.starts_at > now() then
    return jsonb_build_object('ok', false, 'reason', 'NOT_STARTED');
  end if;
  if v.expires_at is not null and v.expires_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'EXPIRED');
  end if;
  if v.customer_email is not null then
    if v_email is null then
      return jsonb_build_object('ok', false, 'reason', 'SIGN_IN');
    end if;
    if v_email <> v.customer_email then
      return jsonb_build_object('ok', false, 'reason', 'NOT_YOURS');
    end if;
  end if;
  if v.usage_limit is not null and public.voucher_uses(v.code) >= v.usage_limit then
    return jsonb_build_object('ok', false, 'reason', 'USED_UP');
  end if;
  if v_email is not null and v.per_customer_limit is not null
     and public.voucher_uses(v.code, v_email) >= v.per_customer_limit then
    return jsonb_build_object('ok', false, 'reason', 'ALREADY_USED');
  end if;
  return jsonb_build_object('ok', true, 'voucher', jsonb_build_object(
    'code', v.code,
    'title', v.title,
    'type', v.type,
    'value', v.value,
    'minSubtotal', v.min_subtotal,
    'maxDiscount', v.max_discount,
    'personal', v.customer_email is not null
  ));
end
$$;

-- Usage limits inside the order transaction. Only online orders with a code that is a voucher
-- are checked (codes typed by staff on admin orders are free text). The voucher row is locked,
-- so concurrent orders for the same voucher queue here and count each other.
create or replace function public.orders_voucher_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.vouchers;
begin
  if new.discount_code is null or new.source <> 'online' then
    return new;
  end if;
  select * into v from public.vouchers where code = new.discount_code for update;
  if not found then
    raise exception 'VOUCHER_INVALID: % is not a voucher', new.discount_code;
  end if;
  if v.usage_limit is not null and public.voucher_uses(v.code) >= v.usage_limit then
    raise exception 'VOUCHER_USED_UP: % has no uses left', v.code;
  end if;
  if v.per_customer_limit is not null
     and public.voucher_uses(v.code, new.email) >= v.per_customer_limit then
    raise exception 'VOUCHER_USED_UP: % already used by this customer', v.code;
  end if;
  return new;
end
$$;

create trigger orders_voucher_guard before insert on public.orders
  for each row execute function public.orders_voucher_guard();

-- Vouchers the signed-in customer can use now: personal ones for their confirmed email, plus
-- listed vouchers for everyone, still valid and with uses left for them.
create or replace function public.my_vouchers()
returns table (
  code text,
  title text,
  type public.voucher_type,
  value integer,
  min_subtotal integer,
  max_discount integer,
  expires_at timestamptz,
  personal boolean,
  uses_left integer
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select public.customer_email() as email)
  select
    v.code,
    v.title,
    v.type,
    v.value,
    v.min_subtotal,
    v.max_discount,
    v.expires_at,
    v.customer_email is not null,
    case
      when v.usage_limit is null and v.per_customer_limit is null then null
      else least(
        coalesce(v.per_customer_limit - public.voucher_uses(v.code, me.email), 2147483647),
        coalesce(v.usage_limit - public.voucher_uses(v.code), 2147483647)
      )
    end
  from public.vouchers v
  cross join me
  where me.email is not null
    and v.active
    and ((v.customer_email is null and v.show_in_account) or v.customer_email = me.email)
    and (v.starts_at is null or v.starts_at <= now())
    and (v.expires_at is null or v.expires_at > now())
    and (v.usage_limit is null or public.voucher_uses(v.code) < v.usage_limit)
    and (v.per_customer_limit is null or public.voucher_uses(v.code, me.email) < v.per_customer_limit)
  order by (v.customer_email is null), v.expires_at nulls last, v.created_at desc
  limit 50
$$;

-- Vouchers the customer has used: the code and saving on each of their orders.
create or replace function public.my_used_vouchers()
returns table (code text, order_number text, used_at timestamptz, discount integer, cancelled boolean)
language sql
stable
security definer
set search_path = public
as $$
  select o.discount_code, o.number, o.created_at, o.discount, o.fulfilment_status = 'cancelled'
  from public.orders o
  where public.customer_email() is not null
    and lower(o.email) = public.customer_email()
    and o.discount_code is not null
  order by o.created_at desc
  limit 50
$$;

revoke all on function public.voucher_uses(text, text) from public, anon, authenticated;
revoke all on function public.voucher_check(text, text) from public, anon, authenticated;
grant execute on function public.voucher_check(text, text) to service_role;
revoke all on function public.orders_voucher_guard() from public, anon, authenticated;
revoke all on function public.my_vouchers() from public, anon;
revoke all on function public.my_used_vouchers() from public, anon;
grant execute on function public.my_vouchers() to authenticated;
grant execute on function public.my_used_vouchers() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Customer profile (name and phone), one row per signed-in customer
-- ---------------------------------------------------------------------------------------------
create table public.customer_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  phone text check (phone is null or phone ~ '^03[0-9]{9}$'),
  updated_at timestamptz not null default now()
);

create trigger customer_profiles_touch before update on public.customer_profiles
  for each row execute function public.touch_updated_at();

alter table public.customer_profiles enable row level security;
create policy profile_own_read on public.customer_profiles for select to authenticated
  using (user_id = auth.uid());
create policy profile_own_insert on public.customer_profiles for insert to authenticated
  with check (user_id = auth.uid());
create policy profile_own_update on public.customer_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.customer_profiles from anon;
-- Customers may only write their name and phone (never user_id).
grant select on public.customer_profiles to authenticated;
grant insert (full_name, phone), update (full_name, phone) on public.customer_profiles to authenticated;
grant all on public.customer_profiles to service_role;

-- ---------------------------------------------------------------------------------------------
-- Address book (up to 10 per customer, one default)
-- ---------------------------------------------------------------------------------------------
create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null default 'Home' check (char_length(btrim(label)) between 1 and 30),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  phone text not null check (phone ~ '^03[0-9]{9}$'),
  street text not null check (char_length(btrim(street)) between 5 and 200),
  landmark text check (landmark is null or char_length(landmark) <= 200),
  city text not null check (char_length(btrim(city)) between 2 and 80),
  province text not null check (char_length(btrim(province)) between 2 and 60),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customer_addresses_user_idx on public.customer_addresses (user_id, created_at);
create unique index customer_addresses_one_default on public.customer_addresses (user_id)
  where is_default;

create trigger customer_addresses_touch before update on public.customer_addresses
  for each row execute function public.touch_updated_at();

-- The first address becomes the default; a new default replaces the old one; at most 10.
create or replace function public.customer_addresses_before()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Updates made by these triggers themselves (moving the default) pass straight through.
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.customer_addresses where user_id = new.user_id) >= 10 then
      raise exception 'ADDRESS_LIMIT: up to 10 addresses';
    end if;
    if not exists (select 1 from public.customer_addresses where user_id = new.user_id) then
      new.is_default := true;
    end if;
  elsif tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    -- The default can only move to another address, never be switched off on its own.
    if old.is_default and not new.is_default then
      new.is_default := true;
    end if;
  end if;
  if new.is_default then
    update public.customer_addresses
    set is_default = false
    where user_id = new.user_id and is_default and id <> new.id;
  end if;
  return new;
end
$$;

create trigger customer_addresses_before before insert or update on public.customer_addresses
  for each row execute function public.customer_addresses_before();

-- Deleting the default makes the newest remaining address the default.
create or replace function public.customer_addresses_after_delete()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.is_default then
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

create trigger customer_addresses_after_delete after delete on public.customer_addresses
  for each row execute function public.customer_addresses_after_delete();

alter table public.customer_addresses enable row level security;
create policy addresses_own_read on public.customer_addresses for select to authenticated
  using (user_id = auth.uid());
create policy addresses_own_insert on public.customer_addresses for insert to authenticated
  with check (user_id = auth.uid());
create policy addresses_own_update on public.customer_addresses for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_own_delete on public.customer_addresses for delete to authenticated
  using (user_id = auth.uid());
revoke all on public.customer_addresses from anon;
-- Customers may write the address fields only (never id, user_id or timestamps).
grant select, delete on public.customer_addresses to authenticated;
grant insert (label, full_name, phone, street, landmark, city, province, postal_code, is_default),
  update (label, full_name, phone, street, landmark, city, province, postal_code, is_default)
  on public.customer_addresses to authenticated;
grant all on public.customer_addresses to service_role;
