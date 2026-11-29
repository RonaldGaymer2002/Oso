"use client";

import { usePollar } from "@pollar/react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { pollarReady } from "@/components/pollar";
import { Shell } from "@/components/shell";
import { primeVoice, speak, Voice } from "@/components/voice";
import type { Ficha, SessionPerson } from "@/lib/types";
import { usdcBaseUnits } from "@/lib/usdc";

const escrow = process.env.NEXT_PUBLIC_OSO_ESCROW_ADDRESS ?? "";
const mint = process.env.NEXT_PUBLIC_SOLANA_USDC_MINT ?? "";

/**
 * A dónde le decimos a Pollar que mande. Casi siempre es la bóveda misma, y
 * por eso cae en `escrow`.
 *
 * Se separa por un caso concreto: la bóveda es un PDA, una dirección fuera de
 * la curva que no tiene clave privada, y un SDK puede negarse a derivarle la
 * cuenta de token. Ahí hay que darle la cuenta ya derivada. Pero la
 * verificación del servidor no puede seguirlo: agrupa los saldos por **dueño**,
 * y el dueño de esa cuenta es el PDA. Si una sola variable hiciera las dos
 * cosas, apuntarla a la cuenta de token cobraría la seña y después diría que
 * el pago no llegó a la bóveda, con la plata ya fuera de la wallet.
 */
const destination = process.env.NEXT_PUBLIC_OSO_ESCROW_DESTINATION || escrow;

type Pollar = ReturnType<typeof usePollar>;
type Stage = "idle" | "paying" | "confirming";

export default function PayPage() {
  // La bifurcación va acá, fuera de todo hook: usePollar lanza un error si no
  // hay provider, y pollarReady no cambia durante la vida de la página.
  if (!pollarReady) return <PayScreen pollar={null} />;
  return <PayWithPollar />;
}

function PayWithPollar() {
  const pollar = usePollar();
  return <PayScreen pollar={pollar} />;
}

function PayScreen({ pollar }: { pollar: Pollar | null }) {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [person, setPerson] = useState<SessionPerson | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [voice, setVoice] = useState<{ audio: string; mime?: string } | null>(null);

  useEffect(() => {
    fetch(`/api/fichas/${params.id}`)
      .then((response) => response.json())
      .then((payload: { ficha?: Ficha }) => setFicha(payload.ficha ?? null));
    fetch("/api/session")
      .then((response) => response.json())
      .then((payload: { person: SessionPerson | null }) => setPerson(payload.person));
  }, [params.id]);

  const missing = !pollarReady
    ? "Pollar no está configurado. Falta NEXT_PUBLIC_POLLAR_API_KEY."
    : !escrow || !mint
      ? "Falta la bóveda o el mint de USDC. Revisa NEXT_PUBLIC_OSO_ESCROW_ADDRESS y NEXT_PUBLIC_SOLANA_USDC_MINT."
      : "";

  // Una wallet por cadena. Va la de Solana, no la que trae `wallet` a secas,
  // que puede ser la de Stellar.
  const solana = pollar?.wallets.find((item) => item.chain === "SOLANA") ?? null;
  const signedIn = Boolean(pollar?.isAuthenticated);

  async function pay() {
    if (!pollar || !ficha || !solana) return;
    primeVoice();
    setError("");
    setNotice("");
    setStage("paying");

    // 1. Validar antes de mover dinero.
    const check = await fetch(`/api/fichas/${params.id}/reservar`);
    const checked = (await check.json()) as { ok: boolean; reason?: string };
    if (!checked.ok) {
      setStage("idle");
      setError(checked.reason ?? "Esta ficha no se puede reservar.");
      if (check.status === 401) {
        router.push(`/identidad?rol=comprador&ficha=${params.id}`);
      }
      return;
    }

    // 2. Cobrar la seña en USDC sobre Solana.
    let outcome;
    try {
      outcome = await pollar.sendPayment({
        chain: "SOLANA",
        destination,
        amount: usdcBaseUnits(ficha.depositUsdc).toString(),
        mint,
      });
    } catch (thrown) {
      setStage("idle");
      setError(
        thrown instanceof Error && thrown.message
          ? `El pago no salió. ${thrown.message}`
          : "El pago no salió de tu wallet.",
      );
      return;
    }

    if (outcome.status === "cosign_pending") {
      setStage("idle");
      setNotice("Confirma el pago en tu dispositivo.");
      return;
    }
    if (outcome.status === "error") {
      setStage("idle");
      const detail = outcome.details ?? outcome.message ?? outcome.code ?? "";
      setError(detail ? `El pago no salió. ${detail}` : "El pago no salió de tu wallet.");
      return;
    }

    // 3. El servidor verifica la firma en la cadena y recién ahí reserva.
    setStage("confirming");
    const response = await fetch(`/api/fichas/${params.id}/reservar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signature: outcome.hash, wallet: solana.address }),
    });
    const payload = (await response.json()) as {
      ok: boolean;
      reason?: string;
      audio?: string;
      mime?: string;
    };
    setStage("idle");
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
          {signedIn ? (
            <Row
              label="Tu wallet Solana"
              value={solana ? shorten(solana.address) : "No encontramos una wallet de Solana"}
            />
          ) : null}
        </dl>
        <p className="mt-5 bg-amber-soft px-4 py-3 text-sm font-semibold text-amber-ink">
          El dinero no pasa todavía al vendedor.
        </p>
        {missing ? <p className="mt-4 text-sm text-danger">{missing}</p> : null}
        {notice ? (
          <p className="mt-4 bg-amber-soft px-4 py-3 text-sm font-semibold text-amber-ink">
            {notice}
          </p>
        ) : null}
        {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
        {voice ? <Voice audio={voice.audio} mime={voice.mime} /> : null}

        {voice ? (
          <button
            type="button"
            onClick={() => router.push(`/expediente/${params.id}`)}
            className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white"
          >
            Ver expediente
          </button>
        ) : missing ? null : !signedIn ? (
          <button
            type="button"
            onClick={() => pollar?.login({ provider: "google" })}
            className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white"
          >
            Entrar con Google
          </button>
        ) : (
          <button
            type="button"
            onClick={pay}
            disabled={stage !== "idle" || !solana}
            className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {stage === "paying"
              ? "Cobrando en Solana…"
              : stage === "confirming"
                ? "Confirmando…"
                : "Pagar seña"}
          </button>
        )}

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

/** Cuatro caracteres, puntos, cuatro caracteres. */
function shorten(address: string) {
  if (address.length <= 9) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-[15px] font-semibold break-words tabular-nums sm:text-right">{value}</dd>
    </div>
  );
}
