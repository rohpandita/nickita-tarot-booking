import { PolicyPage } from "@/components/policy-page";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <PolicyPage title="Privacy Policy">
      <p>This policy explains how {s.business_name} handles your personal information.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Your name, email address and (optionally) phone number and notes you enter when booking.</li>
        <li>Booking details: date, time, amount and payment reference.</li>
      </ul>
      <p>Card, UPI and bank details are entered directly with Razorpay and are never stored by us.</p>
      <h2>How we use it</h2>
      <ul>
        <li>To manage your booking and send confirmation and cancellation emails.</li>
        <li>To contact you about your booking if needed.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>
        Only service providers needed to run the booking system: Razorpay (payments), Supabase (database hosting),
        Resend (email delivery) and Vercel (website hosting). We do not sell your data.
      </p>
      <h2>Retention</h2>
      <p>We keep booking records as long as needed for accounting and legal purposes.</p>
      <h2>Your rights</h2>
      <p>
        You can ask us to access, correct or delete your personal data by emailing{" "}
        <a className="underline" href={`mailto:${s.contact_email}`}>{s.contact_email}</a>.
      </p>
    </PolicyPage>
  );
}
