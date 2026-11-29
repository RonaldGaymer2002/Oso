import { describe, expect, it } from "vitest";
import {
  chooseDepositUsdc,
  DEFAULT_DEPOSIT_USDC,
  mentionsUsd,
  readPriceBs,
  readTitle,
} from "./listing";

describe("readTitle", () => {
  it("toma el primer encabezado de nivel uno", () => {
    expect(readTitle("# Maquina de Panini\n\nalgo mas")).toBe("Maquina de Panini");
  });

  it("recorta los espacios", () => {
    expect(readTitle("#   Bicicleta de montaña   ")).toBe("Bicicleta de montaña");
  });

  it("ignora los encabezados de nivel dos", () => {
    expect(readTitle("## Recent posts\n\nnada")).toBeUndefined();
  });

  it("devuelve undefined cuando no hay encabezado", () => {
    expect(readTitle("solo texto suelto")).toBeUndefined();
  });
});

describe("readPriceBs, formato boliviano con la moneda adelante", () => {
  // Así vienen las páginas reales: multicenter.com escribe Bs359,90.
  it("lee Bs359,90 y descarta los centavos", () => {
    expect(readPriceBs("Precio Bs359,90 hoy")).toBe(359);
  });

  it("lee Bs23.499,00 tratando el punto como separador de miles", () => {
    expect(readPriceBs("Televisor Bs23.499,00")).toBe(23499);
  });

  it("lee Bs. 1.200 con punto y espacio despues de la moneda", () => {
    expect(readPriceBs("Sale en Bs. 1.200 negociable")).toBe(1200);
  });

  it("lee Bs 850 sin separadores", () => {
    expect(readPriceBs("Bs 850")).toBe(850);
  });
});

describe("readPriceBs, el otro orden y los casos que no cuentan", () => {
  it("acepta 1200 Bs, como lo escriben a mano en los anuncios", () => {
    expect(readPriceBs("Vendo en 1200 Bs")).toBe(1200);
  });

  it("acepta 2.500 bs en minusculas", () => {
    expect(readPriceBs("precio 2.500 bs")).toBe(2500);
  });

  it("ignora el Bs. 0.00 de relleno que traen las paginas", () => {
    expect(readPriceBs("Carrito: Bs. 0.00")).toBeUndefined();
  });

  it("no confunde abs ni lbs con la moneda", () => {
    expect(readPriceBs("Rueda con abs 500 y 300 lbs de carga")).toBeUndefined();
  });

  it("devuelve undefined cuando no hay ningun precio", () => {
    expect(readPriceBs("# Reel by Instagram\n\nsin precio en el texto")).toBeUndefined();
  });

  it("devuelve undefined con el markdown vacio", () => {
    expect(readPriceBs("")).toBeUndefined();
  });
});

describe("readPriceBs sobre un fragmento real de multicenter.com", () => {
  // Recortado de la respuesta de Firecrawl del 28/11/2026.
  const real = [
    "# Maquina de Panini",
    "",
    "Carrito Bs. 0.00",
    "",
    "Bs359,90",
    "",
    "**12 cuotas de Bs 30,00**",
  ].join("\n");

  it("saca titulo y precio como los guardo la app", () => {
    expect(readTitle(real)).toBe("Maquina de Panini");
    expect(readPriceBs(real)).toBe(359);
  });
});

describe("mentionsUsd, para explicarle al vendedor por que no hay precio en Bs", () => {
  // Fragmento real de loscachis.com: el vendedor escribe su propio tipo de
  // cambio, porque el oficial y el paralelo no coinciden.
  it("reconoce $us 130000 t/c 7, como lo escriben los inmuebles", () => {
    expect(mentionsUsd("precio: $us 130000 t/c 7")).toBe(true);
  });

  it("reconoce US$ delante y detras del monto", () => {
    expect(mentionsUsd("Vendo en US$ 4.500")).toBe(true);
    expect(mentionsUsd("Vendo en 4500 US$")).toBe(true);
  });

  it("reconoce USD escrito con letras", () => {
    expect(mentionsUsd("Precio USD 1.200 negociable")).toBe(true);
  });

  it("reconoce el signo solo cuando lo sigue un monto", () => {
    expect(mentionsUsd("Sale $ 130.000")).toBe(true);
  });

  it("no se activa en una publicacion en bolivianos", () => {
    expect(mentionsUsd("Televisor Bs23.499,00 en Santa Cruz")).toBe(false);
  });

  it("no se activa con el markdown vacio ni sin moneda", () => {
    expect(mentionsUsd("")).toBe(false);
    expect(mentionsUsd("Radiador para Renault Oroch, poco uso")).toBe(false);
  });
});

describe("chooseDepositUsdc", () => {
  it("respeta la seña que eligió el vendedor", () => {
    expect(chooseDepositUsdc(2)).toBe(2);
    expect(chooseDepositUsdc(120)).toBe(120);
  });

  it("acepta una seña con centavos, que es la que cabe en el faucet", () => {
    expect(chooseDepositUsdc(1.5)).toBe(1.5);
  });

  it("cae en 50 cuando el formulario no mandó seña", () => {
    // Number(undefined) da NaN, que es como llega del body sin el campo.
    expect(chooseDepositUsdc(Number(undefined))).toBe(DEFAULT_DEPOSIT_USDC);
    expect(chooseDepositUsdc(NaN)).toBe(50);
  });

  it("no acepta cero ni negativos: serian una ficha sin seña", () => {
    expect(chooseDepositUsdc(0)).toBe(50);
    expect(chooseDepositUsdc(-10)).toBe(50);
  });

  it("no acepta Infinity", () => {
    expect(chooseDepositUsdc(Infinity)).toBe(50);
  });
});
