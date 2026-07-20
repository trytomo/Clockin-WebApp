import Link from "next/link";
import { CalendarDays, LayoutDashboard, LogOut, Users } from "lucide-react";
import { Logo } from "@/components/logo";
import type { Profile } from "@/lib/types";

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const isAdmin = profile.role === "admin";
  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Logo />
        <nav className="nav-list" aria-label="Primary navigation">
          <Link href={isAdmin ? "/admin" : "/employee"} className="nav-link">
            {isAdmin ? <LayoutDashboard size={19} /> : <CalendarDays size={19} />}
            {isAdmin ? "Attendance" : "My timesheet"}
          </Link>
          {isAdmin && <Link href="/admin/employees" className="nav-link"><Users size={19} /> Employees</Link>}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{profile.full_name.slice(0, 1).toUpperCase()}</div>
          <div className="user-copy"><strong>{profile.full_name}</strong><span>{isAdmin ? "Administrator" : "Employee"}</span></div>
          <form action="/auth/signout" method="post"><button className="icon-button" title="Sign out" aria-label="Sign out"><LogOut size={18} /></button></form>
        </div>
      </aside>
      <main className="app-main">
        <header className="mobile-header"><Logo /><span>{profile.full_name}</span></header>
        {children}
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <Link href={isAdmin ? "/admin" : "/employee"}><CalendarDays size={20} /><span>Timesheet</span></Link>
          {isAdmin && <Link href="/admin/employees"><Users size={20} /><span>Employees</span></Link>}
          <form action="/auth/signout" method="post"><button><LogOut size={20} /><span>Sign out</span></button></form>
        </nav>
      </main>
    </div>
  );
}

