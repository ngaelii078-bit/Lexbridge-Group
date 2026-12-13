"use client";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { call } from "./api";
import { JOB_STAGES, probOf, seed, stageOf } from "./data";
import { addDays, iso, today } from "./format";
import { contactOf, playDay } from "./outreach";
import { partsFor } from "./pumps";
import { useSession } from "./session";
import type { WebsiteEnquiry } from "./shared";
import type { AudienceKey, CalEvent, Campaign, CampaignStep, Customer, Deal, DealStatus, Job, Pump, Segment, State } from "./types";

type NewDeal = Pick<Deal, "title" | "customerId" | "value" | "service" | "pumpType" | "urgency" | "source"> & { closesIn: number };
type NewCustomer = Pick<Customer, "contact" | "role" | "company" | "segment" | "town" | "phone" | "email"> & Partial<Pick<Customer, "source">>;

/** Every change to the workspace is one of these. */
type Change =
  | { t: "patch"; patch: Partial<State> }
  | { t: "move"; id: string; to: DealStatus; pos?: number; who?: string }
  | { t: "addDeal"; deal: Deal }
  | { t: "addCustomer"; customer: Customer }
  | { t: "addServiceProfile"; customerId: string; profile: Pump }
  | { t: "star"; id: string }
  | { t: "log"; text: string; customerId?: string; dealId?: string }
  | { t: "advance"; id: string }
  | { t: "pay"; id: string }
  | { t: "remind"; id: string }
  | { t: "addEvent"; event: CalEvent }
  | { t: "inboxDone"; id: string }
  | { t: "addCampaign"; c: Campaign }
  | { t: "campaign"; id: string; patch: Partial<Campaign> }
  | { t: "step"; id: string; i: number; patch: Partial<CampaignStep> }
  | { t: "startCampaign"; id: string }
  | { t: "stopRecipient"; id: string; who: string }
  | { t: "replyDone"; id: string; dealId?: string; customerId?: string }
  | { t: "optOut"; id: string; on: boolean };
/** `by` is the signed-in user who made the change; it names them in the activity feed. */
type Action = Change & { by?: string };

const uid = () => Math.random().toString(36).slice(2, 9);

/** Next free number for refs such as LQ-1001. Works on an empty list. */
const nextNo = (ids: string[], prefix: string, first: number) =>
  ids.reduce((max, id) => {
    const n = id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN;
    return Number.isFinite(n) && n > max ? n : max;
  }, first - 1) + 1;
export const nextDealId = (deals: Deal[]) => `LQ-${nextNo(deals.map((d) => d.id), "LQ-", 1001)}`;

function log(s: State, text: string, who: string | undefined, customerId?: string, dealId?: string): State["activity"] {
  return [{ id: uid(), who: who ?? "", text, at: Date.now(), customerId, dealId }, ...s.activity].slice(0, 200);
}
const touch = (s: State, id?: string) =>
  id ? s.customers.map((c) => (c.id === id ? { ...c, lastContact: today() } : c)) : s.customers;

function reduce(s: State, a: Action): State {
  switch (a.t) {
    case "patch":
      return { ...s, ...a.patch };
    case "move": {
      const d = s.deals.find((x) => x.id === a.id);
      if (!d) return s;
      const closed = a.to === "won" || a.to === "lost";
      const next: Deal = {
        ...d,
        status: a.to,
        pos: a.pos ?? d.pos,
        closedAt: closed ? today() : undefined,
        lostReason: a.to === "lost" ? "Marked lost in pipeline" : undefined,
      };
      let { jobs, invoices } = s;
      if (a.to === "won" && d.status !== "won") {
        const existing = jobs.find((j) => j.dealId === d.id);
        if (existing) {
          jobs = jobs.map((j) => (j.dealId === d.id ? { ...j, done: Math.max(j.done, 3) } : j));
        } else {
          const no = nextNo(jobs.map((j) => j.id), "LB-", 2001);
          const job: Job = {
            id: `LB-${no}`, dealId: d.id, customerId: d.customerId, title: d.title, pumpType: d.pumpType, done: 3,
            due: iso(addDays(new Date(), 14)), machine: d.service === "Transport & warehousing" ? "Warehousing" : "Domestic courier",
            urgency: d.urgency, photo: "casing", parts: partsFor(d.pumpType, "orxrrrrrorr"),
          };
          jobs = [job, ...jobs];
        }
        const invNo = nextNo(invoices.map((i) => i.id), "INV-", 3001);
        invoices = [
          ...invoices,
          { id: `INV-${invNo}`, dealId: d.id, customerId: d.customerId, title: d.title, amount: d.value, date: today(), due: iso(addDays(new Date(), 30)), status: "Draft" },
        ];
      } else if (d.status === "won" && a.to !== "won") {
        invoices = invoices.filter((i) => !(i.dealId === d.id && i.status === "Draft"));
        jobs = jobs.filter((j) => j.dealId !== d.id);
      }
      const label = a.to === "won" ? "Won" : a.to === "lost" ? "Lost" : (stageOf(a.to)?.name ?? a.to);
      const changed = d.status !== a.to;
      return {
        ...s,
        deals: s.deals.map((x) => (x.id === d.id ? next : x)),
        jobs,
        invoices,
        activity: changed ? log(s, `moved ${d.title} to ${label}`, a.by, d.customerId, d.id) : s.activity,
      };
    }
    case "addDeal":
      if (s.deals.some((d) => d.id === a.deal.id)) return s;
      return {
        ...s,
        deals: [...s.deals, a.deal],
        customers: touch(s, a.deal.customerId),
        activity: log(s, `logged a new enquiry: ${a.deal.title}`, a.by, a.deal.customerId, a.deal.id),
      };
    case "addCustomer":
      return { ...s, customers: [a.customer, ...s.customers], activity: log(s, `added ${a.customer.company}`, a.by, a.customer.id) };
    case "addServiceProfile":
      return {
        ...s,
        customers: s.customers.map((c) => c.id === a.customerId ? { ...c, pumps: [...c.pumps, a.profile] } : c),
        activity: log(s, `added service profile ${a.profile.tag}`, a.by, a.customerId),
      };
    case "star":
      return { ...s, customers: s.customers.map((c) => (c.id === a.id ? { ...c, starred: !c.starred } : c)) };
    case "log":
      return { ...s, customers: touch(s, a.customerId), activity: log(s, a.text, a.by, a.customerId, a.dealId) };
    case "advance": {
      const j = s.jobs.find((x) => x.id === a.id);
      if (!j || j.done >= 6) return s;
      const done = j.done + 1;
      const name = JOB_STAGES[done - 1];
      return {
        ...s,
        jobs: s.jobs.map((x) => (x.id === j.id ? { ...x, done } : x)),
        activity: log(s, done === 6 ? `completed ${j.id}; invoice remains a draft` : `completed ${name} on ${j.id}`, a.by, j.customerId),
      };
    }
    case "pay":
      return {
        ...s,
        invoices: s.invoices.map((i) => (i.id === a.id ? { ...i, status: "Paid" as const, paidAt: today() } : i)),
        activity: log(s, `marked ${a.id} as paid`, a.by, s.invoices.find((i) => i.id === a.id)?.customerId),
      };
    case "remind":
      return {
        ...s,
        invoices: s.invoices.map((i) => (i.id === a.id ? { ...i, reminded: true } : i)),
        activity: log(s, `logged a reminder for ${a.id}`, a.by, s.invoices.find((i) => i.id === a.id)?.customerId),
      };
    case "addEvent":
      return { ...s, events: [...s.events, a.event], activity: log(s, `booked ${a.event.kind.toLowerCase()}: ${a.event.title}`, a.by, a.event.customerId) };
    case "inboxDone":
      return { ...s, inbox: s.inbox.map((m) => (m.id === a.id ? { ...m, done: true } : m)) };
    case "addCampaign":
      return { ...s, campaigns: [a.c, ...s.campaigns], activity: log(s, `created the campaign ${a.c.name}`, a.by) };
    case "campaign":
      return { ...s, campaigns: s.campaigns.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case "step":
      return { ...s, campaigns: s.campaigns.map((c) => (c.id === a.id ? { ...c, steps: c.steps.map((x, i) => (i === a.i ? { ...x, ...a.patch } : x)) } : c)) };
    case "startCampaign": {
      const c = s.campaigns.find((x) => x.id === a.id);
      if (!c || c.status === "Running") return s;
      const ids = new Set(c.recipients.filter((r) => r.state === "active" && r.sent === 0).map((r) => r.id));
      return {
        ...s,
        campaigns: s.campaigns.map((x) =>
          x.id === a.id
            ? { ...x, status: "Running" as const, started: x.started ?? today(), recipients: x.recipients.map((r) => (ids.has(r.id) ? { ...r, sent: 1, lastSent: today() } : r)) }
            : x,
        ),
        prospects: s.prospects.map((p) => (ids.has(p.id) && p.status === "new" ? { ...p, status: "emailed" as const } : p)),
        activity: log(s, `started ${c.name}, ${ids.size} first emails`, a.by),
      };
    }
    case "stopRecipient":
      return { ...s, campaigns: s.campaigns.map((c) => (c.id === a.id ? { ...c, recipients: c.recipients.map((r) => (r.id === a.who ? { ...r, state: "done" as const } : r)) } : c)) };
    case "replyDone": {
      const m = s.replies.find((x) => x.id === a.id);
      if (!m) return s;
      return {
        ...s,
        replies: s.replies.map((x) => (x.id === a.id ? { ...x, done: true } : x)),
        campaigns: a.dealId
          ? s.campaigns.map((c) => (c.id === m.campaignId ? { ...c, recipients: c.recipients.map((r) => (r.id === m.contactId ? { ...r, dealId: a.dealId } : r)) } : c))
          : s.campaigns,
        prospects: a.customerId ? s.prospects.map((p) => (p.id === m.contactId ? { ...p, status: "customer" as const, customerId: a.customerId } : p)) : s.prospects,
      };
    }
    case "optOut": {
      const k = contactOf(s, a.id);
      if (!k) return s;
      return {
        ...s,
        customers: s.customers.map((c) => (c.id === a.id ? { ...c, optOut: a.on, outSince: a.on ? today() : undefined } : c)),
        prospects: s.prospects.map((p) => (p.id === a.id && a.on ? { ...p, status: "out" as const, outSince: today() } : p)),
        campaigns: a.on ? s.campaigns.map((c) => ({ ...c, recipients: c.recipients.map((r) => (r.id === a.id ? { ...r, state: "out" as const } : r)) })) : s.campaigns,
        replies: a.on ? s.replies.map((m) => (m.contactId === a.id && m.kind === "stop" ? { ...m, done: true } : m)) : s.replies,
        activity: log(s, a.on ? `took ${k.company} off the mailing list` : `put ${k.company} back on the mailing list`, a.by, k.kind === "customer" ? a.id : undefined),
      };
    }
  }
}

export type Toast = { id: string; text: string; undo?: () => void };
/** saved: the server has everything. saving: a save is on its way. offline: the last save failed and is being retried. */
export type SyncState = "saved" | "saving" | "offline";

type Ctx = {
  s: State;
  ready: boolean;
  sync: SyncState;
  dispatch: (a: Change) => void;
  moveDeal: (id: string, to: DealStatus, pos?: number) => void;
  addDeal: (d: NewDeal) => string;
  addCustomer: (c: NewCustomer) => string;
  toast: (text: string, undo?: () => void) => void;
  toasts: Toast[];
  dismiss: (id: string) => void;
  /** Administrators only: fill an empty CRM with the sample data, or empty the CRM. */
  loadSample: () => void;
  clearAll: () => void;
  customer: (id: string) => Customer;
  playCampaign: (id: string) => void;
  convertReply: (id: string) => string | undefined;
  /** Enquiries sent from the public website that nobody has dealt with yet. */
  enquiries: WebsiteEnquiry[];
  closeEnquiry: (id: string) => Promise<boolean>;
  /* overlays */
  open: Overlay | null;
  setOpen: (o: Overlay | null) => void;
};

export type Overlay =
  | { k: "deal"; id: string }
  | { k: "customer"; id: string }
  | { k: "newDeal"; customerId?: string; title?: string; pumpType?: Deal["pumpType"]; service?: Deal["service"]; source?: Deal["source"]; done?: (dealId: string) => void }
  | { k: "newCustomer" }
  | { k: "newEvent"; date?: string; start?: number }
  | { k: "message"; customerId: string; text: string; channel: "WhatsApp" | "Email"; done?: () => void }
  | { k: "newCampaign"; audience?: AudienceKey; segment?: Segment }
  | { k: "call"; customerId?: string }
  | { k: "search" };

const C = createContext<Ctx | null>(null);
const LISTS = ["deals", "customers", "jobs", "invoices", "events", "activity", "inbox", "prospects", "campaigns", "replies"] as const;
type ListName = (typeof LISTS)[number];
const EMPTY: State = { seedDay: "", deals: [], customers: [], jobs: [], invoices: [], events: [], activity: [], inbox: [], prospects: [], campaigns: [], replies: [] };

/** Shown in place of a customer record that no longer exists, so a stale link cannot break a screen. */
const MISSING: Customer = {
  id: "", contact: "Unknown contact", role: "", company: "Unknown customer", segment: "Services", town: "", phone: "", email: "",
  lastContact: "2000-01-01", since: "2000-01-01", score: 0, starred: false, source: "Phone", pumps: [],
};

function toState(data: unknown): State {
  const d = (data ?? {}) as Record<string, unknown>;
  const out = { seedDay: typeof d.seedDay === "string" ? d.seedDay : "" } as State;
  for (const k of LISTS) (out as Record<ListName, unknown>)[k] = Array.isArray(d[k]) ? d[k] : [];
  return out;
}

/** The lists that differ between two copies, with the values of the second. */
function diff(from: State, to: State): Partial<State> {
  const p: Partial<Record<ListName, unknown>> = {};
  for (const k of LISTS) if (from[k] !== to[k]) p[k] = to[k];
  return p as Partial<State>;
}

/**
 * Puts unsaved local changes back on top of a newer copy from the server.
 * A quote ref that a colleague took in the meantime is swapped for the next free one, and an
 * undo does not roll back a list the colleague has changed.
 */
function replay(base: State, actions: Action[], touched: Set<string>) {
  let state = base;
  let partial = false;
  const renamed = new Map<string, string>();
  const out: Action[] = [];
  for (let a of actions) {
    if (renamed.size) {
      const copy = { ...a } as Record<string, unknown>;
      for (const k of ["id", "dealId"]) if (typeof copy[k] === "string" && renamed.has(copy[k] as string)) copy[k] = renamed.get(copy[k] as string);
      a = copy as Action;
    }
    if (a.t === "patch") {
      const keep = Object.entries(a.patch).filter(([k]) => !touched.has(k));
      if (Object.keys(a.patch).some((k) => k !== "activity" && touched.has(k))) partial = true;
      a = { ...a, patch: Object.fromEntries(keep) as Partial<State> };
    } else if (a.t === "addDeal" && state.deals.some((d) => d.id === (a as { deal: Deal }).deal.id)) {
      const id = nextDealId(state.deals);
      renamed.set(a.deal.id, id);
      a = { ...a, deal: { ...a.deal, id } };
    }
    state = reduce(state, a);
    out.push(a);
  }
  return { state, actions: out, partial };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function StoreProvider({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const meId = me.id;
  const [s, setS] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>("saved");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [open, setOpen] = useState<Overlay | null>(null);
  const [enquiries, setEnquiries] = useState<WebsiteEnquiry[]>([]);

  /** What the screen shows: the server's copy plus changes that are still being saved. */
  const cur = useRef<State>(EMPTY);
  /** The server's copy and its version, as last read or saved. */
  const saved = useRef<State>(EMPTY);
  const version = useRef(0);
  /** Changes the server has not confirmed yet, oldest first. */
  const pending = useRef<Action[]>([]);
  const busy = useRef(false);
  const fails = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);

  const show = useCallback((next: State) => {
    cur.current = next;
    setS(next);
  }, []);

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((text: string, undo?: () => void) => {
    const id = uid();
    setToasts((t) => [...t.slice(-2), { id, text, undo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), undo ? 6500 : 4200);
  }, []);

  const schedule = useCallback((ms = 400) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), ms);
  }, []);

  /** Reads the server's copy if it is newer than ours, and the website inbox. */
  const pull = useCallback(async () => {
    const r = await call(`/api/state?v=${version.current}`);
    if (r.status === 200) {
      const latest = toState(r.data?.data);
      const before = saved.current;
      const touched = new Set<string>(pending.current.length ? LISTS.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(latest[k])) : []);
      saved.current = latest;
      version.current = Number(r.data?.version) || 0;
      const again = replay(latest, pending.current, touched);
      pending.current = again.actions;
      show(again.state);
      if (again.partial) toast("A colleague changed the same records, so part of that undo was left out.");
    } else if (r.status !== 204) {
      throw new Error(`load ${r.status}`);
    }
    const e = await call("/api/enquiries");
    if (e.status === 200 && Array.isArray(e.data?.enquiries)) setEnquiries((e.data.enquiries as WebsiteEnquiry[]).filter((x) => !x.handled));
  }, [show, toast]);

  /** Sends unsaved changes. If a colleague saved first, takes their copy, re-applies ours and tries again. */
  const flush = useCallback(async () => {
    if (busy.current) return;
    if (!pending.current.length) {
      setSync("saved");
      return;
    }
    busy.current = true;
    setSync("saving");
    let retry = 0;
    try {
      const count = pending.current.length;
      const patch = diff(saved.current, cur.current);
      if (Object.keys(patch).length) {
        const r = await call("/api/state", { method: "PUT", body: { expectedVersion: version.current, patch } });
        if (r.status === 200) {
          version.current = Number(r.data?.version) || version.current + 1;
          saved.current = { ...saved.current, ...patch };
          pending.current.splice(0, count);
        } else if (r.status === 409) {
          await pull();
        } else if (r.status >= 400 && r.status < 500) {
          // The server will not take this change, so trying again cannot help.
          pending.current = [];
          show(saved.current);
          toast("That change could not be saved and was undone.");
        } else {
          throw new Error(`save ${r.status}`);
        }
      } else {
        pending.current.splice(0, count);
      }
      fails.current = 0;
    } catch {
      fails.current += 1;
      retry = Math.min(30_000, 2000 * 2 ** (fails.current - 1));
      setSync("offline");
      if (fails.current === 1) toast("Could not save. Check the connection. Trying again.");
    } finally {
      busy.current = false;
    }
    if (retry) schedule(retry);
    else if (pending.current.length) schedule(0);
    else setSync("saved");
  }, [pull, schedule, show, toast]);
  flushRef.current = flush;

  const apply = useCallback((change: Change) => {
    const action: Action = { ...change, by: meId };
    const next = reduce(cur.current, action);
    if (next === cur.current) return;
    show(next);
    pending.current.push(action);
    schedule();
  }, [meId, schedule, show]);

  /** Undo: puts back the lists as they were in an earlier copy. */
  const restore = useCallback((before: State) => apply({ t: "patch", patch: diff(cur.current, before) }), [apply]);

  /* first load */
  useEffect(() => {
    let alive = true;
    (async () => {
      for (let attempt = 1; alive; attempt += 1) {
        try {
          await pull();
          break;
        } catch {
          await wait(Math.min(15_000, 1500 * attempt));
        }
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [pull]);

  /* pick up colleagues' changes, and save before the tab goes away */
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (document.visibilityState !== "visible") {
        void flushRef.current();
        return;
      }
      if (busy.current) return;
      busy.current = true;
      pull()
        .catch(() => undefined)
        .finally(() => {
          busy.current = false;
          if (pending.current.length) schedule(0);
        });
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (pending.current.length) e.preventDefault();
    };
    const every = setInterval(check, 30_000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("beforeunload", leave);
    return () => {
      clearInterval(every);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("beforeunload", leave);
    };
  }, [ready, pull, schedule]);

  const customer = useCallback((id: string) => cur.current.customers.find((c) => c.id === id) ?? MISSING, []);

  const moveDeal = useCallback(
    (id: string, to: DealStatus, pos?: number) => {
      const before = cur.current;
      const d = before.deals.find((x) => x.id === id);
      if (!d) return;
      apply({ t: "move", id, to, pos });
      if (d.status === to) return;
      const undo = () => restore(before);
      if (to === "won") toast(`Won. ${d.title} is in operations.`, undo);
      else if (to === "lost") toast(`${d.title} marked as lost.`, undo);
      else toast(`${d.title} moved to ${stageOf(to)!.name}.`, undo);
    },
    [apply, restore, toast],
  );

  const addDeal = useCallback((n: NewDeal) => {
    const st = cur.current;
    const first = Math.min(0, ...st.deals.filter((d) => d.status === "enquiry").map((d) => d.pos));
    const { closesIn, ...rest } = n;
    const deal: Deal = {
      ...rest, id: nextDealId(st.deals), status: "enquiry", created: today(), closes: iso(addDays(new Date(), closesIn)), owners: [meId], pos: first - 10,
    };
    apply({ t: "addDeal", deal });
    return deal.id;
  }, [apply, meId]);

  const addCustomer = useCallback((n: NewCustomer) => {
    const id = "c" + uid();
    apply({
      t: "addCustomer",
      customer: { source: "Phone", ...n, id, score: 50, starred: false, since: today(), lastContact: today(), pumps: [] },
    });
    return id;
  }, [apply]);

  /* Sample data only: pretends a day of a campaign has gone by. */
  const playCampaign = useCallback(
    (id: string) => {
      const before = cur.current;
      const r = playDay(before, id);
      apply({ t: "patch", patch: diff(before, r.state) });
      const undo = () => restore(before);
      if (r.finished) toast("Nothing left to send. Campaign finished.", undo);
      else toast(`${r.sent} emails logged, ${r.replies} ${r.replies === 1 ? "reply" : "replies"} in. Sample only, nothing was sent.`, undo);
    },
    [apply, restore, toast],
  );

  /* a reply becomes a quote, and a prospect becomes a customer on the way */
  const convertReply = useCallback(
    (id: string) => {
      const st = cur.current;
      const m = st.replies.find((x) => x.id === id);
      const k = m && contactOf(st, m.contactId);
      if (!m || !k) return;
      const customerId =
        k.kind === "customer"
          ? k.id
          : addCustomer({ contact: k.name, role: k.role, company: k.company, segment: k.segment, town: k.town, phone: "Not given", email: k.email, source: "Outreach" });
      const dealId = addDeal({ title: m.title, customerId, value: m.estimate, service: "Nationwide courier", pumpType: m.pumpType, urgency: "planned", source: "Outreach", closesIn: 14 });
      apply({ t: "replyDone", id, dealId, customerId: k.kind === "prospect" ? customerId : undefined });
      toast(`${dealId} added to Enquiry${k.kind === "prospect" ? `, and ${k.company} is now a customer` : ""}.`);
      return dealId;
    },
    [addCustomer, addDeal, apply, toast],
  );

  /** Replaces the whole workspace on the server. Refused while anything is unsaved. */
  const swap = useCallback(
    async (next: State | null, done: string) => {
      if (busy.current || pending.current.length) {
        toast("Still saving. Try again in a moment.");
        return;
      }
      busy.current = true;
      try {
        const r = await call("/api/state/reset", { method: "POST", body: { expectedVersion: version.current, data: next ?? {} } });
        if (r.status === 200) {
          saved.current = next ?? EMPTY;
          version.current = Number(r.data?.version) || version.current + 1;
          show(saved.current);
          toast(done);
        } else if (r.status === 409) {
          await pull();
          toast("Someone else just changed the data. Check it, then try again.");
        } else {
          toast("That did not work. Nothing was changed.");
        }
      } catch {
        toast("That did not work. Check the connection.");
      } finally {
        busy.current = false;
      }
    },
    [pull, show, toast],
  );
  const loadSample = useCallback(() => void swap(seed(), "Sample data loaded."), [swap]);
  const clearAll = useCallback(() => void swap(null, "The CRM is now empty."), [swap]);

  const closeEnquiry = useCallback(async (id: string) => {
    try {
      const r = await call("/api/enquiries", { method: "PATCH", body: { id, handled: true } });
      if (r.status !== 200) return false;
      setEnquiries((list) => list.filter((e) => e.id !== id));
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({ s, ready, sync, dispatch: apply, moveDeal, addDeal, addCustomer, toast, toasts, dismiss, loadSample, clearAll, customer, playCampaign, convertReply, enquiries, closeEnquiry, open, setOpen }),
    [s, ready, sync, apply, moveDeal, addDeal, addCustomer, toast, toasts, dismiss, loadSample, clearAll, customer, playCampaign, convertReply, enquiries, closeEnquiry, open],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useStore() {
  const c = useContext(C);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}

/* selectors */
export const isOpen = (d: Deal) => d.status !== "won" && d.status !== "lost";
export const sum = (ds: { value: number }[]) => ds.reduce((a, d) => a + d.value, 0);
export const weighted = (ds: Deal[]) => ds.reduce((a, d) => a + d.value * probOf(d.status), 0);
export const inMonth = (s: string | undefined, d: Date) =>
  !!s && s.slice(0, 7) === iso(d).slice(0, 7);
export const winRate = (ds: Deal[]) => {
  const w = ds.filter((d) => d.status === "won").length;
  const l = ds.filter((d) => d.status === "lost").length;
  return w + l ? (w / (w + l)) * 100 : 0;
};
export const VAT = 1.15;

import { addMonths, parse } from "./format";
export const nextRefurb = (p: { lastRefurb: string; months: number }) => iso(addMonths(parse(p.lastRefurb), p.months));
