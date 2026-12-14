"use client";
import Link from "next/link";
import { type CSSProperties, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CORRECTION, FIELD, FIGURE, HOUR_MARKS, LINES, MERIDIANS, PARALLELS, TICKS, VIEW, glyphFor, starPath } from "@/lib/leo";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const pct = (value: number, of: number) => `${Math.round((value / of) * 10000) / 100}%`;
const order = (i: number) => ({ "--i": i }) as CSSProperties;
const heart = FIGURE[0];

// The signature: nine stars join into Leo, one line at a time, as the chart scrolls through the window. Without
// scripting, on a phone, or when the visitor has asked for less motion, the figure is simply drawn (see home.css).
export default function LeoChart() {
  const figure = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference) and (min-width: 62rem)", () => {
        const q = gsap.utils.selector(figure);
        const draw = gsap.timeline({ defaults: { ease: "none" } });
        q<SVGLineElement>(".leo-line").forEach((line, i) => {
          draw.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1 }, i);
          draw.set(q(`.leo-tag[data-star="${line.dataset.to}"]`), { attr: { "data-lit": "true" } }, i + 0.85);
        });
        ScrollTrigger.create({ animation: draw, trigger: figure.current, start: "top 82%", end: "center 46%", scrub: 0.6 });
      });
    },
    { scope: figure },
  );

  return (
    <figure className="leo-figure" ref={figure}>
      <div className="leo-plate">
        <div className="leo-sky">
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="A star chart of the constellation Leo. Regulus, its brightest star, is marked LexBridge. The eight other stars of the figure are marked with the eight services.">
            <g className="leo-graticule">
              {MERIDIANS.map((m) => <path key={m.d} d={m.d} className={m.hour ? "leo-hour" : undefined} />)}
              {PARALLELS.map((p) => <path key={p.dec} d={`M-80 ${p.y}H${VIEW.w + 80}`} />)}
            </g>
            <g className="leo-numerals" aria-hidden="true">
              {HOUR_MARKS.map((h) => <text key={h.text} x={h.x + 8} y={40}>{h.text}</text>)}
              {PARALLELS.filter((p) => p.dec >= 10 && p.dec <= 25).map((p) => <text key={p.dec} x={VIEW.w - 22} y={p.y - 7} textAnchor="end">{p.dec}</text>)}
            </g>
            <g>
              {FIELD.map((s, i) => {
                const g = glyphFor(s.mag);
                return g.points
                  ? <path key={s.id} className="leo-dot" style={order(i + 9)} d={starPath(s.x, s.y, g.points, g.R, g.r)} />
                  : <circle key={s.id} className="leo-dot" style={order(i + 9)} cx={s.x} cy={s.y} r={g.R} />;
              })}
            </g>
            <g className="leo-corr" aria-hidden="true">
              <circle cx={CORRECTION.wrongX} cy={CORRECTION.wrongY} r={3.4} />
              <path d={`M${CORRECTION.wrongX - 8} ${CORRECTION.wrongY + 6}l16 -12`} />
              <path d={`M${CORRECTION.wrongX - 6} ${CORRECTION.wrongY - 9}q-9 -10 -17 -6m5 -4l-5 4l6 3`} />
            </g>
            <g className="leo-guides">
              {LINES.map((l) => <line key={`${l.from}-${l.to}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />)}
            </g>
            <g>
              {LINES.map((l, i) => (
                <line key={`${l.from}-${l.to}`} className="leo-line" data-to={l.to} style={order(i)} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} pathLength={1} />
              ))}
            </g>
            <g className="leo-sight">
              <circle cx={heart.x} cy={heart.y} r={42} />
              <path d={`M${heart.x} ${heart.y - 42}v-13M${heart.x} ${heart.y + 42}v13M${heart.x - 42} ${heart.y}h-13M${heart.x + 42} ${heart.y}h13`} />
            </g>
            <g>
              {FIGURE.map((s, i) => {
                const g = glyphFor(s.mag);
                return <path key={s.id} className="leo-star" style={order(i)} d={starPath(s.x, s.y, g.points, g.R, g.r)} />;
              })}
            </g>
          </svg>
          <ul className="leo-tags">
            {FIGURE.map((s) => (
              <li
                key={s.id}
                className={`leo-tag leo-tag-${s.tag.anchor}${s.id === "alpha" ? " leo-tag-heart" : ""}`}
                data-star={s.id}
                style={{ left: pct(s.tag.x, VIEW.w), top: pct(s.tag.y, VIEW.h) }}
              >
                <Link href={s.href}>{s.label}</Link>
                {s.id === "alpha" && <span>Trusted relationships, smarter logistics</span>}
              </li>
            ))}
          </ul>
        </div>
        <svg className="leo-ticks" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="none" aria-hidden="true"><path d={TICKS} /></svg>
      </div>
    </figure>
  );
}
