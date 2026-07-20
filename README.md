# Tempo Timesheet

A mobile-first attendance administration app for one company. Employees clock in and out with a fresh GPS reading; administrators manage employees, review and correct attendance, inspect map locations, and export filtered records to CSV.

## Included

- Email/password authentication with secure employee invitations
- Employee clock-in and clock-out using server time and mandatory fresh GPS
- Personal attendance history with Jakarta time display
- Admin summary cards, filters, responsive table, and mobile record cards
- Admin-only corrections with required reasons, overlap prevention, and immutable audit history
- Employee activation/deactivation
- CSV export for the currently selected date, employee, and status filters
- PostgreSQL row-level security and security-definer clock operations
- Vercel deployment configuration using the Singapore region

## Local modes

Tempo supports two Docker-free local modes:

- **Offline demo:** runs entirely in the browser at `/demo`. Attendance is kept in browser storage, GPS can be tested on localhost, and CSV export works. Authentication, invitations, database policies, and audit persistence are not exercised.
- **Connected development:** runs the Next.js application on your computer while a separate hosted Supabase development project provides real Auth and PostgreSQL behavior. Use this mode for acceptance testing before creating production infrastructure.

Do not use the Supabase development project for production data.

## 1. Create the development database

1. Create a separate Supabase project named **Tempo Development**. Choose the Singapore region when available.
2. Open **SQL Editor** and run the files in `supabase/migrations` in numeric order: `001_initial.sql`, `002_sessions_breaks_submission.sql`, then `003_service_role_profile_access.sql`.
3. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000`. Add `http://localhost:3000/auth/callback` to the allowed redirect URLs.
4. Disable public self-signup in Supabase Authentication. Employees should enter through administrator invitations only.

## 2. Configure the application

For connected development, copy `.env.example` to `.env.local` and supply values from the **Tempo Development** project:

```env
NEXT_PUBLIC_DEMO_MODE=false
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Keep `SUPABASE_SERVICE_ROLE_KEY` server-side. Never expose it through a `NEXT_PUBLIC_` variable.

For the offline demo instead, `.env.local` only needs:

```env
NEXT_PUBLIC_DEMO_MODE=true
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## 3. Bootstrap the first administrator

Create the first user in **Supabase → Authentication → Users → Add user**. The database trigger creates an employee profile automatically. Promote that account in SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'admin@yourcompany.com';
```

The administrator can then sign in and invite every employee from the **Employees** screen.

## 4. Run locally without Docker

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`. With demo mode enabled, the root route opens the local demo automatically. With connected development enabled, it opens the real login flow backed by Tempo Development.

Browser GPS works on `localhost` after permission is granted. Real-phone testing over a local network should wait for an HTTPS preview because a plain LAN address is not a reliable secure context for browser geolocation.

## 5. Deploy later, after local acceptance

1. Push this project to a Git repository and import it into Vercel.
2. Add all four environment variables from `.env.local` to the Vercel project.
3. Change `NEXT_PUBLIC_SITE_URL` to the final HTTPS URL.
4. Add that URL and its `/auth/callback` path to Supabase Authentication redirect URLs.
5. Deploy, then test an invitation and a clock event on a physical phone.

## Attendance rules

- Server time is authoritative; the device supplies GPS evidence only.
- GPS must be valid and captured no more than 60 seconds before submission.
- An employee can have only one open shift.
- Clock-out requires an open shift.
- Admin corrections cannot overlap another shift for the same employee.
- Removing a clock-out through correction also removes the corresponding clock-out GPS fields.
- Location is requested only after the employee presses Clock In or Clock Out; there is no background tracking.

## Validation checklist

- Employee invitation, password setup, sign-in, sign-out, deactivation, and reactivation
- Admin and employee route/API boundaries
- Successful clock-in/out and rejection of duplicates, stale GPS, denied GPS, and clock-out without an open shift
- Jakarta display times and server-generated official timestamps
- Correction reason, audit preservation, recalculated duration, and overlap rejection
- Employee/date/status filters, map links, responsive layouts, and CSV fields
- Real-device GPS flow over the production HTTPS URL

## Main project areas

- `src/app/employee` — employee timesheet and clock experience
- `src/app/admin` — administration dashboard and employee management
- `src/app/api` — protected clock, invitation, correction, access, and export operations
- `supabase/migrations` — schema, database functions, constraints, audit log, and row-level security
