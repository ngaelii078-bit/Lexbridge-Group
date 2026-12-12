import type { Metadata, Viewport } from "next";
import { Albert_Sans, IM_Fell_Double_Pica, IM_Fell_English_SC } from "next/font/google";
import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import AssistantDemo from "@/components/AssistantDemo";
import SmoothScroll from "@/components/SmoothScroll";
import { site } from "@/lib/site";
import "./globals.css";

const display = IM_Fell_Double_Pica({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display", display: "swap" });
const label = IM_Fell_English_SC({ subsets: ["latin"], weight: "400", variable: "--font-label", display: "swap" });
const text = Albert_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | ${site.line}`, template: `%s | ${site.name}` },
  description: site.description,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: site.name, locale: "en_ZA", title: site.line, description: site.description, images: ["/hero/og.jpg"] },
  // Staging stays out of search until the client's own domain is live.
  robots: process.env.NEXT_PUBLIC_SITE_URL ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b1030" };

const ld = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: site.name,
  description: site.description,
  telephone: "+27823680000",
  address: { "@type": "PostalAddress", addressLocality: site.locality, addressRegion: site.region, addressCountry: "ZA" },
  areaServed: { "@type": "Country", name: "South Africa" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-ZA" className={`${display.variable} ${label.variable} ${text.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <SmoothScroll>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <AssistantDemo />
        </SmoothScroll>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      </body>
    </html>
  );
}
