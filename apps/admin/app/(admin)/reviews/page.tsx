import { cn } from "@northnectar/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Card, EmptyState, PageBody, PageHeader, Segmented, StatusBadge } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { dateTimeLabel, plural } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ReviewActions } from "./review-actions";

export const metadata: Metadata = { title: "Reviews" };

type Status = "pending" | "approved" | "hidden";

interface ReviewRow {
  id: string;
  author_name: string;
  city: string | null;
  customer_email: string;
  rating: number;
  body: string;
  status: Status;
  submitted_at: string;
  products: { id: string; name: string } | null;
  orders: { number: string } | null;
}

const TABS: { key: Status; label: string; empty: string }[] = [
  { key: "pending", label: "To approve", empty: "Nothing to approve" },
  { key: "approved", label: "Published", empty: "No published reviews yet" },
  { key: "hidden", label: "Hidden", empty: "No hidden reviews" },
];
const BADGE: Record<Status, [string, string]> = {
  pending: ["pending", "To approve"],
  approved: ["active", "Published"],
  hidden: ["draft", "Hidden"],
};
const LIMIT = 200;

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireStaff(["owner", "manager"]);
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0]!;
  const supabase = await createClient();
  const [list, published] = await Promise.all([
    supabase
      .from("product_reviews")
      .select(
        "id, author_name, city, customer_email, rating, body, status, submitted_at, products (id, name), orders (number)",
        { count: "exact" },
      )
      .eq("status", tab.key)
      .order("submitted_at", { ascending: false })
      .limit(LIMIT)
      .returns<ReviewRow[]>(),
    supabase.from("product_reviews").select("rating").eq("status", "approved"),
  ]);
  const reviews = list.data ?? [];
  const ratings = (published.data ?? []) as { rating: number }[];
  const average = ratings.reduce((sum, r) => sum + r.rating, 0) / (ratings.length || 1);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Website" }, { label: "Reviews" }]}
        title="Reviews"
        subtitle={
          ratings.length > 0
            ? `${plural(ratings.length, "review")} on the website · ${average.toFixed(1)} out of 5`
            : "From customers whose order was delivered. They appear on the website once you approve them."
        }
      />
      <PageBody>
        <div>
          <Segmented
            label="Show reviews"
            items={TABS.map((t) => ({
              label: t.label,
              href: t.key === "pending" ? "/reviews" : `/reviews?tab=${t.key}`,
              active: t.key === tab.key,
            }))}
          />
        </div>
        {list.error ? (
          <Card>
            <EmptyState icon="star" title="The reviews couldn't be loaded">
              Please refresh the page.
            </EmptyState>
          </Card>
        ) : reviews.length === 0 ? (
          <Card>
            <EmptyState icon="star" title={tab.empty}>
              {tab.key === "pending"
                ? "Customers write reviews from a delivered order in My Account. New ones wait here for you."
                : null}
            </EmptyState>
          </Card>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <AdminStars value={r.rating} />
                      {r.products ? (
                        <Link
                          href={`/products/${r.products.id}`}
                          className="font-semibold hover:underline"
                        >
                          {r.products.name}
                        </Link>
                      ) : null}
                    </span>
                    <StatusBadge status={BADGE[r.status][0]} label={BADGE[r.status][1]} />
                  </div>
                  <p className="m-0 max-w-[820px] text-[15px] leading-[1.7] break-words">
                    {r.body}
                  </p>
                  <p className="text-admin-muted m-0 text-[14px] break-words">
                    Shown as{" "}
                    <strong className="text-admin-text">
                      {[r.author_name, r.city].filter(Boolean).join(", ")}
                    </strong>{" "}
                    · {r.customer_email} ·{" "}
                    {r.orders ? (
                      <Link
                        href={`/orders/${r.orders.number}`}
                        className="text-admin-text font-semibold hover:underline"
                      >
                        #{r.orders.number}
                      </Link>
                    ) : null}{" "}
                    · {dateTimeLabel(r.submitted_at)}
                  </p>
                  <ReviewActions
                    id={r.id}
                    submittedAt={r.submitted_at}
                    status={r.status}
                    name={r.author_name}
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
        {(list.count ?? 0) > LIMIT ? (
          <p className="text-admin-muted m-0">
            Showing the newest {LIMIT} of {list.count}.
          </p>
        ) : null}
      </PageBody>
    </>
  );
}

function AdminStars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex gap-[2px]">
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon
          key={n}
          name="star"
          size={18}
          className={cn(n <= value ? "fill-current text-[#c8771f]" : "text-[#c9c9c4]")}
        />
      ))}
    </span>
  );
}
