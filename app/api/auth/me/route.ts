import { json, route } from "@/lib/http";
import { currentUser } from "@/lib/sessions";
import { userCount } from "@/lib/users";

export const GET = route(async () => {
  const user = await currentUser();
  if (user) return json(200, { user });
  // Lets the sign-in screen explain an unfinished deployment instead of rejecting every login.
  return json(200, { user: null, needsSetup: (await userCount()) === 0 });
});
