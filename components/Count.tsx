"use client";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// The real number is in the HTML. It only counts up for visitors who have not asked for less motion.
export default function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        const el = ref.current;
        if (!el) return;
        const state = { value: 0 };
        el.textContent = "0";
        gsap.to(state, {
          value: to,
          duration: 1.6,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
          onUpdate: () => {
            el.textContent = String(Math.round(state.value));
          },
        });
        return () => {
          el.textContent = String(to);
        };
      });
    },
    { scope: ref },
  );
  return <span ref={ref}>{to}</span>;
}
