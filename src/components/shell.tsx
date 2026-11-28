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
      <header className="sticky top-0 z-20 border-b border-line bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 sm:gap-6">
              <Link href="/" className="flex items-center gap-2.5 text-forest">
                <Mark />
                <span className="font-headline text-[1.15rem] font-semibold tracking-tight text-ink">
                  Oso
                </span>
              </Link>
              <Link
                href="/mercado"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-ink"
              >
                Mercado
              </Link>
              {person?.role === "vendedor" ? (
                <Link
                  href="/publicar"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-ink"
                >
                  Publicar
                </Link>
              ) : null}
            </div>
            {person ? (
              <button
                type="button"
                onClick={leave}
                className="inline-flex min-h-11 items-center text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline sm:hidden"
              >
                Salir
              </button>
            ) : (
              <p className="text-[13px] text-quiet sm:hidden">Sin verificación</p>
            )}
          </div>
          {person ? (
            <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-end">
              <div className="min-w-0 sm:text-right">
                <p className="truncate text-sm font-semibold">{person.fullName}</p>
                <p className="text-[12px] text-muted">
                  {person.role === "vendedor" ? "Vendedor" : "Comprador"} · CI ·· {person.documentTail}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-forest-soft px-2.5 py-1 text-[12px] font-medium text-forest-ink">
                Verificado
              </span>
              <button
                type="button"
                onClick={leave}
                className="hidden min-h-11 items-center text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline sm:inline-flex"
              >
                Salir
              </button>
            </div>
          ) : (
            <p className="hidden text-[13px] text-quiet sm:block">Sin verificación</p>
          )}
        </div>
      </header>
      <Enter>
        <main className={`mx-auto w-full ${width} px-4 py-8 sm:px-6 sm:py-12`}>{children}</main>
      </Enter>
    </div>
  );
}
