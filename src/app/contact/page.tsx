import { PolicyPage } from "@/components/policy-page";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Contact us" };

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <PolicyPage title="Contact us">
      <p>We&apos;re happy to help with any questions about your booking.</p>
      <ul>
        <li><strong>Business:</strong> {s.business_name}</li>
        <li><strong>Email:</strong> <a className="underline" href={`mailto:${s.contact_email}`}>{s.contact_email}</a></li>
        {s.contact_phone && <li><strong>Phone:</strong> {s.contact_phone}</li>}
        {s.address && <li><strong>Address:</strong> {s.address}</li>}
      </ul>
      <p>We aim to reply within 2 business days.</p>
    </PolicyPage>
  );
}
