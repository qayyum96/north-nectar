import { IntentLink as Link } from "@/components/ui/intent-link";
import { OrderDetail } from "@/features/account/orders";
import { buildMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props) {
  const { number } = await params;
  return buildMetadata({
    title: `Order #${number.toUpperCase()}`,
    description: "Your North Nectar order.",
    path: `/account/orders/${number}`,
    noIndex: true,
  });
}

/** The order loads in the browser for its signed-in owner (database function my_order). */
export default async function AccountOrderPage({ params }: Props) {
  const { number } = await params;
  const upper = number.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/account/orders"
        className="text-[15px] font-bold text-forest-600 hover:underline"
      >
        ← All orders
      </Link>
      <OrderDetail number={upper} />
    </div>
  );
}
