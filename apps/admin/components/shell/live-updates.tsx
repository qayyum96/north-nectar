"use client";

import { createClient } from "@supabase/supabase-js";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToast } from "@/components/toast";
import type { LiveData } from "@/lib/notifications";

type LiveResponse = LiveData & { token: string | null; expiresAt: number };

/** How often to check without a live connection, and as a safety net with one. */
const CHECK_OFFLINE_MS = 15_000;
const CHECK_ONLINE_MS = 60_000;

/** Lists that show the new order, message or review themselves, so they reload when one arrives. */
const LIST_PAGES = ["/", "/orders", "/messages", "/reviews"];

const newest = (d: LiveData) => d.notifications[0]?.at ?? "";
const signature = (d: LiveData) =>
  JSON.stringify([d.counts, d.notifications.map((n) => [n.id, n.time])]);

/**
 * Keeps the bell, the sidebar counts and the open list up to date without reloading the page. The
 * database signals "something changed" when an order, message or review is added or updated (a private
 * Supabase Realtime channel that only staff can join, carrying no data) and the page then asks /live
 * for the current figures. It also checks by itself every so often, and when the tab is opened again,
 * in case the connection dropped. Renders nothing.
 */
export function LiveUpdates({
  current,
  onChange,
}: {
  current: LiveData;
  onChange: (data: LiveData) => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // True once something was typed on this page: reloading Messages could then drop a half-written
  // reply, because the newest message is the one shown.
  const typed = useRef(false);
  useEffect(() => {
    typed.current = false;
    const onInput = () => {
      typed.current = true;
    };
    document.addEventListener("input", onInput);
    return () => document.removeEventListener("input", onInput);
  }, [pathname, search]);

  // The newest arrival already shown, so each one is announced once. Starts a few minutes back (the
  // clocks may differ a little), so an old message marked as unread is not announced as new.
  const announced = useRef("");
  const receive = useRef<(data: LiveData) => void>(() => undefined);
  useEffect(() => {
    announced.current ||= new Date(Date.now() - 5 * 60_000).toISOString();
    if (newest(current) > announced.current) announced.current = newest(current);
    receive.current = (data) => {
      const fresh = data.notifications.filter((n) => n.at > announced.current);
      if (fresh[0]) {
        announced.current = fresh[0].at;
        const n = fresh[0];
        toast.show(
          fresh.length === 1 ? `${n.title} · ${n.detail}` : `${fresh.length} new notifications`,
          { label: "View", onClick: () => router.push(n.href) },
        );
      }
      if (signature(data) === signature(current)) return;
      onChange(data);
      if (LIST_PAGES.includes(pathname) && !(pathname === "/messages" && typed.current))
        router.refresh();
    };
  });

  useEffect(() => {
    let stopped = false;
    let token: string | null = null;
    let expiresAt = 0;
    let connected = false;
    let checkedAt = Date.now();
    let running: Promise<void> | null = null;
    let again = false;
    let soon: ReturnType<typeof setTimeout> | undefined;

    const check = async (): Promise<void> => {
      // Something changed while a check was on its way: check once more afterwards.
      if (running) {
        again = true;
        return running;
      }
      running = (async () => {
        do {
          again = false;
          checkedAt = Date.now();
          try {
            // Signed out: the proxy answers with a redirect to the sign-in page, which isn't ok.
            const res = await fetch("/live", { cache: "no-store", redirect: "manual" });
            if (!res.ok) continue;
            const { token: t, expiresAt: e, ...data } = (await res.json()) as LiveResponse;
            if (stopped) return;
            token = t;
            expiresAt = e;
            receive.current(data);
          } catch {
            // No connection: the next check tries again.
          }
        } while (again && !stopped);
      })();
      await running;
      running = null;
    };
    // One order writes several rows; wait a moment so they count as one change.
    const checkSoon = () => {
      clearTimeout(soon);
      soon = setTimeout(() => void check(), 300);
    };

    // Listens only. It never renews the session itself (the server does, see /live), so it can't
    // sign anyone out or change how long they stay signed in.
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        accessToken: async () => {
          if (!token || expiresAt * 1000 - Date.now() < 90_000) await check();
          return token;
        },
      },
    );

    void (async () => {
      await check();
      if (stopped || !token) return;
      await supabase.realtime.setAuth();
      if (stopped) return;
      supabase
        .channel("admin-live", { config: { private: true } })
        .on("broadcast", { event: "changed" }, checkSoon)
        .subscribe((status) => {
          const now = status === "SUBSCRIBED";
          // Back after a break: catch up on whatever was missed.
          if (now && !connected) checkSoon();
          connected = now;
        });
    })();

    const timer = setInterval(() => {
      const wait = connected ? CHECK_ONLINE_MS : CHECK_OFFLINE_MS;
      if (document.visibilityState === "visible" && Date.now() - checkedAt >= wait - 500)
        void check();
    }, 5_000);
    const onBack = () => {
      if (document.visibilityState === "visible") checkSoon();
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("online", onBack);

    return () => {
      stopped = true;
      clearTimeout(soon);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("online", onBack);
      void supabase.removeAllChannels();
    };
  }, []);

  return null;
}
