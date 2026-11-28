"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { SessionPerson } from "@/lib/types";
import { Enter } from "./enter";
import { Mark } from "./mark";

export function Shell({
  children,
  width = "max-w-2xl",
}: {
  children: React.ReactNode;
  width?: string;
}) {
  const router = useRouter();
  const [person, setPerson] = useState<SessionPerson | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((response) => response.json())
      .then((payload: { person: SessionPerson | null }) => setPerson(payload.person));
  }, []);

  async function leave() {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card/90">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 text-forest">
              <Mark />
              <span className="font-headline text-[1.15rem] font-semibold tracking-tight text-ink">
                Oso
              </span>
            </Link>
            <Link href="/mercado" className="text-sm font-semibold text-muted hover:text-ink">
              Mercado
            </Link>
          </div>
          {person ? (
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-semibold">{person.fullName}</p>
                <p className="text-[12px] text-muted">
                  {person.role === "vendedor" ? "Vendedor" : "Comprador"} · carnet ··
                  {person.documentTail}
                </p>
              </div>
              <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[12px] font-medium text-forest-ink">
                Verificado
              </span>
              <button
                type="button"
                onClick={leave}
                className="text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                Salir
              </button>
            </div>
          ) : (
            <p className="text-[13px] text-quiet">Sin verificación</p>
          )}
        </div>
      </header>
      <Enter>
        <main className={`mx-auto ${width} px-6 py-12`}>{children}</main>
      </Enter>
    </div>
  );
}
