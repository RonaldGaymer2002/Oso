"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import type { DealStatus, Ficha, SessionPerson } from "@/lib/types";

const steps: DealStatus[] = ["publicada", "reservada", "cumplida", "devuelta"];

export default function ExpedientePage() {
  const params = useParams<{ id: string }>();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [person, setPerson] = useState<SessionPerson | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function load() {
    fetch(`/api/fichas/${params.id}`)
      .then((response) => response.json())
      .then((payload: { ficha?: Ficha }) => setFicha(payload.ficha ?? null));
  }

  useEffect(() => {
    load();
    fetch("/api/session")
      .then((response) => response.json())
      .then((payload: { person: SessionPerson | null }) => setPerson(payload.person));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function close(resultado: "cumplida" | "devuelta") {
    setPending(true);
    setError("");
    const response = await fetch(`/api/fichas/${params.id}/cerrar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resultado }),
    });
    const payload = (await response.json()) as { ok: boolean; reason?: string; ficha?: Ficha };
    setPending(false);
    if (!payload.ok || !payload.ficha) {
      setError(payload.reason ?? "No se pudo cerrar.");
      return;
    }
    setFicha(payload.ficha);
  }

  if (!ficha) {
    return (
      <Shell>
        <p className="text-muted">Abriendo el expediente…</p>
      </Shell>
    );
  }

  const done = ficha.status === "cumplida" || ficha.status === "devuelta";
  const headline =
    ficha.status === "cumplida"
      ? "Cumplida"
      : ficha.status === "devuelta"
        ? "Devuelta"
        : ficha.status === "reservada"
          ? "Reservada"
          : "Publicada";

  return (
    <Shell>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1
            className={`font-headline text-5xl font-semibold tracking-tight ${
              ficha.status === "reservada" ? "text-amber-ink" : "text-forest"
            }`}
          >
            {headline}
          </h1>
          {ficha.status === "cumplida" ? (
            <p className="mt-2 text-[16px]">La seña se soltó al vendedor.</p>
          ) : null}
          {ficha.status === "devuelta" ? (
            <p className="mt-2 text-[16px]">La seña volvió a quien pagó.</p>
          ) : null}
        </div>
        <p className="font-mono text-sm text-muted">{ficha.code}</p>
      </div>

      <ol className="mt-8 grid grid-cols-4 gap-3 border border-line bg-card p-4">
        {steps.map((step) => {
          const active = reached(ficha.status, step);
          return (
            <li key={step}>
              <div className={`h-1.5 ${active ? "bg-forest" : "bg-paper"}`} />
              <p className={`mt-2 text-[12px] ${active ? "text-forest" : "text-quiet"}`}>
                {step === "publicada"
                  ? "Publicada"
                  : step === "reservada"
                    ? "Reservada"
                    : step === "cumplida"
                      ? "Cumplida"
                      : "Devuelta"}
              </p>
            </li>
          );
        })}
      </ol>

      <article className="mt-6 border border-line bg-card px-6">
        <Line label="Trato" value={ficha.title} />
        <Line label="Vendedor" value={`${ficha.sellerName} verificado`} />
        <Line
          label="Comprador"
          value={ficha.buyerName ? `${ficha.buyerName} verificado` : "Todavía no reserva"}
        />
        <Line label="Seña" value={`${ficha.depositUsdc} USDC`} last />
      </article>

      {done ? (
        <p className="mt-6 bg-forest-soft px-4 py-3 text-sm text-forest-ink">
          {person
            ? "El estado ya quedó guardado para las dos personas."
            : "Entra verificado si vas a revisar este cierre."}
        </p>
      ) : ficha.status === "reservada" ? (
        <div className="mt-6">
          {person?.role === "comprador" ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => close("cumplida")}
              className="bg-forest px-6 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              Ya lo recibí
            </button>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => close("devuelta")}
            className="ml-3 border border-line bg-card px-6 py-3.5 text-[15px] font-semibold disabled:opacity-60"
          >
            Devolver seña
          </button>
          <p className="mt-3 text-sm text-muted">
            Si nadie confirma, la seña se devuelve. Solo quien paga puede soltarla.
          </p>
        </div>
      ) : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
    </Shell>
  );
}

function reached(status: DealStatus, step: DealStatus) {
  if (status === "devuelta") return step === "publicada" || step === "reservada" || step === "devuelta";
  const order = ["publicada", "reservada", "cumplida"];
  return order.indexOf(step) !== -1 && order.indexOf(step) <= order.indexOf(status);
}

function Line({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 py-4 ${last ? "" : "border-b border-line"}`}>
      <span className="text-sm text-muted">{label}</span>
      <span className="text-right text-[15px] font-semibold">{value}</span>
    </div>
  );
}
