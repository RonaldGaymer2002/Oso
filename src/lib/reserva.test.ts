import { describe, expect, it } from "vitest";
import { checkReserva, signatureTaken } from "./reserva";
import type { DealStatus, Ficha, Person, Store } from "./types";

function persona(over: Partial<Person> = {}): Person {
  return {
    id: "ana",
    role: "comprador",
    fullName: "Ana Flores",
    documentNumber: "3344556",
    complement: "",
    birthDate: "19/09/1992",
    verified: true,
    source: "padrón",
    verifiedAt: "2026-11-28T00:00:00.000Z",
    ...over,
  };
}

function ficha(over: Partial<Ficha> = {}): Ficha {
  return {
    id: "ficha-1",
    code: "EXP-2026-001",
    title: "Bicicleta de montaña",
    detail: "Rodado 29",
    priceBs: 2800,
    depositUsdc: 50,
    origin: "directo",
    url: "",
    imageUrl: "",
    sellerId: "carlos",
    sellerName: "Carlos Mendoza",
    buyerId: "",
    buyerName: "",
    buyerWallet: "",
    paymentTx: "",
    status: "publicada",
    createdAt: "2026-11-28T00:00:00.000Z",
    ...over,
  };
}

const carlos = persona({
  id: "carlos",
  role: "vendedor",
  fullName: "Carlos Mendoza",
  documentNumber: "4829156",
  birthDate: "08/07/1986",
});

function store(over: Partial<Store> = {}): Store {
  return { people: [carlos, persona()], fichas: [ficha()], ...over };
}

describe("checkReserva, quien puede reservar", () => {
  it("deja pasar a la compradora verificada sobre una ficha libre", () => {
    const result = checkReserva(store(), "ficha-1", persona());
    expect(result.ok).toBe(true);
    expect(result.ok === true && result.ficha.id).toBe("ficha-1");
    expect(result.ok === true && result.buyer.fullName).toBe("Ana Flores");
  });

  it("devuelve el comprador, para que la ruta no tenga que afirmar que no es null", () => {
    const result = checkReserva(store(), "ficha-1", persona());
    expect(result.ok === true && result.buyer.id).toBe("ana");
  });

  it("rechaza con 401 cuando no hay sesión", () => {
    const result = checkReserva(store(), "ficha-1", null);
    expect(result.ok === false && result.status).toBe(401);
  });

  it("rechaza con 401 a quien no verificó el carnet", () => {
    const result = checkReserva(store(), "ficha-1", persona({ verified: false }));
    expect(result.ok === false && result.status).toBe(401);
  });

  it("rechaza con 401 a un vendedor, aunque esté verificado", () => {
    const result = checkReserva(store(), "ficha-1", carlos);
    expect(result.ok === false && result.status).toBe(401);
  });
});

describe("checkReserva, la ficha", () => {
  it("rechaza con 404 una ficha que no existe", () => {
    const result = checkReserva(store(), "no-existe", persona());
    expect(result.ok === false && result.status).toBe(404);
    expect(result.ok === false && result.reason).toContain("No está ese expediente");
  });

  const tomadas: DealStatus[] = ["reservada", "cumplida", "devuelta"];
  for (const status of tomadas) {
    it(`rechaza con 409 una ficha en estado ${status}`, () => {
      const result = checkReserva(
        store({ fichas: [ficha({ status })] }),
        "ficha-1",
        persona(),
      );
      expect(result.ok === false && result.status).toBe(409);
      expect(result.ok === false && result.reason).toContain("ya no está libre");
    });
  }
});

describe("checkReserva, nadie reserva su propia ficha", () => {
  it("rechaza con 409 cuando el id coincide con el del vendedor", () => {
    const result = checkReserva(
      store({ fichas: [ficha({ sellerId: "ana", sellerName: "Otro Nombre" })] }),
      "ficha-1",
      persona(),
    );
    expect(result.ok === false && result.status).toBe(409);
    expect(result.ok === false && result.reason).toContain("su propia ficha");
  });

  it("rechaza con 409 cuando coincide el nombre, con otro id", () => {
    const result = checkReserva(
      store({ fichas: [ficha({ sellerId: "otro-id", sellerName: "Ana Flores" })] }),
      "ficha-1",
      persona(),
    );
    expect(result.ok === false && result.status).toBe(409);
    expect(result.ok === false && result.reason).toContain("su propia ficha");
  });

  it("rechaza con 409 cuando el carnet del vendedor es el mismo, con otro id y otro nombre", () => {
    // El mismo documento verificado en los dos roles es el autotrato que
    // importa: cambiar de nombre no alcanza para pasar.
    const mismoCarnet = persona({ id: "vendedor-gemelo", role: "vendedor", fullName: "A F" });
    const result = checkReserva(
      {
        people: [mismoCarnet],
        fichas: [ficha({ sellerId: "vendedor-gemelo", sellerName: "A F" })],
      },
      "ficha-1",
      persona(),
    );
    expect(result.ok === false && result.status).toBe(409);
    expect(result.ok === false && result.reason).toContain("mismo carnet");
  });

  it("deja pasar cuando el vendedor es otra persona de verdad", () => {
    const result = checkReserva(store(), "ficha-1", persona());
    expect(result.ok).toBe(true);
  });
});

describe("signatureTaken", () => {
  const firma = "2epFcGJcJaUpHgShn5bSPTAuuPEbGwxhdgz3QL9hYeoZbLTfsFarYaMeTJkWV8sJtfFycVg3coavGB9iCB21YZ1E";

  it("avisa cuando esa firma ya pagó otra ficha", () => {
    const current = store({
      fichas: [ficha(), ficha({ id: "ficha-2", paymentTx: firma, status: "reservada" })],
    });
    expect(signatureTaken(current, firma, "ficha-1")).toBe(true);
  });

  it("no se queja de la firma que ya tiene la misma ficha", () => {
    const current = store({ fichas: [ficha({ paymentTx: firma })] });
    expect(signatureTaken(current, firma, "ficha-1")).toBe(false);
  });

  it("no encuentra una firma que nadie usó", () => {
    expect(signatureTaken(store(), firma, "ficha-1")).toBe(false);
  });

  it("una firma vacía no cuenta como usada, aunque haya fichas sin pagar", () => {
    // Sin la guarda, cualquier ficha con paymentTx "" daría positivo y el
    // cobro legítimo de otra ficha se rechazaría con 409.
    const current = store({ fichas: [ficha(), ficha({ id: "ficha-2" })] });
    expect(signatureTaken(current, "", "ficha-1")).toBe(false);
  });
});
