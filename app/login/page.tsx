import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/sessions";
import { userCount } from "@/lib/users";
import { LoginForm } from "./form";
import { Frame } from "./frame";

export const metadata: Metadata = { title: "Sign in | LexBridge CRM" };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(user.mustChangePassword ? "/welcome" : "/");
  // Lets the screen explain an unfinished deployment instead of rejecting every sign-in.
  const needsSetup = (await userCount()) === 0;
  return (
    <Frame>
      <LoginForm needsSetup={needsSetup} />
    </Frame>
  );
}
