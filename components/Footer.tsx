import Image from "next/image";
import Link from "next/link";
import { nav, site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="site-foot">
      <div className="wrap site-foot-inner">
        <div className="site-foot-lead">
          <div>
            <p className="label">Talk to {site.contact}</p>
            <p className="site-foot-heading">One conversation. The right people at the table.</p>
            <p className="site-foot-intro">
              A strategy session is fifteen minutes and complimentary. Tell us how your logistics works today, and we
              will tell you plainly whether we can improve it.
            </p>
          </div>
          <div className="site-foot-call">
            <Link className="btn btn-primary" href="/start#inquiry-form">Book a strategy session</Link>
            <a className="site-foot-phone" href={site.phoneHref}>{site.phoneDisplay}</a>
          </div>
        </div>
        <div className="site-foot-details">
          <div className="site-foot-about">
            <p className="site-foot-brand"><Image src="/brand/lexbridge-lion-tagline.webp" alt={`${site.name}. Trusted relationships. Smarter logistics.`} width={1015} height={300} sizes="340px" /></p>
            <p>{site.line}</p>
          </div>
          <div className="site-foot-links">
            <div><p className="label">Explore</p><ul>
              {nav.map((n) => (
                <li key={n.href}><Link href={n.href}>{n.label}</Link></li>
              ))}
            </ul></div>
            <div><p className="label">Information</p><ul>
              <li><Link href="/privacy">Privacy notice</Link></li>
              <li><Link href="/legal">Legal information</Link></li>
              {site.legalName && <li>{site.legalName}</li>}
              <li>{site.locality}, {site.region}, South Africa</li>
            </ul></div>
          </div>
        </div>
      </div>
    </footer>
  );
}
