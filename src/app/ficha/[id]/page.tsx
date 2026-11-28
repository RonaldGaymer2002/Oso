"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import type { Ficha, SessionPerson } from "@/lib/types";

const money = new Intl.NumberFormat("es-BO");

export default function FichaPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [person, setPerson] = useState<SessionPerson | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/fichas/${params.id}`)
      .then((response) => response.json())
      .then((payload: { ok: boolean; ficha?: Ficha }) => {
        if (!payload.ok || !payload.ficha) setMissing(true);
        else setFicha(payload.ficha);
      });
    fetch("/api/session")
      .then((response) => response.json())
      .then((payload: { person: SessionPerson | null }) => setPerson(payload.person));
  }, [params.id]);

  if (missing) {
    return (
      <Shell>
        <p>No está ese expediente.</p>
      </Shell>
    );
  }
  if (!ficha) {
    return (
      <Shell>
        <p className="text-muted">Abriendo la ficha…</p>
      </Shell>
    );
  }

  const buyerReady = person?.verified && person.role === "comprador";

  return (
    <Shell width="max-w-3xl">
      <article className="overflow-hidden border border-line bg-card">
        {ficha.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ficha.imageUrl} alt="" className="h-72 w-full object-cover" />
        ) : (
          <div className="flex h-56 items-end bg-[#e6e0d4] px-6 py-5">
            <p className="font-mono text-[12px] uppercase tracking-[0.16em] text-[#5c5346]">
              {ficha.origin === "directo" ? "Publicado en Oso" : "Desde una publicación"}
            </p>
          </div>
        )}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
            <div className="min-w-0">
              <span className="bg-forest-soft px-2.5 py-1 text-[12px] font-medium text-forest-ink">
                {label(ficha.status)}
              </span>
              <h1 className="mt-3 font-headline text-[1.7rem] font-semibold tracking-tight sm:text-3xl">
                {ficha.title}
              </h1>
              <p className="mt-2 text-[16px] text-muted">{ficha.detail}</p>
            </div>
            <p className="font-headline text-3xl font-semibold tabular-nums">
              {money.format(ficha.priceBs)} Bs
            </p>
          </div>
          <div className="mt-6 border-t border-line pt-5 text-[16px]">
            Vendedor verificado: {ficha.sellerName}
          </div>
          <div className="mt-6 border-t border-line pt-5">
            {ficha.status === "publicada" ? (
              buyerReady ? (
                <Link
                  href={`/pagar/${ficha.id}`}
                  className="inline-flex w-full items-center justify-center bg-forest px-6 py-3.5 text-[15px] font-semibold text-white sm:w-auto"
                >
                  Reservar con seña
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push(`/identidad?rol=comprador&ficha=${ficha.id}`)}
                  className="w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white sm:w-auto"
                >
                  Verificar carnet para reservar
                </button>
              )
            ) : (
              <Link
                href={`/expediente/${ficha.id}`}
                className="inline-flex w-full items-center justify-center border border-line px-6 py-3.5 text-[15px] font-semibold sm:w-auto"
              >
                Ver el expediente
              </Link>
            )}
            <p className="mt-3 text-sm text-muted tabular-nums">
              La seña es {ficha.depositUsdc} USDC. El dinero queda retenido.
            </p>
          </div>
          <Share title={ficha.title} deposit={ficha.depositUsdc} />
        </div>
      </article>
    </Shell>
  );
}

function Share({ title, deposit }: { title: string; deposit: number }) {
  const [href, setHref] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setHref(window.location.href);
  }, []);

  const text = `${title}. Seña de ${deposit} USDC, retenida en Oso. ${href}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const facebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(href)}`;

  async function copy() {
    await navigator.clipboard.writeText(href);
    setCopied(true);
  }

  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="text-sm font-semibold">Enlace para compartir</p>
      <p className="mt-1 text-sm leading-6 text-muted">
        El producto ya está en el mercado de Oso. Este enlace es por si quieres pasarlo por WhatsApp o Facebook.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center border border-line px-4 py-2.5 text-sm font-semibold"
        >
          WhatsApp
        </a>
        <a
          href={facebook}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center border border-line px-4 py-2.5 text-sm font-semibold"
        >
          Facebook
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 items-center justify-center border border-line px-4 py-2.5 text-sm font-semibold"
        >
          {copied ? "Enlace copiado" : "Copiar enlace"}
        </button>
      </div>
    </div>
  );
}

function label(status: Ficha["status"]) {
  if (status === "publicada") return "Publicada";
  if (status === "reservada") return "Reservada";
  if (status === "cumplida") return "Cumplida";
  return "Devuelta";
}
