type Flow = "publicar" | "reservar" | "cerrar";

export type N8nNotice = {
  ok: boolean;
  audio?: string;
  mime?: string;
  data?: Record<string, unknown>;
};

const urls: Record<Flow, string | undefined> = {
  publicar: process.env.N8N_PUBLICAR_URL,
  reservar: process.env.N8N_RESERVAR_URL,
  cerrar: process.env.N8N_CERRAR_URL,
};

export async function notifyN8n(flow: Flow, body: unknown): Promise<N8nNotice | null> {
  const url = urls[flow];
  if (!url) return null;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    const mime = audioMime(response.headers.get("content-type") ?? "", bytes);
    if (mime && bytes.byteLength > 0) {
      return { ok: response.ok, audio: Buffer.from(bytes).toString("base64"), mime };
    }
    const text = new TextDecoder().decode(bytes).trim();
    if (!text) return { ok: response.ok };
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      const embedded = embeddedAudio(data);
      if (embedded) return { ok: response.ok, ...embedded, data };
      return { ok: response.ok, data };
    } catch {
      return { ok: response.ok };
    }
  } catch {
    return null;
  }
}

function audioMime(header: string, bytes: Uint8Array) {
  const clean = header.split(";")[0]?.trim().toLowerCase() ?? "";
  if (clean.startsWith("audio/")) return clean;
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return "audio/mpeg";
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    return "audio/wav";
  }
  if (bytes.length >= 4 && bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return "audio/ogg";
  }
  if (clean === "application/octet-stream" && bytes.length > 0) return "audio/mpeg";
  return null;
}

function embeddedAudio(data: Record<string, unknown>) {
  const mime = typeof data.mime === "string" ? data.mime : "audio/mpeg";
  for (const key of ["audio", "audioBase64", "base64"]) {
    const value = data[key];
    if (typeof value === "string" && value.length > 80) return { audio: value, mime };
  }
  return null;
}
