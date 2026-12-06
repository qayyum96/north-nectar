import { cn } from "@northnectar/ui";
import type { Metadata } from "next";
import { Card, EmptyState, PageBody, PageHeader, StatusBadge, tableStyles } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { formatPkr, plural } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { VoucherCatalog } from "./scope-picker";
import { AddVoucherButton, type VoucherFormValues } from "./voucher-dialog";
import { VoucherRowMenu } from "./voucher-row-menu";

export const metadata: Metadata = { title: "Vouchers" };

const GRID = { gridTemplateColumns: "1.6fr 1.3fr 1.3fr 1.1fr 0.9fr 110px 40px" };

interface VoucherRow {
  id: string;
  code: string;
  title: string;
  type: "percent" | "fixed";
  value: number;
  min_subtotal: number;
  max_discount: number | null;
  starts_at: string | null;
  expires_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  customer_email: string | null;
  show_in_account: boolean;
  active: boolean;
  created_at: string;
  applies_to: "all" | "include" | "exclude";
  scope_category_ids: string[];
  scope_product_ids: string[];
  exclude_sale_items: boolean;
}

/** A date in Pakistan time: "7 Dec 2026" (or "2026-12-07" for the edit form). */
const pkDate = (iso: string, form = false) =>
  form
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(iso))
    : new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(iso));

function statusOf(v: VoucherRow, used: number, now: number): { key: string; label: string } {
  if (!v.active) return { key: "draft", label: "Paused" };
  if (v.expires_at && new Date(v.expires_at).getTime() <= now)
    return { key: "cancelled", label: "Expired" };
  if (v.usage_limit != null && used >= v.usage_limit) return { key: "returned", label: "Used up" };
  if (v.starts_at && new Date(v.starts_at).getTime() > now)
    return { key: "confirmed", label: "Scheduled" };
  return { key: "active", label: "Active" };
}

const discountLabel = (v: VoucherRow) =>
  v.type === "percent"
    ? `${v.value}% off${v.max_discount ? `, max ${formatPkr(v.max_discount)}` : ""}`
    : `${formatPkr(v.value)} off`;

const toForm = (v: VoucherRow): VoucherFormValues => ({
  code: v.code,
  title: v.title,
  type: v.type,
  value: String(v.value),
  minSubtotal: v.min_subtotal ? String(v.min_subtotal) : "",
  maxDiscount: v.max_discount ? String(v.max_discount) : "",
  startsOn: v.starts_at ? pkDate(v.starts_at, true) : "",
  expiresOn: v.expires_at ? pkDate(v.expires_at, true) : "",
  usageLimit: v.usage_limit ? String(v.usage_limit) : "",
  perCustomerLimit: v.per_customer_limit ? String(v.per_customer_limit) : "",
  audience: v.customer_email ? "customer" : "everyone",
  customerEmail: v.customer_email ?? "",
  showInAccount: v.show_in_account,
  active: v.active,
  appliesTo: v.applies_to,
  categoryIds: v.scope_category_ids,
  productIds: v.scope_product_ids,
  excludeSale: v.exclude_sale_items,
});

/** "Only Dry Fruits", "All except Shilajit", "All products": what the table shows. */
function scopeText(v: VoucherRow, catalog: VoucherCatalog): string {
  const names = [
    ...catalog.categories.filter((c) => v.scope_category_ids.includes(c.id)).map((c) => c.name),
    ...catalog.products.filter((p) => v.scope_product_ids.includes(p.id)).map((p) => p.name),
  ];
  const list =
    names.length <= 2 ? names.join(", ") : `${names[0]}, ${names[1]} +${names.length - 2} more`;
  const base =
    v.applies_to === "include"
      ? `Only ${list}`
      : v.applies_to === "exclude"
        ? `All except ${list}`
        : "All products";
  return v.exclude_sale_items ? `${base} · not on sale items` : base;
}

export default async function VouchersPage() {
  await requireStaff(["owner", "manager"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("vouchers")
    .select(
      "id, code, title, type, value, min_subtotal, max_discount, starts_at, expires_at, usage_limit, per_customer_limit, customer_email, show_in_account, active, created_at, applies_to, scope_category_ids, scope_product_ids, exclude_sale_items",
    )
    .order("created_at", { ascending: false })
    .returns<VoucherRow[]>();
  const vouchers = data ?? [];

  // Categories and products for the "Applies to" picker, and sizes on sale now.
  const [{ data: cats }, { data: prods }, { data: sizes }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .order("sort_order")
      .order("name")
      .returns<{ id: string; name: string }[]>(),
    supabase
      .from("products")
      .select("id, name, short_name, category_id, status")
      .order("name")
      .returns<
        {
          id: string;
          name: string;
          short_name: string | null;
          category_id: string;
          status: string;
        }[]
      >(),
    supabase
      .from("product_variants")
      .select("price, compare_at_price")
      .not("compare_at_price", "is", null)
      .returns<{ price: number; compare_at_price: number }[]>(),
  ]);
  const catalog: VoucherCatalog = {
    categories: cats ?? [],
    products: (prods ?? []).map((p) => ({
      id: p.id,
      name: p.short_name || p.name,
      categoryId: p.category_id,
      draft: p.status !== "active",
    })),
    saleSizes: (sizes ?? []).filter((s) => s.compare_at_price > s.price).length,
  };

  // Uses and discount given per code (cancelled orders don't count, matching the shop's limits).
  const usage = new Map<string, { uses: number; given: number }>();
  if (vouchers.length > 0) {
    const { data: orders } = await supabase
      .from("orders")
      .select("discount_code, discount")
      .in(
        "discount_code",
        vouchers.map((v) => v.code),
      )
      .neq("fulfilment_status", "cancelled")
      .returns<{ discount_code: string; discount: number }[]>();
    for (const o of orders ?? []) {
      const u = usage.get(o.discount_code) ?? { uses: 0, given: 0 };
      u.uses += 1;
      u.given += o.discount;
      usage.set(o.discount_code, u);
    }
  }
  // eslint-disable-next-line react-hooks/purity -- a server render: "now" decides expired / scheduled
  const now = Date.now();
  const activeCount = vouchers.filter(
    (v) => statusOf(v, usage.get(v.code)?.uses ?? 0, now).key === "active",
  ).length;
  const totalGiven = [...usage.values()].reduce((n, u) => n + u.given, 0);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Sales" }, { label: "Vouchers" }]}
        title="Vouchers"
        subtitle={`${plural(vouchers.length, "voucher")} · ${activeCount} active · ${formatPkr(totalGiven)} given in discounts`}
        actions={<AddVoucherButton catalog={catalog} />}
      />
      <PageBody>
        <Card className="overflow-hidden p-0">
          {vouchers.length === 0 ? (
            <div className="py-10">
              <EmptyState icon="voucher" title="No vouchers yet">
                Create a code for everyone (e.g. a launch offer) or a personal voucher for one
                customer. Customers apply them in the cart, and see theirs in My Account.
              </EmptyState>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <div className="min-w-[980px]" role="table" aria-label="Vouchers">
                  <div
                    role="row"
                    className={cn(tableStyles.head, tableStyles.headShade)}
                    style={GRID}
                  >
                    <span role="columnheader">Code</span>
                    <span role="columnheader">Discount</span>
                    <span role="columnheader">For</span>
                    <span role="columnheader">Valid</span>
                    <span role="columnheader">Used</span>
                    <span role="columnheader">Status</span>
                    <span role="columnheader" aria-label="Actions" />
                  </div>
                  {vouchers.map((v) => {
                    const u = usage.get(v.code) ?? { uses: 0, given: 0 };
                    const status = statusOf(v, u.uses, now);
                    return (
                      <div
                        key={v.id}
                        role="row"
                        className={cn(tableStyles.row, tableStyles.rowShade, "min-h-[62px]")}
                        style={GRID}
                      >
                        <span role="cell" className="flex min-w-0 flex-col">
                          <span className="font-mono font-bold tracking-[0.05em]">{v.code}</span>
                          <span className="text-admin-muted truncate">
                            {v.title || "No description"}
                          </span>
                        </span>
                        <span role="cell" className="flex min-w-0 flex-col">
                          <span className="font-semibold">{discountLabel(v)}</span>
                          <span className="text-admin-muted truncate">{scopeText(v, catalog)}</span>
                          <span className="text-admin-muted">
                            {v.min_subtotal
                              ? `Orders over ${formatPkr(v.min_subtotal)}`
                              : "No minimum"}
                          </span>
                        </span>
                        <span role="cell" className="flex min-w-0 flex-col">
                          <span className="truncate font-semibold">
                            {v.customer_email ?? "Everyone"}
                          </span>
                          <span className="text-admin-muted">
                            {v.customer_email
                              ? "Personal"
                              : v.show_in_account
                                ? "Shown in accounts"
                                : "Code only"}
                            {v.per_customer_limit ? ` · ${v.per_customer_limit}× each` : ""}
                          </span>
                        </span>
                        <span role="cell" className="flex flex-col">
                          <span>{v.starts_at ? `From ${pkDate(v.starts_at)}` : "From now"}</span>
                          <span className="text-admin-muted">
                            {v.expires_at ? `Until ${pkDate(v.expires_at)}` : "No end date"}
                          </span>
                        </span>
                        <span role="cell" className="flex flex-col">
                          <span className="font-semibold">
                            {u.uses}
                            {v.usage_limit ? ` / ${v.usage_limit}` : ""}
                          </span>
                          <span className="text-admin-muted">{formatPkr(u.given)} off</span>
                        </span>
                        <span role="cell">
                          <StatusBadge status={status.key} label={status.label} />
                        </span>
                        <span role="cell">
                          <VoucherRowMenu
                            id={v.id}
                            code={v.code}
                            active={v.active}
                            used={u.uses}
                            initial={toForm(v)}
                            catalog={catalog}
                          />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <ul className="m-0 flex list-none flex-col p-0 md:hidden">
                {vouchers.map((v) => {
                  const u = usage.get(v.code) ?? { uses: 0, given: 0 };
                  const status = statusOf(v, u.uses, now);
                  return (
                    <li
                      key={v.id}
                      className="flex items-start justify-between gap-3 border-b border-[#efefed] px-4 py-3"
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="font-mono font-bold">{v.code}</span>
                        <span className="text-admin-muted text-[14px]">
                          {discountLabel(v)} · {scopeText(v, catalog)} ·{" "}
                          {v.customer_email ?? "Everyone"} · used {u.uses}
                          {v.usage_limit ? `/${v.usage_limit}` : ""}
                        </span>
                        <StatusBadge status={status.key} label={status.label} />
                      </span>
                      <VoucherRowMenu
                        id={v.id}
                        code={v.code}
                        active={v.active}
                        used={u.uses}
                        initial={toForm(v)}
                        catalog={catalog}
                      />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Card>
      </PageBody>
    </>
  );
}
