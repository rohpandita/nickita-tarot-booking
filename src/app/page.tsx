import { BookingFlow } from "@/components/booking-flow";
import { isRazorpayConfigured } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { getBlockedDates, getSettings } from "@/lib/settings";
import { bookableDates } from "@/lib/slots";

export default async function Home() {
  const [settings, blocked] = await Promise.all([getSettings(), getBlockedDates()]);
  const dates = bookableDates(settings, new Set(blocked.map((b) => b.date)));

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:py-16">
      <header className="mb-10">
        <p className="text-sm font-medium text-stone-500">{settings.business_name}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{settings.service_name}</h1>
        <p className="mt-3 max-w-2xl text-stone-600">{settings.service_description}</p>
        <p className="mt-4 inline-flex items-center gap-3 rounded-full bg-white px-4 py-1.5 text-sm ring-1 ring-stone-200">
          <span className="font-semibold">{formatMoney(settings.price_paise, settings.currency)}</span>
          <span className="text-stone-400">·</span>
          <span>{settings.slot_minutes} minutes</span>
        </p>
      </header>

      <BookingFlow
        dates={dates}
        timezone={settings.timezone}
        priceLabel={formatMoney(settings.price_paise, settings.currency)}
        holdMinutes={settings.hold_minutes}
        paymentsEnabled={isRazorpayConfigured()}
      />
    </main>
  );
}
