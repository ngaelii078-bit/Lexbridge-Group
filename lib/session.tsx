"use client";
import { createContext, ReactNode, useContext, useMemo } from "react";
import { TEAM as SAMPLE_TEAM } from "./data";
import type { Role } from "./shared";
import type { Member } from "./types";

export type SessionUser = { id: string; email: string; name: string; role: Role };
export type TeamUser = { id: string; name: string; role: Role; active: boolean };

type Session = {
  user: SessionUser;
  isAdmin: boolean;
  me: Member;
  /** People who can sign in today. */
  team: Member[];
  /** Anyone a record can point at: current staff, former staff, and the people in the sample data. */
  member: (id: string) => Member | undefined;
  nameOf: (id: string) => string;
};

const TONES = ["#F4D9B4", "#C4DDF2", "#F3C7B5", "#CBE6D5", "#E3D2EC", "#F2E3A9", "#BFE3E0", "#F6CDD5"];
const initialsOf = (name: string) =>
  name.trim().split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
const toneOf = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
};
const toMember = (u: TeamUser): Member => ({
  id: u.id,
  name: u.name,
  role: u.role === "admin" ? "Administrator" : "Team member",
  tone: toneOf(u.id),
  initials: initialsOf(u.name),
});

const C = createContext<Session | null>(null);

export function SessionProvider({ user, team, children }: { user: SessionUser; team: TeamUser[]; children: ReactNode }) {
  const value = useMemo<Session>(() => {
    const everyone = new Map<string, Member>();
    for (const m of SAMPLE_TEAM) everyone.set(m.id, m);
    for (const u of team) everyone.set(u.id, toMember(u));
    const me = everyone.get(user.id) ?? toMember({ id: user.id, name: user.name, role: user.role, active: true });
    return {
      user,
      isAdmin: user.role === "admin",
      me,
      team: team.filter((u) => u.active).map(toMember),
      member: (id) => everyone.get(id),
      nameOf: (id) => everyone.get(id)?.name ?? "A colleague",
    };
  }, [user, team]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useSession() {
  const c = useContext(C);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
