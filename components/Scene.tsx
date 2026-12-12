"use client";
import { type ReactNode, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// One photograph, one line. The picture moves forward once, slowly, and the line arrives after it.
export default function Scene({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        const picture = ref.current?.querySelector("img");
        const line = ref.current?.querySelector(".scene-sub");
        if (!picture || !line) return;
        gsap
          .timeline({ scrollTrigger: { trigger: ref.current, start: "top 72%", once: true } })
          .fromTo(picture, { scale: 1 }, { scale: 1.07, duration: 16, ease: "none" }, 0)
          .from(line, { opacity: 0, y: 12, duration: 1.2, ease: "power3.out" }, 0.3);
      });
    },
    { scope: ref },
  );
  return (
    <article ref={ref} className={className}>
      {children}
    </article>
  );
}
