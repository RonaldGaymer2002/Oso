import { NextResponse } from "next/server";
import { notifyN8n } from "@/lib/n8n";
import { currentPerson } from "@/lib/session";
import { updateStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const buyer = await currentPerson();
  if (!buyer?.verified || buyer.role !== "comprador") {
    return NextResponse.json(
      { ok: false, reason: "El comprador tiene que verificar su carnet antes de pagar." },
      { status: 401 },
    );
  }
  const { id } = await context.params;
  const saved = await updateStore((store) => {
    const ficha = store.fichas.find((item) => item.id === id);
    if (!ficha) return { error: "No está ese expediente.", status: 404 };
    if (ficha.sellerId === buyer.id || ficha.sellerName === buyer.fullName) {
      return { error: "El vendedor no puede reservar su propia ficha.", status: 409 };
    }
    const seller = store.people.find((person) => person.id === ficha.sellerId);
    if (seller && seller.documentNumber === buyer.documentNumber) {
      return { error: "El mismo carnet no puede ser las dos partes.", status: 409 };
    }
    if (ficha.status !== "publicada") {
      return { error: "Esta ficha ya no está libre.", status: 409 };
    }
    ficha.status = "reservada";
    ficha.buyerId = buyer.id;
    ficha.buyerName = buyer.fullName;
    return { ficha };
  });
  if ("error" in saved) {
    return NextResponse.json(
      { ok: false, reason: saved.error },
      { status: saved.status },
    );
  }
  const notice = await notifyN8n("reservar", {
    ficha: saved.ficha.id,
    titulo: saved.ficha.title,
    comprador: saved.ficha.buyerName,
    monto: saved.ficha.depositUsdc,
    estado: "reservada",
  });
  return NextResponse.json({
    ok: true,
    ficha: saved.ficha,
    audio: notice?.audio,
    mime: notice?.mime,
  });
}
