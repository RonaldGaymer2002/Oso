import { cookies } from "next/headers";
import { readStore } from "./store";
import type { Person, SessionPerson } from "./types";

const COOKIE = "oso_person";

export function toSession(person: Person): SessionPerson {
  const tail = person.documentNumber.slice(-2);
  return {
    id: person.id,
    role: person.role,
    fullName: person.fullName,
    verified: person.verified,
    source: person.source,
    documentTail: tail,
  };
}

export async function currentPerson(): Promise<Person | null> {
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (!id) return null;
  return readStore().people.find((person) => person.id === id) ?? null;
}

export async function setPersonCookie(id: string) {
  const jar = await cookies();
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearPersonCookie() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
