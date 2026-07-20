"use client";

import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 12) return setMessage("Use at least 12 characters.");
    if (password !== confirm) return setMessage("Passwords do not match.");
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) { setMessage(error.message); setLoading(false); return; }
    const { error: completionError } = await createClient().rpc("complete_first_password_change");
    if (completionError) { setMessage(completionError.message); setLoading(false); return; }
    window.location.assign("/");
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>New password<input type="password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <label>Confirm password<input type="password" minLength={12} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
      {message && <div className="form-error">{message}</div>}
      <button className="primary-button auth-submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={19} /> : <><Check size={19} /> Set password</>}</button>
    </form>
  );
}
