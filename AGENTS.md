# Tempo Timesheet

- Next is `16.2.10`; before changing framework behavior, read `node_modules/next/dist/docs/` because this repo follows that version's APIs and deprecations.
- App Router lives under `src/app`; `src/app/page.tsx` is the root redirector, and `src/app/admin` and `src/app/employee` are the gated app entrypoints.
- Supabase is the backend. Keep the migration order: `supabase/migrations/001_initial.sql` then `002_sessions_breaks_submission.sql`.
- `README.md` is the source of truth for setup and domain rules. Key rules: server time is authoritative, GPS must be fresh, one open shift per employee, breaks use server time, and clock-out leaves a draft session until summary + confirmation.
- Employee invites are created through `/api/admin/users/invite`; the temporary password is returned once and `must_change_password` is enforced in `profiles`.
- Bootstrap the first admin manually in Supabase by creating a user, then promoting the profile role to `admin`.
- Use `pnpm dev`, `pnpm build`, and `pnpm lint`. `pnpm build` currently passes; `pnpm lint` currently fails on `src/components/demo-app.tsx` with the React 19 `set-state-in-effect` rule and has two hook-deps warnings in `clock-control.tsx` and `demo-app.tsx`.
- On this Windows setup, PowerShell script execution is restricted. If `pnpm` does not run, use `cmd.exe /c pnpm.CMD ...`.
- Keep secrets out of git. Env files are ignored by `.gitignore`; `.env.example` is the tracked template.
