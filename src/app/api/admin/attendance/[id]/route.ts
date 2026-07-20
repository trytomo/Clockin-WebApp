import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ clockInAt: z.iso.datetime(), clockOutAt: z.iso.datetime().nullable(), reason: z.string().trim().min(5).max(500) }).refine((value) => !value.clockOutAt || new Date(value.clockOutAt) > new Date(value.clockInAt), { message: "Clock out must be after clock in." });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const profile = await getSessionProfile(); if (!profile || !profile.is_active || profile.role !== "admin") return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body = schema.safeParse(await request.json().catch(() => null)); const { id } = await params;
  if (!body.success || !z.uuid().safeParse(id).success) return NextResponse.json({ error: body.error?.issues[0]?.message || "Invalid correction." }, { status: 400 });
  const supabase = await createClient(); const { error } = await supabase.rpc("admin_correct_attendance", { p_record_id: id, p_clock_in_at: body.data.clockInAt, p_clock_out_at: body.data.clockOutAt, p_reason: body.data.reason });
  if (error) return NextResponse.json({ error: error.message }, { status: 409 });
  return NextResponse.json({ ok: true });
}

