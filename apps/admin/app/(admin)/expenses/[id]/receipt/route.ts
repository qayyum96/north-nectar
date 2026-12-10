import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Opens an expense's receipt photo or PDF through a short-lived link (the bucket is private). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role === "staff") return new Response("Not allowed", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Expense not found", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase
    .from("expenses")
    .select("receipt_path")
    .eq("id", id)
    .maybeSingle<{ receipt_path: string | null }>();
  if (!data?.receipt_path) return new Response("No receipt for this expense", { status: 404 });
  const { data: signed, error } = await supabase.storage
    .from("bills")
    .createSignedUrl(data.receipt_path, 120);
  if (error || !signed) return new Response("The receipt couldn't be opened", { status: 500 });
  redirect(signed.signedUrl);
}
