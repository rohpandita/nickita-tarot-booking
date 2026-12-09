-- =====================================================================
-- Booking app database schema
-- Run this whole file once in Supabase: Dashboard -> SQL Editor -> New query
-- =====================================================================

-- ---------------------------------------------------------------------
-- Settings (exactly one row, editable from the admin panel)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id                  int primary key default 1 check (id = 1),
  business_name       text not null default 'My Business',
  service_name        text not null default 'Appointment',
  service_description text not null default 'Book a session at a time that suits you.',
  contact_email       text not null default 'hello@example.com',
  contact_phone       text not null default '',
  address             text not null default '',
  timezone            text not null default 'Asia/Kolkata',
  currency            text not null default 'INR',
  price_paise         int  not null default 50000 check (price_paise >= 100),   -- 50000 paise = Rs 500
  slot_minutes        int  not null default 60 check (slot_minutes between 5 and 480),
  booking_window_days int  not null default 30 check (booking_window_days between 1 and 365),
  min_notice_minutes  int  not null default 60 check (min_notice_minutes >= 0),
  hold_minutes        int  not null default 15 check (hold_minutes between 5 and 60),
  -- Opening hours per weekday. Keys: 0 = Sunday ... 6 = Saturday.
  weekly_hours        jsonb not null default '{
    "0": [],
    "1": [{"start": "09:00", "end": "17:00"}],
    "2": [{"start": "09:00", "end": "17:00"}],
    "3": [{"start": "09:00", "end": "17:00"}],
    "4": [{"start": "09:00", "end": "17:00"}],
    "5": [{"start": "09:00", "end": "17:00"}],
    "6": [{"start": "10:00", "end": "14:00"}]
  }'::jsonb,
  updated_at          timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Dates when no bookings are possible (holidays etc.)
-- ---------------------------------------------------------------------
create table if not exists public.blocked_dates (
  date       date primary key,
  reason     text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------
do $$ begin
  create type public.booking_status as enum (
    'pending',          -- slot held, waiting for payment
    'confirmed',        -- paid
    'cancelled',        -- cancelled by customer or admin (no refund)
    'expired',          -- payment not completed in time, slot released
    'payment_conflict'  -- paid, but slot was no longer available -> admin must review / refund
  );
exception when duplicate_object then null; end $$;

create table if not exists public.bookings (
  id                         uuid primary key default gen_random_uuid(),
  created_at                 timestamptz not null default now(),
  customer_name              text not null,
  customer_email             text not null,
  customer_phone             text not null default '',
  notes                      text not null default '',
  slot_start                 timestamptz not null,
  slot_end                   timestamptz not null,
  status                     public.booking_status not null default 'pending',
  amount_paise               int  not null,
  currency                   text not null,
  hold_expires_at            timestamptz not null,
  policy_accepted_at         timestamptz not null,
  razorpay_order_id          text unique,
  razorpay_payment_id        text unique,
  paid_at                    timestamptz,
  cancelled_at               timestamptz,
  cancelled_by               text check (cancelled_by in ('customer', 'admin')),
  confirmation_email_sent_at timestamptz,
  check (slot_end > slot_start)
);

create index if not exists bookings_slot_start_idx on public.bookings (slot_start);
create index if not exists bookings_status_idx     on public.bookings (status);
create index if not exists bookings_email_idx      on public.bookings (lower(customer_email));

-- DOUBLE-BOOKING PREVENTION:
-- The database itself refuses two active (pending or confirmed) bookings whose
-- time ranges overlap, even if two customers click "Pay" at the same moment.
do $$ begin
  alter table public.bookings
    add constraint bookings_no_overlap
    exclude using gist (tstzrange(slot_start, slot_end, '[)') with &&)
    where (status in ('pending', 'confirmed'));
exception when duplicate_object or duplicate_table then null; end $$;

-- ---------------------------------------------------------------------
-- Security: Row Level Security ON with NO policies.
-- Browsers can never read/write these tables directly. Only the server
-- (using the secret key) can, after doing its own checks.
-- ---------------------------------------------------------------------
-- Newer Supabase projects don't auto-grant table access, so grant it to the
-- server role only.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.settings, public.bookings, public.blocked_dates to service_role;
revoke all on public.settings, public.bookings, public.blocked_dates from anon, authenticated;

alter table public.settings      enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings      enable row level security;

-- ---------------------------------------------------------------------
-- Expire unpaid holds whose time is up (releases their slots)
-- ---------------------------------------------------------------------
create or replace function public.expire_stale_holds()
returns int
language sql
as $$
  with expired as (
    update public.bookings
       set status = 'expired'
     where status = 'pending'
       and hold_expires_at < now()
    returning 1
  )
  select count(*)::int from expired;
$$;

-- ---------------------------------------------------------------------
-- Atomically hold a slot. Raises SLOT_TAKEN if it overlaps an active booking.
-- ---------------------------------------------------------------------
create or replace function public.create_booking_hold(
  p_name         text,
  p_email        text,
  p_phone        text,
  p_notes        text,
  p_slot_start   timestamptz,
  p_slot_end     timestamptz,
  p_amount_paise int,
  p_currency     text,
  p_hold_minutes int
)
returns public.bookings
language plpgsql
as $$
declare
  b public.bookings;
begin
  perform public.expire_stale_holds();

  insert into public.bookings (
    customer_name, customer_email, customer_phone, notes,
    slot_start, slot_end, amount_paise, currency,
    hold_expires_at, policy_accepted_at
  ) values (
    p_name, lower(p_email), coalesce(p_phone, ''), coalesce(p_notes, ''),
    p_slot_start, p_slot_end, p_amount_paise, p_currency,
    now() + make_interval(mins => p_hold_minutes), now()
  )
  returning * into b;

  return b;
exception
  when exclusion_violation then
    raise exception 'SLOT_TAKEN' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------
-- Mark a booking paid. Safe to call many times (webhook + browser both call it).
-- Returns { booking, newly_confirmed }.
-- ---------------------------------------------------------------------
create or replace function public.confirm_booking_payment(
  p_order_id     text,
  p_payment_id   text,
  p_amount_paise int
)
returns jsonb
language plpgsql
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where razorpay_order_id = p_order_id for update;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Already handled
  if b.status = 'confirmed' or b.razorpay_payment_id is not null then
    return jsonb_build_object('booking', to_jsonb(b), 'newly_confirmed', false);
  end if;

  -- Amount mismatch: never confirm, flag for admin
  if p_amount_paise <> b.amount_paise then
    update public.bookings
       set status = 'payment_conflict', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = b.id returning * into b;
    return jsonb_build_object('booking', to_jsonb(b), 'newly_confirmed', false);
  end if;

  -- Booking was cancelled by admin before payment arrived: flag for admin
  if b.status in ('cancelled', 'payment_conflict') then
    update public.bookings
       set status = 'payment_conflict', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = b.id returning * into b;
    return jsonb_build_object('booking', to_jsonb(b), 'newly_confirmed', false);
  end if;

  -- pending, or expired (paid late): try to confirm. If someone else took the
  -- slot meanwhile, the overlap constraint fires and we flag a conflict.
  begin
    update public.bookings
       set status = 'confirmed', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = b.id returning * into b;
  exception when exclusion_violation then
    update public.bookings
       set status = 'payment_conflict', razorpay_payment_id = p_payment_id, paid_at = now()
     where id = b.id returning * into b;
    return jsonb_build_object('booking', to_jsonb(b), 'newly_confirmed', false);
  end;

  return jsonb_build_object('booking', to_jsonb(b), 'newly_confirmed', true);
end;
$$;

-- Only the server (service role / secret key) may call these functions.
revoke all on function public.expire_stale_holds() from public, anon, authenticated;
revoke all on function public.create_booking_hold(text, text, text, text, timestamptz, timestamptz, int, text, int) from public, anon, authenticated;
revoke all on function public.confirm_booking_payment(text, text, int) from public, anon, authenticated;
grant execute on function public.expire_stale_holds() to service_role;
grant execute on function public.create_booking_hold(text, text, text, text, timestamptz, timestamptz, int, text, int) to service_role;
grant execute on function public.confirm_booking_payment(text, text, int) to service_role;
