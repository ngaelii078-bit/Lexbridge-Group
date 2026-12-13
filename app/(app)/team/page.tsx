import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/sessions";
import View from "@/views/Team";

export const metadata: Metadata = { title: "Team | LexBridge CRM" };

/** Administrators only. The API behind this screen checks the role again on every call. */
export default async function Page() {
  const user = await currentUser();
  if (user?.role !== "admin") redirect("/");
  return <View />;
}
