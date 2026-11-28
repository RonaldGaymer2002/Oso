import type { Ficha, Person, Store } from "./types";

export type ReservaStatus = 401 | 404 | 409;

export type ReservaCheck =
  | { ok: true; ficha: Ficha; buyer: Person }
  | { ok: false; reason: string; status: ReservaStatus };

/**
 * Reglas para que una compradora pueda reservar una ficha. Las usan el GET de
 * validación, que corre antes de cobrar, y el POST, que las vuelve a correr
 * dentro de la transacción porque entre una y otra pasa la espera de la cadena.
 */
export function checkReserva(store: Store, id: string, buyer: Person | null): ReservaCheck {
  if (!buyer?.verified || buyer.role !== "comprador") {
    return {
      ok: false,
      reason: "El comprador tiene que verificar su carnet antes de pagar.",
      status: 401,
    };
  }
  const ficha = store.fichas.find((item) => item.id === id);
  if (!ficha) return { ok: false, reason: "No está ese expediente.", status: 404 };
  if (ficha.sellerId === buyer.id || ficha.sellerName === buyer.fullName) {
    return { ok: false, reason: "El vendedor no puede reservar su propia ficha.", status: 409 };
  }
  const seller = store.people.find((person) => person.id === ficha.sellerId);
  if (seller && seller.documentNumber === buyer.documentNumber) {
    return { ok: false, reason: "El mismo carnet no puede ser las dos partes.", status: 409 };
  }
  if (ficha.status !== "publicada") {
    return { ok: false, reason: "Esta ficha ya no está libre.", status: 409 };
  }
  return { ok: true, ficha, buyer };
}

/** Una firma de Solana paga una sola seña: nadie la reusa en otra ficha. */
export function signatureTaken(store: Store, signature: string, id: string): boolean {
  // Una firma vacía no es una firma usada. La ruta ya responde 400 antes de
  // llegar acá, pero sin esta guarda cualquier ficha sin pagar daría positivo.
  if (!signature) return false;
  return store.fichas.some((ficha) => ficha.paymentTx === signature && ficha.id !== id);
}
