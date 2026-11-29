"use client";

import { usePollar } from "@pollar/react";
import { useState } from "react";
import { pollarReady } from "@/components/pollar";
import { Shell } from "@/components/shell";

const DEFAULT_PDA = "DD1KxkwyHKXMAV2A2NGtLfQpx2xqLGazDH8cTf22Wq8v";
const FALLBACK_ATA = "9599Jv6sVHos7gLSKaHHNfnZ4mbwkM5Ykm39u6qeWo8M";
const DEFAULT_MINT =
  process.env.NEXT_PUBLIC_SOLANA_USDC_MINT ||
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

type Pollar = ReturnType<typeof usePollar>;

export default function DevPagoPruebaPage() {
  if (!pollarReady) {
    return (
      <Shell width="max-w-xl">
        <div className="border border-line bg-card p-6">
          <h1 className="font-headline text-2xl font-semibold text-danger">
            Falta configurar Pollar
          </h1>
          <p className="mt-3 text-muted">
            Agrega <code className="bg-sand px-1.5 py-0.5 font-mono text-sm">NEXT_PUBLIC_POLLAR_API_KEY</code> en tu archivo <code className="bg-sand px-1.5 py-0.5 font-mono text-sm">.env.local</code> y reinicia <code className="bg-sand px-1.5 py-0.5 font-mono text-sm">npm run dev</code>.
          </p>
        </div>
      </Shell>
    );
  }

  return <PagoPruebaScreen />;
}

function PagoPruebaScreen() {
  const pollar = usePollar();
  const solana = pollar.wallets?.find((w) => w.chain === "SOLANA") ?? null;

  const [destination, setDestination] = useState(DEFAULT_PDA);
  const [amountUsdc, setAmountUsdc] = useState("1");
  const [mint, setMint] = useState(DEFAULT_MINT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signature, setSignature] = useState("");

  const baseUnits = Math.round(Number(amountUsdc || "0") * 1_000_000).toString();

  async function handleSend() {
    if (!solana) {
      setError("No se detectó wallet de Solana en Pollar.");
      return;
    }
    setError("");
    setSignature("");
    setLoading(true);

    try {
      const outcome = await pollar.sendPayment({
        chain: "SOLANA",
        destination: destination.trim(),
        amount: baseUnits,
        mint: mint.trim(),
      });

      if (outcome.status === "error") {
        const detail = outcome.details ?? outcome.message ?? outcome.code ?? "Error desconocido";
        setError(`Pollar devolvió error: ${detail}`);
      } else if (outcome.status === "cosign_pending") {
        setError("Firma pendiente de co-firmar en tu dispositivo.");
      } else if (outcome.hash) {
        setSignature(outcome.hash);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const explorerUrl = signature
    ? `https://explorer.solana.com/tx/${signature}?cluster=devnet`
    : "";

  return (
    <Shell width="max-w-2xl">
      <div className="border border-line bg-card p-6 sm:p-8">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div>
            <h1 className="font-headline text-2xl font-semibold">Test de Pago Pollar</h1>
            <p className="text-sm text-muted">Prueba de envío de USDC sobre Solana Devnet hacia la bóveda/PDA</p>
          </div>
          <span className="rounded bg-sand px-2.5 py-1 text-xs font-semibold text-muted">Dev Only</span>
        </div>

        {/* Estado de autenticación */}
        <div className="mt-6 rounded border border-line bg-sand/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">1. Tu Identidad Pollar</p>
          {!pollar.isAuthenticated ? (
            <div className="mt-3">
              <p className="text-sm text-muted mb-3">Inicia sesión para vincular tu wallet de Solana:</p>
              <button
                type="button"
                onClick={() => pollar.login({ provider: "google" })}
                className="bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#163828]"
              >
                Entrar con Google
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2 text-sm">
              <p>
                <strong>Estado:</strong> Sesión iniciada
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-line/60 pt-2">
                <div>
                  <span className="text-xs font-semibold text-muted block">Tu Wallet Solana (Pollar):</span>
                  <code className="text-xs font-mono break-all font-bold text-forest">
                    {solana ? solana.address : "Buscando wallet Solana..."}
                  </code>
                </div>
                {solana ? (
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(solana.address)}
                    className="shrink-0 border border-line bg-white px-2.5 py-1 text-xs font-medium hover:bg-sand"
                  >
                    Copiar Wallet
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Formulario de prueba */}
        <div className="mt-6 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">2. Parámetros de Transferencia</p>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Destino:</label>
              <div className="space-x-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDestination(DEFAULT_PDA)}
                  className={`underline ${destination === DEFAULT_PDA ? "font-bold text-forest" : "text-muted"}`}
                >
                  Usar PDA
                </button>
                <span>|</span>
                <button
                  type="button"
                  onClick={() => setDestination(FALLBACK_ATA)}
                  className={`underline ${destination === FALLBACK_ATA ? "font-bold text-forest" : "text-muted"}`}
                >
                  Usar ATA Fallback
                </button>
              </div>
            </div>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1.5 w-full border border-line bg-white px-3 py-2 font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Monto (USDC):</label>
              <input
                type="number"
                value={amountUsdc}
                onChange={(e) => setAmountUsdc(e.target.value)}
                className="mt-1.5 w-full border border-line bg-white px-3 py-2 text-sm"
              />
              <span className="text-xs text-muted mt-1 block">Unidades base: {baseUnits}</span>
            </div>

            <div>
              <label className="text-sm font-medium">Mint USDC (Devnet):</label>
              <input
                type="text"
                value={mint}
                onChange={(e) => setMint(e.target.value)}
                className="mt-1.5 w-full border border-line bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!pollar.isAuthenticated || !solana || loading}
            onClick={handleSend}
            className="w-full bg-forest py-3.5 text-sm font-semibold text-white transition hover:bg-[#163828] disabled:opacity-50"
          >
            {loading ? "Enviando transacción a Solana..." : "Enviar 1 USDC con Pollar"}
          </button>
        </div>

        {/* Mensajes de resultado */}
        {error ? (
          <div className="mt-6 border border-danger/40 bg-red-50 p-4 text-sm text-danger">
            <p className="font-semibold">Ocurrió un error:</p>
            <p className="mt-1 font-mono text-xs break-all">{error}</p>
          </div>
        ) : null}

        {signature ? (
          <div className="mt-6 border border-forest/40 bg-green-50 p-4 text-sm text-forest">
            <p className="font-semibold">¡Pago enviado con éxito!</p>
            <p className="mt-1 text-xs">
              <strong>Firma:</strong> <code className="font-mono break-all">{signature}</code>
            </p>
            <a
              href={explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block font-semibold underline text-xs"
            >
              Abrir en Solana Explorer (Devnet) ↗
            </a>
          </div>
        ) : null}

        {/* Plantilla para responder a Tayron */}
        {(signature || error) ? (
          <div className="mt-8 border-t border-line pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
              📋 Copiar respuesta para Tayron:
            </p>
            <pre className="border border-line bg-sand p-3 font-mono text-xs overflow-x-auto select-all whitespace-pre-wrap">
              {signature
                ? `Listo, envío hecho.\nFirma: ${signature}\nWallet compradora (Pollar): ${solana?.address ?? ""}\nDestination usado: ${destination}\nExplorer: ${explorerUrl}`
                : `Con la PDA (${destination.slice(0, 8)}...) Pollar devolvió: ${error}\nWallet compradora (Pollar): ${solana?.address ?? ""}`}
            </pre>
          </div>
        ) : null}
      </div>
    </Shell>
  );
}
