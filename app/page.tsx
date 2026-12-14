import Image from "next/image";
import Link from "next/link";
import Count from "@/components/Count";
import BackgroundVideo from "@/components/BackgroundVideo";
import { CalendarIcon, PhoneIcon } from "@/components/Icons";
import Hub from "@/components/Hub";
import LeoChart from "@/components/LeoChart";
import Reveal from "@/components/Reveal";
import Scene from "@/components/Scene";
import "./home.css";

const numerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

// The three reasons, from the client's brief of 12 December 2026. One photograph and one line each.
const reasons = [
  {
    title: "Commercial advantage",
    line: "Nearly 20 years of relationships. Consolidated volumes. Negotiated rates.",
    head: "Buying power, already built.",
    body: "Rates and terms are negotiated on consolidated volumes, through relationships built over nearly 20 years in the industry.",
    src: "/scenes/harbour.webp",
    h: 804,
    alt: "A harbour road at dusk, with container cranes lit along the water and a flat-topped mountain against an orange sky.",
  },
  {
    title: "Direct access and operational support",
    line: "Dedicated contacts. Operational specialists. Senior management.",
    head: "The people who can move it.",
    body: "When cargo is waiting, you reach the people handling it, and senior management when it matters. Behind them are global networks and established customs partners.",
    src: "/scenes/road.webp",
    h: 804,
    alt: "A white articulated truck on a wet road at night, headlights on, with harbour cranes lit in the distance.",
  },
  {
    title: "Relationships and personal accountability",
    line: "One person who knows your business. And answers for it.",
    head: "Someone answers. The same someone.",
    body: "Perhaps our most important difference. We take the time to know your people, your pressures and your plans, and we stay responsible for the outcome.",
    src: "/scenes/desk.webp",
    h: 1080,
    alt: "A desk lamp lighting one corner of a dark room, with a closed laptop and a pair of glasses on the desk.",
  },
];

const aeo = ["Faster cargo clearance", "Fewer inspections", "Priority during disruptions", "Simplified processes"];

// The four proofs and seven solutions, worded as in the client's mockup of 14 December 2026.
const proof = [
  { icon: "trust", title: "Trusted Relationships", text: "Years of proven partnerships with reliable logistics providers." },
  { icon: "advantage", title: "Commercial Advantage", text: "Access competitive rates through our buying power." },
  { icon: "service", title: "Personal Service", text: "One dedicated advisor who understands your business." },
  { icon: "first", title: "Right Solution. First Time.", text: "We save you time by connecting you with the right solution." },
] as const;

const solutions = [
  { title: "National Courier", href: "/services#nationwide-courier", icon: "box" },
  { title: "International Courier", href: "/services#international-courier", icon: "globe" },
  { title: "Air Freight", href: "/services#international-freight", icon: "plane" },
  { title: "Sea Freight", href: "/services#international-freight", icon: "ship" },
  { title: "Customs Clearing", href: "/services#customs", icon: "customs" },
  { title: "Dedicated Transport", href: "/services#dedicated-transport", icon: "truck" },
  { title: "Logistics Advisory", href: "/strategic-value-assessment", icon: "advisor" },
] as const;

function ProofIcon({ type }: { type: (typeof proof)[number]["icon"] }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {type === "trust" && <><circle cx="24" cy="15" r="6" /><path d="M12 38c0-7 5.4-11.5 12-11.5S36 31 36 38" /><circle cx="9.5" cy="19" r="4.2" /><path d="M2 35c0-5 3.2-8.4 7.6-8.6" /><circle cx="38.5" cy="19" r="4.2" /><path d="M46 35c0-5-3.2-8.4-7.6-8.6" /><path d="M2 38h44" /></>}
      {type === "advantage" && <><path d="M24.5 5H42v17.5L22 42.5 5.5 26 24.5 5Z" transform="rotate(8 24 24)" /><circle cx="34" cy="14" r="2.6" /><path d="m17 27 9-9M17.5 20.500h.1M25.5 27.500h.1" /></>}
      {type === "service" && <><circle cx="24" cy="15" r="8" /><path d="M16.5 12.500c3.5 1 8.5 0 11-3 1 2 2.5 3 4 3.5" /><path d="M7 43c0-9.5 7.6-15 17-15s17 5.5 17 15H7Z" /></>}
      {type === "first" && <><circle cx="28" cy="24" r="15" /><path d="M28 14.500V24l6.5 5" /><path d="M3 15h8M1 24h8M3 33h8" /></>}
    </svg>
  );
}

function SolutionIcon({ type }: { type: (typeof solutions)[number]["icon"] }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {type === "box" && <><path d="M32 8 54 19v26L32 56 10 45V19L32 8Z" /><path d="M10 19 32 30l22-11M32 30v26" /><path d="m21 13.5 22 11v9" /><path d="M15 37l7 3.5" /></>}
      {type === "globe" && <><circle cx="32" cy="32" r="23" /><path d="M9 32h46M32 9c-7 6-10.5 14-10.5 23S25 49 32 55M32 9c7 6 10.5 14 10.5 23S39 49 32 55M13 20h38M13 44h38" /></>}
      {type === "plane" && <><path d="M6 36.5 14 34l9 3 9.5-3L20 14l5.5-1.500L45 30l10-3c3-1 5.5.5 6 2.500s-1 4-4 5L18 46.5 6 36.500Z" /><path d="M5 54c12-1 25-4 37-9" /></>}
      {type === "ship" && <path d="M6 39h52l-7 12H15L6 39ZM17 39V26h29v13M25 26V15h13v11M30 15V9h5v6M5 57c4 3 7 3 11 0s7-3 11 0 7 3 11 0 7-3 11 0 7 3 10 0" />}
      {type === "customs" && <><path d="M14 7h25l11 11v15M39 7v12h11M14 7v49h23M21 27h19M21 34h15M21 41h10" /><circle cx="45" cy="46" r="11" /><path d="m40 46 3.5 3.5 6.5-7" /></>}
      {type === "truck" && <><path d="M6 17h32v29H6zM38 27h10l10 10v9H38V27ZM46 28v9h12" /><circle cx="18" cy="49" r="5" /><circle cx="48" cy="49" r="5" /></>}
      {type === "advisor" && <><circle cx="28" cy="19" r="10" /><path d="M8 54c0-11 8.5-18.5 20-18.5 2.5 0 5 .4 7.2 1.1" /><circle cx="46" cy="46" r="10" /><path d="m41.5 46 3.2 3.2 6-6.4" /></>}
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="home-heading">
        <div className="hero-scene" aria-hidden="true">
          <Image className="hero-art" src="/hero/world-freight.webp" alt="" width={2400} height={1492} sizes="(min-width: 75rem) 59vw, 100vw" preload />
        </div>
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <p className="label">Logistics intelligence. Real relationships. Real results.</p>
            <h1 id="home-heading">One Relationship<span className="dot">.</span><br />Every Logistics Solution<span className="dot">.</span></h1>
            <p className="hero-sub">
              LexBridge Group is your single trusted logistics partner. We connect your business with carefully selected
              providers, competitive rates and exceptional service, managed through one experienced point of contact.
            </p>
            <p className="actions">
              <Link className="btn btn-primary" href="/start#inquiry-form"><CalendarIcon />Book a 15-minute strategy session</Link>
              <Link className="btn" href="/start#inquiry-form"><PhoneIcon />Discuss your logistics</Link>
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        <ul className="proof" aria-label="The LexBridge advantage">
          {proof.map((p) => (
            <li key={p.title}>
              <ProofIcon type={p.icon} />
              <p><strong>{p.title}</strong><span className="muted">{p.text}</span></p>
            </li>
          ))}
        </ul>
      </div>

      <section className="section offer" id="solutions" aria-labelledby="solutions-heading">
        <div className="wrap">
          <Reveal className="stack offer-head">
            <p className="label">Our solutions</p>
            <h2 id="solutions-heading">End-to-End Logistics. Designed Around You<span className="dot">.</span></h2>
          </Reveal>
          <ul className="offer-grid">
            {solutions.map((item) => (
              <li key={item.title}>
                <Link className="offer-card" href={item.href}>
                  <SolutionIcon type={item.icon} />
                  <h3>{item.title}</h3>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="motion" aria-labelledby="motion-heading">
        <div className="motion-scene" aria-hidden="true"><BackgroundVideo /></div>
        <div className="wrap motion-inner">
          <Reveal className="stack motion-copy">
            <p className="label">Logistics in motion</p>
            <h2 id="motion-heading">Every shipment, moving through one relationship<span className="dot">.</span></h2>
            <p className="muted">Courier, freight, customs and transport, coordinated for you through one experienced point of contact.</p>
          </Reveal>
        </div>
      </section>

      <section className="section band-sail" aria-labelledby="bridge-heading">
        <div className="wrap split bridge">
          <Reveal className="stack">
            <p className="label">A better way to do logistics</p>
            <h2 id="bridge-heading">Great logistics starts with great relationships.</h2>
            <p className="muted">Finding and managing the right providers takes time. We bring them together, so you can get back to what you do best: growing your business.</p>
            <p><Link className="link" href="/about">Get to know LexBridge</Link></p>
          </Reveal>
          <Hub />
        </div>
      </section>

      <section className="reasons" aria-labelledby="reasons-heading">
        <div className="wrap reasons-head">
          <Reveal className="stack">
            <p className="label">Why LexBridge</p>
            <h2 id="reasons-heading">We are not here to sell you a shipment.</h2>
            <p className="lede muted">Three things you get through one relationship.</p>
          </Reveal>
        </div>
        {reasons.map((r, i) => (
          <Scene className="scene" key={r.title}>
            <figure className="scene-frame">
              <Image src={r.src} alt={r.alt} width={1920} height={r.h} sizes="100vw" />
              <figcaption className="scene-sub">{r.line}</figcaption>
            </figure>
            <div className="wrap scene-note">
              <p className="label">{numerals[i]}. {r.title}</p>
              <div className="stack">
                <h3>{r.head}</h3>
                <p className="muted">{r.body}</p>
              </div>
            </div>
          </Scene>
        ))}
      </section>

      <section className="section band-sail" aria-labelledby="aeo-heading">
        <div className="wrap split">
          <Reveal className="stack">
            <p className="label">Customs</p>
            <h2 id="aeo-heading">The AEO advantage.</h2>
            <p className="lede">
              Authorised Economic Operator status is granted to customs partners with a proven compliance record. Where
              it applies, your cargo travels on that standing.
            </p>
            <p className="small muted">Available through AEO-accredited partners, where applicable.</p>
          </Reveal>
          <Reveal>
            <ol className="ruled aeo">
              {aeo.map((point, i) => (
                <li key={point}><span className="label">{numerals[i]}</span><h3>{point}</h3></li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="section" aria-labelledby="standing-heading">
        <div className="wrap split">
          <Reveal className="stack">
            <p className="label">Standing</p>
            <h2 id="standing-heading">Nearly 20 years of industry relationships.</h2>
            <p className="lede muted">And a national courier partner that has been doing this for longer than that.</p>
          </Reveal>
          <dl className="standing">
            <div>
              <dt><Count to={31} /> <span>years</span></dt>
              <dd className="muted">Our national courier partner’s experience in South Africa.</dd>
            </div>
            <div>
              <dt><Count to={34} /> <span>offices</span></dt>
              <dd className="muted">That partner’s network across the country.</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section band-sail" aria-labelledby="network-heading">
        <div className="wrap">
          <div className="leo-layout">
            <Reveal className="stack">
              <p className="label">How it fits together</p>
              <h2 id="network-heading">Every logistics solution. One person to call.</h2>
              <p className="muted">Each star is a specialist desk. Regulus, the brightest, is the one you call.</p>
              <p><Link className="link" href="/services">View all solutions</Link></p>
            </Reveal>
            <LeoChart />
          </div>
        </div>
      </section>
    </>
  );
}
