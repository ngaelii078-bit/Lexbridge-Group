import type { Metadata } from "next";
import View from "@/views/Schedule";

export const metadata: Metadata = { title: "Schedule | LexBridge CRM" };

export default function Page() {
  return <View />;
}
