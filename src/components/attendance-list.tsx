import { ExternalLink, MapPin } from "lucide-react";
import { formatDate, formatDateTime, formatDuration, formatMinutes, mapUrl, netMinutes, workState } from "@/lib/format";
import type { AttendanceRecord } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";

export function AttendanceList({ records, showEmployee = false, correctionAction }: { records: AttendanceRecord[]; showEmployee?: boolean; correctionAction?: (record: AttendanceRecord) => React.ReactNode }) {
  if (!records.length) return <div className="empty-state"><MapPin size={25} /><strong>No attendance records</strong><span>Records will appear here after the first clock-in.</span></div>;
  return (
    <>
      <div className="table-wrap"><table className="data-table"><thead><tr>{showEmployee && <th>Employee</th>}<th>Date</th><th>Clock in</th><th>Clock out</th><th>Net time</th><th>Status</th><th>GPS</th>{correctionAction && <th />}</tr></thead><tbody>{records.map((record) => <tr key={record.id}>{showEmployee && <td><strong>{record.profiles?.full_name}</strong><small>{record.profiles?.email}</small></td>}<td>{formatDate(record.clock_in_at)}</td><td>{formatDateTime(record.clock_in_at)}</td><td>{formatDateTime(record.clock_out_at)}</td><td>{formatMinutes(netMinutes(record))}</td><td><StatusBadge record={record} /><small className="corrected-label">{workState(record).replaceAll("_", " ")} · {record.submission_status ?? "draft"}</small>{record.is_corrected && <small className="corrected-label">Corrected</small>}</td><td><div className="map-links"><a href={mapUrl(record.clock_in_latitude, record.clock_in_longitude)} target="_blank" rel="noreferrer">In <ExternalLink size={13} /></a>{record.clock_out_latitude != null && record.clock_out_longitude != null && <a href={mapUrl(record.clock_out_latitude, record.clock_out_longitude)} target="_blank" rel="noreferrer">Out <ExternalLink size={13} /></a>}</div></td>{correctionAction && <td>{correctionAction(record)}</td>}</tr>)}</tbody></table></div>
      <div className="record-cards">{records.map((record) => <article className="record-card" key={record.id}><div><strong>{showEmployee ? record.profiles?.full_name : formatDate(record.clock_in_at)}</strong><StatusBadge record={record} /></div>{showEmployee && <span>{formatDate(record.clock_in_at)}</span>}<dl><div><dt>Clock in</dt><dd>{formatDateTime(record.clock_in_at)}</dd></div><div><dt>Clock out</dt><dd>{formatDateTime(record.clock_out_at)}</dd></div><div><dt>Duration</dt><dd>{formatDuration(record.clock_in_at, record.clock_out_at)}</dd></div></dl>{correctionAction && correctionAction(record)}</article>)}</div>
    </>
  );
}
