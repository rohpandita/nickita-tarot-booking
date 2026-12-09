export type TimeRange = { start: string; end: string }; // "HH:mm"
export type WeeklyHours = Record<string, TimeRange[]>; // "0" (Sun) .. "6" (Sat)

export type Settings = {
  business_name: string;
  service_name: string;
  service_description: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  timezone: string;
  currency: string;
  price_paise: number;
  slot_minutes: number;
  booking_window_days: number;
  min_notice_minutes: number;
  hold_minutes: number;
  weekly_hours: WeeklyHours;
};

export type BookingStatus = "pending" | "confirmed" | "cancelled" | "expired" | "payment_conflict";

export type Booking = {
  id: string;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  notes: string;
  slot_start: string;
  slot_end: string;
  status: BookingStatus;
  amount_paise: number;
  currency: string;
  hold_expires_at: string;
  policy_accepted_at: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancelled_by: "customer" | "admin" | null;
  confirmation_email_sent_at: string | null;
};

export type Slot = { start: string; end: string }; // ISO strings (UTC)
