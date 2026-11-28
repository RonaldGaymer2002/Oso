type Flow = "publicar" | "reservar" | "cerrar";

const urls: Record<Flow, string | undefined> = {
  publicar: process.env.N8N_PUBLICAR_URL,
  reservar: process.env.N8N_RESERVAR_URL,
  cerrar: process.env.N8N_CERRAR_URL,
};

export async function notifyN8n(flow: Flow, body: unknown) {
  const url = urls[flow];
  if (!url) return null;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!text) return { ok: response.ok };
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { ok: response.ok, text };
  }
}
