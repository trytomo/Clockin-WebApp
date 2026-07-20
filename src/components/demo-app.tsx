"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ClockArrowDown,
  ClockArrowUp,
  Coffee,
  LoaderCircle,
  Play,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/logo";

type Pause = { id: string; started_at: string; ended_at: string | null };
type SubmissionStatus = "draft" | "confirmed";
type Shift = {
  id: string;
  started: string;
  ended: string | null;
  breaks: Pause[];
  work_summary: string;
  submission_status: SubmissionStatus;
  confirmed_at: string | null;
};

const ACTIVE = "tempo-local-demo-session";
const HISTORY = "tempo-local-demo-history";
const LEGACY_HISTORY = "tempo-local-demo-records";

function normalizeShift(value: Partial<Shift> & { id: string; started: string; ended: string | null; breaks?: Pause[] }): Shift {
  return {
    id: value.id,
    started: value.started,
    ended: value.ended,
    breaks: value.breaks ?? [],
    work_summary: value.work_summary ?? "",
    submission_status: value.submission_status ?? "draft",
    confirmed_at: value.confirmed_at ?? null,
  };
}

function seconds(shift: Shift, now: Date) {
  const end = shift.ended ? new Date(shift.ended) : now;
  let value = (end.getTime() - new Date(shift.started).getTime()) / 1000;
  shift.breaks.forEach((item) => {
    const stop = item.ended_at ? new Date(item.ended_at) : now;
    value -= (stop.getTime() - new Date(item.started_at).getTime()) / 1000;
  });
  return Math.max(0, Math.floor(value));
}

function duration(value: number) {
  const h = Math.floor(value / 3600);
  const m = Math.floor((value % 3600) / 60);
  return `${h}h ${m.toString().padStart(2, "0")}m ${(value % 60).toString().padStart(2, "0")}s`;
}

function time(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export function DemoApp({ initialRole = "employee" }: { initialRole?: "employee" | "admin" }) {
  const [role, setRole] = useState<"employee" | "admin">(initialRole);
  const [active, setActive] = useState<Shift | null>(null);
  const [history, setHistory] = useState<Shift[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmClockOut, setConfirmClockOut] = useState(false);

  useEffect(() => {
    const savedActive = localStorage.getItem(ACTIVE);
    const savedHistory = localStorage.getItem(HISTORY) ?? localStorage.getItem(LEGACY_HISTORY);
    setActive(savedActive ? normalizeShift(JSON.parse(savedActive)) : null);
    setHistory(savedHistory ? JSON.parse(savedHistory).map(normalizeShift) : []);
  }, []);

  useEffect(() => {
    if (active) localStorage.setItem(ACTIVE, JSON.stringify(active));
    else localStorage.removeItem(ACTIVE);
  }, [active]);

  useEffect(() => {
    localStorage.setItem(HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [active?.id]);

  const pause = active?.breaks.find((item) => !item.ended_at);
  const list = [...(active ? [active] : []), ...history];

  async function gps() {
    return new Promise<void>((ok, bad) => {
      if (!navigator.geolocation) return bad(new Error("This browser does not support GPS."));
      navigator.geolocation.getCurrentPosition(
        () => ok(),
        () => bad(new Error("Location permission is required to clock in or out.")),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
      );
    });
  }

  async function saveClock() {
    setConfirmClockOut(false);
    setLoading(true);
    setMessage("Getting a fresh GPS reading...");
    try {
      await gps();
      const at = new Date().toISOString();
      if (active) {
        const ended = normalizeShift({
          ...active,
          ended: at,
          breaks: active.breaks.map((item) => (item.ended_at ? item : { ...item, ended_at: at })),
          submission_status: "draft",
          confirmed_at: null,
        });
        setHistory((items) => [ended, ...items]);
        setActive(null);
        setMessage("Clock-out recorded. Add your work summary below, then confirm the session.");
      } else {
        setActive(
          normalizeShift({
            id: crypto.randomUUID(),
            started: at,
            ended: null,
            breaks: [],
          }),
        );
        setMessage("Clock-in recorded. The clock is now running.");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not record attendance.");
    } finally {
      setLoading(false);
    }
  }

  function requestClock() {
    if (active) {
      setConfirmClockOut(true);
      return;
    }
    void saveClock();
  }

  function toggleBreak() {
    if (!active) return;
    const at = new Date().toISOString();
    setActive({
      ...active,
      breaks: pause
        ? active.breaks.map((item) => (item.id === pause.id ? { ...item, ended_at: at } : item))
        : [...active.breaks, { id: crypto.randomUUID(), started_at: at, ended_at: null }],
    });
    setMessage(pause ? "Break ended. Work time resumed." : "Break started. Work time is paused.");
  }

  function updateSummary(id: string, summary: string) {
    setHistory((items) =>
      items.map((item) =>
        item.id === id
          ? { ...item, work_summary: summary, submission_status: "draft", confirmed_at: null }
          : item,
      ),
    );
  }

  function saveDraft(id: string) {
    const item = history.find((shift) => shift.id === id);
    setMessage(item?.work_summary.trim() ? "Draft summary saved." : "Draft saved without summary.");
  }

  function confirmShift(id: string) {
    const item = history.find((shift) => shift.id === id);
    if (!item) return;
    if (item.work_summary.trim().length < 10) {
      setMessage("Write at least 10 characters in the work summary before confirming.");
      return;
    }
    setHistory((items) =>
      items.map((shift) =>
        shift.id === id
          ? { ...shift, submission_status: "confirmed", confirmed_at: new Date().toISOString() }
          : shift,
      ),
    );
    setMessage("Session confirmed.");
  }

  return (
    <div className="demo-shell">
      <header className="demo-header">
        <Logo />
        <div className="demo-switch">
          <button className={role === "employee" ? "active" : ""} onClick={() => setRole("employee")}>
            Employee
          </button>
          <button className={role === "admin" ? "active" : ""} onClick={() => setRole("admin")}>
            Admin
          </button>
        </div>
      </header>
      <div className="demo-banner">
        <ShieldCheck size={17} />
        <span>
          <strong>Local demo</strong> - attendance is saved in this browser.
        </span>
      </div>
      {role === "employee" ? (
        <main className="page-content demo-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">Employee preview</span>
              <h1>My timesheet</h1>
            </div>
          </div>

          <section className={`clock-card ${active ? "clocked-in" : ""}`}>
            <div className="clock-card-top">
              <span className="clock-state-dot" />
              {pause ? "You are on break" : active ? "You are clocked in" : "Ready to start"}
            </div>
            <div className="clock-main">
              <div>
                <span className="eyebrow">Today&apos;s attendance</span>
                <h1>{pause ? "Break in progress" : active ? "Work in progress" : "Good morning"}</h1>
                <p>
                  {active
                    ? "Your session remains saved after closing the browser."
                    : "Clock in when you are ready to begin."}
                </p>
                {active && <strong className="running-clock">Recorded work time: {duration(seconds(active, now))}</strong>}
              </div>
              <button className={`clock-button ${active ? "clock-out" : ""}`} onClick={requestClock} disabled={loading}>
                {loading ? (
                  <LoaderCircle className="spin" size={32} />
                ) : active ? (
                  <ClockArrowDown size={32} />
                ) : (
                  <ClockArrowUp size={32} />
                )}
                <strong>{active ? "Clock out" : "Clock in"}</strong>
                <span>Uses current GPS</span>
              </button>
            </div>
            {active && (
              <div className="clock-actions">
                <button className="secondary-button" onClick={toggleBreak}>
                  {pause ? <Play size={17} /> : <Coffee size={17} />}
                  {pause ? "Continue" : "Start break"}
                </button>
              </div>
            )}
            {message && <div className="demo-message">{message}</div>}
            {confirmClockOut && (
              <div className="confirm-modal-backdrop" role="presentation">
                <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="demo-clockout-confirm-title">
                  <span className="eyebrow">Confirm clock-out</span>
                  <h2 id="demo-clockout-confirm-title">End this work session?</h2>
                  <p>
                    The demo will capture your current GPS permission result, stop the running clock, and move this session to Draft.
                  </p>
                  <div className="dialog-actions">
                    <button className="secondary-button" type="button" onClick={() => setConfirmClockOut(false)} disabled={loading}>
                      Cancel
                    </button>
                    <button className="primary-button" type="button" onClick={saveClock} disabled={loading}>
                      {loading && <LoaderCircle className="spin" size={17} />}
                      Yes, clock out
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Clock-in history</h2>
                <p>Completed sessions stay as Draft until you add a summary and confirm.</p>
              </div>
            </div>
            {list.length ? (
              <div className="record-cards">
                {list.map((item) => (
                  <article className="record-card" key={item.id}>
                    <div>
                      <strong>{item.ended ? "Completed" : "In progress"}</strong>
                      <span>{item.ended ? item.submission_status : pause && item.id === active?.id ? "On break" : "Working"}</span>
                    </div>
                    <dl>
                      <div>
                        <dt>Clock in</dt>
                        <dd>{time(item.started)}</dd>
                      </div>
                      <div>
                        <dt>Clock out</dt>
                        <dd>{item.ended ? time(item.ended) : "-"}</dd>
                      </div>
                      <div>
                        <dt>Worked</dt>
                        <dd>{duration(seconds(item, now))}</dd>
                      </div>
                      <div>
                        <dt>Breaks</dt>
                        <dd>{item.breaks.length}</dd>
                      </div>
                    </dl>
                    {item.ended && (
                      <div className="demo-summary">
                        <label>
                          Work summary
                          <textarea
                            value={item.work_summary}
                            onChange={(event) => updateSummary(item.id, event.target.value)}
                            disabled={item.submission_status === "confirmed"}
                            maxLength={2000}
                            placeholder="What work did you complete?"
                          />
                        </label>
                        <div className="demo-card-actions">
                          <button
                            className="secondary-button"
                            onClick={() => saveDraft(item.id)}
                            disabled={item.submission_status === "confirmed"}
                          >
                            <Save size={17} />
                            Save draft
                          </button>
                          <button
                            className="primary-button"
                            onClick={() => confirmShift(item.id)}
                            disabled={item.submission_status === "confirmed"}
                          >
                            <Check size={17} />
                            {item.submission_status === "confirmed" ? "Confirmed" : "Confirm"}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">No clock-in history yet.</div>
            )}
          </section>
        </main>
      ) : (
        <main className="page-content demo-content">
          <span className="eyebrow">Administrator preview</span>
          <h1>Attendance overview</h1>
          <p>{list.length} local sessions available for review.</p>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Timesheet records</h2>
                <p>Draft and confirmed status are visible to admins.</p>
              </div>
            </div>
            {list.length ? (
              <div className="record-cards">
                {list.map((item) => (
                  <article className="record-card" key={item.id}>
                    <div>
                      <strong>Demo employee</strong>
                      <span>{item.ended ? item.submission_status : "working"}</span>
                    </div>
                    <dl>
                      <div>
                        <dt>Clock in</dt>
                        <dd>{time(item.started)}</dd>
                      </div>
                      <div>
                        <dt>Clock out</dt>
                        <dd>{item.ended ? time(item.ended) : "-"}</dd>
                      </div>
                      <div>
                        <dt>Net worked</dt>
                        <dd>{duration(seconds(item, now))}</dd>
                      </div>
                      <div>
                        <dt>Summary</dt>
                        <dd>{item.work_summary || "Not filled"}</dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">No local sessions yet.</div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
