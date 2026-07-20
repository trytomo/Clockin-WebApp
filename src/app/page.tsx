import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function Home() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") redirect("/login?demo=true");
  if (!isSupabaseConfigured()) redirect("/setup");
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  redirect(profile.role === "admin" ? "/admin" : "/employee");
}
