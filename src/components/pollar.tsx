"use client";

import { PollarProvider } from "@pollar/react";
import "@pollar/react/styles.css";

const apiKey = process.env.NEXT_PUBLIC_POLLAR_API_KEY ?? "";

/**
 * Si no hay clave, el sitio sigue abriendo sin el provider y solo la página
 * de pago avisa. Es una constante de módulo, no estado: usePollar lanza un
 * error cuando no encuentra el provider, así que quien lo llame tiene que ser
 * un componente aparte, y la bifurcación no puede cambiar entre renders.
 */
export const pollarReady = apiKey.length > 0;

export function PollarGate({ children }: { children: React.ReactNode }) {
  if (!pollarReady) return <>{children}</>;
  return <PollarProvider client={{ apiKey }}>{children}</PollarProvider>;
}
