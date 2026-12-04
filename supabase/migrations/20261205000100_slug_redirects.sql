-- Old addresses keep working when products or categories change in the admin:
-- * a product or category whose URL slug changes leaves a redirect from the old slug;
-- * a deleted product leaves a redirect to its category;
-- * chains collapse (a -> b, then b -> c makes a -> c), and a slug taken again by a live row
--   drops its redirect.
-- The website reads this table (anon, read-only) before answering "not found".
create table if not exists public.slug_redirects (
  kind text not null check (kind in ('product', 'category')),
  from_slug text not null,
  -- A path on this site only ("//host" would send visitors to another website).
  to_path text not null check (to_path ~ '^/([^/\\]|$)'),
  created_at timestamptz not null default now(),
  primary key (kind, from_slug)
);

alter table public.slug_redirects enable row level security;
grant select on public.slug_redirects to anon, authenticated;
grant all on public.slug_redirects to service_role;
drop policy if exists slug_redirects_read on public.slug_redirects;
create policy slug_redirects_read on public.slug_redirects for select to anon, authenticated
  using (true);

create or replace function public.remember_slug_redirect(p_kind text, p_from text, p_to text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_from is null or p_from = '' or p_to is null then return; end if;
  -- Earlier redirects that pointed at the old address now point at the new one.
  update public.slug_redirects
    set to_path = p_to
    where to_path = case p_kind when 'product' then '/products/' else '/shop/' end || p_from;
  insert into public.slug_redirects (kind, from_slug, to_path)
    values (p_kind, p_from, p_to)
    on conflict (kind, from_slug) do update set to_path = excluded.to_path, created_at = now();
end;
$$;

create or replace function public.slug_redirect_on_category()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.slug is distinct from old.slug then
    perform public.remember_slug_redirect('category', old.slug, '/shop/' || new.slug);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    delete from public.slug_redirects where kind = 'category' and from_slug = new.slug;
  end if;
  return new;
end;
$$;

create or replace function public.slug_redirect_on_product()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_category text;
begin
  if tg_op = 'DELETE' then
    select slug into v_category from public.categories where id = old.category_id;
    perform public.remember_slug_redirect(
      'product', old.slug, coalesce('/shop/' || v_category, '/shop'));
    return old;
  end if;
  if tg_op = 'UPDATE' and new.slug is distinct from old.slug then
    perform public.remember_slug_redirect('product', old.slug, '/products/' || new.slug);
  end if;
  delete from public.slug_redirects where kind = 'product' and from_slug = new.slug;
  return new;
end;
$$;

-- Only the triggers below may write redirects (functions are callable by everyone by default).
revoke all on function public.remember_slug_redirect(text, text, text) from public, anon, authenticated;
revoke all on function public.slug_redirect_on_category() from public, anon, authenticated;
revoke all on function public.slug_redirect_on_product() from public, anon, authenticated;

drop trigger if exists categories_slug_redirect on public.categories;
create trigger categories_slug_redirect after insert or update of slug on public.categories
  for each row execute function public.slug_redirect_on_category();

drop trigger if exists products_slug_redirect on public.products;
create trigger products_slug_redirect after insert or update of slug or delete on public.products
  for each row execute function public.slug_redirect_on_product();

-- Changes made before this table existed (addresses Google already knows).
select public.remember_slug_redirect('category', 'superfoods', '/shop/super-foods')
  where exists (select 1 from public.categories where slug = 'super-foods')
    and not exists (select 1 from public.categories where slug = 'superfoods');
select public.remember_slug_redirect('product', 'mulethi-roots-licorice', '/shop/herbal-roots')
  where not exists (select 1 from public.products where slug = 'mulethi-roots-licorice');
