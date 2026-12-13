"use client";
import { call } from "@/lib/api";
import { usePasswordForm } from "@/lib/password-form";
import { PASSWORD_MIN } from "@/lib/shared";
import styles from "../login/login.module.css";

export function FirstPassword({ name }: { name: string }) {
  const { f, up, err, busy, submit } = usePasswordForm(() => window.location.assign("/"));
  const signOut = async () => {
    try {
      await call("/api/auth/logout", { method: "POST", body: {} });
    } catch {}
    window.location.assign("/login");
  };
  return (
    <section className={styles.card} aria-labelledby="welcome-heading">
      <h2 id="welcome-heading">Set your password</h2>
      <p className={styles.lead}>Hello {name}. You signed in with a temporary password. Choose your own before you carry on.</p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="current">Temporary password</label>
        <input id="current" type="password" autoComplete="current-password" value={f.current} onChange={up("current")} />
        {err.current && <p className={styles.error} role="alert">{err.current}</p>}
        <label htmlFor="next">New password</label>
        <input id="next" type="password" autoComplete="new-password" value={f.next} onChange={up("next")} aria-describedby="next-hint" />
        <p id="next-hint" className={styles.status}>At least {PASSWORD_MIN} characters. A short sentence works well.</p>
        {err.next && <p className={styles.error} role="alert">{err.next}</p>}
        <label htmlFor="again">New password again</label>
        <input id="again" type="password" autoComplete="new-password" value={f.again} onChange={up("again")} />
        {err.again && <p className={styles.error} role="alert">{err.again}</p>}
        {err.form && <p className={styles.error} role="alert">{err.form}</p>}
        <button type="submit" disabled={busy}>{busy ? "Saving" : "Save and open the CRM"} <span aria-hidden="true">→</span></button>
      </form>
      <div className={styles.divider} />
      <button type="button" className={styles.link} onClick={() => void signOut()}>Sign out</button>
    </section>
  );
}
