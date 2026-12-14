"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { CalendarIcon } from "@/components/Icons";
import { nav } from "@/lib/site";

export default function Header() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);

  const close = () => {
    if (menu.current) menu.current.open = false;
  };
  const links = nav.map((n) => (
    <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} onClick={close}>
      {n.label}
    </Link>
  ));
  return (
    <header className="site-head">
      <div className="wrap">
        <Link href="/" className="brand-lockup" aria-label="LexBridge Group, home">
          <Image className="brand-logo" src="/brand/lexbridge-lion.webp" alt="" width={808} height={240} sizes="260px" preload />
        </Link>
        <nav className="site-nav" aria-label="Main">{links}</nav>
        <Link href="/start#inquiry-form" className="btn btn-outline site-cta"><CalendarIcon />Book a strategy session</Link>
        <details className="menu" ref={menu}>
          <summary><span>Menu</span><span className="menu-icon" aria-hidden="true"><i /><i /></span></summary>
          <nav aria-label="Mobile">
            {links}
            <Link href="/start#inquiry-form" className="btn btn-primary" onClick={close}><CalendarIcon />Book a strategy session</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
