import type { AttendanceRecord, AttendanceStatus, WorkState } from "@/lib/types";

export const APP_TIMEZONE = "Asia/Jakarta";

export function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function formatDuration(start: string, end: string | null) {
  if (!end) return "In progress";
  const minutes = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours}h ${rest.toString().padStart(2, "0")}m`;
}

export function netMinutes(record: AttendanceRecord, now = new Date()) {
  const end = record.clock_out_at ? new Date(record.clock_out_at) : now;
  let minutes = Math.max(0, (end.getTime() - new Date(record.clock_in_at).getTime()) / 60_000);
  for (const item of record.attendance_breaks ?? []) {
    const breakEnd = item.ended_at ? new Date(item.ended_at) : now;
    minutes -= Math.max(0, (breakEnd.getTime() - new Date(item.started_at).getTime()) / 60_000);
  }
  return Math.max(0, Math.floor(minutes));
}
export function formatMinutes(minutes: number) { return `${Math.floor(minutes / 60)}h ${minutes % 60}m`; }

function jakartaDateKey(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function attendanceStatus(record: AttendanceRecord): AttendanceStatus {
  if (record.clock_out_at) return "complete";
  return jakartaDateKey(record.clock_in_at) === jakartaDateKey(new Date().toISOString())
    ? "open"
    : "needs_review";
}
export function workState(record: AttendanceRecord): WorkState {
  if (record.clock_out_at) return "ended";
  if ((record.attendance_breaks ?? []).some((item) => !item.ended_at)) return "on_break";
  return attendanceStatus(record) === "needs_review" ? "stale_open" : "working";
}

export function mapUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

export function csvEscape(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}
