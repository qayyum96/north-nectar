-- An expense can be linked to the purchase, other sale or website order it was for (decision of
-- 11 Dec 2026), e.g. a transport company paid separately for PO-0015, or a courier bill for one
-- sale. Optional, at most one link. The link only shows where the money went: purchase and sale
-- totals and what is owed never change, and the expense is counted once, in Expenses.
-- Deleting the purchase, sale or order keeps the expense and clears the link.

alter table public.expenses
  add column if not exists related_purchase_id uuid references public.purchases (id) on delete set null,
  add column if not exists related_sale_id uuid references public.sales (id) on delete set null,
  add column if not exists related_order_id uuid references public.orders (id) on delete set null;

alter table public.expenses drop constraint if exists expenses_one_link;
alter table public.expenses add constraint expenses_one_link check (
  num_nonnulls(related_purchase_id, related_sale_id, related_order_id) <= 1
);

create index if not exists expenses_related_purchase_idx on public.expenses (related_purchase_id)
  where related_purchase_id is not null;
create index if not exists expenses_related_sale_idx on public.expenses (related_sale_id)
  where related_sale_id is not null;
create index if not exists expenses_related_order_idx on public.expenses (related_order_id)
  where related_order_id is not null;
