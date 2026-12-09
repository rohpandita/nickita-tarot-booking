import { PolicyPage } from "@/components/policy-page";
import { formatMoney } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Terms & Conditions" };

export default async function TermsPage() {
  const s = await getSettings();
  return (
    <PolicyPage title="Terms & Conditions">
      <p>
        These terms apply to bookings made on this website, operated by {s.business_name}
        {s.address ? `, ${s.address}` : ""}. By making a booking you agree to them.
      </p>
      <h2>Service</h2>
      <p>
        {s.service_name}: {s.service_description} Each booking is for one {s.slot_minutes}-minute session at the
        date and time you select. Times are shown in the {s.timezone} time zone.
      </p>
      <h2>Pricing and payment</h2>
      <p>
        The price is {formatMoney(s.price_paise, s.currency)} per booking, inclusive of applicable taxes unless stated
        otherwise. Payments are processed securely by Razorpay. We do not store your card or bank details.
      </p>
      <h2>Service delivery</h2>
      <p>
        No physical goods are shipped. The service is delivered at the booked date and time. Your booking
        confirmation is sent by email immediately after successful payment.
      </p>
      <h2>Cancellations and refunds</h2>
      <p>Please see our <a className="underline" href="/refund-policy">Cancellation &amp; Refund Policy</a>. Payments are non-refundable.</p>
      <h2>Your responsibilities</h2>
      <ul>
        <li>Provide accurate contact details so we can send your confirmation.</li>
        <li>Arrive or join on time. Missed sessions are not refunded.</li>
      </ul>
      <h2>Changes</h2>
      <p>We may update these terms. The version published here at the time of booking applies.</p>
      <h2>Contact</h2>
      <p>Questions? Email <a className="underline" href={`mailto:${s.contact_email}`}>{s.contact_email}</a>.</p>
    </PolicyPage>
  );
}
