import { AddressesView } from "@/features/account/addresses-view";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata = buildMetadata({
  title: "My Addresses",
  description: "Your saved delivery addresses.",
  path: "/account/addresses",
  noIndex: true,
});

export default function AccountAddressesPage() {
  return <AddressesView />;
}
