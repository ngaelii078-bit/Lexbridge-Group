import Image from "next/image";
import Link from "next/link";
import Count from "@/components/Count";
import BackgroundVideo from "@/components/BackgroundVideo";
import Hub from "@/components/Hub";
import LeoChart from "@/components/LeoChart";
import Reveal from "@/components/Reveal";
import Scene from "@/components/Scene";
import { services } from "@/lib/content";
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
          <p className="small hero-fact">Nearly 20 years of industry relationships. National courier partner: 31 years, 34 offices.</p>
        </div>
      </section>

      <section className="section" aria-labelledby="bridge-heading">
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

      <section className="section band-sail" id="solutions" aria-labelledby="solutions-heading">
        <div className="wrap">
          <div className="leo-layout">
            <Reveal className="stack">
              <p className="label">Solutions</p>
              <h2 id="solutions-heading">Every logistics solution. One person to call.</h2>
              <p className="muted">Each star is a specialist desk. Regulus, the brightest, is the one you call.</p>
            </Reveal>
            <LeoChart />
          </div>
          <ol className="catalogue">
            {services.map((s, i) => (
              <li key={s.id}>
                <Link href={`/services#${s.id}`}>
                  <span className="label">{numerals[i]}</span>
                  <span className="catalogue-name">{s.name}</span>
                  <span className="catalogue-go" aria-hidden="true">→</span>
                  <span className="small muted catalogue-sum">{s.summary}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
