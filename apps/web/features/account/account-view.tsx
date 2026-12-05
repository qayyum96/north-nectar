"use client";

import { buttonVariants } from "@northnectar/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { MyOrders, OrderDetail } from "./orders";
import { SignInPanel } from "./sign-in-panel";
import { customerFirstName, useCustomer } from "./use-customer";

function Loading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto h-[320px] w-full max-w-[440px] animate-pulse rounded-[22px] bg-[#efe7d6]"
    />
  );
}

/** A sign-in problem passed back in the URL (e.g. Google sign-in cancelled). */
function useAuthError(): string | null {
  // Read once on the client. The first render is the loading placeholder on both server and
  // client, so the message never causes a hydration mismatch.
  const [error] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(
      window.location.search + window.location.hash.replace(/^#/, "&"),
    );
    return params.get("error_description")?.replace(/\+/g, " ") ?? null;
  });
  return error;
}

/** /account: sign in, or the customer's orders once signed in. */
export function AccountView() {
  const { ready, user } = useCustomer();
  const authError = useAuthError();
  const router = useRouter();

  if (!ready) return <Loading />;
  if (!user)
    return (
      <div className="flex flex-col gap-4">
        {authError ? (
          <p
            role="alert"
            className="m-0 mx-auto w-full max-w-[440px] rounded-[12px] bg-[#fdecea] px-4 py-3 text-[15px] text-[#8f1d14]"
          >
            Sign-in didn&apos;t complete: {authError}
          </p>
        ) : null}
        <SignInPanel />
      </div>
    );

  const signOut = async () => {
    await browserSupabase().auth.signOut({ scope: "local" });
    router.replace("/account");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 font-display text-[30px] leading-[1.05] font-bold text-[#0f2a1a] uppercase md:text-[40px]">
            Hi {customerFirstName(user)}
          </h2>
          <p className="m-0 text-[15px] text-[#6a665a]">Signed in as {user.email}</p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Sign out
        </button>
      </div>
      <section aria-labelledby="my-orders-title" className="flex flex-col gap-3">
        <h3 id="my-orders-title" className="m-0 text-[20px] font-bold text-ink">
          My orders
        </h3>
        <MyOrders />
      </section>
    </div>
  );
}

/** /account/orders/<number>: one order, for its signed-in owner. */
export function AccountOrderView({ number }: { number: string }): ReactNode {
  const { ready, user } = useCustomer();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/account");
  }, [ready, user, router]);
  if (!ready || !user) return <Loading />;
  return <OrderDetail number={number} />;
}
