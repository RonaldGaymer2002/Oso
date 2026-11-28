import { NextResponse } from "next/server";
import { notifyN8n } from "@/lib/n8n";
import { checkReserva, signatureTaken, type ReservaStatus } from "@/lib/reserva";
import { currentPerson } from "@/lib/session";
import { verifyUsdcPayment } from "@/lib/solana";
import { readStore, updateStore } from "@/lib/store";
import type { Ficha } from "@/lib/types";
import { explorerTx, usdcBaseUnits } from "@/lib/usdc";

export const dynamic = "force-dynamic";

/**
 * Solo valida, sin cobrar ni escribir. La página de pago lo llama antes de
 * mover dinero, para que nadie pague una ficha que después no puede reservar.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const buyer = await currentPerson();
  const check = checkReserva(readStore(), id, buyer);
  if (!check.ok) {
    return NextResponse.json({ ok: false, reason: check.reason }, { status: check.status });
  }
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  const body = await readBody(request);
  const signature = body.signature?.trim() ?? "";
  const wallet = body.wallet?.trim() ?? "";
  if (!signature) {
    return NextResponse.json(
      { ok: false, reason: "Falta la firma del pago en Solana." },
      { status: 400 },
    );
  }
  if (!wallet) {
    return NextResponse.json(
      { ok: false, reason: "Falta la wallet de Solana que pagó." },
      { status: 400 },
    );
  }

  const vault = process.env.NEXT_PUBLIC_OSO_ESCROW_ADDRESS ?? "";
  const mint = process.env.NEXT_PUBLIC_SOLANA_USDC_MINT ?? "";
  if (!vault || !mint) {
    console.error("Solana: falta NEXT_PUBLIC_OSO_ESCROW_ADDRESS o NEXT_PUBLIC_SOLANA_USDC_MINT");
    return NextResponse.json(
      { ok: false, reason: "El servidor no tiene configurada la bóveda de Oso." },
      { status: 500 },
    );
  }

  const buyer = await currentPerson();
  const store = readStore();
  const check = checkReserva(store, id, buyer);
  if (!check.ok) {
    return NextResponse.json({ ok: false, reason: check.reason }, { status: check.status });
  }
  if (signatureTaken(store, signature, id)) {
    return NextResponse.json(
      { ok: false, reason: "Esa firma ya pagó la seña de otra ficha." },
      { status: 409 },
    );
  }

  // La cadena, antes de tocar la base: puede tardar hasta medio minuto.
  const payment = await verifyUsdcPayment({
    signature,
    payer: wallet,
    vault,
    mint,
    amount: usdcBaseUnits(check.ficha.depositUsdc),
  });
  if (!payment.ok) {
    return NextResponse.json({ ok: false, reason: payment.reason }, { status: 402 });
  }

  type Saved = { ficha: Ficha } | { error: string; status: ReservaStatus };
  const saved = await updateStore<Saved>((current) => {
    // Las mismas reglas otra vez: en la espera de la cadena alguien pudo
    // reservar esta ficha o usar esta firma.
    const fresh = checkReserva(current, id, buyer);
    if (!fresh.ok) return { error: fresh.reason, status: fresh.status };
    if (signatureTaken(current, signature, id)) {
      return { error: "Esa firma ya pagó la seña de otra ficha.", status: 409 };
    }
    const ficha = fresh.ficha;
    ficha.status = "reservada";
    ficha.buyerId = fresh.buyer.id;
    ficha.buyerName = fresh.buyer.fullName;
    ficha.buyerWallet = wallet;
    ficha.paymentTx = signature;
    return { ficha };
  });
  if ("error" in saved) {
    return NextResponse.json({ ok: false, reason: saved.error }, { status: saved.status });
  }

  const notice = await notifyN8n("reservar", {
    ficha: saved.ficha.id,
    titulo: saved.ficha.title,
    comprador: saved.ficha.buyerName,
    monto: saved.ficha.depositUsdc,
    estado: "reservada",
    firma: saved.ficha.paymentTx,
    explorer: explorerTx(saved.ficha.paymentTx),
  });

  return NextResponse.json({
    ok: true,
    ficha: saved.ficha,
    audio: notice?.audio,
    mime: notice?.mime,
  });
}

async function readBody(request: Request): Promise<{ signature?: string; wallet?: string }> {
  try {
    return (await request.json()) as { signature?: string; wallet?: string };
  } catch {
    return {};
  }
}
