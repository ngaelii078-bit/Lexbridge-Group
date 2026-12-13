"use client";
import { FormEvent, useState } from "react";
import { call } from "@/lib/api";
import styles from "./login.module.css";

export function LoginForm({ needsSetup }: { needsSetup: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await call("/api/auth/login", { method: "POST", body: { email, password } });
      if (r.status === 200) {
        window.location.assign(r.data?.user?.mustChangePassword ? "/welcome" : "/");
        return;
      }
      setError(
        r.status === 401 ? "That email and password do not match."
        : r.status === 429 ? "Too many attempts. Wait 15 minutes, then try again."
        : "Could not sign in. Try again in a moment.",
      );
    } catch {
      setError("Could not reach the server. Check your connection.");
    }
    setBusy(false);
  };

  return (
    <section className={styles.card} aria-labelledby="login-heading">
      <h2 id="login-heading">Welcome back</h2>
      <p className={styles.lead}>Sign in to your LexBridge workspace.</p>
      {needsSetup && (
        <div className={styles.notice} role="note">
          <strong>Setup needed</strong>
          <p>No administrator account exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD on the server, then restart it.</p>
        </div>
      )}
      <form onSubmit={submit} noValidate>
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" placeholder="you@company.com" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Signing in" : "Sign in"} <span aria-hidden="true">→</span></button>
      </form>
      <div className={styles.divider} />
      <p className={styles.status}>Accounts are created by your administrator. Ask them if you need access or a new password.</p>
    </section>
  );
}
