"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  PASSWORD_MIN,
  SERVICES,
  STATUSES,
  serviceName,
  type CrmRecord,
  type Customer,
  type Deal,
  type Role,
  type TeamMember,
  type User,
  type WebsiteEnquiry,
} from "@/lib/shared";

/* ---------------------------------------------------------------- server calls */

class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(code);
    this.name = "ApiError";
  }
}

async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "network");
  }
  if (response.status === 204) return undefined as T;
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    /* not JSON: handled by the status check below */
  }
  if (!response.ok) {
    const problem = (payload ?? {}) as { error?: string; fields?: Record<string, string> };
    throw new ApiError(response.status, problem.error ?? "server", problem.fields);
  }
  return payload as T;
}

const MESSAGES: Record<string, string> = {
  network: "Could not reach the server. Check your connection and try again.",
  server: "Something went wrong on the server. Please try again.",
  unauthenticated: "Your session has ended. Please sign in again.",
  "invalid-credentials": "Sign-in failed. Check your details or ask your administrator.",
  "too-many-attempts": "Too many attempts. Wait 15 minutes and try again.",
  "password-change-required": "Set a new password before continuing.",
  forbidden: "Your account is not allowed to do that.",
  "forbidden-origin": "That request was blocked. Reload the page and try again.",
  conflict: "Someone else changed this record. The list has been refreshed.",
  "in-use": "This customer still has enquiries. Delete those enquiries first.",
  "email-taken": "A team member with that email address already exists.",
  "last-admin": "The CRM needs at least one active administrator.",
  self: "You cannot change your own access here.",
  invalid: "Check the details and try again.",
};

function explain(error: unknown): string {
  if (!(error instanceof ApiError)) return MESSAGES.server;
  if (error.code === "invalid" && error.fields) return Object.values(error.fields)[0] ?? MESSAGES.invalid;
  return MESSAGES[error.code] ?? MESSAGES.server;
}

/** Turns an error into a message; also notices an expired session. */
type Fail = (error: unknown) => string;
type Status = { kind: "error" | "notice"; text: string } | null;
type Lists = { customers: CrmRecord<Customer>[]; deals: CrmRecord<Deal>[] };

async function loadAll<T>(collection: "customers" | "deals"): Promise<CrmRecord<T>[]> {
  const all: CrmRecord<T>[] = [];
  for (let offset = 0; offset < 5000; offset += 200) {
    const page = await api<{ records: CrmRecord<T>[]; hasMore: boolean }>(`/api/records?collection=${collection}&offset=${offset}&limit=200`);
    all.push(...page.records);
    if (!page.hasMore) break;
  }
  return all;
}

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return status.kind === "error" ? (
    <p className="error" role="alert">{status.text}</p>
  ) : (
    <p className="notice" role="status">{status.text}</p>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" });
const statusLabel = (id: string) => STATUSES.find((status) => status.id === id)?.label ?? id;

/* ---------------------------------------------------------------- entry point */

type Phase =
  | { name: "loading" }
  | { name: "unreachable" }
  | { name: "anonymous"; needsSetup: boolean }
  | { name: "signed-in"; user: User };

export function App() {
  const [phase, setPhase] = useState<Phase>({ name: "loading" });

  const check = useCallback(async () => {
    try {
      const me = await api<{ user: User | null; needsSetup?: boolean }>("/api/auth/me");
      setPhase(me.user ? { name: "signed-in", user: me.user } : { name: "anonymous", needsSetup: Boolean(me.needsSetup) });
    } catch {
      setPhase({ name: "unreachable" });
    }
  }, []);
  useEffect(() => {
    void check();
  }, [check]);

  const signedOut = useCallback(() => setPhase({ name: "anonymous", needsSetup: false }), []);
  const signedIn = useCallback((user: User) => setPhase({ name: "signed-in", user }), []);

  if (phase.name === "loading") return <main className="login"><p>Loading the CRM…</p></main>;
  if (phase.name === "unreachable") {
    return (
      <main className="login">
        <div className="panel">
          <p className="eyebrow">LexBridge CRM</p>
          <h1>Not available right now</h1>
          <p>The CRM could not be reached. If it has been idle it may still be starting up; try again in a minute.</p>
          <button onClick={() => { setPhase({ name: "loading" }); void check(); }}>Try again</button>
        </div>
      </main>
    );
  }
  if (phase.name === "anonymous") return <SignIn needsSetup={phase.needsSetup} onSignedIn={signedIn} />;
  if (phase.user.mustChangePassword) return <FirstPassword onChanged={signedIn} onSignedOut={signedOut} />;
  return <Workspace user={phase.user} onUser={signedIn} onSignedOut={signedOut} />;
}

function SignIn({ needsSetup, onSignedIn }: { needsSetup: boolean; onSignedIn: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await api<{ user: User }>("/api/auth/login", { method: "POST", body: { email, password } });
      onSignedIn(user);
    } catch (problem) {
      setPassword("");
      setError(explain(problem));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="panel">
        <p className="eyebrow">LexBridge Group</p>
        <h1>CRM sign in</h1>
        <p>For approved team members. Ask your administrator for access.</p>
        {needsSetup && (
          <p className="error" role="alert">
            No administrator account exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (at least {PASSWORD_MIN} characters) in the hosting settings, then restart the service.
          </p>
        )}
        <form onSubmit={submit}>
          <label>
            Email
            <input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </main>
  );
}

function PasswordForm({ onChanged, fail }: { onChanged: (user: User) => void; fail: Fail }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (next.length < PASSWORD_MIN) {
      setStatus({ kind: "error", text: `Use at least ${PASSWORD_MIN} characters for the new password.` });
      return;
    }
    if (next !== confirmation) {
      setStatus({ kind: "error", text: "The new passwords do not match." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const { user } = await api<{ user: User }>("/api/auth/password", { method: "POST", body: { current, next } });
      setCurrent("");
      setNext("");
      setConfirmation("");
      setStatus({ kind: "notice", text: "Password updated. Your other devices have been signed out." });
      onChanged(user);
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label>
        Current password
        <input type="password" required autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
      </label>
      <label>
        New password
        <input type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
      </label>
      <label>
        Confirm new password
        <input type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      </label>
      <StatusLine status={status} />
      <button disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
    </form>
  );
}

function FirstPassword({ onChanged, onSignedOut }: { onChanged: (user: User) => void; onSignedOut: () => void }) {
  const fail = useCallback<Fail>(
    (problem) => {
      if (problem instanceof ApiError && problem.status === 401) onSignedOut();
      return explain(problem);
    },
    [onSignedOut],
  );
  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
    } catch {
      /* offline: the sign-in screen is still the right place to land */
    }
    onSignedOut();
  }
  return (
    <main className="login">
      <div className="panel">
        <p className="eyebrow">LexBridge CRM</p>
        <h1>Set your password</h1>
        <p>You signed in with a temporary password. Choose your own before continuing; use at least {PASSWORD_MIN} characters.</p>
        <PasswordForm onChanged={onChanged} fail={fail} />
        <p style={{ marginTop: "1rem" }}>
          <button type="button" className="secondary small" onClick={() => void signOut()}>Sign out</button>
        </p>
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- workspace */

type Tab = "customers" | "enquiries" | "inbox" | "team" | "account";

function Workspace({ user, onUser, onSignedOut }: { user: User; onUser: (user: User) => void; onSignedOut: () => void }) {
  const [tab, setTab] = useState<Tab>("customers");
  const [lists, setLists] = useState<Lists | null>(null);
  const [problem, setProblem] = useState("");
  const [prefill, setPrefill] = useState<Customer | null>(null);

  const fail = useCallback<Fail>(
    (error) => {
      if (error instanceof ApiError && error.status === 401) onSignedOut();
      return explain(error);
    },
    [onSignedOut],
  );

  const reload = useCallback(async (): Promise<Lists | null> => {
    try {
      const [customers, deals] = await Promise.all([loadAll<Customer>("customers"), loadAll<Deal>("deals")]);
      const next = { customers, deals };
      setLists(next);
      setProblem("");
      return next;
    } catch (error) {
      setProblem(fail(error));
      return null;
    }
  }, [fail]);
  useEffect(() => {
    void reload();
  }, [reload]);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      onSignedOut();
    } catch (error) {
      setProblem(fail(error));
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "customers", label: "Customers" },
    { id: "enquiries", label: "Enquiries" },
    { id: "inbox", label: "Website inbox" },
    ...(user.role === "admin" ? [{ id: "team" as const, label: "Team" }] : []),
    { id: "account", label: "My account" },
  ];

  return (
    <>
      <header className="topbar">
        <strong>LEXBRIDGE <span>CRM</span></strong>
        <div className="who">
          <span>{user.name} · {user.email}</span>
          <button type="button" className="secondary small" onClick={() => void signOut()}>Sign out</button>
        </div>
      </header>
      <nav className="tabs" aria-label="CRM sections">
        {tabs.map((item) => (
          <button key={item.id} type="button" aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>
      <main className="workspace">
        {problem && <p className="error" role="alert">{problem}</p>}
        {(tab === "customers" || tab === "enquiries") && !lists && !problem && <p>Loading records…</p>}
        {tab === "customers" && lists && (
          <CustomersTab lists={lists} reload={reload} fail={fail} prefill={prefill} onPrefillUsed={() => setPrefill(null)} />
        )}
        {tab === "enquiries" && lists && <EnquiriesTab lists={lists} reload={reload} fail={fail} />}
        {tab === "inbox" && (
          <InboxTab
            fail={fail}
            onAddCustomer={(customer) => {
              setPrefill(customer);
              setTab("customers");
            }}
          />
        )}
        {tab === "team" && user.role === "admin" && <TeamTab me={user} fail={fail} />}
        {tab === "account" && (
          <section className="card" style={{ maxWidth: "32rem" }}>
            <h2>My account</h2>
            <p className="muted">{user.name} · {user.email} · {user.role === "admin" ? "Administrator" : "Team member"}</p>
            <h2>Change password</h2>
            <PasswordForm onChanged={onUser} fail={fail} />
          </section>
        )}
      </main>
    </>
  );
}

/* ---------------------------------------------------------------- customers */

const EMPTY_CUSTOMER: Customer = { company: "", contact: "", phone: "", email: "", notes: "" };

function CustomersTab({
  lists,
  reload,
  fail,
  prefill,
  onPrefillUsed,
}: {
  lists: Lists;
  reload: () => Promise<Lists | null>;
  fail: Fail;
  prefill: Customer | null;
  onPrefillUsed: () => void;
}) {
  const [form, setForm] = useState<Customer>(EMPTY_CUSTOMER);
  const [editing, setEditing] = useState<CrmRecord<Customer> | null>(null);
  // One id per new-customer form: retrying a save that may already have landed cannot create a duplicate.
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setEditing(null);
    setForm(prefill);
    setDraftId(crypto.randomUUID());
    setStatus({ kind: "notice", text: "Details copied from the website enquiry. Check them, then save." });
    onPrefillUsed();
  }, [prefill, onPrefillUsed]);

  const openDeals = useMemo(() => {
    const counts = new Map<string, number>();
    for (const deal of lists.deals) {
      if (deal.data.status !== "won" && deal.data.status !== "lost") counts.set(deal.data.customerId, (counts.get(deal.data.customerId) ?? 0) + 1);
    }
    return counts;
  }, [lists.deals]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return lists.customers
      .filter((record) => !term || [record.data.company, record.data.contact, record.data.phone, record.data.email].some((value) => value.toLowerCase().includes(term)))
      .sort((a, b) => a.data.company.localeCompare(b.data.company));
  }, [lists.customers, search]);

  const set = (field: keyof Customer) => (event: { target: { value: string } }) => setForm((value) => ({ ...value, [field]: event.target.value }));

  function startNew() {
    setEditing(null);
    setForm(EMPTY_CUSTOMER);
    setDraftId(crypto.randomUUID());
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/records", {
        method: "POST",
        body: { collection: "customers", id: editing?.id ?? draftId, data: form, expectedVersion: editing?.version ?? null },
      });
      setStatus({ kind: "notice", text: editing ? "Changes saved." : "Customer saved." });
      startNew();
      await reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "conflict") {
        const latest = await reload();
        const current = editing ? latest?.customers.find((record) => record.id === editing.id) : undefined;
        if (!editing) {
          setStatus({ kind: "notice", text: "This customer was already saved. The list has been refreshed." });
          startNew();
        } else if (current) {
          // Keep what was typed; saving again now knowingly replaces the colleague's version.
          setEditing(current);
          setStatus({ kind: "error", text: "Someone else changed this customer while you were editing. Their version is in the list; save again to replace it with yours, or cancel." });
        } else {
          setStatus({ kind: "error", text: "This customer was deleted by someone else." });
          startNew();
        }
      } else {
        setStatus({ kind: "error", text: fail(problem) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing || busy) return;
    if (!window.confirm(`Delete ${editing.data.company}? This cannot be undone.`)) return;
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/records", { method: "DELETE", body: { collection: "customers", id: editing.id, expectedVersion: editing.version } });
      setStatus({ kind: "notice", text: "Customer deleted." });
      startNew();
      await reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "conflict") {
        await reload();
        startNew();
      }
      setStatus({ kind: "error", text: fail(problem) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Customers</h1>
      <StatusLine status={status} />
      <div className="columns">
        <section className="card">
          <h2>{editing ? "Edit customer" : "Add a customer"}</h2>
          <form onSubmit={save}>
            <label>Company<input required maxLength={200} value={form.company} onChange={set("company")} /></label>
            <label>Contact name<input required maxLength={200} value={form.contact} onChange={set("contact")} /></label>
            <label>Telephone<input type="tel" required maxLength={50} value={form.phone} onChange={set("phone")} /></label>
            <label>Email<input type="email" maxLength={254} value={form.email} onChange={set("email")} /></label>
            <label>Notes<textarea maxLength={2000} value={form.notes} onChange={set("notes")} /></label>
            <div className="row">
              <button disabled={busy}>{editing ? "Save changes" : "Save customer"}</button>
              {editing && <button type="button" className="secondary" disabled={busy} onClick={startNew}>Cancel</button>}
              {editing && <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>Delete</button>}
            </div>
          </form>
        </section>
        <section className="card">
          <div className="toolbar">
            <label>Search customers<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Company, contact, phone or email" /></label>
          </div>
          <p className="muted">{visible.length} of {lists.customers.length} customers</p>
          {visible.length ? (
            <ul>
              {visible.map((record) => (
                <li key={record.id}>
                  <div className="details">
                    <strong>{record.data.company}</strong>
                    <span>{[record.data.contact, record.data.phone, record.data.email].filter(Boolean).join(" · ")}</span>
                    {record.data.notes && <span>{record.data.notes}</span>}
                    {openDeals.get(record.id) ? <span><span className="badge">{openDeals.get(record.id)} open {openDeals.get(record.id) === 1 ? "enquiry" : "enquiries"}</span></span> : null}
                  </div>
                  <button type="button" className="secondary small" onClick={() => { setEditing(record); setForm({ ...EMPTY_CUSTOMER, ...record.data }); setStatus(null); }}>Edit</button>
                </li>
              ))}
            </ul>
          ) : (
            <p>{lists.customers.length ? "No customers match that search." : "No customers yet. Add the first one on the left."}</p>
          )}
        </section>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- enquiries */

const EMPTY_DEAL: Deal = { title: "", customerId: "", service: SERVICES[0].id, status: STATUSES[0].id, notes: "" };

function EnquiriesTab({ lists, reload, fail }: { lists: Lists; reload: () => Promise<Lists | null>; fail: Fail }) {
  const [form, setForm] = useState<Deal>(EMPTY_DEAL);
  const [editing, setEditing] = useState<CrmRecord<Deal> | null>(null);
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [filter, setFilter] = useState("open");
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const customerNames = useMemo(() => new Map(lists.customers.map((record) => [record.id, record.data.company])), [lists.customers]);
  const customerOptions = useMemo(() => [...lists.customers].sort((a, b) => a.data.company.localeCompare(b.data.company)), [lists.customers]);
  const visible = useMemo(
    () =>
      lists.deals.filter((record) =>
        filter === "all" ? true : filter === "open" ? record.data.status !== "won" && record.data.status !== "lost" : record.data.status === filter,
      ),
    [lists.deals, filter],
  );

  const set = (field: keyof Deal) => (event: { target: { value: string } }) => setForm((value) => ({ ...value, [field]: event.target.value }));

  function startNew() {
    setEditing(null);
    setForm(EMPTY_DEAL);
    setDraftId(crypto.randomUUID());
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/records", {
        method: "POST",
        body: { collection: "deals", id: editing?.id ?? draftId, data: form, expectedVersion: editing?.version ?? null },
      });
      setStatus({ kind: "notice", text: editing ? "Changes saved." : "Enquiry saved." });
      startNew();
      await reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "conflict") {
        const latest = await reload();
        const current = editing ? latest?.deals.find((record) => record.id === editing.id) : undefined;
        if (!editing) {
          setStatus({ kind: "notice", text: "This enquiry was already saved. The list has been refreshed." });
          startNew();
        } else if (current) {
          setEditing(current);
          setStatus({ kind: "error", text: "Someone else changed this enquiry while you were editing. Their version is in the list; save again to replace it with yours, or cancel." });
        } else {
          setStatus({ kind: "error", text: "This enquiry was deleted by someone else." });
          startNew();
        }
      } else {
        if (problem instanceof ApiError && problem.status === 422) await reload();
        setStatus({ kind: "error", text: fail(problem) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(record: CrmRecord<Deal>, next: string) {
    setStatus(null);
    try {
      await api("/api/records", {
        method: "POST",
        body: { collection: "deals", id: record.id, data: { ...record.data, status: next }, expectedVersion: record.version },
      });
      if (editing?.id === record.id) startNew();
      await reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "conflict") await reload();
      setStatus({ kind: "error", text: fail(problem) });
    }
  }

  async function remove() {
    if (!editing || busy) return;
    if (!window.confirm(`Delete the enquiry "${editing.data.title}"? This cannot be undone.`)) return;
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/records", { method: "DELETE", body: { collection: "deals", id: editing.id, expectedVersion: editing.version } });
      setStatus({ kind: "notice", text: "Enquiry deleted." });
      startNew();
      await reload();
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "conflict") {
        await reload();
        startNew();
      }
      setStatus({ kind: "error", text: fail(problem) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Enquiries</h1>
      <StatusLine status={status} />
      <div className="columns">
        <section className="card">
          <h2>{editing ? "Edit enquiry" : "Add an enquiry"}</h2>
          {customerOptions.length === 0 ? (
            <p>Add a customer first; every enquiry belongs to a customer.</p>
          ) : (
            <form onSubmit={save}>
              <label>
                Customer
                <select required value={form.customerId} onChange={set("customerId")}>
                  <option value="">Select a customer</option>
                  {customerOptions.map((record) => <option key={record.id} value={record.id}>{record.data.company}</option>)}
                </select>
              </label>
              <label>Enquiry<input required maxLength={200} value={form.title} onChange={set("title")} /></label>
              <label>
                Service
                <select value={form.service} onChange={set("service")}>
                  {SERVICES.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                </select>
              </label>
              <label>
                Status
                <select value={form.status} onChange={set("status")}>
                  {STATUSES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </label>
              <label>Notes<textarea maxLength={2000} value={form.notes} onChange={set("notes")} /></label>
              <div className="row">
                <button disabled={busy || !form.customerId}>{editing ? "Save changes" : "Save enquiry"}</button>
                {editing && <button type="button" className="secondary" disabled={busy} onClick={startNew}>Cancel</button>}
                {editing && <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>Delete</button>}
              </div>
            </form>
          )}
        </section>
        <section className="card">
          <div className="toolbar">
            <label>
              Show
              <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value="open">Open enquiries</option>
                <option value="all">All enquiries</option>
                {STATUSES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <p className="muted">{visible.length} of {lists.deals.length} enquiries</p>
          {visible.length ? (
            <ul>
              {visible.map((record) => (
                <li key={record.id}>
                  <div className="details">
                    <strong>{record.data.title}</strong>
                    <span>{customerNames.get(record.data.customerId) ?? "Unknown customer"} · {serviceName(record.data.service)}</span>
                    {record.data.notes && <span>{record.data.notes}</span>}
                    <span>Updated {when(record.updatedAt)}</span>
                  </div>
                  <div className="row">
                    <select className="small" aria-label={`Status of ${record.data.title}`} value={record.data.status} onChange={(event) => void changeStatus(record, event.target.value)}>
                      {STATUSES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                    <button type="button" className="secondary small" onClick={() => { setEditing(record); setForm({ ...EMPTY_DEAL, ...record.data }); setStatus(null); }}>Edit</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>{lists.deals.length ? `No enquiries with the status "${filter === "open" ? "open" : statusLabel(filter)}".` : "No enquiries yet."}</p>
          )}
        </section>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- website inbox */

const KIND_LABEL: Record<WebsiteEnquiry["kind"], string> = {
  session: "Strategy session request",
  assessment: "Assessment request",
  quote: "Quote request",
};

function InboxTab({ fail, onAddCustomer }: { fail: Fail; onAddCustomer: (customer: Customer) => void }) {
  const [enquiries, setEnquiries] = useState<WebsiteEnquiry[] | null>(null);
  const [status, setStatus] = useState<Status>(null);

  const load = useCallback(async () => {
    try {
      const result = await api<{ enquiries: WebsiteEnquiry[] }>("/api/enquiries");
      setEnquiries(result.enquiries);
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    }
  }, [fail]);
  useEffect(() => {
    void load();
  }, [load]);

  async function mark(enquiry: WebsiteEnquiry, handled: boolean) {
    setStatus(null);
    try {
      await api("/api/enquiries", { method: "PATCH", body: { id: enquiry.id, handled } });
      await load();
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    }
  }

  return (
    <>
      <h1>Website inbox</h1>
      <p className="muted">Enquiries sent from the LexBridge website land here once the website is connected to this CRM.</p>
      <StatusLine status={status} />
      <section className="card">
        {enquiries === null ? (
          <p>Loading enquiries…</p>
        ) : enquiries.length === 0 ? (
          <p>No website enquiries yet.</p>
        ) : (
          <ul>
            {enquiries.map((enquiry) => (
              <li key={enquiry.id}>
                <div className="details">
                  <strong>{enquiry.name}, {enquiry.company}</strong>
                  <span>
                    <span className={enquiry.handled ? "badge done" : "badge"}>{enquiry.handled ? "Handled" : "New"}</span> {KIND_LABEL[enquiry.kind]} · {when(enquiry.createdAt)}
                  </span>
                  <span><a href={`mailto:${enquiry.email}`}>{enquiry.email}</a> · <a href={`tel:${enquiry.phone.replace(/[^+\d]/g, "")}`}>{enquiry.phone}</a></span>
                  {enquiry.services.length > 0 && <span>Services: {enquiry.services.map(serviceName).join(", ")}</span>}
                  {enquiry.message && <span>{enquiry.message}</span>}
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="secondary small"
                    onClick={() => onAddCustomer({ company: enquiry.company, contact: enquiry.name, phone: enquiry.phone, email: enquiry.email, notes: enquiry.message })}
                  >
                    Add as customer
                  </button>
                  <button type="button" className="small" onClick={() => void mark(enquiry, !enquiry.handled)}>{enquiry.handled ? "Reopen" : "Mark handled"}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/* ---------------------------------------------------------------- team */

function generatePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => alphabet[byte % alphabet.length]).join("");
}

function TeamTab({ me, fail }: { me: User; fail: Fail }) {
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [password, setPassword] = useState(generatePassword);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api<{ users: TeamMember[] }>("/api/users");
      setMembers(result.users);
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    }
  }, [fail]);
  useEffect(() => {
    void load();
  }, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      await api("/api/users", { method: "POST", body: { name, email, role, password } });
      setStatus({ kind: "notice", text: `Account created for ${name}. Temporary password: ${password} — pass it on privately; they must change it at first sign-in.` });
      setName("");
      setEmail("");
      setRole("member");
      setPassword(generatePassword());
      await load();
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    } finally {
      setBusy(false);
    }
  }

  async function change(member: TeamMember, body: Record<string, unknown>, done: string) {
    setStatus(null);
    try {
      await api("/api/users", { method: "PATCH", body: { id: member.id, ...body } });
      setStatus({ kind: "notice", text: done });
      await load();
    } catch (problem) {
      setStatus({ kind: "error", text: fail(problem) });
    }
  }

  function resetPassword(member: TeamMember) {
    if (!window.confirm(`Reset the password for ${member.name}? They will be signed out everywhere.`)) return;
    const temporary = generatePassword();
    void change(member, { action: "reset-password", password: temporary }, `Temporary password for ${member.name}: ${temporary} — pass it on privately; they must change it at next sign-in.`);
  }

  return (
    <>
      <h1>Team</h1>
      <p className="muted">Only people listed here can sign in. There is no public sign-up.</p>
      <StatusLine status={status} />
      <div className="columns">
        <section className="card">
          <h2>Add a team member</h2>
          <form onSubmit={add}>
            <label>Name<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label>Email<input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>
              Role
              <select value={role} onChange={(event) => setRole(event.target.value === "admin" ? "admin" : "member")}>
                <option value="member">Team member</option>
                <option value="admin">Administrator (can manage the team)</option>
              </select>
            </label>
            <label>
              Temporary password
              <input required minLength={PASSWORD_MIN} maxLength={200} autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <div className="row">
              <button disabled={busy}>Create account</button>
              <button type="button" className="secondary" onClick={() => setPassword(generatePassword())}>New password</button>
            </div>
          </form>
        </section>
        <section className="card">
          <h2>Team members</h2>
          {members === null ? (
            <p>Loading team…</p>
          ) : (
            <ul>
              {members.map((member) => (
                <li key={member.id}>
                  <div className="details">
                    <strong>{member.name}{member.id === me.id ? " (you)" : ""}</strong>
                    <span>{member.email}</span>
                    <span>
                      <span className="badge">{member.role === "admin" ? "Administrator" : "Team member"}</span>{" "}
                      {!member.active && <span className="badge off">Deactivated</span>}{" "}
                      {member.active && member.mustChangePassword && <span className="badge">Temporary password</span>}
                    </span>
                  </div>
                  {member.id !== me.id && (
                    <div className="row">
                      <button type="button" className="secondary small" onClick={() => resetPassword(member)}>Reset password</button>
                      <button
                        type="button"
                        className="secondary small"
                        onClick={() => void change(member, { action: "set-role", role: member.role === "admin" ? "member" : "admin" }, `${member.name} is now ${member.role === "admin" ? "a team member" : "an administrator"}.`)}
                      >
                        {member.role === "admin" ? "Make team member" : "Make administrator"}
                      </button>
                      <button
                        type="button"
                        className={member.active ? "danger small" : "small"}
                        onClick={() => void change(member, { action: "set-active", active: !member.active }, member.active ? `${member.name} can no longer sign in.` : `${member.name} can sign in again.`)}
                      >
                        {member.active ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
