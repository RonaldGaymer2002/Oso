import { describe, expect, it } from "vitest";
import { readPriceBs, readTitle } from "./listing";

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
