import { NextResponse } from "next/server";
import { notifyN8n } from "@/lib/n8n";
import { currentPerson } from "@/lib/session";
import { updateStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const person = await currentPerson();
  if (!person?.verified) {
    return NextResponse.json(
      { ok: false, reason: "Hace falta una persona verificada." },
      { status: 401 },
    );
  }
  const body = (await request.json()) as { resultado?: "cumplida" | "devuelta" };
  if (body.resultado !== "cumplida" && body.resultado !== "devuelta") {
    return NextResponse.json({ ok: false, reason: "El resultado no es válido." }, { status: 400 });
  }
  if (body.resultado === "cumplida" && person.role !== "comprador") {
    return NextResponse.json(
      { ok: false, reason: "Solo quien paga puede confirmar que recibió." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  const saved = await updateStore((store) => {
    const ficha = store.fichas.find((item) => item.id === id);
    if (!ficha) return { error: "No está ese expediente.", status: 404 };
    if (ficha.status !== "reservada") {
      return { error: "Solo se cierra una seña retenida.", status: 409 };
    }
    const involved = person.id === ficha.sellerId || person.id === ficha.buyerId;
    if (!involved) {
      return { error: "No formas parte de este trato.", status: 403 };
    }
    ficha.status = body.resultado as "cumplida" | "devuelta";
    return { ficha };
  });
  if ("error" in saved) {
    return NextResponse.json({ ok: false, reason: saved.error }, { status: saved.status });
  }
  const notice = await notifyN8n("cerrar", {
    ficha: saved.ficha.id,
    titulo: saved.ficha.title,
    resultado: saved.ficha.status,
    monto: saved.ficha.depositUsdc,
  });
  return NextResponse.json({
    ok: true,
    ficha: saved.ficha,
    audio: notice?.audio,
    mime: notice?.mime,
  });
}
