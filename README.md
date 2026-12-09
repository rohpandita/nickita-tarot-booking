# 🔮 Nickita Tarot Card Reading: Online Booking

A booking website for weekend evening tarot sessions. Visitors pick a date and time, pay online, and get an email
confirmation. They don't need an account. They can cancel from a link in their email, but **payments are not refunded**.
The owner manages bookings, prices and opening hours from a private admin panel.

When a booking is paid, cherry-blossom petals fall across the confirmation page 🌸

---

## Contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [API keys and environment variables](#api-keys-and-environment-variables)
4. [How a booking works](#how-a-booking-works)
5. [Project structure](#project-structure)
6. [Getting started (local)](#getting-started-local)
7. [Deploying to Vercel](#deploying-to-vercel)
8. [Going live checklist](#going-live-checklist)
9. [Security](#security)

---

## Features

**For customers**
- Choose a date and an available time slot (default: Saturdays and Sundays, 8–10 pm IST).
- Book with just a name and email. No sign-up needed.
- Pay securely with UPI, cards or netbanking through Razorpay.
- Get a confirmation email with a secure **cancel link**.
- The no-refund policy is shown and must be accepted before paying.

**For the owner (`/admin`)**
- Log in with email and password. Only allow-listed emails can get in.
- See all bookings, filter by status or upcoming/past, and search by name, email or phone.
- Cancel bookings (optionally emailing the customer) and resend confirmation emails.
- Change the price, slot length, opening hours, booking window, notice period and business details.
- Block dates for holidays.

**Built-in safeguards**
- **No double bookings:** the database itself refuses overlapping bookings, even if two people pay at the same instant.
- **Payment verified on the server:** a booking is confirmed only after the server checks the payment with Razorpay, never just because the browser says so.
- **Unpaid slots are released:** a slot is held for 15 minutes while the customer pays, then freed automatically.
- **Exactly one confirmation email:** it's sent once, even though the browser and Razorpay both report the same payment.

---

## Technology stack

| Technology | What it does in this project | Website |
|---|---|---|
| **Next.js 16** (React 19, TypeScript) | The website and its backend. Pages, API routes and server actions all live in one codebase. | [nextjs.org](https://nextjs.org) |
| **Tailwind CSS 4** | Styling: the night-sky theme, glass cards and responsive layout. | [tailwindcss.com](https://tailwindcss.com) |
| **Supabase** (PostgreSQL) | The database: bookings, settings, blocked dates. Also handles **admin login** (Supabase Auth). | [supabase.com](https://supabase.com) |
| **Razorpay** | Payment gateway for India (UPI, cards, netbanking, wallets). Creates orders, runs the checkout popup and sends payment webhooks. | [razorpay.com](https://razorpay.com) |
| **Resend** | Sends the booking confirmation and cancellation emails. | [resend.com](https://resend.com) |
| **Vercel** | Hosts the website. Deploys automatically on every push to GitHub. | [vercel.com](https://vercel.com) |
| **Zod** | Checks every form and API input before it's used. | [zod.dev](https://zod.dev) |
| **date-fns / date-fns-tz** | Builds time slots in the business's timezone (Asia/Kolkata). | [date-fns.org](https://date-fns.org) |
| **HTML Canvas** | The sakura petal animation. Hand-written, with no animation library. | n/a |

### How the pieces connect

```
                ┌──────────────────────────── Vercel ────────────────────────────┐
  Customer ───▶ │  Next.js website  ──▶  API routes / server actions             │
  (browser)     │      │                    │          │            │            │
                │      │                    ▼          ▼            ▼            │
                └──────┼──────────────── Supabase ── Razorpay ──── Resend ───────┘
                       │                (database,   (payments)   (emails)
                       │                 admin login)    │
                       └──── Razorpay checkout popup ◀───┘
                                                         │
                                Razorpay webhook ────────┘  (server-to-server payment confirmation)
```

---

## API keys and environment variables

The app reads its keys from **environment variables**:
- **Locally:** a file called `.env.local`, which is never committed to git.
- **On Vercel:** *Project → Settings → Environment Variables*.

Copy `.env.example` to `.env.local` and fill it in. Each variable is explained below.

> 🔐 **"Secret"** means the value must never be shared, committed, or put in browser code.
> Variables starting with `NEXT_PUBLIC_` are visible in the browser by design, so only non-secret values go there.

### Website

| Variable | Secret? | Purpose | Where to get it |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | No | The site's public address. Used to build the cancel links in emails. | `http://localhost:3000` locally, your Vercel or custom domain in production |

### Supabase (database and admin login)

| Variable | Secret? | Purpose | Where to get it |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | No | Address of your Supabase project. | Supabase → Project Settings → Data API → *Project URL* (without `/rest/v1/`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Used **only for admin login**. It can't read any table, because Row Level Security blocks it. | Project Settings → API Keys → *Publishable key* (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | 🔐 **Yes** | Full database access, used **only on the server** to read and write bookings. | Project Settings → API Keys → *Secret key* (`sb_secret_…`) |
| `ADMIN_EMAILS` | No | Comma-separated emails allowed into `/admin`. Anyone else is refused, even with a valid login. | Your own email(s) |
| `ADMIN_NOTIFY_EMAIL` | No | *Optional.* Gets an email for every new booking, customer cancellation or payment problem. | Any inbox |

### Razorpay (payments)

| Variable | Secret? | Purpose | Where to get it |
|---|---|---|---|
| `RAZORPAY_KEY_ID` | No | Identifies your account to the checkout popup. `rzp_test_…` = test mode, `rzp_live_…` = real money. | Razorpay Dashboard → Account & Settings → API Keys |
| `RAZORPAY_KEY_SECRET` | 🔐 **Yes** | Creates orders, fetches and captures payments, and verifies payment signatures. | Shown **once** when you generate the key |
| `RAZORPAY_WEBHOOK_SECRET` | 🔐 **Yes** | Proves that webhook calls really come from Razorpay. | A random string **you choose** when adding the webhook in Razorpay → Webhooks |

> If the Razorpay keys are empty, the website still works: the Pay button shows *"Online payments are not set up yet"*.
> **Test keys work without a bank account or KYC.**

### Resend (email)

| Variable | Secret? | Purpose | Where to get it |
|---|---|---|---|
| `RESEND_API_KEY` | 🔐 **Yes** | Sends confirmation and cancellation emails. Use a **"Sending access"** key. | resend.com → API Keys → Create |
| `EMAIL_FROM` | No | The sender shown to customers, e.g. `Nickita Tarot Card Reading <bookings@yourdomain.com>`. | Use `onboarding@resend.dev` until you verify your own domain |

> Until a domain is verified in Resend, emails can only be delivered to **your own Resend account email**.
> If `RESEND_API_KEY` is empty, emails are printed in the terminal instead of being sent.

### App secret

| Variable | Secret? | Purpose | How to create it |
|---|---|---|---|
| `CANCEL_TOKEN_SECRET` | 🔐 **Yes** | Signs the cancel links so nobody can cancel someone else's booking. Changing it invalidates all existing cancel links. | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

---

## How a booking works

```
1. Customer picks a slot ──▶ POST /api/bookings
        • checks the slot is offered and free
        • database holds it for 15 min (status: pending)
        • creates a Razorpay order
2. Razorpay popup opens ──▶ customer pays
3a. Browser ──▶ POST /api/payments/verify      ┐  both call finalizePayment():
3b. Razorpay ──▶ POST /api/webhooks/razorpay   ┘  verify signature → fetch payment from Razorpay
                                                  → mark confirmed → send email once
4. Customer sees "You're booked!" 🌸 and gets the confirmation email
```

| Status | Meaning |
|---|---|
| `pending` | Slot is held while the customer pays |
| `confirmed` | Paid and booked |
| `cancelled` | Cancelled by the customer or admin. No refund. |
| `expired` | Not paid in time, so the slot was released |
| `payment_conflict` | Paid, but the slot was no longer available (e.g. paid after the hold expired). The admin panel highlights these: contact the customer and refund or reschedule from the Razorpay dashboard. |

---

## Project structure

```
supabase/
  schema.sql                 Database tables, the double-booking constraint and booking functions (run once)
  grants.sql                 Table permissions for newer Supabase projects
src/
  app/
    (site)/                  Public website (night-sky theme)
      page.tsx               Booking page
      booking/[id]/          "You're booked!" page with sakura rain
      cancel/[token]/        Customer cancellation page
      contact, terms, refund-policy, privacy/   Policy pages (needed for Razorpay approval)
    admin/                   Admin login, bookings list, settings
    api/
      availability/          Free slots for a date
      bookings/              Create booking + Razorpay order; release; cancel
      payments/verify/       Confirms payment after checkout
      webhooks/razorpay/     Razorpay → server payment notifications
  components/                Booking form, sakura rain, night sky, and more
  lib/
    bookings.ts              Booking and payment logic (finalizePayment, cancelBooking…)
    razorpay.ts              Razorpay client and signature checks
    email.ts                 Email templates (Resend)
    slots.ts                 Time-slot generation in the business timezone
    tokens.ts                Signed cancel links
    supabase/                Database client (secret key) and auth client (admin login)
  proxy.ts                   Protects /admin routes
```

---

## Getting started (local)

**Requirements:** Node.js 20 or newer, and free accounts on Supabase, Razorpay and Resend.

1. **Install**
   ```bash
   git clone https://github.com/rohpandita/nickita-tarot-booking.git
   cd nickita-tarot-booking
   npm install
   ```
2. **Database:** Supabase → SQL Editor → paste in `supabase/schema.sql` → *Run*.
3. **Admin user:**
   - Supabase → Authentication → Users → *Add user*. Enter your email and a password, and tick *Auto Confirm User*.
   - Then turn **off** *Allow new users to sign up* (Authentication → Sign In / Providers).
4. **Keys:** `cp .env.example .env.local` and fill in every value (see [API keys](#api-keys-and-environment-variables)).
5. **Run**
   ```bash
   npm run dev
   ```
   - Website: http://localhost:3000
   - Admin: http://localhost:3000/admin
   - Test payment: in the Razorpay popup choose UPI and enter `success@razorpay`.

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Check code style |

---

## Deploying to Vercel

1. Vercel → **Add New → Project** → import this GitHub repository.
2. Add all variables from `.env.local` under **Settings → Environment Variables**. Set `NEXT_PUBLIC_SITE_URL` to the Vercel URL.
3. **Deploy.** After that, every `git push` redeploys automatically.
4. Razorpay → **Webhooks → Add New Webhook**:
   - URL: `https://YOUR-DOMAIN/api/webhooks/razorpay`
   - Secret: the same value as `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `order.paid`

> Vercel's free Hobby plan is for non-commercial use. Upgrade to **Pro** before taking real payments.

---

## Going live checklist

- [ ] Fill in business name, contact email, phone and address in **Admin → Settings**. These appear on the policy pages Razorpay reviews.
- [ ] Complete **Razorpay KYC** (PAN, bank account, website URL).
- [ ] Generate **Live** API keys and replace the test keys in Vercel.
- [ ] Add the webhook again in **Live mode** (live and test webhooks are separate).
- [ ] Buy a domain, **verify it in Resend**, and set `EMAIL_FROM` to an address on it.
- [ ] Review the Terms, Refund and Privacy page wording for your business.
- [ ] Do one real ₹1 test booking (temporarily set the price to ₹1 in Admin → Settings).

---

## Security

- **Row Level Security** is on for every table, with no public policies: browsers cannot read or write data directly. All data access goes through the server, after it runs its own checks.
- Payments are confirmed only after **verifying Razorpay's signature** and **fetching the payment from Razorpay's API**.
- Webhooks are rejected unless their **HMAC signature** matches.
- Cancel links are **HMAC-signed** and can't be guessed or forged. Cancelling needs a button press, so email scanners that open links can't cancel bookings by accident.
- Admin access requires a **Supabase login** *and* an email on the `ADMIN_EMAILS` allowlist.
- `.env.local` is git-ignored. **Never commit real keys.** If a key leaks, regenerate it in the provider's dashboard.

---

© Nickita Tarot Card Reading. All rights reserved.
