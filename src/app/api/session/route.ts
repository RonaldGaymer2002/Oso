import { NextResponse } from "next/server";
import { clearPersonCookie, currentPerson, toSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const person = await currentPerson();
  return NextResponse.json({ person: person ? toSession(person) : null });
}

export async function DELETE() {
  await clearPersonCookie();
  return NextResponse.json({ ok: true });
}
