import { Clock3 } from "lucide-react";

export function Logo() {
  return (
    <div className="logo" aria-label="Tempo timesheet">
      <span className="logo-mark"><Clock3 size={19} strokeWidth={2.5} /></span>
      <span>Tempo</span>
    </div>
  );
}

