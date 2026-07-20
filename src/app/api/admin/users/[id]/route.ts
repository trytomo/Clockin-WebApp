import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({ isActive: z.boolean() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getSessionProfile();
  if (!profile || !profile.is_active || profile.role !== "admin") return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null)); const { id } = await params;
  if (!parsed.success || !z.uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const admin = createAdminClient();
  const { error: profileError } = await admin.from("profiles").update({ is_active: parsed.data.isActive }).eq("id", id).eq("role", "employee");
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 409 });
  const { error: authError } = await admin.auth.admin.updateUserById(id, { ban_duration: parsed.data.isActive ? "none" : "876000h" });
  if (authError) return NextResponse.json({ error: authError.message }, { status: 409 });
  return NextResponse.json({ ok: true });
}

