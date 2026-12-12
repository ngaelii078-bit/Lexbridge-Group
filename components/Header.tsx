"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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
  const links = (withHome: boolean) =>
    nav
      .filter((n) => withHome || n.href !== "/")
      .map((n) => (
        <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} onClick={close}>
          {n.label}
        </Link>
      ));
  return (
    <header className="site-head">
      <div className="wrap">
        <Link href="/" className="brand-lockup" aria-label="LexBridge Group, home">
          <Image className="brand-logo" src="/brand/lion-gold.webp" alt="" width={164} height={192} preload />
          <span className="brand-name">LexBridge Group</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          {links(false)}
          <Link href="/start#inquiry-form" className="btn btn-primary">Book a strategy session</Link>
        </nav>
        <details className="menu" ref={menu}>
          <summary><span>Menu</span><span className="menu-icon" aria-hidden="true"><i /><i /></span></summary>
          <nav aria-label="Mobile">
            {links(true)}
            <Link href="/start#inquiry-form" className="btn btn-primary" onClick={close}>Book a strategy session</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
