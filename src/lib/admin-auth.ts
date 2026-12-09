import "server-only";
import { redirect } from "next/navigation";
import { adminEmails } from "@/lib/env";
import { authClient } from "@/lib/supabase/server";

/** Returns the logged-in admin's email, or null if not an allowed admin. */
export async function getAdminEmail(): Promise<string | null> {
  const supabase = await authClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.toLowerCase();
  if (!email || !adminEmails().includes(email)) return null;
  return email;
}

/** Use at the top of every admin page and admin server action. */
export async function requireAdmin(): Promise<string> {
  const email = await getAdminEmail();
  if (!email) redirect("/admin/login?error=not_admin");
  return email;
}
