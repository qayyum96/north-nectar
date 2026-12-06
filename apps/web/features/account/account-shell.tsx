"use client";

import type { User } from "@supabase/supabase-js";
import { cn } from "@northnectar/ui";
import { GiftIcon, GridIcon, MapPinIcon, BagIcon, UserIcon } from "@northnectar/ui/icons";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { browserSupabase } from "@/lib/supabase/browser";
import { loadProfile, type Profile } from "./data";
import { SignInPanel } from "./sign-in-panel";
import { customerFirstName, useCustomer } from "./use-customer";

interface AccountContextValue {
  user: User;
  /** Null until loaded, or when the customer hasn't saved a profile yet. */
  profile: Profile | null;
  /** True once the saved profile has been read (or failed to load). */
  profileReady: boolean;
  setProfile: (profile: Profile) => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** The signed-in customer and their profile (inside the account pages only). */
export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount() must be used inside <AccountShell>.");
  return value;
}

/** The name to greet the customer with: saved profile name, Google name, or the email's start. */
export function displayName(user: User, profile: Profile | null): string {
  const saved = profile?.fullName.trim();
  return saved ? saved.split(/\s+/)[0]! : customerFirstName(user);
}

const NAV = [
  { href: "/account", label: "Dashboard", Icon: GridIcon },
  { href: "/account/orders", label: "My orders", Icon: BagIcon },
  { href: "/account/vouchers", label: "Vouchers", Icon: GiftIcon },
  { href: "/account/addresses", label: "Addresses", Icon: MapPinIcon },
  { href: "/account/profile", label: "Profile", Icon: UserIcon },
] as const;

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

/**
 * Every /account page: the email-code sign-in for visitors, or the account menu and the page for
 * signed-in customers. All customer data loads in the browser, so the pages themselves are static.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const { ready, user } = useCustomer();
  const authError = useAuthError();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    loadProfile()
      .then((p) => active && setProfile(p))
      .catch(() => {})
      .finally(() => active && setProfileReady(true));
    return () => {
      active = false;
    };
  }, [user]);

  const signOut = useCallback(async () => {
    await browserSupabase().auth.signOut({ scope: "local" });
    router.replace("/account");
  }, [router]);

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

  const name = displayName(user, profile);
  const isActive = (href: string) =>
    href === "/account" ? pathname === "/account" : pathname.startsWith(href);

  return (
    <AccountContext.Provider value={{ user, profile, profileReady, setProfile }}>
      <div className="flex flex-col gap-5 md:grid md:grid-cols-[240px_minmax(0,1fr)] md:items-start md:gap-8">
        <aside className="flex flex-col gap-4 md:sticky md:top-6 md:rounded-[22px] md:border md:border-[#e8dfcc] md:bg-white md:p-5">
          <div className="hidden items-center gap-3 md:flex">
            <span
              aria-hidden="true"
              className="grid size-11 flex-none place-items-center rounded-full bg-forest-600 text-[18px] font-bold text-white"
            >
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[16px] font-bold text-ink">{name}</span>
              <span className="truncate text-[13px] text-[#6a665a]">{user.email}</span>
            </span>
          </div>
          <nav aria-label="My account">
            <ul className="m-0 -mx-4 flex list-none gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:gap-1 md:overflow-visible md:p-0">
              {NAV.map(({ href, label, Icon }) => {
                const active = isActive(href);
                return (
                  <li key={href} className="flex-none">
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-11 items-center gap-3 rounded-full border px-4 text-[15px] font-bold whitespace-nowrap md:rounded-[12px] md:border-0",
                        active
                          ? "border-forest-600 bg-forest-600 text-white md:bg-[#eef6ea] md:text-forest-700"
                          : "border-[#e3d8bf] bg-white text-ink hover:border-forest-600 md:hover:bg-[#f6f1e6]",
                      )}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
              <li className="flex-none md:mt-2 md:border-t md:border-[#efe7d6] md:pt-2">
                <button
                  type="button"
                  onClick={signOut}
                  className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-full border border-[#e3d8bf] bg-white px-4 text-[15px] font-bold whitespace-nowrap text-[#8a4513] hover:border-[#8a4513] md:rounded-[12px] md:border-0 md:hover:bg-[#fbf1e7]"
                >
                  Sign out
                </button>
              </li>
            </ul>
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </AccountContext.Provider>
  );
}

/** Page heading inside the account area. */
export function AccountHeading({
  title,
  text,
  action,
}: {
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[30px] leading-[1.05] font-bold text-[#0f2a1a] uppercase md:text-[38px]">
          {title}
        </h1>
        {text ? <p className="m-0 text-[15px] text-[#6a665a]">{text}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** White card used across the account pages. */
export function AccountCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-[18px] border border-[#e8dfcc] bg-white p-5 md:p-6", className)}>
      {children}
    </div>
  );
}
