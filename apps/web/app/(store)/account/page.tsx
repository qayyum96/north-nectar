import { AccountDashboard } from "@/features/account/dashboard";
import { buildMetadata } from "@/lib/seo/metadata";

// Personal page: never in search results.
export const metadata = buildMetadata({
  title: "My Account",
  description: "Sign in to see your North Nectar orders, vouchers and saved addresses.",
  path: "/account",
  noIndex: true,
});

export default function AccountPage() {
  return <AccountDashboard />;
}
