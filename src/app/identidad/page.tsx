"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Shell } from "@/components/shell";
import type { Role } from "@/lib/types";

function IdentityForm() {
  const router = useRouter();
  const params = useSearchParams();
  const role: Role = params.get("rol") === "comprador" ? "comprador" : "vendedor";
  const ficha = params.get("ficha") ?? "";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");

  async function onSubmit(formData: FormData) {
    setPending(true);
    setError("");
    const response = await fetch("/api/verificar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        role,
        documentNumber: formData.get("documentNumber"),
        complement: formData.get("complement"),
        birthDate: formData.get("birthDate"),
        fullName: formData.get("fullName"),
      }),
    });
    const payload = (await response.json()) as {
      ok: boolean;
      reason?: string;
      source?: string;
    };
    setPending(false);
    if (!payload.ok) {
      setError(payload.reason ?? "No se pudo contrastar.");
      return;
    }
    setSource(payload.source === "segip" ? "SEGIP" : "padrón de prueba");
    router.push(role === "vendedor" ? "/publicar" : ficha ? `/pagar/${ficha}` : "/");
    router.refresh();
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-quiet">
            {role === "vendedor" ? "Vendedor" : "Comprador"}
          </p>
          <h1 className="mt-2 font-headline text-[1.7rem] font-semibold tracking-tight sm:text-3xl">
            Verifica tu carnet
          </h1>
        </div>
        <span className="border border-line bg-paper px-3 py-1 text-[12px] text-muted">
          {source || "Contrastación del carnet"}
        </span>
      </div>

      <form
        action={onSubmit}
        className="mt-8 border border-line bg-card p-6 sm:p-8"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Número de carnet" name="documentNumber" inputMode="numeric" />
          <Field label="Complemento, si figura" name="complement" optional />
          <Field label="Fecha de nacimiento" name="birthDate" placeholder="15/03/1998" />
          <Field label="Nombres y apellidos" name="fullName" />
        </div>
        {error ? <p className="mt-5 text-sm text-danger">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="mt-6 w-full bg-forest px-6 py-3.5 text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Contrastando…" : "Contrastar"}
        </button>
        <p className="mt-4 text-center text-sm leading-6 text-muted">
          La otra persona solo verá que tu nombre coincide y que eres mayor de edad.
          El número del carnet no se publica.
        </p>
      </form>
    </Shell>
  );
}

function Field({
  label,
  name,
  placeholder,
  inputMode,
  optional = false,
}: {
  label: string;
  name: string;
  placeholder?: string;
  inputMode?: "numeric" | "text";
  optional?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <input
        required={!optional}
        name={name}
        placeholder={placeholder}
        inputMode={inputMode}
        className="mt-1.5 w-full border border-line bg-card px-3 py-3 text-[16px] outline-none focus:border-forest"
      />
    </label>
  );
}

export default function IdentityPage() {
  return (
    <Suspense>
      <IdentityForm />
    </Suspense>
  );
}
