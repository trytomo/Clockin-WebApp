import { attendanceStatus } from "@/lib/format";
import type { AttendanceRecord } from "@/lib/types";

export function StatusBadge({ record }: { record: AttendanceRecord }) {
  const status = attendanceStatus(record);
  return <span className={`status status-${status}`}>{status.replace("_", " ")}</span>;
}

