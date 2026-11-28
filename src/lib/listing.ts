// Lo que Oso saca del markdown que devuelve Firecrawl. Sin dependencias, para
// poder probarlo sin red: la publicación por enlace depende entera de estas dos
// expresiones y un error acá no lo ve ni el lint ni el build.

/** El título sale del primer encabezado de nivel uno. */
export function readTitle(markdown: string): string | undefined {
  return markdown.match(/^#\s+(.+)$/m)?.[1]?.trim();
}

/**
 * El precio en bolivianos. Bolivia escribe la moneda adelante, y así vienen las
 * páginas: "Bs359,90", "Bs23.499,00", "Bs. 1.200". El punto separa los miles y
 * la coma los centavos, que se descartan. Se acepta también "1200 Bs", que
 * aparece en los anuncios escritos a mano.
 *
 * Pide al menos tres dígitos, así que un "Bs. 0.00" de relleno no cuenta.
 */
export function readPriceBs(markdown: string): number | undefined {
  const groups = /\bbs\.?\s*(\d{1,3}(?:\.\d{3})+|\d{3,7})(?:,\d{2})?|(\d{1,3}(?:\.\d{3})+|\d{3,7})(?:,\d{2})?\s*bs\b/i;
  const found = markdown.match(groups);
  const digits = found?.[1] ?? found?.[2];
  if (!digits) return undefined;
  const value = Number(digits.replace(/\./g, ""));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** La seña por defecto, cuando el vendedor no eligió una. */
export const DEFAULT_DEPOSIT_USDC = 50;

/**
 * La seña que eligió el vendedor gana sobre el valor por defecto. Firecrawl no
 * lee la seña de la página, porque no está ahí: no hay dato extraído que deba
 * pisar lo que el vendedor escribió, a diferencia del título o el precio.
 *
 * Importa para probar en devnet: el faucet de Circle da 10 USDC por pedido, y
 * con la seña fija en 50 no se podía publicar por enlace una ficha barata.
 */
export function chooseDepositUsdc(chosen: number): number {
  return Number.isFinite(chosen) && chosen > 0 ? chosen : DEFAULT_DEPOSIT_USDC;
}
