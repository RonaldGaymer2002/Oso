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

/**
 * Si la publicación habla en dólares. En Bolivia los inmuebles y los autos se
 * anuncian casi siempre en $us, muchas veces con el tipo de cambio que pone el
 * propio vendedor ("$us 130000 t/c 7"), porque el oficial y el paralelo no
 * coinciden. Oso no convierte: una tasa fija en el código daría un precio que
 * ni el vendedor ni la compradora reconocen, y el precio de referencia es lo
 * que ancla la disputa. Solo sirve para decirle al vendedor por qué su enlace
 * no alcanzó, en vez de hacerle creer que Oso no pudo entrar a la página.
 *
 * Detecta la moneda, no el monto: un error acá cambia un mensaje, mientras que
 * un regex que extrae mal un número cambia la plata en juego.
 */
export function mentionsUsd(markdown: string): boolean {
  return /\$\s*us|us\s*\$|\busd\b|\$\.?\s*\d{3}/i.test(markdown);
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
