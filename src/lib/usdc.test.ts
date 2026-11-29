import { describe, expect, it } from "vitest";
import { explorerTx, usdcBaseUnits } from "./usdc";

// BigInt(50000000) y no 50000000n: el tsconfig compila a ES2017 y ahí los
// literales BigInt no existen, igual que en solana.ts.

describe("usdcBaseUnits", () => {
  it("pasa una seña entera a unidades base", () => {
    expect(usdcBaseUnits(50)).toBe(BigInt(50000000));
    expect(usdcBaseUnits(1)).toBe(BigInt(1000000));
  });

  it("maneja los centavos", () => {
    expect(usdcBaseUnits(1.5)).toBe(BigInt(1500000));
    expect(usdcBaseUnits(0.5)).toBe(BigInt(500000));
  });

  it("no arrastra los artefactos del punto flotante", () => {
    // 0.07 * 1_000_000 da 70000.00000000001 en coma flotante. Sin el redondeo,
    // BigInt() reventaría y la comparación exacta contra la cadena fallaría.
    expect(usdcBaseUnits(0.07)).toBe(BigInt(70000));
    expect(usdcBaseUnits(0.1)).toBe(BigInt(100000));
    expect(usdcBaseUnits(2.29)).toBe(BigInt(2290000));
  });

  it("acepta cero", () => {
    expect(usdcBaseUnits(0)).toBe(BigInt(0));
  });

  it("aguanta un monto grande sin perder precisión", () => {
    expect(usdcBaseUnits(1000000)).toBe(BigInt(1000000000000));
  });

  it("devuelve el string que espera sendPayment", () => {
    expect(usdcBaseUnits(50).toString()).toBe("50000000");
  });
});

describe("explorerTx", () => {
  it("arma el enlace de devnet", () => {
    expect(explorerTx("abc123")).toBe("https://explorer.solana.com/tx/abc123?cluster=devnet");
  });

  it("siempre apunta a devnet, no a mainnet", () => {
    expect(explorerTx("abc123")).toContain("cluster=devnet");
  });
});
