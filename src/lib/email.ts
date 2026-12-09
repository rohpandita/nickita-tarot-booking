import "server-only";
import { Resend } from "resend";
import { formatMoney, formatSlot } from "@/lib/format";
import { cancelUrl } from "@/lib/tokens";
import { siteUrl } from "@/lib/env";
import type { Booking, Settings } from "@/lib/types";

function from(settings: Settings): string {
  return process.env.EMAIL_FROM || `${settings.business_name} <onboarding@resend.dev>`;
}

async function send(to: string, subject: string, html: string, settings: Settings): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn(`[email] RESEND_API_KEY not set. Would have sent "${subject}" to ${to}.`);
    return;
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: from(settings),
    to,
    subject,
    html,
    replyTo: settings.contact_email || undefined,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
}

function escape(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(settings: Settings, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px">
    <div style="background:#fff;border-radius:12px;padding:32px;border:1px solid #e7e5e4">
      <p style="margin:0 0 24px;font-weight:bold;font-size:18px">${escape(settings.business_name)}</p>
      ${body}
    </div>
    <p style="font-size:12px;color:#78716c;text-align:center;margin-top:16px">
      ${escape(settings.business_name)}${settings.contact_email ? ` · ${escape(settings.contact_email)}` : ""}
    </p>
  </div></body></html>`;
}

function details(booking: Booking, settings: Settings): string {
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
    <tr><td style="padding:6px 0;color:#78716c">Service</td><td style="padding:6px 0">${escape(settings.service_name)}</td></tr>
    <tr><td style="padding:6px 0;color:#78716c">When</td><td style="padding:6px 0">${escape(formatSlot(booking.slot_start, booking.slot_end, settings.timezone))}</td></tr>
    <tr><td style="padding:6px 0;color:#78716c">Name</td><td style="padding:6px 0">${escape(booking.customer_name)}</td></tr>
    <tr><td style="padding:6px 0;color:#78716c">Amount</td><td style="padding:6px 0">${escape(formatMoney(booking.amount_paise, booking.currency))}</td></tr>
    <tr><td style="padding:6px 0;color:#78716c">Reference</td><td style="padding:6px 0;font-family:monospace">${booking.id.slice(0, 8).toUpperCase()}</td></tr>
  </table>`;
}

export async function sendConfirmationEmail(booking: Booking, settings: Settings): Promise<void> {
  const html = layout(
    settings,
    `<h1 style="font-size:22px;margin:0 0 8px">Your booking is confirmed</h1>
     <p style="margin:0;color:#57534e">Hi ${escape(booking.customer_name)}, thanks for your payment. See you then!</p>
     ${details(booking, settings)}
     <p style="font-size:14px;color:#57534e">Can't make it? You can cancel using the button below.
       <strong>Please note: cancellations are not refunded.</strong></p>
     <p><a href="${cancelUrl(booking.id)}" style="display:inline-block;padding:10px 18px;border:1px solid #d6d3d1;border-radius:8px;color:#1c1917;text-decoration:none;font-size:14px">Cancel booking</a></p>`,
  );
  await send(booking.customer_email, `Booking confirmed – ${formatSlot(booking.slot_start, booking.slot_end, settings.timezone)}`, html, settings);
}

export async function sendCancellationEmail(booking: Booking, settings: Settings): Promise<void> {
  const html = layout(
    settings,
    `<h1 style="font-size:22px;margin:0 0 8px">Your booking has been cancelled</h1>
     <p style="margin:0;color:#57534e">Hi ${escape(booking.customer_name)}, this booking is now cancelled.
       ${booking.cancelled_by === "admin" ? `It was cancelled by ${escape(settings.business_name)}. Please contact us if you have questions.` : ""}</p>
     ${details(booking, settings)}
     <p style="font-size:14px;color:#57534e">As per our cancellation policy, no refund is issued for cancelled bookings.</p>
     <p><a href="${siteUrl()}" style="color:#1c1917">Make a new booking</a></p>`,
  );
  await send(booking.customer_email, "Booking cancelled", html, settings);
}

/** Optional heads-up to the business owner. Set ADMIN_NOTIFY_EMAIL to enable. */
export async function sendAdminNotification(subject: string, booking: Booking, settings: Settings): Promise<void> {
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!to) return;
  const html = layout(
    settings,
    `<h1 style="font-size:20px;margin:0 0 8px">${escape(subject)}</h1>
     ${details(booking, settings)}
     <p style="font-size:14px">Email: ${escape(booking.customer_email)}${booking.customer_phone ? `<br>Phone: ${escape(booking.customer_phone)}` : ""}</p>
     <p><a href="${siteUrl()}/admin" style="color:#1c1917">Open admin panel</a></p>`,
  );
  await send(to, subject, html, settings);
}
