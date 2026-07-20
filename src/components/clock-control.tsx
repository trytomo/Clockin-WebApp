"use client";

import { useEffect, useState } from "react";
import {
  Coffee,
  ClockArrowDown,
  ClockArrowUp,
  LoaderCircle,
  LocateFixed,
  Play,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { formatHms, getDisplayTimezone, netSeconds, workState } from "@/lib/format";
import type { AttendanceRecord } from "@/lib/types";

type LocationPayload = { latitude: number; longitude: number; accuracy: number; capturedAt: string };

function getFreshLocation(): Promise<LocationPayload> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location is not supported by this browser."));
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
          capturedAt: new Date(p.timestamp).toISOString(),
        }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "Location permission is required. Enable it and retry."
              : "We could not get a fresh GPS location. Move to an open area and retry.",
          ),
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}

export function ClockControl({ openRecord }: { openRecord?: AttendanceRecord }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [confirmClockOut, setConfirmClockOut] = useState(false);
  const isClockedIn = Boolean(openRecord);
  const onBreak = openRecord ? workState(openRecord) === "on_break" : false;

  useEffect(() => {
    if (!openRecord) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [openRecord?.id]);

  async function saveClock(action: "clock-in" | "clock-out") {
    setConfirmClockOut(false);
    setLoading(true);
    setError("");
    setStage("Getting fresh GPS location...");
    try {
      const location = await getFreshLocation();
      setStage("Saving attendance...");
      const response = await fetch(`/api/attendance/actions/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(location),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Attendance could not be saved.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Attendance could not be saved.");
    } finally {
      setLoading(false);
      setStage("");
    }
  }

  function requestClock() {
    if (isClockedIn) {
      setConfirmClockOut(true);
      return;
    }
    void saveClock("clock-in");
  }

  async function breakAction(action: "start" | "end") {
    if (!openRecord) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/attendance/${openRecord.id}/break`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Break could not be updated.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Break could not be updated.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={`clock-card ${isClockedIn ? "clocked-in" : ""}`}>
      <div className="clock-card-top">
        <span className="clock-state-dot" />
        <span>{onBreak ? "You are on break" : isClockedIn ? "You are clocked in" : "Ready to start"}</span>
      </div>
      <div className="clock-main">
        <div>
          <span className="eyebrow">Today&apos;s attendance</span>
          <h1>{onBreak ? "Break in progress" : isClockedIn ? "Work in progress" : "Good morning"}</h1>
          <p>
            {isClockedIn && openRecord
              ? `Started ${new Intl.DateTimeFormat("en-GB", {
                  timeZone: getDisplayTimezone(),
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: false,
                }).format(new Date(openRecord.clock_in_at))}. This remains active if you close the browser.`
              : "Clock in when you are ready to begin."}
          </p>
          {openRecord && <strong className="running-clock">Recorded work time: {formatHms(netSeconds(openRecord, now))}</strong>}
        </div>
        <button className={`clock-button ${isClockedIn ? "clock-out" : ""}`} onClick={requestClock} disabled={loading}>
          {loading ? <LoaderCircle className="spin" size={32} /> : isClockedIn ? <ClockArrowDown size={32} /> : <ClockArrowUp size={32} />}
          <strong>{loading ? "Please wait" : isClockedIn ? "Clock out" : "Clock in"}</strong>
          <span>{loading ? stage : "Uses current GPS"}</span>
        </button>
      </div>
      {isClockedIn && (
        <div className="clock-actions">
          <button className="secondary-button" onClick={() => breakAction(onBreak ? "end" : "start")} disabled={loading}>
            {onBreak ? <Play size={17} /> : <Coffee size={17} />}
            {onBreak ? "Continue" : "Start break"}
          </button>
        </div>
      )}
      {error && (
        <div className="gps-error" role="alert">
          <LocateFixed size={20} />
          <span>
            <strong>Action required</strong>
            {error}
          </span>
        </div>
      )}
      <div className="privacy-note">
        <ShieldCheck size={17} /> GPS is captured only when you clock in or out. Breaks use server time.
      </div>
      {confirmClockOut && (
        <div className="confirm-modal-backdrop" role="presentation">
          <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="clockout-confirm-title">
            <span className="eyebrow">Confirm clock-out</span>
            <h2 id="clockout-confirm-title">End this work session?</h2>
            <p>
              We will capture your current GPS location and stop the running clock. The session will stay as Draft until you add a summary
              and confirm it.
            </p>
            <div className="dialog-actions">
              <button className="secondary-button" type="button" onClick={() => setConfirmClockOut(false)} disabled={loading}>
                Cancel
              </button>
              <button className="primary-button" type="button" onClick={() => saveClock("clock-out")} disabled={loading}>
                {loading && <LoaderCircle className="spin" size={17} />}
                Yes, clock out
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
