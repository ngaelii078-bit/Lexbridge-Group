"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { call } from "@/lib/api";
import { usePasswordForm } from "@/lib/password-form";
import { useSession } from "@/lib/session";
import { PASSWORD_MIN } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { Avatar, Panel, useEnter } from "@/components/ui/bits";

export default function Account() {
  const { user, me } = useSession();
  const { toast } = useStore();
  const ref = useEnter();
  const { f, up, err, busy, submit } = usePasswordForm(() => toast("Password changed. Your other devices were signed out."));
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [nameErr, setNameErr] = useState("");
  const [saving, setSaving] = useState(false);
  const rename = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setNameErr("Enter your name.");
      return;
    }
    setSaving(true);
    setNameErr("");
    try {
      const r = await call("/api/auth/profile", { method: "POST", body: { name: name.trim() } });
      if (r.status === 200) {
        toast("Name saved.");
        router.refresh();
      } else setNameErr(r.data?.fields?.name ?? "Could not save the name. Try again.");
    } catch {
      setNameErr("Could not reach the server. Check your connection.");
    }
    setSaving(false);
  };
  return (
    <div ref={ref}>
      <header className="phead">
        <h1 className="ptitle" aria-label="My account">
          <span className="ln" aria-hidden="true"><span data-line>My</span></span>
          <span className="ln" aria-hidden="true"><span data-line>account</span></span>
        </h1>
      </header>
      <div className="fin">
        <Panel title="Signed in as">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <Avatar id={me.id} size={52} />
            <div style={{ minWidth: 0 }}>
              <div className="display" style={{ fontWeight: 600, fontSize: 18 }}>{user.name}</div>
              <div className="small muted" style={{ display: "flex", gap: 6, alignItems: "center", overflowWrap: "anywhere" }}><Mail size={13} /> {user.email}</div>
              <div className="small muted" style={{ display: "flex", gap: 6, alignItems: "center" }}><ShieldCheck size={13} /> {me.role}</div>
            </div>
          </div>
          <form onSubmit={rename} noValidate style={{ marginTop: 18 }}>
            <label>
              <span className="lab">Your name, as colleagues see it</span>
              <input className="inp" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
              {nameErr && <span className="err" role="alert" style={{ display: "block" }}>{nameErr}</span>}
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button className="btn sm" disabled={saving || name.trim() === user.name}>{saving ? "Saving" : "Save name"}</button>
            </div>
          </form>
          <p className="small muted" style={{ marginTop: 12 }}>Your email address and role are set by an administrator.</p>
        </Panel>
        <Panel title="Change password" className="wide" style={{ gridColumn: "span 2" }}>
          <form onSubmit={submit} noValidate>
            <div className="form">
              <label className="full">
                <span className="lab">Current password</span>
                <input className="inp" type="password" autoComplete="current-password" value={f.current} onChange={up("current")} />
                {err.current && <span className="err" role="alert" style={{ display: "block" }}>{err.current}</span>}
              </label>
              <label>
                <span className="lab">New password, at least {PASSWORD_MIN} characters</span>
                <input className="inp" type="password" autoComplete="new-password" value={f.next} onChange={up("next")} />
                {err.next && <span className="err" role="alert" style={{ display: "block" }}>{err.next}</span>}
              </label>
              <label>
                <span className="lab">New password again</span>
                <input className="inp" type="password" autoComplete="new-password" value={f.again} onChange={up("again")} />
                {err.again && <span className="err" role="alert" style={{ display: "block" }}>{err.again}</span>}
              </label>
            </div>
            {err.form && <p className="err" role="alert">{err.form}</p>}
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
              <button className="btn gold" disabled={busy}><KeyRound size={16} /> {busy ? "Saving" : "Change password"}</button>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
