import type { Metadata } from "next";
import View from "@/views/Account";

export const metadata: Metadata = { title: "My account | LexBridge CRM" };

export default function Page() {
  return <View />;
}
