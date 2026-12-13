"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck, UserPlus, Users } from "lucide-react";
import { call } from "@/lib/api";
import { fmtFull, int } from "@/lib/format";
import { useSession } from "@/lib/session";
import { PASSWORD_MIN, type Role, type TeamMember } from "@/lib/shared";
import { useStore } from "@/lib/store";
import { Avatar, Empty, PageHead, Panel, useEnter } from "@/components/ui/bits";

const BLANK = { name: "", email: "", role: "member" as Role, password: "" };
const WHY: Record<string, string> = {
  "email-taken": "Someone already has that email address.",
  "last-admin": "The CRM needs at least one active administrator.",
  self: "You cannot change your own access here.",
};

export default function Team() {
  const { user } = useSession();
  const { toast } = useStore();
  const router = useRouter();
  const ref = useEnter();
  const [list, setList] = useState<TeamMember[] | null>(null);
  const [f, setF] = useState(BLANK);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  /** The person whose password is being reset, with the temporary password typed so far. */
  const [reset, setReset] = useState<{ id: string; password: string; error: string } | null>(null);
  const up = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const load = useCallback(async () => {
    try {
      const r = await call("/api/users");
      if (r.status === 200) setList(r.data.users as TeamMember[]);
    } catch {}
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  /* After any change: reload the list, and refresh the names the rest of the CRM shows. */
  const changed = async () => {
    await load();
    router.refresh();
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const er: Record<string, string> = {};
    if (!f.name.trim()) er.name = "Enter the person's name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) er.email = "Enter a valid email address.";
    if (f.password.length < PASSWORD_MIN) er.password = `Use at least ${PASSWORD_MIN} characters.`;
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const r = await call("/api/users", { method: "POST", body: { name: f.name.trim(), email: f.email.trim(), role: f.role, password: f.password } });
      if (r.status === 200) {
        toast(`${f.name.trim()} can now sign in. Give them the temporary password yourself.`);
        setF(BLANK);
        await changed();
      } else if (r.status === 422 && r.data?.fields) setErr(r.data.fields);
      else setErr({ form: WHY[r.data?.error] ?? "Could not add that person. Try again." });
    } catch {
      setErr({ form: "Could not reach the server. Check your connection." });
    }
    setBusy(false);
  };

  const patch = async (body: Record<string, unknown>, done: string) => {
    try {
      const r = await call("/api/users", { method: "PATCH", body });
      if (r.status === 200) {
        toast(done);
        await changed();
        return true;
      }
      toast(WHY[r.data?.error] ?? "That did not work. Nothing was changed.");
    } catch {
      toast("Could not reach the server. Check your connection.");
    }
    return false;
  };

  const active = list?.filter((m) => m.active) ?? [];
  return (
    <div ref={ref}>
      <PageHead
        a="Your"
        b="team"
        kpis={[
          { icon: <Users size={18} />, value: active.length, format: int, label: "Can sign in" },
          { icon: <ShieldCheck size={18} />, value: active.filter((m) => m.role === "admin").length, format: int, label: "Administrators" },
        ]}
      />
      <div className="fin">
        <Panel className="wide" title="People" sub="only administrators see this screen">
          {list === null ? <Empty>Loading the team.</Empty> : (
            <div className="scrollx">
              <table className="tbl" style={{ minWidth: 760 }}>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th>Added</th><th className="r">Actions</th></tr></thead>
                <tbody>
                  {list.map((m) => {
                    const self = m.id === user.id;
                    return (
                      <tr key={m.id}>
                        <td><span style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar id={m.id} size={28} /><b style={{ fontWeight: 600 }}>{m.name}</b>{self && <span className="chip ghost">You</span>}</span></td>
                        <td className="muted" style={{ overflowWrap: "anywhere" }}>{m.email}</td>
                        <td>{m.role === "admin" ? "Administrator" : "Team member"}</td>
                        <td>
                          {!m.active ? <span className="chip ghost">Access removed</span>
                            : m.mustChangePassword ? <span className="chip blue">Temporary password</span>
                            : <span className="chip green">Active</span>}
                        </td>
                        <td className="muted">{fmtFull(m.createdAt.slice(0, 10))}</td>
                        <td className="r">
                          {self ? <span className="small muted">Use My account</span> : (
                            <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                              <button className="btn sm" onClick={() => setReset({ id: m.id, password: "", error: "" })}>Reset password</button>
                              <button className="btn sm" onClick={() => void patch({ id: m.id, action: "set-role", role: m.role === "admin" ? "member" : "admin" }, m.role === "admin" ? `${m.name} is now a team member.` : `${m.name} is now an administrator.`)}>
                                {m.role === "admin" ? "Make team member" : "Make administrator"}
                              </button>
                              <button className="btn sm" onClick={() => {
                                if (m.active && !window.confirm(`Remove ${m.name}'s access? They are signed out straight away. Their records stay in the CRM.`)) return;
                                void patch({ id: m.id, action: "set-active", active: !m.active }, m.active ? `${m.name} can no longer sign in.` : `${m.name} can sign in again.`);
                              }}>
                                {m.active ? "Remove access" : "Restore access"}
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {reset && (
            <form
              style={{ marginTop: 16, background: "var(--well)", borderRadius: 14, padding: 14 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (reset.password.length < PASSWORD_MIN) {
                  setReset({ ...reset, error: `Use at least ${PASSWORD_MIN} characters.` });
                  return;
                }
                const who = list?.find((m) => m.id === reset.id)?.name ?? "They";
                if (await patch({ id: reset.id, action: "reset-password", password: reset.password }, `${who} must use the temporary password at next sign-in.`)) setReset(null);
              }}
            >
              <label>
                <span className="lab">Temporary password for {list?.find((m) => m.id === reset.id)?.name}. They are signed out and must choose their own at next sign-in.</span>
                <input className="inp" type="text" autoComplete="off" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value, error: "" })} data-autofocus />
                {reset.error && <span className="err" role="alert" style={{ display: "block" }}>{reset.error}</span>}
              </label>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 12 }}>
                <button type="button" className="btn sm" onClick={() => setReset(null)}>Cancel</button>
                <button className="btn sm gold"><KeyRound size={14} /> Set temporary password</button>
              </div>
            </form>
          )}
        </Panel>
        <Panel className="wide" title="Add a person" sub="there is no public sign-up">
          <form onSubmit={add} noValidate>
            <div className="form">
              <label>
                <span className="lab">Name</span>
                <input className="inp" value={f.name} onChange={up("name")} autoComplete="off" />
                {err.name && <span className="err" role="alert" style={{ display: "block" }}>{err.name}</span>}
              </label>
              <label>
                <span className="lab">Email address</span>
                <input className="inp" type="email" value={f.email} onChange={up("email")} autoComplete="off" />
                {err.email && <span className="err" role="alert" style={{ display: "block" }}>{err.email}</span>}
              </label>
              <label>
                <span className="lab">Role</span>
                <select className="inp" value={f.role} onChange={up("role")}>
                  <option value="member">Team member</option>
                  <option value="admin">Administrator, can manage the team</option>
                </select>
              </label>
              <label>
                <span className="lab">Temporary password, at least {PASSWORD_MIN} characters</span>
                <input className="inp" type="text" value={f.password} onChange={up("password")} autoComplete="off" />
                {err.password && <span className="err" role="alert" style={{ display: "block" }}>{err.password}</span>}
              </label>
            </div>
            {err.form && <p className="err" role="alert">{err.form}</p>}
            <p className="small muted" style={{ marginTop: 12 }}>The CRM does not send email. Pass the temporary password on yourself. The person has to replace it the first time they sign in.</p>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button className="btn gold" disabled={busy}><UserPlus size={16} /> {busy ? "Adding" : "Add person"}</button>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
