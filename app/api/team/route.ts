import { json, route } from "@/lib/http";
import { requireUser } from "@/lib/sessions";
import { listUsers } from "@/lib/users";

/** Names for avatars, owners and the activity feed. Any signed-in user may read these. */
export const GET = route(async (request) => {
  await requireUser(request);
  const users = await listUsers();
  return json(200, { team: users.map((user) => ({ id: user.id, name: user.name, role: user.role, active: user.active })) });
});
