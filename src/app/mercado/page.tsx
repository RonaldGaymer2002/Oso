"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Shell } from "@/components/shell";
import type { Ficha } from "@/lib/types";

const money = new Intl.NumberFormat("es-BO");

export default function MarketPage() {
  const [fichas, setFichas] = useState<Ficha[]>([]);
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch("/api/fichas")
      .then((response) => response.json())
      .then((payload: { fichas?: Ficha[] }) => {
        setFichas(payload.fichas ?? []);
        setReady(true);
      });
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return fichas;
    return fichas.filter((ficha) =>
      `${ficha.title} ${ficha.detail} ${ficha.sellerName}`.toLowerCase().includes(needle),
    );
  }, [fichas, query]);

  return (
    <Shell width="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-quiet">Mercado</p>
          <h1 className="mt-2 font-headline text-[1.7rem] font-semibold tracking-tight sm:text-3xl">
            Productos publicados
          </h1>
          <p className="mt-2 max-w-xl text-[16px] leading-7 text-muted">
            El comprador puede mirar sin reservar. La seña se pide solo si quiere cerrar el trato.
          </p>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar casa, producto o vendedor"
          className="w-full border border-line bg-card px-3 py-3 text-[16px] outline-none focus:border-forest sm:max-w-xs sm:text-[15px]"
        />
      </div>

      {!ready ? <p className="mt-10 text-muted">Cargando el mercado…</p> : null}
      {ready && visible.length === 0 ? (
        <p className="mt-10 border border-line bg-card px-6 py-8 text-muted">
          Todavía no hay productos. Un vendedor verificado puede publicar el primero.
        </p>
      ) : null}

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {visible.map((ficha) => (
          <li key={ficha.id}>
            <Link href={`/ficha/${ficha.id}`} className="block border border-line bg-card p-5 transition hover:border-forest">
              <div className="flex items-center justify-between gap-3">
                <span className="bg-forest-soft px-2.5 py-1 text-[12px] font-medium text-forest-ink">
                  {ficha.status === "publicada"
                    ? "Disponible"
                    : ficha.status === "reservada"
                      ? "Reservada"
                      : ficha.status === "cumplida"
                        ? "Cumplida"
                        : "Devuelta"}
                </span>
                <span className="font-mono text-[12px] text-quiet">{ficha.code}</span>
              </div>
              <h2 className="mt-4 font-headline text-xl font-semibold tracking-tight">{ficha.title}</h2>
              <p className="mt-1 text-sm text-muted">{ficha.detail}</p>
              <p className="mt-4 font-headline text-2xl font-semibold tabular-nums">
                {money.format(ficha.priceBs)} Bs
              </p>
              <p className="mt-1 text-sm font-medium text-amber-ink">Seña {ficha.depositUsdc} USDC</p>
              <p className="mt-2 text-sm text-muted">Vendedor verificado: {ficha.sellerName}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
