import type { Metadata } from "next";
import { AttendanceList } from "@/components/attendance-list";
import { ClockControl } from "@/components/clock-control";
import { SessionReview } from "@/components/session-review";
import { TimezonePill } from "@/components/timezone-pill";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecord } from "@/lib/types";
export const metadata: Metadata = { title: "My timesheet" };
type SearchParams = { edit?: string };
export default async function EmployeePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const profile = await requireProfile("employee"); const supabase = await createClient();
  const { edit } = await searchParams;
  const { data } = await supabase.from("attendance_records").select("*, attendance_breaks(*)").eq("employee_id", profile.id).order("clock_in_at", { ascending: false }).limit(31);
  const records = (data ?? []) as AttendanceRecord[]; const openRecord = records.find((record) => !record.clock_out_at); const draftRecord = records.find((record) => record.id === edit && record.clock_out_at && record.submission_status === "draft") ?? records.find((record) => record.clock_out_at && record.submission_status === "draft");
  return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">Employee workspace</span><h1>My timesheet</h1></div><TimezonePill /></div><ClockControl openRecord={openRecord} /><section className="panel"><div className="panel-heading"><div><h2>Recent attendance</h2><p>Your last 31 clock records.</p></div></div><AttendanceList records={records} summaryAction={(record) => record.clock_out_at && record.submission_status === "draft" ? <a className="table-action" href={`?edit=${record.id}#summary-editor`}>Edit summary</a> : null} /></section>{draftRecord && <div id="summary-editor"><SessionReview record={draftRecord} /></div>}</div>;
}
