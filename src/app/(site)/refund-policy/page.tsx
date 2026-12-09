import { PolicyPage } from "@/components/policy-page";
import { formatMoney } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Cancellation & Refund Policy" };

export default async function RefundPolicyPage() {
  const s = await getSettings();
  return (
    <PolicyPage title="Cancellation & Refund Policy">
      <h2>Bookings and payment</h2>
      <p>
        A booking for {s.service_name} costs {formatMoney(s.price_paise, s.currency)} and is confirmed only after
        full payment is received online. You will receive a confirmation email once payment succeeds.
      </p>
      <h2>Cancellation by you</h2>
      <p>
        You can cancel a confirmed booking at any time before its start time using the cancellation link in your
        confirmation email.
      </p>
      <h2>No refunds</h2>
      <p>
        <strong>All payments are non-refundable.</strong> If you cancel a booking, or do not attend, the amount paid
        will not be refunded. You accept this policy before paying.
      </p>
      <h2>Cancellation by us</h2>
      <p>
        If {s.business_name} has to cancel a booking, or if a payment is received for a time that was no longer
        available, we will contact you and either reschedule the booking or issue a full refund to the original
        payment method within 5–7 business days.
      </p>
      <h2>Failed or incomplete payments</h2>
      <p>
        If money is deducted but your booking is not confirmed, the payment is automatically reversed by the payment
        gateway or refunded by us within 5–7 business days.
      </p>
      <h2>Questions</h2>
      <p>Contact us at <a className="underline" href={`mailto:${s.contact_email}`}>{s.contact_email}</a>.</p>
    </PolicyPage>
  );
}
