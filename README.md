# Booking app

Customers pick a date and time, pay with Razorpay, and get an email confirmation.
There's no customer login. Customers can cancel from the link in their email, with **no refund**.
Admins manage bookings and settings at `/admin`.

**Stack:** Next.js 16 · Supabase (database and admin login) · Razorpay (payments) · Resend (email) · Vercel (hosting)

---

## Setup (one time)

### 1. Database (Supabase)
1. Supabase dashboard → your project → **SQL Editor** → **New query**.
2. Paste all of `supabase/schema.sql` and click **Run**.
3. **Project Settings → API Keys**: copy the **Project URL**, the **Publishable key** and the **Secret key**.

### 2. Admin user (Supabase)
1. **Authentication → Users → Add user → Create new user**. Enter your email and a strong password, and tick **Auto Confirm User**.
2. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up", so nobody else can create an account.
3. Put the same email in `ADMIN_EMAILS`.

### 3. Razorpay (test mode, no bank account needed)
1. Razorpay dashboard → switch to **Test Mode**.
2. **Account & Settings → API Keys → Generate Test Key**. Copy the Key ID and Secret.
3. Webhooks are set up after deploying (step 6).

### 4. Environment variables
```bash
cp .env.example .env.local     # then fill in the values
```

### 5. Run locally
```bash
npm install
npm run dev
```
- Booking site: http://localhost:3000
- Admin: http://localhost:3000/admin
- Test payments: use the test card or UPI details shown in Razorpay's test-mode checkout (e.g. UPI `success@razorpay`).

### 6. Deploy to Vercel
1. Push this repo to GitHub, then go to Vercel → **Add New → Project** → import it.
2. Add every variable from `.env.local` under **Settings → Environment Variables**. Set `NEXT_PUBLIC_SITE_URL` to your Vercel URL.
3. Razorpay → **Webhooks → Add New Webhook**:
   - URL: `https://YOUR-DOMAIN/api/webhooks/razorpay`
   - Secret: any random string. Put the same value in `RAZORPAY_WEBHOOK_SECRET`.
   - Events: `payment.captured`, `order.paid`
   - Do this separately in Test Mode and later in Live Mode.

### 7. Going live (later)
1. Fill in your business details in **/admin → Settings**: name, contact email and phone, address. These appear on the policy pages Razorpay checks.
2. Complete Razorpay KYC: PAN, bank account, and your website URL.
3. Once approved, generate **Live** API keys, swap them into Vercel, and add the webhook in Live Mode.
4. Verify your domain in Resend and set `EMAIL_FROM=Your Business <bookings@yourdomain.com>`.

---

## How it works

| Requirement | Where |
|---|---|
| Guest booking (name and email, no login) | `src/components/booking-flow.tsx`, `src/app/api/bookings/route.ts` |
| Double-booking prevention | Database overlap constraint `bookings_no_overlap` in `supabase/schema.sql` |
| Slot held while paying, released if unpaid | `hold_minutes` setting, `create_booking_hold()`, checkout `timeout`, `/api/bookings/release` |
| Payment verified server-side only | `/api/payments/verify` (signature + fetch from Razorpay) and `/api/webhooks/razorpay`, both via `finalizePayment()` in `src/lib/bookings.ts` |
| Email sent exactly once | `deliverConfirmation()` in `src/lib/bookings.ts` |
| Secure cancel link, no refund | `src/lib/tokens.ts` (HMAC-signed), `src/app/cancel/[token]` |
| Admin panel | `src/app/admin`, protected by Supabase login and the `ADMIN_EMAILS` allowlist |
| Pages required by Razorpay | `/contact`, `/terms`, `/refund-policy`, `/privacy` |

**Booking statuses:** `pending` (holding the slot, awaiting payment) → `confirmed` (paid) → `cancelled`.
`expired` means the customer didn't pay in time.
`payment_conflict` means the customer paid, but the slot was already gone (e.g. they paid after the hold ran out). The admin panel highlights these: contact the customer and refund or reschedule from the Razorpay dashboard.
