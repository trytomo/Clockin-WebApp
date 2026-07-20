import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { attendanceStatus, csvEscape, formatDuration } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/types";

type ExportRecord = AttendanceRecord & { attendance_audit_logs?: { reason: string; corrected_at: string }[] };

export async function GET(request: Request) {
  const profile = await getSessionProfile(); if (!profile || !profile.is_active || profile.role !== "admin") return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const url = new URL(request.url); const from = url.searchParams.get("from"); const to = url.searchParams.get("to"); const employee = url.searchParams.get("employee"); const status = url.searchParams.get("status") as AttendanceStatus | null;
  let query = (await createClient()).from("attendance_records").select("*, profiles!attendance_records_employee_id_fkey(full_name,email), attendance_audit_logs(reason,corrected_at)").order("clock_in_at", { ascending: false });
  if (from) query = query.gte("clock_in_at", `${from}T00:00:00+07:00`); if (to) query = query.lte("clock_in_at", `${to}T23:59:59+07:00`); if (employee) query = query.eq("employee_id", employee);
  const { data, error } = await query; if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  let records = (data ?? []) as unknown as ExportRecord[]; if (status) records = records.filter((r) => attendanceStatus(r) === status);
  const headers = ["Employee", "Email", "Clock in", "Clock out", "Duration", "Status", "Clock-in latitude", "Clock-in longitude", "Clock-in accuracy (m)", "Clock-out latitude", "Clock-out longitude", "Clock-out accuracy (m)", "Corrected", "Latest correction reason"];
  const rows = records.map((r) => [r.profiles?.full_name, r.profiles?.email, r.clock_in_at, r.clock_out_at, formatDuration(r.clock_in_at, r.clock_out_at), attendanceStatus(r), r.clock_in_latitude, r.clock_in_longitude, r.clock_in_accuracy_meters, r.clock_out_latitude, r.clock_out_longitude, r.clock_out_accuracy_meters, r.is_corrected ? "Yes" : "No", r.attendance_audit_logs?.at(-1)?.reason || ""].map(csvEscape).join(","));
  const csv = `\uFEFF${headers.map(csvEscape).join(",")}\r\n${rows.join("\r\n")}`;
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tempo-timesheet-${from || "all"}-${to || "all"}.csv"` } });
}
