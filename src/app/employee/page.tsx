import type { Metadata } from "next";
import { AttendanceList } from "@/components/attendance-list";
import { ClockControl } from "@/components/clock-control";
import { SessionReview } from "@/components/session-review";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecord } from "@/lib/types";
export const metadata: Metadata = { title: "My timesheet" };
export default async function EmployeePage() {
  const profile = await requireProfile("employee"); const supabase = await createClient();
  const { data } = await supabase.from("attendance_records").select("*, attendance_breaks(*)").eq("employee_id", profile.id).order("clock_in_at", { ascending: false }).limit(31);
  const records = (data ?? []) as AttendanceRecord[]; const openRecord = records.find((record) => !record.clock_out_at); const draftRecord = records.find((record) => record.clock_out_at && record.submission_status === "draft");
  return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">Employee workspace</span><h1>My timesheet</h1></div><span className="timezone-pill">GMT+7 · Jakarta</span></div><ClockControl openRecord={openRecord} />{draftRecord && <SessionReview record={draftRecord} />}<section className="panel"><div className="panel-heading"><div><h2>Recent attendance</h2><p>Your last 31 clock records.</p></div></div><AttendanceList records={records} /></section></div>;
}
