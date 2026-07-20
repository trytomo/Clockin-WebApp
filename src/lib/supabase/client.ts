"use client";

import { createBrowserClient } from "@supabase/ssr";
import { requirePublicSupabaseConfig } from "@/lib/supabase/config";

export function createClient() {
  const { url, key } = requirePublicSupabaseConfig();
  return createBrowserClient(url, key);
}

