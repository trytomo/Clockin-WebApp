export type UserRole = "admin" | "employee";
export type SubmissionStatus = "draft" | "confirmed";
export type WorkState = "working" | "on_break" | "ended" | "stale_open";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
};

export type AttendanceBreak = { id: string; attendance_id: string; started_at: string; ended_at: string | null; created_at: string };

export type AttendanceRecord = {
  id: string;
  employee_id: string;
  clock_in_at: string;
  clock_in_latitude: number;
  clock_in_longitude: number;
  clock_in_accuracy_meters: number;
  clock_in_captured_at: string;
  clock_out_at: string | null;
  clock_out_latitude: number | null;
  clock_out_longitude: number | null;
  clock_out_accuracy_meters: number | null;
  clock_out_captured_at: string | null;
  is_corrected: boolean;
  created_at: string;
  updated_at: string;
  work_summary?: string | null;
  submission_status?: SubmissionStatus;
  confirmed_at?: string | null;
  attendance_breaks?: AttendanceBreak[];
  profiles?: Pick<Profile, "full_name" | "email"> | null;
};

export type AttendanceStatus = "open" | "complete" | "needs_review";
