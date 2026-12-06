-- Vouchers can target products:
--   applies_to 'all'      every product (as before)
--              'include'  only the chosen categories / products
--              'exclude'  everything except the chosen categories / products
--   exclude_sale_items    sizes already on sale (compare-at price above price) never count.
-- The discount is worked out on the items that count; the minimum order is checked against them
-- too. voucher_check resolves categories into product ids, so the shop (cart, checkout and the
-- order Server Action) applies exactly the same rule.

alter table public.vouchers
  add column applies_to text not null default 'all'
    check (applies_to in ('all', 'include', 'exclude')),
  add column scope_category_ids text[] not null default '{}',
  add column scope_product_ids text[] not null default '{}',
  add column exclude_sale_items boolean not null default false,
  add constraint vouchers_scope_chosen check (
    applies_to = 'all' or cardinality(scope_category_ids) + cardinality(scope_product_ids) > 0
  );

-- The voucher's product rule, resolved for the shop:
--   appliesTo, names (chosen categories then products, for messages like "On Herbal Roots only"),
--   productIds (include: the products that count; exclude: the products that don't),
--   excludeSale, saleVariantIds (sizes on sale, when excludeSale).
create or replace function public.voucher_scope(v public.vouchers)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'appliesTo', v.applies_to,
    'names', coalesce((
      select jsonb_agg(n.name order by n.kind, n.sort, n.name)
      from (
        select c.name, 0 as kind, c.sort_order as sort
        from public.categories c where c.id = any (v.scope_category_ids)
        union all
        select coalesce(p.short_name, p.name), 1, 0
        from public.products p where p.id = any (v.scope_product_ids)
      ) n
    ), '[]'::jsonb),
    'productIds', case when v.applies_to = 'all' then '[]'::jsonb else coalesce((
      select jsonb_agg(p.id)
      from public.products p
      where p.id = any (v.scope_product_ids) or p.category_id = any (v.scope_category_ids)
    ), '[]'::jsonb) end,
    'excludeSale', v.exclude_sale_items,
    'saleVariantIds', case when v.exclude_sale_items then coalesce((
      select jsonb_agg(pv.id)
      from public.product_variants pv
      where pv.compare_at_price is not null and pv.compare_at_price > pv.price
    ), '[]'::jsonb) else '[]'::jsonb end
  )
$$;

revoke all on function public.voucher_scope(public.vouchers) from public, anon, authenticated;

-- voucher_check: same checks as before, now with the product rule.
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
    'personal', v.customer_email is not null,
    'scope', public.voucher_scope(v)
  ));
end
$$;

revoke all on function public.voucher_check(text, text) from public, anon, authenticated;
grant execute on function public.voucher_check(text, text) to service_role;

-- my_vouchers: adds the product rule so voucher cards can say "On Herbal Roots only".
drop function public.my_vouchers();
create function public.my_vouchers()
returns table (
  code text,
  title text,
  type public.voucher_type,
  value integer,
  min_subtotal integer,
  max_discount integer,
  expires_at timestamptz,
  personal boolean,
  uses_left integer,
  applies_to text,
  scope_names text[],
  exclude_sale boolean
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
    end,
    v.applies_to,
    array(select jsonb_array_elements_text(public.voucher_scope(v) -> 'names')),
    v.exclude_sale_items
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

revoke all on function public.my_vouchers() from public, anon;
grant execute on function public.my_vouchers() to authenticated;
