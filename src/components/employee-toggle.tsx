"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function EmployeeToggle({ id, active }: { id: string; active: boolean }) {
  const [loading, setLoading] = useState(false); const router = useRouter();
  async function toggle() { setLoading(true); const response = await fetch(`/api/admin/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !active }) }); if (response.ok) router.refresh(); setLoading(false); }
  return <button className={active ? "danger-text-button" : "table-action"} onClick={toggle} disabled={loading}>{loading ? "Saving…" : active ? "Deactivate" : "Reactivate"}</button>;
}

