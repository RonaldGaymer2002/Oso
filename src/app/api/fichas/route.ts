import { NextResponse } from "next/server";
import { chooseDepositUsdc, mentionsUsd, readPriceBs, readTitle } from "@/lib/listing";
import { notifyN8n } from "@/lib/n8n";
import { currentPerson } from "@/lib/session";
import { readStore, updateStore } from "@/lib/store";
import type { Ficha } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const fichas = readStore().fichas;
  return NextResponse.json({ ok: true, fichas });
}

async function readListing(url: string) {
  if (!process.env.FIRECRAWL_API_KEY) {
    console.error("Firecrawl: falta FIRECRAWL_API_KEY, la ficha se completa a mano");
    return null;
  }
  let response: Response;
  try {
    response = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ url, formats: ["markdown"] }),
    });
  } catch (thrown) {
    console.error("Firecrawl: no se pudo llamar a la API", thrown);
    return null;
  }
  if (!response.ok) {
    // El cuerpo dice el motivo. Facebook devuelve 403 con "we do not support
    // this site", y ahí el 422 de abajo es correcto. Instagram sí funciona.
    // Nunca registramos la clave, solo va en el header.
    const detail = await response.text().catch(() => "");
    console.error("Firecrawl respondió", response.status, response.statusText, detail.slice(0, 600));
    return null;
  }
  const payload = (await response.json()) as {
    data?: { markdown?: string };
    markdown?: string;
  };
  const markdown = payload.data?.markdown ?? payload.markdown ?? "";
  const title = readTitle(markdown);
  const priceBs = readPriceBs(markdown);
  if (!title || priceBs === undefined) {
    // Firecrawl trajo la página, pero el título sale de un encabezado "# " y el
    // precio de un número junto a "Bs". Sin eso no hay ficha que armar, así
    // que dejamos dicho qué llegó y qué faltó.
    console.error(
      "Firecrawl leyó la página pero falta lo que Oso necesita:",
      JSON.stringify({
        url,
        caracteres: markdown.length,
        titulo: title ?? null,
        precioBs: priceBs ?? null,
        inicio: markdown.slice(0, 200),
      }),
    );
  }
  return {
    titulo: title,
    detalle: "Publicación leída",
    precioBs: priceBs,
    imageUrl: "",
    enDolares: mentionsUsd(markdown),
  };
}

/**
 * Por qué el enlace no alcanzó. Firecrawl puede haber traído la página
 * entera y faltar solo el precio en Bs, que es lo que pasa con casi todos
 * los inmuebles y autos bolivianos: van en $us. Decirle "no pude leer esa
 * publicación" al vendedor de una casa en dólares lo manda a revisar el
 * enlace, cuando el enlace estaba bien.
 */
function explainListingGap(title: string, enDolares: boolean): string {
  if (!title) return "No pude leer esa publicación. Complétala en Oso, sin el enlace.";
  if (enDolares) {
    return `Leí «${title}», pero el precio está en dólares y Oso lleva el de referencia en Bs. Complétalo en Oso, sin el enlace.`;
  }
  return `Leí «${title}», pero no encontré el precio en Bs. Complétalo en Oso, sin el enlace.`;
}

export async function POST(request: Request) {
  const seller = await currentPerson();
  if (!seller?.verified || seller.role !== "vendedor") {
    return NextResponse.json(
      { ok: false, reason: "El vendedor tiene que verificar su carnet antes de publicar." },
      { status: 401 },
    );
  }

  const body = (await request.json()) as {
    origin?: "enlace" | "directo";
    url?: string;
    title?: string;
    detail?: string;
    priceBs?: number;
    depositUsdc?: number;
    imageUrl?: string;
  };

  let title = body.title?.trim() ?? "";
  let detail = body.detail?.trim() ?? "";
  let priceBs = Number(body.priceBs);
  let depositUsdc = Number(body.depositUsdc);
  let imageUrl = body.imageUrl?.trim() ?? "";
  const url = body.url?.trim() ?? "";
  const origin = body.origin === "enlace" ? "enlace" : "directo";

  if (origin === "enlace") {
    if (!url) {
      return NextResponse.json({ ok: false, reason: "Falta el enlace." }, { status: 400 });
    }
    const read = await readListing(url);
    title = read?.titulo?.trim() || title;
    detail = read?.detalle?.trim() || detail || "Publicación";
    priceBs = read?.precioBs || priceBs;
    // La sena la elige el vendedor; no hay nada que leer de la pagina.
    depositUsdc = chooseDepositUsdc(depositUsdc);
    imageUrl = read?.imageUrl || imageUrl;
    if (!title || !priceBs) {
      return NextResponse.json(
        { ok: false, reason: explainListingGap(title, read?.enDolares ?? false) },
        { status: 422 },
      );
    }
  }

  if (!title || !detail || !priceBs || !depositUsdc) {
    return NextResponse.json(
      { ok: false, reason: "Faltan título, detalle, precio o seña." },
      { status: 400 },
    );
  }

  const ficha = await updateStore((store) => {
    const created: Ficha = {
      id: crypto.randomUUID(),
      code: `EXP-${new Date().getFullYear()}-${String(store.fichas.length + 1).padStart(3, "0")}`,
      title,
      detail,
      priceBs,
      depositUsdc,
      origin,
      url,
      imageUrl,
      sellerId: seller.id,
      sellerName: seller.fullName,
      buyerId: "",
      buyerName: "",
      buyerWallet: "",
      paymentTx: "",
      status: "publicada",
      createdAt: new Date().toISOString(),
    };
    store.fichas.push(created);
    return created;
  });

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const publicUrl = host ? `${proto}://${host}/ficha/${ficha.id}` : `/ficha/${ficha.id}`;
  await notifyN8n("publicar", {
    origen: ficha.origin,
    ficha: ficha.id,
    titulo: ficha.title,
    detalle: ficha.detail,
    precioBs: ficha.priceBs,
    senaUsdc: ficha.depositUsdc,
    cliente: ficha.sellerName,
    enlacePublico: publicUrl,
    enlaceOriginal: ficha.url,
  });

  return NextResponse.json({ ok: true, ficha });
}
