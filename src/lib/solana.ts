import { Connection, type TokenBalance } from "@solana/web3.js";

// Solo servidor: importa @solana/web3.js. Lo que el navegador necesita está en ./usdc.ts.

const RPC_URL = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

/** Cuánto esperamos a que la firma aparezca en la cadena, y cada cuánto preguntamos. */
const DEADLINE_MS = 30_000;
const RETRY_MS = 2_000;

/** Base58 sin cero, O, I ni l. Una firma son 64 bytes, unos 86 u 88 caracteres. */
const SIGNATURE_SHAPE = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/;

// BigInt(0) y no 0n: el tsconfig del proyecto compila a ES2017 y ahí los
// literales BigInt no existen todavia.
const ZERO = BigInt(0);

export type PaymentCheck = { ok: true } | { ok: false; reason: string };

type VerifyParams = {
  /** Firma que devolvió Pollar. */
  signature: string;
  /** Wallet de Solana que pagó, de donde tiene que salir el monto. */
  payer: string;
  /** Dirección de la bóveda, a donde tiene que llegar. */
  vault: string;
  /** Mint de USDC en devnet. */
  mint: string;
  /** Monto exacto en unidades base, calculado con usdcBaseUnits. */
  amount: bigint;
};

/**
 * Confirma en la cadena que esa firma movió exactamente la seña en USDC desde
 * la wallet de la compradora hacia la bóveda. Reintenta mientras la
 * transacción todavía no aparece, porque Pollar devuelve antes de que el RPC
 * la tenga confirmada.
 */
export async function verifyUsdcPayment(params: VerifyParams): Promise<PaymentCheck> {
  if (!SIGNATURE_SHAPE.test(params.signature)) {
    return { ok: false, reason: "Esa firma no tiene forma de firma de Solana." };
  }

  const connection = new Connection(RPC_URL, "confirmed");
  const deadline = Date.now() + DEADLINE_MS;
  let lastError: unknown = null;

  for (;;) {
    try {
      const parsed = await connection.getParsedTransaction(params.signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (parsed?.meta) return inspect(parsed.meta, params);
      lastError = null;
    } catch (error) {
      // Un RPC caído o una firma mal formada llegan por acá. Reintentamos:
      // si al final nunca aparece, el motivo es el mismo que no encontrarla.
      lastError = error;
    }
    if (Date.now() + RETRY_MS >= deadline) break;
    await wait(RETRY_MS);
  }

  if (lastError) console.error("Solana: no pudimos leer la transacción", lastError);
  return {
    ok: false,
    reason: "No encontramos el pago en Solana. Revisa la firma o espera unos segundos.",
  };
}

type Meta = {
  err: unknown;
  preTokenBalances?: TokenBalance[] | null;
  postTokenBalances?: TokenBalance[] | null;
};

function inspect(meta: Meta, params: VerifyParams): PaymentCheck {
  if (meta.err !== null) {
    return { ok: false, reason: "Esa transacción falló en Solana." };
  }

  const deltas = tokenDeltas(
    meta.preTokenBalances ?? [],
    meta.postTokenBalances ?? [],
    params.mint,
  );

  const toVault = deltas.get(params.vault);
  if (toVault === undefined) {
    return { ok: false, reason: "Ese pago no llegó a la bóveda de Oso." };
  }
  if (toVault !== params.amount) {
    return { ok: false, reason: "El monto no coincide con la seña de esta ficha." };
  }

  const fromPayer = deltas.get(params.payer);
  if (fromPayer === undefined) {
    return { ok: false, reason: "Ese pago no salió de tu wallet de Solana." };
  }
  if (fromPayer !== -params.amount) {
    return { ok: false, reason: "El monto que salió de tu wallet no coincide con la seña." };
  }

  return { ok: true };
}

/**
 * Cuánto cambió el saldo de ese mint por dueño. Agrupa por cuenta de token
 * antes de sumar por dueño, porque un dueño puede tener más de una, y una
 * cuenta recién creada en esta misma transacción no aparece en los saldos
 * previos: ahí el saldo anterior es cero.
 */
function tokenDeltas(
  pre: TokenBalance[],
  post: TokenBalance[],
  mint: string,
): Map<string, bigint> {
  const accounts = new Map<number, { owner: string; pre: bigint; post: bigint }>();

  for (const row of pre) {
    if (row.mint !== mint || !row.owner) continue;
    accounts.set(row.accountIndex, {
      owner: row.owner,
      pre: BigInt(row.uiTokenAmount.amount),
      post: ZERO,
    });
  }
  for (const row of post) {
    if (row.mint !== mint || !row.owner) continue;
    const amount = BigInt(row.uiTokenAmount.amount);
    const found = accounts.get(row.accountIndex);
    if (found) found.post = amount;
    else accounts.set(row.accountIndex, { owner: row.owner, pre: ZERO, post: amount });
  }

  const deltas = new Map<string, bigint>();
  for (const account of accounts.values()) {
    const previous = deltas.get(account.owner) ?? ZERO;
    deltas.set(account.owner, previous + account.post - account.pre);
  }
  return deltas;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
