-- Product reviews from real buyers.
--
--  * A signed-in customer reviews a product from one of their DELIVERED orders, through
--    submit_review (their confirmed email must match the order). One review per product and
--    customer; sending it again replaces the earlier one.
--  * Every new or changed review waits for approval. Owners and managers approve, hide or delete it
--    in the admin. They can't change its words or stars.
--  * The website reads approved reviews with the public key, and only the columns granted below, so
--    the customer's email and order never leave the database.
--  * Deleting an order for good deletes its reviews too: without the order nothing shows that the
--    person bought the product.

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  customer_email text not null check (customer_email = lower(btrim(customer_email))),
  -- The name the customer chose to show, e.g. "Abdul Q."
  author_name text not null check (char_length(author_name) between 2 and 40),
  -- City of the order's delivery address.
  city text check (char_length(city) <= 60),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  -- When the customer last sent it.
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, customer_email)
);
create index product_reviews_status_idx on public.product_reviews (status, submitted_at desc);
create index product_reviews_order_idx on public.product_reviews (order_id);

create trigger product_reviews_touch before update on public.product_reviews
  for each row execute function public.touch_updated_at();

alter table public.product_reviews enable row level security;
create policy product_reviews_public_read on public.product_reviews for select to anon
  using (status = 'approved');
create policy product_reviews_staff_read on public.product_reviews for select to authenticated
  using (public.has_role('{owner,manager}'));
create policy product_reviews_staff_update on public.product_reviews for update to authenticated
  using (public.has_role('{owner,manager}')) with check (public.has_role('{owner,manager}'));
create policy product_reviews_staff_delete on public.product_reviews for delete to authenticated
  using (public.has_role('{owner,manager}'));
revoke all on public.product_reviews from anon, authenticated;
grant select (id, product_id, author_name, city, rating, body, status, submitted_at)
  on public.product_reviews to anon;
grant select, delete on public.product_reviews to authenticated;
grant update (status) on public.product_reviews to authenticated;
grant all on public.product_reviews to service_role;

-- The admin's bell and sidebar count update by themselves (see 20261209000200).
create trigger product_reviews_admin_live
  after insert or update or delete on public.product_reviews
  for each statement execute function public.notify_admin_live();

create or replace function public.submit_review(
  p_order text,
  p_product text,
  p_rating integer,
  p_name text,
  p_body text
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := public.customer_email();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_body text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  v_order public.orders;
  v_review public.product_reviews;
begin
  if v_email is null then raise exception 'SIGN_IN'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  if char_length(v_name) not between 2 and 40 then raise exception 'INVALID_NAME'; end if;
  if char_length(v_body) not between 5 and 1000 then raise exception 'INVALID_BODY'; end if;

  select * into v_order from public.orders
    where number = upper(btrim(coalesce(p_order, ''))) and lower(email) = v_email;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.fulfilment_status <> 'delivered' then raise exception 'NOT_DELIVERED'; end if;
  if not exists (
    select 1 from public.order_lines where order_id = v_order.id and product_id = p_product
  ) then
    raise exception 'NOT_IN_ORDER';
  end if;

  insert into public.product_reviews as r
    (product_id, order_id, customer_email, author_name, city, rating, body)
  values (
    p_product, v_order.id, v_email, v_name,
    nullif(left(btrim(coalesce(v_order.shipping_address ->> 'city', '')), 60), ''),
    p_rating, v_body
  )
  on conflict (product_id, customer_email) do update set
    order_id = excluded.order_id,
    author_name = excluded.author_name,
    city = excluded.city,
    rating = excluded.rating,
    body = excluded.body,
    status = 'pending',
    submitted_at = now()
  returning r.* into v_review;

  return jsonb_build_object(
    'rating', v_review.rating, 'name', v_review.author_name,
    'body', v_review.body, 'status', v_review.status
  );
end $$;
revoke all on function public.submit_review(text, text, integer, text, text) from public, anon;
grant execute on function public.submit_review(text, text, integer, text, text) to authenticated;

-- my_order: each line also returns the customer's own review of that product (or null).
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
        'product_slug', p.slug,
        'review', (
          select jsonb_build_object(
            'rating', r.rating, 'name', r.author_name, 'body', r.body, 'status', r.status
          )
          from public.product_reviews r
          where r.product_id = l.product_id and r.customer_email = public.customer_email()
        )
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
