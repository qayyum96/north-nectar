-- Business expenses that aren't bought from a supplier: packaging, courier bills, rent, utilities,
-- ads, wages, fuel and so on (decision of 10 Dec 2026).
--
-- * Recorded once paid (no "unpaid" state), owners and managers only.
-- * Category is free text: the admin offers a ready-made list plus any category used before.
-- * Receipt photos go to the existing private "bills" bucket under expenses/.
-- * The Profit report takes these, plus the expense lines and delivery of supplier purchases, off
--   gross profit to give net profit.

create sequence if not exists public.expense_number_seq start 1;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  number text not null unique
    default ('EX-' || lpad(nextval('public.expense_number_seq')::text, 4, '0')),
  expense_date date not null default (now() at time zone 'Asia/Karachi')::date,
  category text not null check (length(btrim(category)) between 1 and 60),
  description text not null default '' check (length(description) <= 200),
  amount integer not null check (amount > 0 and amount <= 1000000000),
  -- How it was paid: Cash, Bank transfer, JazzCash, Easypaisa or Cheque.
  paid_from text not null check (length(paid_from) between 1 and 40),
  -- Who received the money (shop, courier, landlord…), optional.
  paid_to text not null default '' check (length(paid_to) <= 120),
  -- Who paid it, when it wasn't the business account (an owner paying from their own pocket).
  paid_by text not null default '' check (length(paid_by) <= 120),
  notes text not null default '' check (length(notes) <= 2000),
  receipt_path text,
  receipt_name text,
  receipt_size integer,
  actor_id uuid references public.staff (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_date_idx on public.expenses (expense_date desc, created_at desc);
create index if not exists expenses_category_idx on public.expenses (category);

alter table public.expenses enable row level security;
drop policy if exists expenses_editors on public.expenses;
create policy expenses_editors on public.expenses for all to authenticated
  using (public.has_role('{owner,manager}')) with check (public.has_role('{owner,manager}'));

grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.expenses to service_role;
grant usage on sequence public.expense_number_seq to authenticated, service_role;

-- Who saved it and when it last changed are set here, not trusted from the browser.
create or replace function public.expenses_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.actor_id := auth.uid();
    new.created_at := now();
  else
    new.actor_id := old.actor_id;
    new.created_at := old.created_at;
    new.number := old.number;
  end if;
  new.updated_at := now();
  new.category := btrim(new.category);
  return new;
end;
$$;

drop trigger if exists expenses_stamp on public.expenses;
create trigger expenses_stamp before insert or update on public.expenses
  for each row execute function public.expenses_stamp();
