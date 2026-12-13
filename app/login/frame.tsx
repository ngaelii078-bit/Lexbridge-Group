import type { ReactNode } from "react";
import styles from "./login.module.css";

/** The sign-in layout: brand bar, the promise on the left, a card on the right. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/lexbridge-logo.png" alt="LexBridge Group" width="190" height="75" />
          <span>CLIENT RELATIONSHIP MANAGEMENT</span>
        </div>
        <div className={styles.layout}>
          <div className={styles.intro}>
            <p className={styles.eyebrow}>ONE RELATIONSHIP. EVERY SOLUTION.</p>
            <h1>Everything your business needs, in one place<span>.</span></h1>
            <p>Keep your customers, opportunities and conversations together.</p>
            <div className={styles.introFoot}>LEXBRIDGE GROUP <span> / </span> CRM</div>
          </div>
          {children}
        </div>
        <footer className={styles.footer}>LEXBRIDGE GROUP <span>•</span> CRM</footer>
      </div>
    </main>
  );
}
