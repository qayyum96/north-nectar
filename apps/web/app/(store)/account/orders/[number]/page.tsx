import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { AccountOrderView } from "@/features/account/account-view";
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
    <section className="bg-[#faf7f0] px-4 pt-[22px] pb-16 md:px-8 md:pt-9 md:pb-24">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
        <Breadcrumbs
          items={[
            { name: "My account", path: "/account" },
            { name: `Order #${upper}`, path: `/account/orders/${upper}` },
          ]}
        />
        <AccountOrderView number={upper} />
      </div>
    </section>
  );
}
