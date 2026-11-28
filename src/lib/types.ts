export type Role = "vendedor" | "comprador";

export type DealStatus = "publicada" | "reservada" | "cumplida" | "devuelta";

export type Person = {
  id: string;
  role: Role;
  fullName: string;
  documentNumber: string;
  complement: string;
  birthDate: string;
  verified: boolean;
  source: "segip" | "padrón";
  verifiedAt: string;
};

export type Ficha = {
  id: string;
  code: string;
  title: string;
  detail: string;
  priceBs: number;
  depositUsdc: number;
  origin: "enlace" | "directo";
  url: string;
  imageUrl: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerWallet: string;
  paymentTx: string;
  status: DealStatus;
  createdAt: string;
};

export type SessionPerson = {
  id: string;
  role: Role;
  fullName: string;
  verified: boolean;
  source: Person["source"];
  documentTail: string;
};

export type Store = {
  people: Person[];
  fichas: Ficha[];
};
