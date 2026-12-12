import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = {
  title: "LexBridge CRM",
  description: "LexBridge Group customer relationship management.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
