-- Server-only admin routes use the service-role client to manage employee profiles.
-- RLS bypass does not replace PostgreSQL table privileges.
grant usage on schema public to service_role;
grant select, update on table public.profiles to service_role;
