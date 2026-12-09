-- Run this in Supabase -> SQL Editor if the app shows "permission denied".
-- Gives ONLY the server (secret key / service_role) access to the tables.
-- Browsers (anon / authenticated) get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.settings, public.bookings, public.blocked_dates to service_role;
revoke all on public.settings, public.bookings, public.blocked_dates from anon, authenticated;
