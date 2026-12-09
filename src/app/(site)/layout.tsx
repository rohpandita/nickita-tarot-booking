import Link from "next/link";
import { NightSky } from "@/components/night-sky";
import { getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#0b0a14] text-stone-100 selection:bg-rose-300/30">
      <NightSky />
      <header className="relative z-10">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
          <Link href="/" className="flex items-center gap-2 text-sm font-medium tracking-wide text-stone-200">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-rose-300 to-fuchsia-400 text-[13px] text-[#0b0a14]">✿</span>
            {settings.business_name}
          </Link>
          <Link href="/contact" className="text-sm text-stone-400 transition hover:text-white">Contact</Link>
        </div>
      </header>
      <div className="relative z-10 flex-1">{children}</div>
      <footer className="relative z-10 border-t border-white/5 py-8 text-sm text-stone-500">
        <nav className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-2 px-4">
          <Link href="/" className="transition hover:text-stone-200">Book</Link>
          <Link href="/contact" className="transition hover:text-stone-200">Contact us</Link>
          <Link href="/terms" className="transition hover:text-stone-200">Terms &amp; Conditions</Link>
          <Link href="/refund-policy" className="transition hover:text-stone-200">Cancellation &amp; Refund Policy</Link>
          <Link href="/privacy" className="transition hover:text-stone-200">Privacy Policy</Link>
        </nav>
      </footer>
    </div>
  );
}
