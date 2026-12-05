-- my_order: also return each line's product id (for "Order again" on the website).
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
        'product_id', l.product_id,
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
