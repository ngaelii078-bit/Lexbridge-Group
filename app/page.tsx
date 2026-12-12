import Link from "next/link";
import LogisticsInMotion from "@/components/LogisticsInMotion";
import "./home.css";

const solutions = [
  { title: "Inbound freight", description: "Air and sea imports, coordinated from origin through customs and delivery into South Africa.", id: "international-freight", icon: "inbound" },
  { title: "Outbound freight", description: "Export freight solutions connecting South African businesses to global destinations.", id: "international-freight", icon: "outbound" },
  { title: "Customs clearing & forwarding", description: "Specialist support for customs clearance and the movement of imports and exports.", id: "customs", icon: "customs" },
  { title: "International courier", description: "Documents and parcels moving across borders through established courier networks.", id: "international-courier", icon: "international" },
  { title: "National courier", description: "Nationwide B2B, B2C and e-commerce deliveries, supported by an established network.", id: "nationwide-courier", icon: "national" },
  { title: "Dedicated & specialist transport", description: "Transport solutions shaped around your business and its particular requirements.", id: "dedicated-transport", icon: "transport" },
] as const;

function SolutionIcon({ type }: { type: typeof solutions[number]["icon"] }) {
  return <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === "inbound" && <><path d="M7 28 32 16l25 12v25H7V28Z M12 29h40M15 34v14m8-14v14m9-14v14m9-14v14m8-14v14"/><circle cx="32" cy="11" r="4"/><path d="M32 15v2"/></>}
    {type === "outbound" && <><path d="M6 39h52l-7 12H15L6 39ZM17 39V26h29v13M25 26V15h13v11M30 15V9h5v6M5 55c4 3 7 3 11 0s7-3 11 0 7 3 11 0 7-3 11 0 7 3 10 0"/></>}
    {type === "customs" && <><path d="M14 7h25l11 11v15M39 7v12h11M14 7v49h23M21 27h19M21 34h15M21 41h10"/><circle cx="45" cy="46" r="11"/><path d="m40 46 3 3 6-7"/></>}
    {type === "international" && <><circle cx="28" cy="32" r="23"/><path d="M5 32h42M28 9c-8 7-11 15-11 23s3 16 11 23M28 9c6 5 9 11 10 17M28 55c5-5 8-10 9-16M9 20h31M9 44h29"/><path d="m33 34 19-10 6 1-15 14-1 7-4 3-1-8-6-3 2-4Z"/></>}
    {(type === "national" || type === "transport") && <><path d="M8 17h30v29H8zM38 27h10l9 10v9H38V27ZM45 28v10h12"/><circle cx="19" cy="49" r="5"/><circle cx="48" cy="49" r="5"/>{type === "national" && <path d="M4 25h15M2 32h14M5 39h9"/>}</>}
  </svg>;
}

export default function Home() {
  return <div className="home-experience">
    <section className="home-hero" aria-labelledby="home-heading">
      <div className="home-hero-image" aria-hidden="true" />
      <div className="home-shell home-hero-content">
        <p className="home-eyebrow">International freight. Customs clearance. Trusted partnerships.</p>
        <h1 id="home-heading">One relationship<span>.</span><br />Every logistics solution<span>.</span></h1>
        <p className="home-intro">Connecting South African businesses to specialist freight, forwarding, customs clearance and transport solutions.</p>
        <p className="home-intro home-intro-secondary">The right logistics partners. Commercial advantage. Personal service. One dedicated relationship.</p>
        <div className="home-actions">
          <Link className="home-button home-button-gold" href="/start#inquiry-form">Book a strategy session <span aria-hidden="true">↗</span></Link>
          <Link className="home-button home-button-outline" href="/start#inquiry-form">Discuss your requirements <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>

    <div className="home-shell home-proof" aria-label="The LexBridge advantage">
      <div><span className="proof-icon" aria-hidden="true">◎</span><p><strong>Trusted partnerships</strong><span>Nearly 20 years of industry relationships.</span></p></div>
      <div><span className="proof-icon" aria-hidden="true">↗</span><p><strong>Commercial advantage</strong><span>Buying power built on consolidated volumes.</span></p></div>
      <div><span className="proof-icon" aria-hidden="true">◉</span><p><strong>Direct access</strong><span>Connected to operational specialists.</span></p></div>
      <div><span className="proof-icon" aria-hidden="true">✳</span><p><strong>Personal service</strong><span>One relationship, built around your business.</span></p></div>
    </div>

    <section className="home-solutions home-section" id="solutions">
      <div className="home-shell">
        <div className="home-section-heading"><p className="home-eyebrow">Our solutions</p><h2>End-to-end freight & logistics solutions<span>.</span></h2><p>Specialist capabilities, brought together through one dedicated relationship.</p></div>
        <div className="home-solution-grid">
          {solutions.map((solution) => <Link href={`/services#${solution.id}`} key={solution.title} className="home-solution-card"><SolutionIcon type={solution.icon} /><h3>{solution.title}</h3><p>{solution.description}</p><span className="home-card-link">Explore solution <span aria-hidden="true">↗</span></span></Link>)}
        </div>
      </div>
    </section>

    <section className="home-advantage home-section" id="advantage">
      <div className="home-shell">
        <div className="home-advantage-heading"><div><p className="home-eyebrow">The LexBridge difference</p><h2>More than moving goods<span>.</span><br />A partner in your corner<span>.</span></h2></div><p>We connect your business to the people, expertise and commercial opportunities that make logistics work better.</p></div>
        <div className="home-advantage-grid">
          <article><span>01 / Commercial advantage</span><h3>Relationships that work harder for you.</h3><p>Nearly 20 years of industry relationships and consolidated volumes help unlock competitive negotiated rates and specialist solutions.</p></article>
          <article><span>02 / Direct access</span><h3>The right people, when it matters.</h3><p>Access operational specialists and, when needed, senior management through established partner relationships.</p></article>
          <article><span>03 / Personal accountability</span><h3>Your business is personal to us.</h3><p>We take the time to understand your people, challenges and ambitions, and stay with you for the long term.</p></article>
        </div>
      </div>
    </section>

    <LogisticsInMotion />

    <section className="home-network home-section">
      <div className="home-shell home-network-grid"><div><p className="home-eyebrow">Local knowledge. Global reach.</p><h2>Connected where it counts<span>.</span></h2><p>Our national courier partner brings 31 years of South African experience and a network of 34 offices. Across borders, established global networks and customs specialists support your operation.</p><p className="home-network-note">Where applicable, AEO-related benefits can support smoother customs processes and priority handling.</p></div><div className="home-network-stat"><strong>34</strong><span>offices across South Africa</span><div /><strong>31 <small>years</small></strong><span>of national courier partner experience</span></div></div>
    </section>

    <section className="home-cta home-section"><div className="home-shell home-cta-inner"><div><p className="home-eyebrow">Let’s talk logistics</p><h2>One conversation.<br />A world of possibilities<span>.</span></h2><p>Tell us what your business needs. We’ll bring the right people to the table.</p></div><Link href="/start#inquiry-form" className="home-button home-button-gold">Book a strategy session <span aria-hidden="true">↗</span></Link></div></section>
  </div>;
}
