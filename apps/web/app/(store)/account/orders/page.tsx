import { AccountHeading } from "@/features/account/account-shell";
import { MyOrders } from "@/features/account/orders";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata = buildMetadata({
  title: "My Orders",
  description: "Your North Nectar orders and their delivery status.",
  path: "/account/orders",
  noIndex: true,
});

export default function AccountOrdersPage() {
  return (
    <>
      <AccountHeading
        title="My orders"
        text="Every order placed with your email, newest first. Tap one to track it."
      />
      <MyOrders />
    </>
  );
}
