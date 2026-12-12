# FITPAY

Responsive gym-management application with a Liquid Glass interface, Supabase authentication scaffolding, reporting, and gym operations.

The interface uses a consistent, locally bundled mountain-and-ocean backdrop with frosted glass surfaces, dark/light theme support, reduced-motion handling, and responsive navigation. The dashboard presents a single revenue chart and up to five data-derived KPIs; empty data remains empty rather than being replaced with sample values.

## Run locally

Requirements: Node.js 20+.

```powershell
npm install
npm run dev
```

Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` to use the existing Supabase authentication flow. Protected pages require an authenticated Supabase session. Without Supabase configuration, the sign-in form remains available and explains the missing setup.

Business records start empty. The current `applicationRepository` keeps records entered during the active page session in memory only; records clear on refresh. Persistent business-record reads and writes through Supabase are not implemented yet. This avoids creating or presenting fabricated data as real records.

The app removes the legacy `fitpay-demo-v1` localStorage key only. Theme preference (`fitpay-theme`), Supabase authentication storage, and unrelated browser storage are preserved.

## Available functionality

- Member search and filtering, profiles, editing, safe archiving, subscription renewal, and payment recording.
- Gym, branch, and membership-plan entry.
- Attendance check-in/check-out, expense entry, dashboard totals, and in-app notifications.
- Downloadable PDF, `.xlsx`, and CSV reports for revenue periods, payments, balances, expenses, members, attendance, and subscriptions.
- Dark and light themes with responsive navigation.
- Premium glass styling across the app shell, forms, tables, dialogs, notifications, and dashboard.

## Supabase setup

The existing Supabase client, authentication flow, initial schema migration, and RLS policies are retained.

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Enable Email/Password auth and configure redirect URLs.
4. Apply `supabase/migrations/202612120001_initial_fitpay.sql` using the SQL Editor or Supabase CLI:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

The next development phase must implement and test a Supabase-backed business repository before relying on records across refreshes or users. Never expose a Supabase service-role key in the frontend.

## Build and lint

```powershell
npm run build
npm run lint
```

See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for implementation scope, limitations, and verification.

## Vercel

Set the build command to `npm run build`, output directory to `dist`, and retain the SPA rewrite in `vercel.json`.
