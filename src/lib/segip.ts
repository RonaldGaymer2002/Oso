import type { Role } from "./types";

export type ContrastInput = {
  documentNumber: string;
  complement: string;
  birthDate: string;
  fullName: string;
  role: Role;
};

export type ContrastResult =
  | {
      ok: true;
      fullName: string;
      source: "segip" | "padrón";
      adult: true;
    }
  | { ok: false; reason: string };

type RegistryRow = {
  documentNumber: string;
  complement: string;
  birthDate: string;
  fullName: string;
};

const registry: RegistryRow[] = [
  {
    documentNumber: "1234567",
    complement: "1A",
    birthDate: "15/03/1998",
    fullName: "María Quispe",
  },
  {
    documentNumber: "4829156",
    complement: "",
    birthDate: "08/07/1986",
    fullName: "Carlos Mendoza",
  },
  {
    documentNumber: "9012345",
    complement: "",
    birthDate: "22/01/2001",
    fullName: "Lucía Rojas",
  },
  {
    documentNumber: "7654321",
    complement: "2B",
    birthDate: "02/11/1995",
    fullName: "Juan Pérez",
  },
  {
    documentNumber: "3344556",
    complement: "",
    birthDate: "19/09/1992",
    fullName: "Ana Flores",
  },
  {
    documentNumber: "5566778",
    complement: "",
    birthDate: "03/12/1988",
    fullName: "Pedro Gutiérrez",
  },
];

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function digits(value: string) {
  return value.replace(/\D/g, "");
}

function parseDate(value: string) {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function toIsoDate(value: string) {
  const date = parseDate(value);
  if (!date) return null;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function adult(value: string) {
  const date = parseDate(value);
  if (!date) return false;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const month = today.getMonth() - date.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < date.getDate())) age -= 1;
  return age >= 18;
}

function clean(input: ContrastInput) {
  return {
    documentNumber: digits(input.documentNumber),
    complement: input.complement.trim().toUpperCase(),
    birthDate: input.birthDate.trim(),
    fullName: input.fullName.trim().replace(/\s+/g, " "),
    role: input.role,
  };
}

function localContrast(input: ReturnType<typeof clean>): ContrastResult {
  if (input.documentNumber.length < 6 || input.documentNumber.length > 10) {
    return { ok: false, reason: "El número de carnet no tiene un largo válido." };
  }
  if (!parseDate(input.birthDate)) {
    return { ok: false, reason: "La fecha va en día/mes/año." };
  }
  if (!adult(input.birthDate)) {
    return { ok: false, reason: "Tiene que ser mayor de edad." };
  }
  const row = registry.find(
    (item) =>
      item.documentNumber === input.documentNumber &&
      item.complement === input.complement &&
      item.birthDate === input.birthDate &&
      fold(item.fullName) === fold(input.fullName),
  );
  if (!row) {
    return {
      ok: false,
      reason: "Esos datos no coinciden. Revisa número, complemento, fecha y nombre.",
    };
  }
  return { ok: true, fullName: row.fullName, source: "padrón", adult: true };
}

async function diditContrast(input: ReturnType<typeof clean>): Promise<ContrastResult> {
  const iso = toIsoDate(input.birthDate);
  if (!iso) return { ok: false, reason: "La fecha va en día/mes/año." };
  const [firstName, ...rest] = input.fullName.split(" ");
  const body = new FormData();
  body.set("issuing_state", "BOL");
  body.set("services", "bol_cedula");
  body.set("document_number", `${input.documentNumber}${input.complement}`);
  body.set("date_of_birth", iso);
  if (firstName) body.set("first_name", firstName);
  if (rest.length) body.set("last_name", rest.join(" "));

  const response = await fetch("https://verification.didit.me/v3/database-validation/", {
    method: "POST",
    headers: { "x-api-key": process.env.DIDIT_API_KEY ?? "" },
    body,
  });
  if (!response.ok) {
    return { ok: false, reason: "El registro no confirmó ese carnet." };
  }
  const payload = (await response.json()) as {
    status?: string;
    match_type?: string;
    validations?: Array<{ source_data?: { full_name?: string } }>;
  };
  const approved =
    payload.status === "Approved" || payload.match_type === "full_match";
  if (!approved) return { ok: false, reason: "El registro no confirmó ese carnet." };
  if (!adult(input.birthDate)) {
    return { ok: false, reason: "Tiene que ser mayor de edad." };
  }
  const official = payload.validations?.[0]?.source_data?.full_name;
  return {
    ok: true,
    fullName: official || input.fullName,
    source: "segip",
    adult: true,
  };
}

async function verifikContrast(input: ReturnType<typeof clean>): Promise<ContrastResult> {
  const url = new URL("https://api.verifik.co/v2/bo/cedula");
  url.searchParams.set("documentType", "CI");
  url.searchParams.set("documentNumber", input.documentNumber);
  url.searchParams.set("dateOfBirth", input.birthDate);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.VERIFIK_API_KEY}` },
  });
  if (!response.ok) {
    return { ok: false, reason: "El registro no confirmó ese carnet." };
  }
  const payload = (await response.json()) as { data?: { fullName?: string } };
  const official = payload.data?.fullName?.trim();
  if (!official) return { ok: false, reason: "El registro no devolvió un nombre." };
  if (input.fullName && fold(official) !== fold(input.fullName)) {
    return { ok: false, reason: "El nombre no coincide con el carnet." };
  }
  if (!adult(input.birthDate)) {
    return { ok: false, reason: "Tiene que ser mayor de edad." };
  }
  return { ok: true, fullName: official, source: "segip", adult: true };
}

export async function contrast(raw: ContrastInput): Promise<ContrastResult> {
  const input = clean(raw);
  if (!input.fullName) return { ok: false, reason: "Falta el nombre." };
  if (process.env.DIDIT_API_KEY) return diditContrast(input);
  if (process.env.VERIFIK_API_KEY) return verifikContrast(input);
  return localContrast(input);
}
