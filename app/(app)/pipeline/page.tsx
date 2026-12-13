import type { Metadata } from "next";
import View from "@/views/Pipeline";

export const metadata: Metadata = { title: "Pipeline | LexBridge CRM" };

export default function Page() {
  return <View />;
}
