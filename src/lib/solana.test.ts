import { beforeEach, describe, expect, it, vi } from "vitest";

// El RPC se reemplaza por un doble: los tests no tocan la red. Lo que se prueba
// es cómo se leen los saldos de token, que es lo que decide si la seña se cobró.
const getParsedTransaction = vi.fn();

vi.mock("@solana/web3.js", () => ({
  Connection: class {
    getParsedTransaction = getParsedTransaction;
  },
}));

const { verifyUsdcPayment } = await import("./solana");
const { usdcBaseUnits } = await import("./usdc");

const MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const OTRO_MINT = "So11111111111111111111111111111111111111112";
const PAYER = "FLUKaShMGJz2E3yy2kqqvQL3Sk1dWEVGRCa8fVRy93QX";
const VAULT = "Cf9abfrZbkkcKthpkKqwmA8H3LiGtGZ2ZL8NsfQzYLQP";
// Forma real de una firma: base58, 88 caracteres.
const SIG = "2epFcGJcJaUpHgShn5bSPTAuuPEbGwxhdgz3QL9hYeoZbLTfsFarYaMeTJkWV8sJtfFycVg3coavGB9iCB21YZ1E";

type Saldo = { accountIndex: number; mint: string; owner: string; amount: string };

function saldo(accountIndex: number, owner: string, amount: string, mint = MINT): Saldo {
  return { accountIndex, mint, owner, amount };
}

function transaccion(options: {
  pre: Saldo[];
  post: Saldo[];
  err?: unknown;
}) {
  const mapear = (rows: Saldo[]) =>
    rows.map((row) => ({
      accountIndex: row.accountIndex,
      mint: row.mint,
      owner: row.owner,
      uiTokenAmount: { amount: row.amount, decimals: 6, uiAmount: null },
    }));
  return {
    meta: {
      err: options.err ?? null,
      preTokenBalances: mapear(options.pre),
      postTokenBalances: mapear(options.post),
    },
  };
}

function cobrar(amount = usdcBaseUnits(50)) {
  return verifyUsdcPayment({ signature: SIG, payer: PAYER, vault: VAULT, mint: MINT, amount });
}

beforeEach(() => {
  getParsedTransaction.mockReset();
});

describe("un pago que cuadra", () => {
  it("acepta la transferencia exacta de la seña", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "100000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "50000000"), saldo(2, VAULT, "50000000")],
      }),
    );
    expect(await cobrar()).toEqual({ ok: true });
  });

  it("acepta cuando la cuenta de la bóveda se creó en esta misma transacción", async () => {
    // Una cuenta de token nueva no aparece en los saldos previos: ahí el
    // saldo anterior es cero, no un error.
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "50000000")],
        post: [saldo(1, PAYER, "0"), saldo(2, VAULT, "50000000")],
      }),
    );
    expect(await cobrar()).toEqual({ ok: true });
  });

  it("suma las dos cuentas de token del mismo dueño", async () => {
    // Un dueño puede tener más de una cuenta para el mismo mint. Lo que importa
    // es el efecto neto, no cada cuenta por separado.
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "30000000"), saldo(3, PAYER, "20000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "0"), saldo(3, PAYER, "0"), saldo(2, VAULT, "50000000")],
      }),
    );
    expect(await cobrar()).toEqual({ ok: true });
  });

  it("ignora los saldos de otro mint en la misma transacción", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [
          saldo(1, PAYER, "50000000"),
          saldo(2, VAULT, "0"),
          saldo(4, PAYER, "999999999", OTRO_MINT),
        ],
        post: [
          saldo(1, PAYER, "0"),
          saldo(2, VAULT, "50000000"),
          saldo(4, PAYER, "0", OTRO_MINT),
        ],
      }),
    );
    expect(await cobrar()).toEqual({ ok: true });
  });

  it("acepta una seña con centavos", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "1500000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "0"), saldo(2, VAULT, "1500000")],
      }),
    );
    expect(await cobrar(usdcBaseUnits(1.5))).toEqual({ ok: true });
  });
});

describe("un pago que no cuadra", () => {
  it("rechaza una transacción que falló en la cadena", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "50000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "0"), saldo(2, VAULT, "50000000")],
        err: { InstructionError: [0, "Custom"] },
      }),
    );
    const result = await cobrar();
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toContain("falló");
  });

  it("rechaza cuando a la bóveda le llegó de menos", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "50000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "40000000"), saldo(2, VAULT, "10000000")],
      }),
    );
    const result = await cobrar();
    expect(result.ok === false && result.reason).toContain("monto no coincide");
  });

  it("rechaza cuando la bóveda no participó de la transacción", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "50000000"), saldo(2, "OtraWalletCualquiera", "0")],
        post: [saldo(1, PAYER, "0"), saldo(2, "OtraWalletCualquiera", "50000000")],
      }),
    );
    const result = await cobrar();
    expect(result.ok === false && result.reason).toContain("no llegó a la bóveda");
  });

  it("rechaza cuando el monto salió de otra wallet", async () => {
    // Alguien podría pasar una firma ajena que sí pagó a la bóveda.
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, "WalletDeUnTercero", "50000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, "WalletDeUnTercero", "0"), saldo(2, VAULT, "50000000")],
      }),
    );
    const result = await cobrar();
    expect(result.ok === false && result.reason).toContain("no salió de tu wallet");
  });

  it("rechaza cuando la bóveda recibió de dos lados y la wallet puso solo una parte", async () => {
    getParsedTransaction.mockResolvedValue(
      transaccion({
        pre: [saldo(1, PAYER, "50000000"), saldo(3, "Tercero", "50000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "30000000"), saldo(3, "Tercero", "20000000"), saldo(2, VAULT, "50000000")],
      }),
    );
    const result = await cobrar();
    expect(result.ok === false && result.reason).toContain("no coincide con la seña");
  });

  it("rechaza una transacción sin saldos de token", async () => {
    getParsedTransaction.mockResolvedValue(transaccion({ pre: [], post: [] }));
    const result = await cobrar();
    expect(result.ok === false && result.reason).toContain("no llegó a la bóveda");
  });
});

describe("la forma de la firma", () => {
  it("rechaza una firma mal formada sin preguntarle al RPC", async () => {
    const result = await verifyUsdcPayment({
      signature: "firma-inventada",
      payer: PAYER,
      vault: VAULT,
      mint: MINT,
      amount: usdcBaseUnits(50),
    });
    expect(result.ok === false && result.reason).toContain("no tiene forma de firma");
    expect(getParsedTransaction).not.toHaveBeenCalled();
  });

  it("rechaza una firma con caracteres que no son base58", async () => {
    const result = await verifyUsdcPayment({
      signature: SIG.slice(0, 80) + "0OIl0OIl",
      payer: PAYER,
      vault: VAULT,
      mint: MINT,
      amount: usdcBaseUnits(50),
    });
    expect(result.ok === false && result.reason).toContain("no tiene forma de firma");
    expect(getParsedTransaction).not.toHaveBeenCalled();
  });
});

describe("los reintentos mientras la cadena todavía no la tiene", () => {
  it("vuelve a preguntar y acepta cuando aparece en el segundo intento", async () => {
    vi.useFakeTimers();
    getParsedTransaction.mockResolvedValueOnce(null).mockResolvedValueOnce(
      transaccion({
        pre: [saldo(1, PAYER, "50000000"), saldo(2, VAULT, "0")],
        post: [saldo(1, PAYER, "0"), saldo(2, VAULT, "50000000")],
      }),
    );
    const pending = cobrar();
    await vi.runAllTimersAsync();
    expect(await pending).toEqual({ ok: true });
    expect(getParsedTransaction).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("se rinde cuando nunca aparece, y no reintenta para siempre", async () => {
    vi.useFakeTimers();
    getParsedTransaction.mockResolvedValue(null);
    const pending = cobrar();
    await vi.runAllTimersAsync();
    const result = await pending;
    expect(result.ok === false && result.reason).toContain("No encontramos el pago en Solana");
    // 30 s de plazo preguntando cada 2 s: unos 15 intentos, nunca uno solo.
    expect(getParsedTransaction.mock.calls.length).toBeGreaterThan(5);
    expect(getParsedTransaction.mock.calls.length).toBeLessThan(25);
    vi.useRealTimers();
  });

  it("sigue reintentando si el RPC tira error y despues responde", async () => {
    vi.useFakeTimers();
    getParsedTransaction
      .mockRejectedValueOnce(new Error("503 desde el RPC"))
      .mockResolvedValueOnce(
        transaccion({
          pre: [saldo(1, PAYER, "50000000"), saldo(2, VAULT, "0")],
          post: [saldo(1, PAYER, "0"), saldo(2, VAULT, "50000000")],
        }),
      );
    const pending = cobrar();
    await vi.runAllTimersAsync();
    expect(await pending).toEqual({ ok: true });
    vi.useRealTimers();
  });
});
