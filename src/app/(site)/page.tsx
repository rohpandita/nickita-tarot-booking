import { BookingFlow } from "@/components/booking-flow";
import { isRazorpayConfigured } from "@/lib/env";
import { describeHours, formatMoney } from "@/lib/format";
import { getBlockedDates, getSettings } from "@/lib/settings";
import { bookableDates } from "@/lib/slots";

export default async function Home() {
  const [settings, blocked] = await Promise.all([getSettings(), getBlockedDates()]);
  const dates = bookableDates(settings, new Set(blocked.map((b) => b.date)));

  return (
    <main className="mx-auto max-w-5xl px-5 pb-20 pt-8 sm:pt-14">
      <header className="animate-rise-in mx-auto max-w-2xl text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.2em] text-rose-200/80">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-300" /> {settings.business_name}
        </p>
        <h1 className="mt-6 font-display text-4xl leading-tight text-white sm:text-6xl">
          {settings.service_name}
          <span className="block bg-gradient-to-r from-rose-200 via-pink-300 to-fuchsia-300 bg-clip-text italic text-transparent">
            under the evening sky
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-stone-400 sm:text-lg">
          {settings.service_description}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-sm">
          <Chip>{formatMoney(settings.price_paise, settings.currency)}</Chip>
          <Chip>{settings.slot_minutes} minutes</Chip>
          <Chip>{describeHours(settings.weekly_hours) || "No sessions scheduled"}</Chip>
        </div>
      </header>

      <div className="animate-rise-in mt-14 [animation-delay:120ms]">
        <BookingFlow
          dates={dates}
          timezone={settings.timezone}
          priceLabel={formatMoney(settings.price_paise, settings.currency)}
          holdMinutes={settings.hold_minutes}
          paymentsEnabled={isRazorpayConfigured()}
        />
      </div>
    </main>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-stone-200 backdrop-blur">{children}</span>;
}
