import type { Metadata } from "next";
import { Activity, AlertTriangle, CheckCircle2, Download, UsersRound } from "lucide-react";
import { AttendanceList } from "@/components/attendance-list";
import { CorrectionDialog } from "@/components/correction-dialog";
import { attendanceStatus } from "@/lib/format";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecord, AttendanceStatus, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Attendance administration" };

type Filters = { employee?: string; from?: string; to?: string; status?: AttendanceStatus };

export default async function AdminPage({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireProfile("admin"); const filters = await searchParams; const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const from = filters.from || `${today.slice(0, 8)}01`; const to = filters.to || today;
  let query = supabase.from("attendance_records").select("*, attendance_breaks(*), profiles!attendance_records_employee_id_fkey(full_name,email)").gte("clock_in_at", `${from}T00:00:00+07:00`).lte("clock_in_at", `${to}T23:59:59+07:00`).order("clock_in_at", { ascending: false });
  if (filters.employee) query = query.eq("employee_id", filters.employee);
  const [{ data }, { data: employeeData }, { count: activeCount }] = await Promise.all([query, supabase.from("profiles").select("*").eq("role", "employee").order("full_name"), supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "employee").eq("is_active", true)]);
  let records = (data ?? []) as unknown as AttendanceRecord[];
  if (filters.status) records = records.filter((record) => attendanceStatus(record) === filters.status);
  const employees = (employeeData ?? []) as Profile[];
  const openCount = records.filter((r) => attendanceStatus(r) === "open").length; const completeCount = records.filter((r) => attendanceStatus(r) === "complete").length; const reviewCount = records.filter((r) => attendanceStatus(r) === "needs_review").length;
  const exportParams = new URLSearchParams({ from, to, ...(filters.employee ? { employee: filters.employee } : {}), ...(filters.status ? { status: filters.status } : {}) });
  return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">Administration</span><h1>Attendance overview</h1><p>Review clock activity and prepare payroll-ready records.</p></div><a className="secondary-button" href={`/api/admin/export?${exportParams}`}><Download size={17} /> Export CSV</a></div><div className="stat-grid"><article><span className="stat-icon teal"><UsersRound /></span><div><span>Active employees</span><strong>{activeCount ?? 0}</strong></div></article><article><span className="stat-icon blue"><Activity /></span><div><span>Clocked in now</span><strong>{openCount}</strong></div></article><article><span className="stat-icon green"><CheckCircle2 /></span><div><span>Completed</span><strong>{completeCount}</strong></div></article><article><span className="stat-icon amber"><AlertTriangle /></span><div><span>Needs review</span><strong>{reviewCount}</strong></div></article></div><section className="panel"><div className="panel-heading"><div><h2>Timesheet records</h2><p>{records.length} records from {from} to {to}</p></div></div><form className="filters"><label>Employee<select name="employee" defaultValue={filters.employee || ""}><option value="">All employees</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select></label><label>From<input name="from" type="date" defaultValue={from} /></label><label>To<input name="to" type="date" defaultValue={to} /></label><label>Status<select name="status" defaultValue={filters.status || ""}><option value="">All statuses</option><option value="open">Open</option><option value="complete">Complete</option><option value="needs_review">Needs review</option></select></label><button className="primary-button">Apply filters</button></form><AttendanceList records={records} showEmployee correctionAction={(record) => <CorrectionDialog record={record} />} /></section></div>;
}
