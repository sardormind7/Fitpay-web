# FITPAY Project Status

## Data cleanup

- Removed seeded fictional members and all seeded payments, subscriptions, plans, branches, attendance, expenses, and notifications.
- Removed seed generation and automatic data initialization.
- The legacy `fitpay-demo-v1` localStorage key is removed on app startup. `fitpay-theme`, Supabase authentication keys, and unrelated browser storage are preserved.
- No seeded or fallback records are used. Dashboard totals and page lists begin empty and derive from application state.
- Supabase client/authentication setup, the initial migration, and RLS policies were left unchanged.

## Application features retained

- Member search and filters, member profile, add/edit/archive, membership renewal, payment entry/refunds, and balance calculations.
- Gym, branch, and plan creation.
- Attendance, expenses, reports, PDF/XLSX/CSV exports, and in-app notifications.
- Dashboard totals, empty charts/tables, responsive navigation, and theme preference.

## Liquid Glass redesign

- Added a single locally bundled mountain-and-ocean atmosphere with readable dark and light overlays.
- Consolidated the global CSS into shared glass, surface, form, table, notification, and layout styles.
- Refined the dashboard hierarchy and responsive behavior while retaining data-derived statistics and empty states.
- Preserved the existing Framer Motion transitions and reduced-motion preference support.

## Setup and data persistence

Run `npm install` and `npm run dev`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to use Supabase authentication; protected pages require a valid session.

Business records are held in memory during the current page session only. Refreshing clears them. Supabase persistence for gyms and business records is not implemented and must be completed before using FITPAY with real operational data. No email, Telegram, or push notifications are connected.

## Supabase next steps

1. Configure `.env` with the project URL and anon key.
2. Enable Email/Password authentication and configure redirect URLs.
3. Apply `supabase/migrations/202612120001_initial_fitpay.sql`.
4. Implement a typed Supabase repository for business records, scope every query by authenticated gym membership, and test the existing RLS policies before production use.

Do not use a service-role key in the browser. The migration and policies were not changed or removed during demo-data cleanup.

## Verification

- `npm run lint` — passed after the redesign.
- `npm run build` — passed after the redesign; Vite reports the existing large report-export chunk warning.
- Browser smoke check — the current source renders the updated app shell and sign-in page with the local atmospheric background and glass styling.
- Browser smoke check — dark/light theme toggle works, and the 390px mobile viewport has no horizontal overflow.
- Protected dashboard pages were not visually verified because no Supabase credentials or authenticated session are configured.
- Browser smoke check — the legacy `fitpay-demo-v1` key was removed on reload; an unrelated test key and `fitpay-theme` were preserved. The test key was removed afterward.
- Browser smoke check — unauthenticated access redirects to sign-in; sign-in reports missing Supabase configuration instead of silently authenticating.
- Authenticated empty-page CRUD could not be exercised because no Supabase credentials/session are configured. Business-record persistence remains an explicit next-phase limitation.
