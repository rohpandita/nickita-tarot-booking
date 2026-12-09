import Link from "next/link";
import { CancelButton } from "@/components/cancel-button";
import { getBooking } from "@/lib/bookings";
import { formatMoney, formatSlot } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { verifyCancelToken } from "@/lib/tokens";

export default async function CancelPage({ params }: PageProps<"/cancel/[token]">) {
  const { token } = await params;
  const bookingId = verifyCancelToken(decodeURIComponent(token));
  const booking = bookingId ? await getBooking(bookingId) : null;

  if (!booking) {
    return (
      <Shell title="Link not valid">
        <p className="text-stone-600">This cancellation link is invalid. Please use the link from your confirmation email.</p>
      </Shell>
    );
  }

  const settings = await getSettings();
  const when = formatSlot(booking.slot_start, booking.slot_end, settings.timezone);
  const canCancel = booking.status === "confirmed" && new Date(booking.slot_start) > new Date();

  return (
    <Shell title={booking.status === "cancelled" ? "Booking already cancelled" : "Cancel your booking"}>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-stone-500">When</dt><dd>{when}</dd></div>
        <div className="flex justify-between"><dt className="text-stone-500">Name</dt><dd>{booking.customer_name}</dd></div>
        <div className="flex justify-between"><dt className="text-stone-500">Paid</dt><dd>{formatMoney(booking.amount_paise, booking.currency)}</dd></div>
      </dl>
      {canCancel ? (
        <>
          <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Cancellations are not refunded.</strong> If you cancel, you will not get your payment back.
          </p>
          <CancelButton token={decodeURIComponent(token)} />
        </>
      ) : booking.status !== "cancelled" ? (
        <p className="mt-6 text-sm text-stone-600">This booking can no longer be cancelled online.</p>
      ) : null}
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-2xl bg-white p-8 ring-1 ring-stone-200">
        <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
        {children}
        <Link href="/" className="mt-8 inline-block text-sm underline">Back to booking page</Link>
      </div>
    </main>
  );
}
