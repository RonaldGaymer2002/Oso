import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const ficha = readStore().fichas.find((item) => item.id === id);
  if (!ficha) {
    return NextResponse.json({ ok: false, reason: "No está ese expediente." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, ficha });
}
