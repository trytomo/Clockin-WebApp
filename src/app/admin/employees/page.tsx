import type { Metadata } from "next";
import { InviteForm } from "@/components/invite-form";
import { EmployeeToggle } from "@/components/employee-toggle";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Employees" };

export default async function EmployeesPage() {
  await requireProfile("admin"); const supabase = await createClient(); const { data } = await supabase.from("profiles").select("*").eq("role", "employee").order("full_name"); const employees = (data ?? []) as Profile[];
  return <div className="page-content"><div className="page-heading"><div><span className="eyebrow">Team access</span><h1>Employees</h1><p>Invite employees and control who can access the clock.</p></div></div><section className="panel invite-panel"><div className="panel-heading"><div><h2>Invite an employee</h2><p>They will receive a secure password setup link by email.</p></div></div><InviteForm /></section><section className="panel"><div className="panel-heading"><div><h2>Team directory</h2><p>{employees.length} employee accounts</p></div></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Access</th><th>Joined</th><th /></tr></thead><tbody>{employees.map((employee) => <tr key={employee.id}><td><strong>{employee.full_name}</strong><small>{employee.email}</small></td><td><span className={`status ${employee.is_active ? "status-complete" : "status-needs_review"}`}>{employee.is_active ? "Active" : "Inactive"}</span></td><td>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(employee.created_at))}</td><td><EmployeeToggle id={employee.id} active={employee.is_active} /></td></tr>)}</tbody></table></div></section></div>;
}
