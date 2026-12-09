import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { signOut } from "../actions";

export const metadata = { title: "Admin" };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const email = await requireAdmin();
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <nav className="flex items-center gap-5 text-sm">
            <span className="font-semibold">Admin</span>
            <Link href="/admin" className="text-stone-600 hover:text-stone-900">Bookings</Link>
            <Link href="/admin/settings" className="text-stone-600 hover:text-stone-900">Settings</Link>
            <Link href="/" className="text-stone-600 hover:text-stone-900" target="_blank">View site ↗</Link>
          </nav>
          <form action={signOut} className="flex items-center gap-3 text-sm">
            <span className="hidden text-stone-500 sm:inline">{email}</span>
            <button className="rounded-lg px-3 py-1.5 ring-1 ring-stone-300 hover:bg-stone-100">Sign out</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
    </div>
  );
}
