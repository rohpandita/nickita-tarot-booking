import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { getBooking } from "@/lib/bookings";
import { formatMoney, formatSlot } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function BookingStatusPage({ params }: PageProps<"/booking/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [booking, settings] = await Promise.all([getBooking(id), getSettings()]);
  if (!booking) notFound();

  const when = formatSlot(booking.slot_start, booking.slot_end, settings.timezone);

  const view = {
    confirmed: {
      title: "Booking confirmed 🎉",
      text: `We've emailed a confirmation to ${booking.customer_email}. It includes a link to cancel if needed.`,
    },
    pending: {
      title: "Confirming your payment…",
      text: "This usually takes a few seconds. This page refreshes automatically.",
    },
    expired: {
      title: "Booking not completed",
      text: "We didn't receive payment in time, so this time was released. If money was deducted, it will be handled automatically. Contact us if you need help.",
    },
    cancelled: { title: "Booking cancelled", text: "This booking has been cancelled." },
    payment_conflict: {
      title: "We received your payment",
      text: "Unfortunately the time was taken before your payment completed. We'll contact you shortly to sort this out.",
    },
  }[booking.status];

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      {booking.status === "pending" && <AutoRefresh seconds={3} />}
      <div className="rounded-2xl bg-white p-8 ring-1 ring-stone-200">
        <h1 className="text-2xl font-semibold">{view.title}</h1>
        <p className="mt-2 text-stone-600">{view.text}</p>
        <dl className="mt-6 space-y-2 text-sm">
          <Row label="Service" value={settings.service_name} />
          <Row label="When" value={when} />
          <Row label="Name" value={booking.customer_name} />
          <Row label="Amount" value={formatMoney(booking.amount_paise, booking.currency)} />
          <Row label="Reference" value={booking.id.slice(0, 8).toUpperCase()} />
        </dl>
        <Link href="/" className="mt-8 inline-block text-sm underline">
          Back to booking page
        </Link>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
