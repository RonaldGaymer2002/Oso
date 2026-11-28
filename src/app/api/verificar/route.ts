import { NextResponse } from "next/server";
import { contrast } from "@/lib/segip";
import { setPersonCookie } from "@/lib/session";
import { updateStore } from "@/lib/store";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    documentNumber?: string;
    complement?: string;
    birthDate?: string;
    fullName?: string;
    role?: Role;
  };
  if (body.role !== "vendedor" && body.role !== "comprador") {
    return NextResponse.json({ ok: false, reason: "Falta el rol." }, { status: 400 });
  }

  const result = await contrast({
    documentNumber: body.documentNumber ?? "",
    complement: body.complement ?? "",
    birthDate: body.birthDate ?? "",
    fullName: body.fullName ?? "",
    role: body.role,
  });
  if (!result.ok) {
    return NextResponse.json(result, { status: 422 });
  }

  const documentNumber = (body.documentNumber ?? "").replace(/\D/g, "");
  const saved = await updateStore((store) => {
    const taken = store.people.find(
      (person) => person.documentNumber === documentNumber && person.role !== body.role,
    );
    if (taken) {
      return { error: "Este carnet ya verificó el otro lado del trato." };
    }
    const existing = store.people.find(
      (person) => person.documentNumber === documentNumber && person.role === body.role,
    );
    if (existing) {
      existing.fullName = result.fullName;
      existing.verified = true;
      existing.source = result.source;
      existing.verifiedAt = new Date().toISOString();
      return { person: existing };
    }
    const person = {
      id: crypto.randomUUID(),
      role: body.role as Role,
      fullName: result.fullName,
      documentNumber,
      complement: (body.complement ?? "").trim().toUpperCase(),
      birthDate: (body.birthDate ?? "").trim(),
      verified: true,
      source: result.source,
      verifiedAt: new Date().toISOString(),
    };
    store.people.push(person);
    return { person };
  });

  if ("error" in saved) {
    return NextResponse.json({ ok: false, reason: saved.error }, { status: 409 });
  }
  await setPersonCookie(saved.person.id);
  return NextResponse.json({
    ok: true,
    fullName: saved.person.fullName,
    source: saved.person.source,
    role: saved.person.role,
  });
}
