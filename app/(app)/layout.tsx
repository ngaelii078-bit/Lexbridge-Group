import { redirect } from "next/navigation";
import { Shell } from "@/components/shell/Shell";
import { SessionProvider } from "@/lib/session";
import { currentUser } from "@/lib/sessions";
import { StoreProvider } from "@/lib/store";
import { listUsers } from "@/lib/users";

/**
 * Everything in this folder is the signed-in CRM. This check only decides which screen to
 * show; the data itself is protected in the API routes, which check the session on every call.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/welcome");
  const team = (await listUsers()).map((u) => ({ id: u.id, name: u.name, role: u.role, active: u.active }));
  return (
    <SessionProvider user={{ id: user.id, email: user.email, name: user.name, role: user.role }} team={team}>
      <StoreProvider>
        <Shell>{children}</Shell>
      </StoreProvider>
    </SessionProvider>
  );
}
