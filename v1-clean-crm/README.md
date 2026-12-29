# Yash Honda · Booking & Delivery (Phase 1)

Phase 1 foundation: Next.js 16 + TypeScript + Tailwind 4 + Supabase.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and set the Supabase URL, anon key and service role key.
3. Run `supabase/migrations/0001_init.sql` in the Supabase SQL editor, then `supabase/seed.sql`.
4. Create staff users in Supabase Auth with email `<mobile>@yashhonda.local` and password equal to the mobile number, then add matching rows in `profiles`.
5. `npm run dev`

## Design

Mobile-first, light theme only. Red (`#CC0000`) and white. Headers and section content are centre-aligned. Screens mirror the approved HTML prototypes in the parent folder.

## Notes

- Notifications are in-app only. No email, SMS or web push.
- Automatic document edge detection is deferred (see spec Appendix D).
