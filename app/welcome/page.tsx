import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/sessions";
import { Frame } from "../login/frame";
import { FirstPassword } from "./form";

export const metadata: Metadata = { title: "Set your password | LexBridge CRM" };

/** First sign-in with a temporary password: it has to be replaced before the CRM opens. */
export default async function WelcomePage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/");
  return (
    <Frame>
      <FirstPassword name={user.name} />
    </Frame>
  );
}
