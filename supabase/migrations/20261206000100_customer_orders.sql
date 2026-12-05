-- Customer accounts: a signed-in customer sees the orders placed with their (verified) email.
-- Customers never get table access: these SECURITY DEFINER functions return only
-- customer-facing fields (no internal notes, costs, staff names or event log), and only for
-- the caller's own confirmed email address. Guest orders appear automatically once the
-- customer signs in with the email they used at checkout.

create index if not exists orders_email_lower_idx on public.orders (lower(email));

-- The caller's email, only when Supabase Auth has confirmed it (email code or Google).
create or replace function public.customer_email()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select lower(u.email)
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null and u.email is not null
$$;

-- Status shown to customers (the admin's "confirmed" reads "In process" on the website).
create or replace function public.customer_status_label(s public.fulfilment_status)
returns text
language sql
immutable
as $$
  select case s
    when 'pending' then 'Order received'
    when 'confirmed' then 'In process'
    when 'shipped' then 'Shipped'
    when 'delivered' then 'Delivered'
    when 'returned' then 'Returned'
    when 'cancelled' then 'Cancelled'
  end
$$;

-- "My orders": newest first, at most 100.
create or replace function public.my_orders()
returns table (
  number text,
  created_at timestamptz,
  status public.fulfilment_status,
  status_label text,
  payment_status public.payment_status,
  total integer,
  item_count integer,
  first_item text,
  first_image text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.number,
    o.created_at,
    o.fulfilment_status,
    public.customer_status_label(o.fulfilment_status),
    o.payment_status,
    o.total,
    (select coalesce(sum(l.quantity), 0)::int from public.order_lines l where l.order_id = o.id),
    (select l.name from public.order_lines l where l.order_id = o.id order by l.line_total desc, l.name limit 1),
    (select l.image from public.order_lines l where l.order_id = o.id order by l.line_total desc, l.name limit 1)
  from public.orders o
  where public.customer_email() is not null
    and lower(o.email) = public.customer_email()
  order by o.created_at desc
  limit 100
$$;

-- One order with its lines and a status timeline. Null when it is not the caller's order.
create or replace function public.my_order(p_number text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'number', o.number,
    'created_at', o.created_at,
    'status', o.fulfilment_status,
    'status_label', public.customer_status_label(o.fulfilment_status),
    'payment_status', o.payment_status,
    'payment_label', o.payment_label,
    'delivery_label', o.delivery_label,
    'subtotal', o.subtotal,
    'discount', o.discount,
    'delivery_fee', o.delivery_fee,
    'payment_fee', o.payment_fee,
    'total', o.total,
    'courier', o.courier,
    'tracking_number', o.tracking_number,
    'shipping_address', o.shipping_address,
    'phone', o.phone,
    'timeline', jsonb_build_object(
      'placed', o.created_at,
      'confirmed', o.confirmed_at,
      'shipped', o.shipped_at,
      'delivered', o.delivered_at,
      'cancelled', o.cancelled_at,
      'returned', case when o.fulfilment_status = 'returned' then o.updated_at end
    ),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', l.name,
        'variant_label', l.variant_label,
        'image', l.image,
        'unit_price', l.unit_price,
        'quantity', l.quantity,
        'line_total', l.line_total,
        'variant_id', l.variant_id,
        'product_slug', p.slug
      ) order by l.line_total desc, l.name)
      from public.order_lines l
      left join public.products p on p.id = l.product_id and p.status = 'active'
      where l.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where public.customer_email() is not null
    and lower(o.email) = public.customer_email()
    and o.number = upper(trim(p_number))
$$;

-- Details for pre-filling checkout: from the customer's latest order.
create or replace function public.my_last_details()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object('phone', o.phone, 'shipping_address', o.shipping_address)
  from public.orders o
  where public.customer_email() is not null
    and lower(o.email) = public.customer_email()
  order by o.created_at desc
  limit 1
$$;

revoke all on function public.customer_email() from public, anon, authenticated;
revoke all on function public.my_orders() from public, anon;
revoke all on function public.my_order(text) from public, anon;
revoke all on function public.my_last_details() from public, anon;
grant execute on function public.my_orders() to authenticated;
grant execute on function public.my_order(text) to authenticated;
grant execute on function public.my_last_details() to authenticated;
