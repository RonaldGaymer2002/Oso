import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import type { Ficha, Person, Store } from "./types";

const file = process.env.VERCEL
  ? path.join("/tmp", "oso.db")
  : path.join(process.cwd(), "data", "oso.db");

let database: DatabaseSync | null = null;
let chain: Promise<unknown> = Promise.resolve();

function db() {
  if (database) return database;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  database = new DatabaseSync(file);
  database.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      fullName TEXT NOT NULL,
      documentNumber TEXT NOT NULL,
      complement TEXT NOT NULL,
      birthDate TEXT NOT NULL,
      verified INTEGER NOT NULL,
      source TEXT NOT NULL,
      verifiedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS fichas (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      priceBs INTEGER NOT NULL,
      depositUsdc INTEGER NOT NULL,
      origin TEXT NOT NULL,
      url TEXT NOT NULL,
      imageUrl TEXT NOT NULL,
      sellerId TEXT NOT NULL,
      sellerName TEXT NOT NULL,
      buyerId TEXT NOT NULL,
      buyerName TEXT NOT NULL,
      buyerWallet TEXT NOT NULL DEFAULT '',
      paymentTx TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);
  migrate(database);
  const count = database.prepare("SELECT COUNT(*) AS total FROM fichas").all()[0];
  if (Number(count?.total ?? 0) === 0) importJson(database);
  return database;
}

// Las bases creadas antes del pago en Solana no traen las dos columnas nuevas.
function migrate(connection: DatabaseSync) {
  const columns = connection
    .prepare("PRAGMA table_info(fichas)")
    .all()
    .map((row) => String(row.name));
  for (const column of ["buyerWallet", "paymentTx"]) {
    if (columns.includes(column)) continue;
    connection.exec(`ALTER TABLE fichas ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
  }
}

// Un store.json anterior al pago en Solana no tiene wallet ni firma.
type LegacyFicha = Omit<Ficha, "buyerWallet" | "paymentTx"> &
  Partial<Pick<Ficha, "buyerWallet" | "paymentTx">>;

function importJson(connection: DatabaseSync) {
  const legacy = path.join(process.cwd(), "data", "store.json");
  if (!fs.existsSync(legacy)) return;
  const parsed = JSON.parse(fs.readFileSync(legacy, "utf8")) as {
    people: Person[];
    fichas: LegacyFicha[];
  };
  writeInto(connection, {
    people: parsed.people ?? [],
    fichas: (parsed.fichas ?? []).map((ficha) => ({
      ...ficha,
      buyerWallet: ficha.buyerWallet ?? "",
      paymentTx: ficha.paymentTx ?? "",
    })),
  });
}

function read(): Store {
  const people = db()
    .prepare("SELECT * FROM people")
    .all()
    .map(
      (row): Person => ({
        id: String(row.id),
        role: row.role as Person["role"],
        fullName: String(row.fullName),
        documentNumber: String(row.documentNumber),
        complement: String(row.complement),
        birthDate: String(row.birthDate),
        verified: Boolean(row.verified),
        source: row.source as Person["source"],
        verifiedAt: String(row.verifiedAt),
      }),
    );
  const fichas = db()
    .prepare("SELECT * FROM fichas ORDER BY createdAt DESC")
    .all()
    .map(
      (row): Ficha => ({
        id: String(row.id),
        code: String(row.code),
        title: String(row.title),
        detail: String(row.detail),
        priceBs: Number(row.priceBs),
        depositUsdc: Number(row.depositUsdc),
        origin: row.origin as Ficha["origin"],
        url: String(row.url),
        imageUrl: String(row.imageUrl),
        sellerId: String(row.sellerId),
        sellerName: String(row.sellerName),
        buyerId: String(row.buyerId),
        buyerName: String(row.buyerName),
        buyerWallet: String(row.buyerWallet ?? ""),
        paymentTx: String(row.paymentTx ?? ""),
        status: row.status as Ficha["status"],
        createdAt: String(row.createdAt),
      }),
    );
  return { people, fichas };
}

function write(store: Store) {
  writeInto(db(), store);
}

function writeInto(connection: DatabaseSync, store: Store) {
  const insertPerson = connection.prepare(
    `INSERT INTO people
      (id, role, fullName, documentNumber, complement, birthDate, verified, source, verifiedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertFicha = connection.prepare(
    `INSERT INTO fichas
      (id, code, title, detail, priceBs, depositUsdc, origin, url, imageUrl, sellerId, sellerName, buyerId, buyerName, buyerWallet, paymentTx, status, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  connection.exec("BEGIN");
  try {
    connection.exec("DELETE FROM people");
    connection.exec("DELETE FROM fichas");
    for (const person of store.people) {
      insertPerson.run(
        person.id,
        person.role,
        person.fullName,
        person.documentNumber,
        person.complement,
        person.birthDate,
        person.verified ? 1 : 0,
        person.source,
        person.verifiedAt,
      );
    }
    for (const ficha of store.fichas) {
      insertFicha.run(
        ficha.id,
        ficha.code,
        ficha.title,
        ficha.detail,
        ficha.priceBs,
        ficha.depositUsdc,
        ficha.origin,
        ficha.url,
        ficha.imageUrl,
        ficha.sellerId,
        ficha.sellerName,
        ficha.buyerId,
        ficha.buyerName,
        ficha.buyerWallet,
        ficha.paymentTx,
        ficha.status,
        ficha.createdAt,
      );
    }
    connection.exec("COMMIT");
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}

export function updateStore<T>(fn: (store: Store) => T): Promise<T> {
  const run = chain.then(() => {
    const store = read();
    const result = fn(store);
    write(store);
    return result;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function readStore(): Store {
  return read();
}
