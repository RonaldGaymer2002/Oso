// Mitad del lado Solana que el navegador puede importar sin arrastrar
// @solana/web3.js. La verificación en cadena vive en ./solana.ts, solo servidor.

/** USDC tiene seis decimales en Solana. */
export const USDC_DECIMALS = 6;

const USDC_FACTOR = 10 ** USDC_DECIMALS;

/**
 * Pasa un monto en USDC a unidades base, que es lo que pide `sendPayment`
 * y lo que devuelve la cadena en `uiTokenAmount.amount`. 50 USDC → 50000000n.
 */
export function usdcBaseUnits(amount: number): bigint {
  return BigInt(Math.round(amount * USDC_FACTOR));
}

/** Enlace a la transacción en el explorer de devnet. */
export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}
