"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Enter } from "@/components/enter";
import { Mark } from "@/components/mark";
import type { Role } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function choose(role: Role) {
    router.push(`/identidad?rol=${role}`);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-start px-4 py-8 sm:px-6 lg:justify-center lg:py-16">
      <Enter>
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="flex items-center gap-3 text-forest">
              <Mark size={36} />
              <p className="font-headline text-2xl font-semibold tracking-tight text-ink">Oso</p>
            </div>
            <h1 className="mt-6 font-headline text-[2rem] font-semibold leading-tight tracking-tight sm:text-5xl">
              Cierra el trato sin soltar el dinero
            </h1>
            <p className="mt-3 max-w-md text-[17px] leading-7 text-muted">
              La seña queda retenida hasta que los dos confirman. El vendedor y el comprador
              verifican su carnet, cada uno el suyo.
            </p>
            <p className="mt-4 text-sm text-quiet">
              <a href="/mercado" className="font-semibold text-forest underline-offset-4 hover:underline">
                Ver el mercado
              </a>
              . Publicas en Oso y, si quieres, compartes el enlace.
            </p>
          </div>

          <section className="border border-line bg-card px-5 py-8 sm:px-8">
            {!open ? (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[#163828]"
              >
                Entrar
              </button>
            ) : (
              <div className="grid gap-3">
                <button
                  type="button"
                  onClick={() => choose("vendedor")}
                  className="bg-forest px-6 py-3.5 text-left text-[15px] font-semibold text-white"
                >
                  Soy el vendedor
                  <span className="mt-1 block text-[13px] font-normal text-white/80">
                    Verifico mi carnet y publico la ficha
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => choose("comprador")}
                  className="border border-line bg-card px-6 py-3.5 text-left text-[15px] font-semibold"
                >
                  Soy el comprador
                  <span className="mt-1 block text-[13px] font-normal text-muted">
                    Verifico mi carnet para poder reservar
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      </Enter>
    </main>
  );
}
