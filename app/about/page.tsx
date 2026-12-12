import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import { convictions } from "@/lib/content";

export const metadata: Metadata = {
  title: "The people",
  description: "Nearly 20 years of logistics relationships, commercial buying power and personal service for South African businesses.",
};

export default function About() {
  return (
    <>
      <section className="section">
        <div className="wrap stack">
          <h1>The people behind the network</h1>
          <p className="lede">
            LexBridge is built on nearly 20 years of logistics industry relationships. We bring those connections,
            commercial buying power and personal attention together for your business.
          </p>
        </div>
      </section>
      <section className="section band-sail">
        <div className="wrap split">
          <Reveal><h2>What we believe</h2></Reveal>
          <Reveal>
            <ol className="ruled">
              {convictions.map(([t, b]) => (
                <li key={t}><h3>{t}</h3><p className="muted">{b}</p></li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>
      <section className="section band-sail">
        <div className="wrap split">
          <Reveal><h2>Strong partnerships, better outcomes</h2></Reveal>
          <Reveal className="stack">
            <p>
              Our network includes Bridgewater Logistics, QI Logistics (Quad International Logistics), and BEX Express.
              Together, these relationships give businesses access to specialist logistics experience through one
              coordinated point of contact.
            </p>
            <p>
              We choose solutions around your business, bringing together the right people for your requirements and
              staying involved as those requirements change.
            </p>
            <p>
              Our national courier partner brings 31 years of South African industry experience and access to 34 offices
              across the country.
            </p>
          </Reveal>
        </div>
      </section>
      <section className="section">
        <div className="wrap split">
          <Reveal><h2>Who you deal with</h2></Reveal>
          <Reveal className="stack">
            <p>
              One experienced point of contact who understands your business, works out what it needs, brings in the
              right specialists and stays responsible for the relationship.
            </p>
            <p>Behind that, a dedicated team inside each partner firm, where you are known by name.</p>
            <p><Link className="btn btn-primary" href="/start#inquiry-form">Book a session</Link></p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
