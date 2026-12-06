import { VouchersView } from "@/features/account/vouchers-view";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata = buildMetadata({
  title: "My Vouchers",
  description: "Your North Nectar vouchers.",
  path: "/account/vouchers",
  noIndex: true,
});

export default function AccountVouchersPage() {
  return <VouchersView />;
}
