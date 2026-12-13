import Image from "next/image";
import Link from "next/link";
import Count from "@/components/Count";
import BackgroundVideo from "@/components/BackgroundVideo";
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

// The four proofs and six solutions the client asked to keep from the earlier home page.
const proof = [
  { icon: "trust", title: "Trusted partnerships", text: "Nearly 20 years of industry relationships." },
  { icon: "advantage", title: "Commercial advantage", text: "Buying power built on consolidated volumes." },
  { icon: "access", title: "Direct access", text: "Connected to operational specialists." },
  { icon: "service", title: "Personal service", text: "One relationship, built around your business." },
] as const;

const solutions = [
  { title: "Inbound freight", text: "Air and sea imports, coordinated from origin through customs and delivery into South Africa.", id: "international-freight", icon: "inbound" },
  { title: "Outbound freight", text: "Export freight solutions connecting South African businesses to global destinations.", id: "international-freight", icon: "outbound" },
  { title: "Customs clearing & forwarding", text: "Specialist support for customs clearance and the movement of imports and exports.", id: "customs", icon: "customs" },
  { title: "International courier", text: "Documents and parcels moving across borders through established courier networks.", id: "international-courier", icon: "international" },
  { title: "National courier", text: "Nationwide B2B, B2C and e-commerce deliveries, supported by an established network.", id: "nationwide-courier", icon: "national" },
  { title: "Dedicated & specialist transport", text: "Transport solutions shaped around your business and its particular requirements.", id: "dedicated-transport", icon: "transport" },
] as const;

function ProofIcon({ type }: { type: (typeof proof)[number]["icon"] }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {type === "trust" && <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></>}
      {type === "advantage" && <path d="M5 19 19 5M9 5h10v10" />}
      {type === "access" && <><circle cx="12" cy="12" r="9" /><circle className="proof-dot" cx="12" cy="12" r="3" /></>}
      {type === "service" && <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" />}
    </svg>
  );
}

function SolutionIcon({ type }: { type: (typeof solutions)[number]["icon"] }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {type === "inbound" && <><path d="M7 28 32 16l25 12v25H7V28Z M12 29h40M15 34v14m8-14v14m9-14v14m9-14v14m8-14v14" /><circle cx="32" cy="11" r="4" /><path d="M32 15v2" /></>}
      {type === "outbound" && <path d="M6 39h52l-7 12H15L6 39ZM17 39V26h29v13M25 26V15h13v11M30 15V9h5v6M5 55c4 3 7 3 11 0s7-3 11 0 7 3 11 0 7-3 11 0 7 3 10 0" />}
      {type === "customs" && <><path d="M14 7h25l11 11v15M39 7v12h11M14 7v49h23M21 27h19M21 34h15M21 41h10" /><circle cx="45" cy="46" r="11" /><path d="m40 46 3 3 6-7" /></>}
      {type === "international" && <><circle cx="28" cy="32" r="23" /><path d="M5 32h42M28 9c-8 7-11 15-11 23s3 16 11 23M28 9c6 5 9 11 10 17M28 55c5-5 8-10 9-16M9 20h31M9 44h29" /><path d="m33 34 19-10 6 1-15 14-1 7-4 3-1-8-6-3 2-4Z" /></>}
      {(type === "national" || type === "transport") && <><path d="M8 17h30v29H8zM38 27h10l9 10v9H38V27ZM45 28v10h12" /><circle cx="19" cy="49" r="5" /><circle cx="48" cy="49" r="5" />{type === "national" && <path d="M4 25h15M2 32h14M5 39h9" />}</>}
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="home-heading">
        <div className="hero-scene" aria-hidden="true"><BackgroundVideo /></div>
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <p className="label">International freight. Customs clearance. Trusted partnerships.</p>
            <h1 id="home-heading">One Relationship.<br />Every Logistics Solution.</h1>
            <p className="hero-sub">The right logistics partners. Commercial advantage. Personal service. One dedicated relationship.</p>
            <p className="actions">
              <Link className="btn btn-primary" href="/start#inquiry-form">Book a strategy session</Link>
              <Link className="btn" href="/start#inquiry-form">Discuss your business requirements</Link>
            </p>
          </div>
        </div>
      </section>

      <div className="wrap">
        <ul className="proof" aria-label="The LexBridge advantage">
          {proof.map((p) => (
            <li key={p.title}>
              <ProofIcon type={p.icon} />
              <p><strong>{p.title}</strong><span className="small muted">{p.text}</span></p>
            </li>
          ))}
        </ul>
      </div>

      <section className="section offer" id="solutions" aria-labelledby="solutions-heading">
        <div className="wrap">
          <Reveal className="stack offer-head">
            <p className="label">Our solutions</p>
            <h2 id="solutions-heading">End-to-end freight &amp; logistics solutions.</h2>
            <p className="muted">Specialist capabilities, brought together through one dedicated relationship.</p>
          </Reveal>
          <ul className="offer-grid">
            {solutions.map((item) => (
              <li key={item.title}>
                <Link className="offer-card" href={`/services#${item.id}`}>
                  <SolutionIcon type={item.icon} />
                  <h3>{item.title}</h3>
                  <p className="small muted">{item.text}</p>
                  <span className="small offer-more">Explore solution <span aria-hidden="true">↗</span></span>
                </Link>
              </li>
            ))}
          </ul>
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
