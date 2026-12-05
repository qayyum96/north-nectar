import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { AccountView } from "@/features/account/account-view";
import { buildMetadata } from "@/lib/seo/metadata";

// Personal page: never in search results. The page itself is static; the customer's data loads
// in the browser for the signed-in customer only.
export const metadata = buildMetadata({
  title: "My Account",
  description: "Sign in to see your North Nectar orders and their delivery status.",
  path: "/account",
  noIndex: true,
});

export default function AccountPage() {
  return (
    <section
      aria-labelledby="account-title"
      className="bg-[#faf7f0] px-4 pt-[22px] pb-16 md:px-8 md:pt-9 md:pb-24"
    >
      <div className="mx-auto flex max-w-[960px] flex-col gap-6">
        <Breadcrumbs items={[{ name: "My account", path: "/account" }]} />
        <h1 id="account-title" className="sr-only">
          My account
        </h1>
        <AccountView />
      </div>
    </section>
  );
}
