"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./LogisticsInMotion.module.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** A photographic South African freight scene that moves with the page. */
export default function LogisticsInMotion() {
  const section = useRef<HTMLElement>(null);
  const truck = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.to(truck.current, {
        xPercent: -60,
        ease: "none",
        scrollTrigger: {
          trigger: section.current,
          start: "top bottom",
          end: "bottom top",
          scrub: 1,
        },
      });
    });
    return () => media.revert();
  }, { scope: section });

  return (
    <section ref={section} className={styles.section} aria-labelledby="motion-heading">
      <div className={styles.scene} aria-hidden="true">
        <div ref={truck} className={styles.truck} />
      </div>
      <div className={styles.shade} aria-hidden="true" />
      <div className={styles.copy}>
        <p className={styles.eyebrow}>A network that moves with you</p>
        <h2 id="motion-heading">Connected across South Africa. <span>Ready for the world.</span></h2>
        <p>From the first mile to the final destination, the right people and partners make all the difference.</p>
      </div>
      <div className={styles.caption}>One relationship. Every logistics solution.</div>
    </section>
  );
}
