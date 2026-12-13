"use client";
import { FormEvent, useState } from "react";
import { call } from "./api";
import { PASSWORD_MIN } from "./shared";

/** State and submit logic for changing your own password. Two screens share it. */
export function usePasswordForm(onDone: () => void) {
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const up = (k: "current" | "next" | "again") => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const er: Record<string, string> = {};
    if (!f.current) er.current = "Enter your current password.";
    if (f.next.length < PASSWORD_MIN) er.next = `Use at least ${PASSWORD_MIN} characters.`;
    else if (f.next !== f.again) er.again = "The two new passwords do not match.";
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const r = await call("/api/auth/password", { method: "POST", body: { current: f.current, next: f.next } });
      if (r.status === 200) {
        setF({ current: "", next: "", again: "" });
        onDone();
      } else if (r.status === 422 && r.data?.fields) setErr(r.data.fields);
      else if (r.status === 429) setErr({ form: "Too many attempts. Wait 15 minutes, then try again." });
      else if (r.status === 401) window.location.assign("/login");
      else setErr({ form: "Could not change the password. Try again." });
    } catch {
      setErr({ form: "Could not reach the server. Check your connection." });
    }
    setBusy(false);
  };
  return { f, up, err, busy, submit };
}
