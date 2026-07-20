"use client";

import { useRef, useState } from "react";
import { LoaderCircle, PencilLine, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type { AttendanceRecord } from "@/lib/types";

function localInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function CorrectionDialog({ record }: { record: AttendanceRecord }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [clockIn, setClockIn] = useState(localInput(record.clock_in_at));
  const [clockOut, setClockOut] = useState(localInput(record.clock_out_at));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setError("");
    const response = await fetch(`/api/admin/attendance/${record.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clockInAt: new Date(clockIn).toISOString(), clockOutAt: clockOut ? new Date(clockOut).toISOString() : null, reason }) });
    const result = await response.json();
    if (!response.ok) { setError(result.error || "Correction failed."); setLoading(false); return; }
    dialog.current?.close(); setLoading(false); router.refresh();
  }

  return <><button className="table-action" onClick={() => dialog.current?.showModal()}><PencilLine size={15} /> Correct</button><dialog className="dialog" ref={dialog}><form onSubmit={submit}><div className="dialog-heading"><div><span className="eyebrow">Attendance correction</span><h2>Edit clock times</h2></div><button type="button" className="icon-button" onClick={() => dialog.current?.close()}><X size={19} /></button></div><p>Original values remain permanently available in the audit log.</p><div className="form-grid"><label>Clock in<input type="datetime-local" required value={clockIn} onChange={(e) => setClockIn(e.target.value)} /></label><label>Clock out<input type="datetime-local" value={clockOut} onChange={(e) => setClockOut(e.target.value)} /></label></div><label>Reason for correction<textarea required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Example: Employee forgot to clock out at end of shift" /></label>{error && <div className="form-error">{error}</div>}<div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => dialog.current?.close()}>Cancel</button><button className="primary-button" disabled={loading}>{loading && <LoaderCircle className="spin" size={17} />} Save correction</button></div></form></dialog></>;
}

