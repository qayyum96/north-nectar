import type { ReactNode } from "react";
import { AccountShell } from "@/features/account/account-shell";

/**
 * Every /account page: the email-code sign-in for visitors, or the account menu and the page.
 * The pages are static; the customer's data loads in the browser for the signed-in customer only.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <section className="bg-[#faf7f0] px-4 pt-[22px] pb-16 md:px-8 md:pt-9 md:pb-24">
      <div className="mx-auto max-w-[1160px]">
        <AccountShell>{children}</AccountShell>
      </div>
    </section>
  );
}
