"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase/browser";

export interface CustomerState {
  /** False until the saved session has been read (render a neutral state until then). */
  ready: boolean;
  user: User | null;
}

/** The signed-in customer (or null), kept up to date across sign-in, sign-out and other tabs. */
export function useCustomer(): CustomerState {
  const [state, setState] = useState<CustomerState>({ ready: false, user: null });
  useEffect(() => {
    const supabase = browserSupabase();
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ ready: true, user: data.session?.user ?? null });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ ready: true, user: session?.user ?? null });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

/** "Ayesha" from user metadata (Google) or the email's local part. */
export function customerFirstName(user: User): string {
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const full = meta?.full_name || meta?.name;
  if (full) return full.split(/\s+/)[0]!;
  return (user.email ?? "").split("@")[0] ?? "";
}
