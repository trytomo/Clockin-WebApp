import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("employee");
  return <AppShell profile={profile}>{children}</AppShell>;
}

