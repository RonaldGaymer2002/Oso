"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Shell } from "@/components/shell";

export default function PublishPage() {
  const router = useRouter();
  const [pending, setPending] = useState<"enlace" | "directo" | "">("");
  const [error, setError] = useState("");

  async function publish(body: Record<string, unknown>, mode: "enlace" | "directo") {
    setPending(mode);
    setError("");
    const response = await fetch("/api/fichas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json()) as {
      ok: boolean;
      reason?: string;
      ficha?: { id: string };
    };
    setPending("");
    if (!payload.ok || !payload.ficha) {
      setError(payload.reason ?? "No se pudo publicar.");
      if (response.status === 401) router.push("/identidad?rol=vendedor");
      return;
    }
    router.push(`/ficha/${payload.ficha.id}`);
  }

  return (
    <Shell width="max-w-5xl">
      <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-quiet">Vendedor</p>
      <h1 className="mt-2 font-headline text-[1.7rem] font-semibold tracking-tight sm:text-3xl">
        Publica el trato
      </h1>
      <p className="mt-2 max-w-xl text-[16px] leading-7 text-muted">
        Puedes cargarlo aquí, sin redes. Si ya está en Instagram o Facebook, pega el enlace.
      </p>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <form
          className="border border-line bg-card p-6"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            publish(
              {
                origin: "directo",
                title: data.get("title"),
                detail: data.get("detail"),
                priceBs: Number(data.get("priceBs")),
                depositUsdc: Number(data.get("depositUsdc")),
                imageUrl: data.get("imageUrl"),
              },
              "directo",
            );
          }}
        >
          <h2 className="font-headline text-xl font-semibold">En Oso</h2>
          <p className="mt-1 text-sm text-muted">Casa, producto, servicio o encargo.</p>
          <div className="mt-5 grid gap-4">
            <label className="block text-[13px] font-medium text-muted">
              Título
              <input
                required
                name="title"
                className="mt-1.5 w-full border border-line px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
              />
            </label>
            <label className="block text-[13px] font-medium text-muted">
              Detalle
              <input
                required
                name="detail"
                placeholder="3 cuartos, zona, estado"
                className="mt-1.5 w-full border border-line px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block text-[13px] font-medium text-muted">
                Precio en Bs
                <input
                  required
                  name="priceBs"
                  inputMode="numeric"
                  className="mt-1.5 w-full border border-line px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
                />
              </label>
              <label className="block text-[13px] font-medium text-muted">
                Seña en USDC
                <input
                  required
                  name="depositUsdc"
                  inputMode="numeric"
                  defaultValue={50}
                  className="mt-1.5 w-full border border-line px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
                />
              </label>
            </div>
            <label className="block text-[13px] font-medium text-muted">
              Foto, si tienes un enlace
              <input
                name="imageUrl"
                type="url"
                className="mt-1.5 w-full border border-line px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={pending !== ""}
            className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60 sm:w-auto"
          >
            {pending === "directo" ? "Publicando…" : "Publicar en Oso"}
          </button>
        </form>

        <form
          className="border border-line bg-paper p-6"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            publish({ origin: "enlace", url: data.get("url") }, "enlace");
          }}
        >
          <h2 className="font-headline text-xl font-semibold">Desde un enlace</h2>
          <p className="mt-1 text-sm text-muted">Instagram o Facebook, si la publicación es pública.</p>
          <label className="mt-5 block text-[13px] font-medium text-muted">
            Enlace de la publicación
            <input
              required
              type="url"
              name="url"
              placeholder="https://"
              className="mt-1.5 w-full border border-line bg-card px-3 py-3 text-[16px] font-normal text-ink outline-none focus:border-forest"
            />
          </label>
          <button
            type="submit"
            disabled={pending !== ""}
            className="mt-6 w-full border border-ink bg-card px-6 py-3.5 text-[15px] font-semibold disabled:opacity-60 sm:w-auto"
          >
            {pending === "enlace" ? "Leyendo…" : "Crear ficha"}
          </button>
          <p className="mt-4 text-sm leading-6 text-muted">
            Si la red no deja leerla, completa el formulario En Oso.
          </p>
        </form>
      </div>
    </Shell>
  );
}
