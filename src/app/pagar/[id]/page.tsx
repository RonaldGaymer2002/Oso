"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { primeVoice, speak, Voice } from "@/components/voice";
import type { Ficha, SessionPerson } from "@/lib/types";

export default function PayPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [person, setPerson] = useState<SessionPerson | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [voice, setVoice] = useState<{ audio: string; mime?: string } | null>(null);

  useEffect(() => {
    fetch(`/api/fichas/${params.id}`)
      .then((response) => response.json())
      .then((payload: { ficha?: Ficha }) => setFicha(payload.ficha ?? null));
    fetch("/api/session")
      .then((response) => response.json())
      .then((payload: { person: SessionPerson | null }) => setPerson(payload.person));
  }, [params.id]);

  async function pay() {
    primeVoice();
    setPending(true);
    setError("");
    const response = await fetch(`/api/fichas/${params.id}/reservar`, { method: "POST" });
    const payload = (await response.json()) as {
      ok: boolean;
      reason?: string;
      audio?: string;
      mime?: string;
    };
    setPending(false);
    if (!payload.ok) {
      setError(payload.reason ?? "No se pudo retener la seña.");
      if (response.status === 401) {
        router.push(`/identidad?rol=comprador&ficha=${params.id}`);
      }
      return;
    }
    if (payload.audio) {
      setVoice({ audio: payload.audio, mime: payload.mime });
      void speak(payload.audio);
      return;
    }
    router.push(`/expediente/${params.id}`);
  }

  if (!ficha) {
    return (
      <Shell>
        <p className="text-muted">Preparando el pago…</p>
      </Shell>
    );
  }

  return (
    <Shell width="max-w-xl">
      <article className="border border-line bg-card p-6 sm:p-8">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
          <h1 className="font-headline text-2xl font-semibold tracking-tight">{ficha.title}</h1>
          <span className="shrink-0 bg-amber-soft px-2.5 py-1 text-[12px] font-medium text-amber-ink">
            Lista para retener
          </span>
        </div>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          <Row label="Seña" value={`${ficha.depositUsdc} USDC`} />
          <Row label="Estado" value="Lista para retener" />
          <Row
            label="Comprador"
            value={person?.role === "comprador" ? `${person.fullName}, verificado` : "Falta verificar"}
          />
          <Row label="Vendedor" value={`${ficha.sellerName}, verificado`} />
        </dl>
        <p className="mt-5 bg-amber-soft px-4 py-3 text-sm font-semibold text-amber-ink">
          El dinero no pasa todavía al vendedor.
        </p>
        {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
        {voice ? <Voice audio={voice.audio} mime={voice.mime} /> : null}
        <button
          type="button"
          onClick={() => (voice ? router.push(`/expediente/${params.id}`) : pay())}
          disabled={pending}
          className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Reteniendo…" : voice ? "Ver expediente" : "Pagar seña"}
        </button>
        {voice ? null : (
          <button
            type="button"
            onClick={() => router.push(`/ficha/${ficha.id}`)}
            className="mt-2 w-full px-6 py-3 text-[15px] font-semibold text-muted"
          >
            Cancelar
          </button>
        )}
      </article>
    </Shell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-[15px] font-semibold break-words tabular-nums sm:text-right">{value}</dd>
    </div>
  );
}
