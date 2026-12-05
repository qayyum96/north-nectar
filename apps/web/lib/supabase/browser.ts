"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Supabase client for customer accounts, in the browser only. The session lives in cookies on
 * northnectar.com and refreshes itself, so shop pages stay cached and the server never needs
 * the customer's session. Customers can only call the my_* database functions (their own orders);
 * they have no table access (see supabase/migrations/20261206000100_customer_orders.sql).
 */
export function browserSupabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
  }
  return client;
}
