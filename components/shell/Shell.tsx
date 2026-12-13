"use client";
import { MouseEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import Lenis from "lenis";
import {
  Banknote, Bell, CalendarDays, ChartColumn, Factory, Globe, Inbox, KanbanSquare, LayoutDashboard, Mail, Menu, Reply,
  DatabaseZap, Eraser, KeyRound, LogOut, MessageCircle, Moon, Phone, Plus, Search, Send, Siren, Sun, Upload, UserCog, Users, Wrench,
} from "lucide-react";
import { call } from "@/lib/api";
import { stageOf } from "@/lib/data";
import { enquiryDraft } from "@/lib/enquiry";
import { useSession } from "@/lib/session";
import { ago, daysBetween, downloadCsv, fmtDay, today, zarK } from "@/lib/format";
import { VAT, isOpen, useStore } from "@/lib/store";
import { Avatar, Empty, reduced, useIso } from "../ui/bits";
import { Overlays } from "./Overlays";
import { lenisTop, setLenis } from "./lenis";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/pipeline", label: "Pipeline", icon: KanbanSquare },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/outreach", label: "Outreach", icon: Send },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/workshop", label: "Operations", icon: Factory },
  { href: "/finance", label: "Finance", icon: Banknote },
  { href: "/reports", label: "Reports", icon: ChartColumn },
];
const DOCK = ["/", "/pipeline", "/customers", "/workshop"].map((h) => NAV.find((n) => n.href === h)!);
const MORE = NAV.filter((n) => !DOCK.includes(n));
const norm = (p: string) => (p === "/" ? "/" : p.replace(/\/$/, ""));

/* Active pill: the leading edge leaves first, the trailing edge catches up. */
function PillNav({ path, go }: { path: string; go: (e: MouseEvent, href: string) => void }) {
  const box = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const cur = useRef<{ l: number; r: number } | null>(null);
  const place = useCallback((animate: boolean) => {
    const b = box.current, p = ind.current;
    const a = b?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!b || !p) return;
    if (!a) {
      cur.current = null;
      p.style.clipPath = "inset(4px 50% 4px 50% round 999px)";
      return;
    }
    const W = b.clientWidth;
    const to = { l: a.offsetLeft, r: W - a.offsetLeft - a.offsetWidth };
    const paint = () => {
      p.style.clipPath = `inset(4px ${cur.current!.r}px 4px ${cur.current!.l}px round 999px)`;
    };
    if (!cur.current || !animate || reduced()) {
      cur.current = to;
      paint();
      return;
    }
    const right = to.l > cur.current.l;
    gsap.killTweensOf(cur.current);
    gsap.to(cur.current, { l: to.l, duration: right ? 0.72 : 0.42, ease: "power3.out", onUpdate: paint });
    gsap.to(cur.current, { r: to.r, duration: right ? 0.42 : 0.72, ease: "power3.out", onUpdate: paint });
  }, []);
  useIso(() => place(true), [path]);
  useEffect(() => {
    const f = () => place(false);
    window.addEventListener("resize", f);
    document.fonts?.ready.then(f);
    return () => window.removeEventListener("resize", f);
  }, [place]);
  return (
    <nav className="pillnav" ref={box} aria-label="Main">
      <span className="ind" ref={ind} aria-hidden="true" />
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} onClick={(e) => go(e, n.href)}>{n.label}</Link>
      ))}
    </nav>
  );
}

function usePop() {
  const [on, set] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const f = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    const k = (e: KeyboardEvent) => e.key === "Escape" && set(false);
    document.addEventListener("pointerdown", f);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("pointerdown", f);
      document.removeEventListener("keydown", k);
    };
  }, [on]);
  return { on, set, ref };
}

const CH = { Website: Globe, WhatsApp: MessageCircle, Phone: Phone, Email: Mail };

function InboxPop() {
  const { s, addDeal, addCustomer, dispatch, toast, enquiries, closeEnquiry, setOpen } = useStore();
  const { on, set, ref } = usePop();
  const list = s.inbox.filter((m) => !m.done);
  const waiting = list.length + enquiries.length;
  /* A website enquiry becomes a customer (unless we already know them) and a prefilled new enquiry. */
  const take = (e: (typeof enquiries)[number]) => {
    const d = enquiryDraft(e);
    const known = s.customers.find((c) => (c.email && c.email.toLowerCase() === e.email.toLowerCase()) || c.company.trim().toLowerCase() === e.company.trim().toLowerCase());
    const customerId = known?.id ?? addCustomer({ contact: e.name, role: "", company: e.company, segment: "Services", town: "", phone: e.phone, email: e.email, source: "Website" });
    set(false);
    setOpen({
      k: "newDeal", customerId, title: d.title, service: d.service, pumpType: d.pumpType, source: "Website",
      done: async () => {
        if (!(await closeEnquiry(e.id))) toast("Added, but the enquiry is still in the inbox. Use Dismiss to clear it.");
      },
    });
  };
  const drop = async (e: (typeof enquiries)[number]) => {
    if (!(await closeEnquiry(e.id))) toast("Could not clear that enquiry. Check the connection.");
  };
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="iconbtn" aria-label={`Inbox, ${waiting} waiting`} aria-expanded={on} onClick={() => set(!on)}>
        <Inbox size={17} />{waiting > 0 && <span className="dot" />}
      </button>
      {on && (
        <div className="pop" role="dialog" aria-label="Inbox">
          <h2 style={{ fontSize: 15, fontWeight: 600, padding: "2px 4px 10px" }}>New enquiries</h2>
          {waiting === 0 && <Empty>Inbox is clear.</Empty>}
          <div style={{ display: "grid", gap: 8 }}>
            {enquiries.map((e) => {
              const d = enquiryDraft(e);
              return (
                <div key={e.id} style={{ background: "var(--well)", borderRadius: 14, padding: 12 }}>
                  <div className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Globe size={14} /><b style={{ fontWeight: 600 }}>Website</b><span className="muted" style={{ marginLeft: "auto" }}>{ago(Date.parse(e.createdAt))}</span>
                  </div>
                  <p style={{ margin: "6px 0 2px", overflowWrap: "anywhere" }}>{e.message || d.title}</p>
                  <p className="small muted" style={{ overflowWrap: "anywhere" }}>{e.name}, {e.company}</p>
                  <p className="small muted" style={{ overflowWrap: "anywhere" }}>{e.phone} · {e.email}</p>
                  {d.services && <p className="small muted">{d.services}</p>}
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button className="btn sm gold" onClick={() => take(e)}>Add to pipeline</button>
                    <button className="btn sm" onClick={() => void drop(e)}>Dismiss</button>
                  </div>
                </div>
              );
            })}
            {list.map((m) => {
              const I = CH[m.channel];
              return (
                <div key={m.id} style={{ background: "var(--well)", borderRadius: 14, padding: 12 }}>
                  <div className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <I size={14} /><b style={{ fontWeight: 600 }}>{m.channel}</b><span className="muted" style={{ marginLeft: "auto" }}>{ago(m.at)}</span>
                  </div>
                  <p style={{ margin: "6px 0 2px" }}>{m.text}</p>
                  <p className="small muted">{m.from}</p>
                  <button className="btn sm gold" style={{ marginTop: 10 }} onClick={() => {
                    const id = addDeal({ title: m.title, customerId: m.customerId, value: m.estimate, service: m.service, pumpType: m.pumpType, urgency: m.urgency, source: m.channel === "Email" ? "Repeat" : m.channel, closesIn: m.urgency === "breakdown" ? 2 : 14 });
                    dispatch({ t: "inboxDone", id: m.id });
                    toast(`${id} added to Enquiry from ${m.channel}.`);
                  }}>Add to pipeline</button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function BellPop({ push }: { push: (h: string) => void }) {
  const { s, customer, setOpen } = useStore();
  const { on, set, ref } = usePop();
  const list = useMemo(() => {
    const t = today();
    const out: { k: string; icon: ReactNode; a: string; b: string; go: () => void }[] = [];
    s.deals.filter((d) => isOpen(d) && d.urgency === "breakdown").slice(0, 2).forEach((d) =>
      out.push({ k: d.id, icon: <Siren size={16} />, a: `Urgent: ${d.title}`, b: `${customer(d.customerId)?.company}, ${stageOf(d.status)!.name}`, go: () => setOpen({ k: "deal", id: d.id }) }));
    s.jobs.filter((j) => j.done < 6 && daysBetween(t, j.due) <= 1).forEach((j) =>
      out.push({ k: j.id, icon: <Wrench size={16} />, a: `${j.id} due ${j.due === t ? "today" : "tomorrow"}`, b: `${j.title}, ${j.done} of 6 stages`, go: () => push("/workshop#" + j.id) }));
    const waiting = s.replies.filter((m) => !m.done);
    if (waiting.length) out.push({ k: "rep", icon: <Reply size={16} />, a: `${waiting.length} outreach ${waiting.length === 1 ? "reply" : "replies"} waiting`, b: "Aim to answer within 5 minutes", go: () => push("/outreach") });
    const od = s.invoices.filter((i) => i.status === "Overdue");
    if (od.length) out.push({ k: "od", icon: <Banknote size={16} />, a: `${od.length} invoices overdue`, b: `${zarK(od.reduce((a, i) => a + i.amount * VAT, 0))} incl. VAT`, go: () => push("/finance") });
    return out;
  }, [s, customer, setOpen, push]);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="iconbtn" aria-label={`Alerts, ${list.length}`} aria-expanded={on} onClick={() => set(!on)}><Bell size={17} />{list.length > 0 && <span className="dot" />}</button>
      {on && (
        <div className="pop" role="dialog" aria-label="Alerts">
          <h2 style={{ fontSize: 15, fontWeight: 600, padding: "2px 4px 8px" }}>Needs attention</h2>
          {list.map((x) => (
            <button key={x.k} onClick={() => { set(false); x.go(); }} style={{ display: "flex", gap: 12, width: "100%", textAlign: "left", padding: "10px 8px", borderRadius: 12 }} className="hov">
              <span className="muted" style={{ paddingTop: 2 }}>{x.icon}</span>
              <span>{x.a}<span className="small muted" style={{ display: "block" }}>{x.b}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { s, ready, sync, setOpen, open, loadSample, clearAll } = useStore();
  const { me, isAdmin } = useSession();
  const router = useRouter();
  const path = norm(usePathname());
  const main = useRef<HTMLElement>(null);
  const leaving = useRef(false);
  const [stuck, setStuck] = useState(false);
  const [night, setNight] = useState(false);
  const more = usePop();

  const push = useCallback((href: string) => {
    const same = norm(href.split("#")[0]) === norm(window.location.pathname);
    if (same) {
      if (href.includes("#")) window.location.hash = href.split("#")[1];
      else lenisTop();
      return;
    }
    if (leaving.current) return;
    if (reduced() || !main.current) {
      router.push(href);
      return;
    }
    leaving.current = true;
    gsap.to(main.current, {
      opacity: 0, y: -10, duration: 0.2, ease: "power3.out",
      onComplete: () => {
        leaving.current = false;
        router.push(href);
      },
    });
  }, [router]);

  const go = useCallback((e: MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    more.set(false);
    push(href);
  }, [push, more]);

  useIso(() => {
    if (main.current) gsap.set(main.current, { clearProps: "opacity,transform" });
    lenisTop();
  }, [path]);

  useEffect(() => {
    if (reduced()) return;
    const l = new Lenis({ lerp: 0.1 });
    setLenis(l);
    const raf = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      l.destroy();
      setLenis(null);
    };
  }, []);

  useEffect(() => {
    const f = () => setStuck(window.scrollY > 12);
    f();
    window.addEventListener("scroll", f, { passive: true });
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen({ k: "search" });
      }
    };
    window.addEventListener("keydown", k);
    return () => {
      window.removeEventListener("scroll", f);
      window.removeEventListener("keydown", k);
    };
  }, [setOpen]);

  useEffect(() => {
    try {
      setNight(localStorage.getItem("lexbridge-theme") === "night");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.dataset.shift = night ? "night" : "day";
    try {
      localStorage.setItem("lexbridge-theme", night ? "night" : "day");
    } catch {}
  }, [night]);

  const exportAll = () =>
    downloadCsv(`lexbridge-pipeline-${today()}.csv`, [
      ["Ref", "Title", "Customer", "Stage", "Value excl VAT", "Closes"],
      ...s.deals.filter(isOpen).map((d) => [d.id, d.title, s.customers.find((c) => c.id === d.customerId)?.company ?? "", stageOf(d.status)!.name, d.value, fmtDay(d.closes)]),
    ]);

  const tools = [
    { l: "Search", k: "Ctrl K", i: Search, f: () => setOpen({ k: "search" }) },
    { l: "New enquiry", i: Plus, f: () => setOpen({ k: "newDeal" }) },
    { l: "Log a call", i: Phone, f: () => setOpen({ k: "call" }) },
    { l: "Book a slot", i: CalendarDays, f: () => setOpen({ k: "newEvent" }) },
    { l: "WhatsApp a customer", i: MessageCircle, f: () => { const c = s.customers[0]; if (c) setOpen({ k: "message", customerId: c.id, channel: "WhatsApp", text: `Good day ${c.contact.split(" ")[0]}, ` }); } },
    { l: "New campaign", i: Send, f: () => setOpen({ k: "newCampaign" }) },
    { l: "Export pipeline", i: Upload, f: exportAll },
  ];
  const empty = !s.seedDay && !s.customers.length && !s.deals.length;
  const signOut = async () => {
    try {
      await call("/api/auth/logout", { method: "POST", body: {} });
    } catch {}
    window.location.assign("/login");
  };
  const tail = [
    ...(isAdmin && empty ? [{ l: "Load sample data", i: DatabaseZap, f: () => { if (window.confirm("Fill the CRM with sample customers, quotes and jobs? Use this to look around. You can clear it again afterwards.")) loadSample(); } }] : []),
    ...(isAdmin && !empty ? [{ l: s.seedDay ? "Clear sample data" : "Clear all data", i: Eraser, f: () => { if (window.confirm("Delete every customer, quote, job, invoice, booking and campaign in the CRM, for everyone? This cannot be undone.")) clearAll(); } }] : []),
    ...(isAdmin ? [{ l: "Team", i: UserCog, f: () => push("/team") }] : []),
    { l: "My account", i: KeyRound, f: () => push("/account") },
    { l: night ? "Light mode" : "Dark mode", i: night ? Sun : Moon, f: () => setNight((n) => !n) },
    { l: "Sign out", i: LogOut, f: () => void signOut() },
  ];

  return (
    <>
      <div className="backdrop" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/lexbridge-knot.webp" alt="" width={1440} height={352} />
        <div className="night" />
      </div>
      <div className="grain" aria-hidden="true" />
      <div inert={open ? true : undefined}>
        <aside className="rail" aria-label="Tools">
          {tools.map((t) => (
            <button key={t.l} onClick={t.f} aria-label={t.l}><t.i size={17} /><span className="tip">{t.l}{t.k ? `  ${t.k}` : ""}</span></button>
          ))}
          <span className="sep" />
          {tail.map((t) => (
            <button key={t.l} onClick={t.f} aria-label={t.l}><t.i size={17} /><span className="tip">{t.l}</span></button>
          ))}
        </aside>
        <div className="shell">
          <div className={"topbar" + (stuck ? " stuck" : "")}>
            <div className="brand">
              <Link href="/" onClick={(e) => go(e, "/")} aria-label="LexBridge Group, go to overview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/lexbridge-logo.png" alt="LexBridge Group" width={380} height={150} />
              </Link>
              {s.seedDay && <span className="demo-chip">Sample data</span>}
              {sync === "offline" && <span className="demo-chip" role="status">Not saved yet</span>}
            </div>
            <PillNav path={path} go={go} />
            <div style={{ display: "flex", gap: 9, justifyContent: "flex-end", alignItems: "center" }}>
              <InboxPop />
              <BellPop push={push} />
              <Link href="/account" onClick={(e) => go(e, "/account")} title={`${me.name}, ${me.role}`} aria-label={`Signed in as ${me.name}. My account`}><Avatar id={me.id} size={38} /></Link>
            </div>
          </div>
          <main ref={main} key={path} style={{ minHeight: "70vh" }}>{ready ? children : <p className="muted" role="status" style={{ padding: "48px 4px" }}>Loading your workspace</p>}</main>
        </div>
        <nav className="dock" aria-label="Main, mobile" ref={more.ref as never}>
          {DOCK.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} onClick={(e) => go(e, n.href)}><n.icon size={19} />{n.label}</Link>
          ))}
          <a href="#more" role="button" aria-expanded={more.on} onClick={(e) => { e.preventDefault(); more.set(!more.on); }} aria-current={MORE.some((n) => n.href === path) ? "page" : undefined}><Menu size={19} />More</a>
          {more.on && (
            <div className="pop" style={{ bottom: "calc(100% + 10px)", top: "auto" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {MORE.map((n) => (
                  <Link key={n.href} href={n.href} className="btn" style={{ flexDirection: "row", fontSize: 13.5 }} onClick={(e) => go(e, n.href)}><n.icon size={16} />{n.label}</Link>
                ))}
                {[tools[0], tools[1], tools[2], ...tail].map((t) => (
                  <button key={t.l} className="btn" onClick={() => { more.set(false); t.f(); }}><t.i size={16} />{t.l}</button>
                ))}
              </div>
            </div>
          )}
        </nav>
      </div>
      <Overlays />
    </>
  );
}
