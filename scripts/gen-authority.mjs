// Genera la wallet con la que el backend de Oso firma las operaciones de
// custodia en devnet: la "autoridad operativa" que el programa en Rust guarda
// al inicializar la boveda.
//
// Correr una sola vez por entorno:  node ./scripts/gen-authority.mjs
// No vuelve a correr si ya hay respaldo, para no pisar una clave en uso:
// perderla obliga a reinicializar la boveda en el programa.
//
// Imprime SOLO la direccion publica. La privada va a dos lugares y nunca a la
// terminal: a .env.local (ignorado por git) y a un respaldo en el formato de
// solana-keygen, fuera del repo.

import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(homedir(), ".config", "solana");
const backup = join(dir, "oso-authority-devnet.json");

// Resuelto desde la ubicacion de este archivo y no desde el directorio actual,
// asi da igual en que carpeta estes parado cuando lo corras. Este script vive
// en scripts/, y .env.local en la raiz: de ahi el "..".
const envLocal = join(import.meta.dirname, "..", ".env.local");

if (existsSync(backup)) {
  console.error(`Ya existe un respaldo en ${backup}`);
  console.error("No lo sobrescribo: perder esa clave obliga a reinicializar la boveda.");
  process.exit(1);
}

// En @solana/web3.js v3 generate() es asincrona y devuelve una Promise, no el
// keypair. Sin el await, keypair.publicKey es undefined.
const keypair = await Keypair.generate();
// .address ya es el base58 de la publica, lo mismo que publicKey.toBase58().
const address = keypair.address;

mkdirSync(dir, { recursive: true });
writeFileSync(backup, JSON.stringify(Array.from(keypair.secretKey)));

appendFileSync(
  envLocal,
  [
    "",
    "# Autoridad operativa: la wallet con la que el backend firma las operaciones",
    "# de custodia en devnet. El programa en Rust la guarda al inicializar la",
    "# boveda y la reconoce para emitir credenciales, registrar depositos,",
    "# liberar senas y autorizar devoluciones.",
    "# Sin prefijo NEXT_PUBLIC_: la privada nunca sale del servidor.",
    `OSO_AUTHORITY_ADDRESS=${address}`,
    `OSO_AUTHORITY_SECRET_KEY=${bs58.encode(keypair.secretKey)}`,
    "",
  ].join("\n"),
  "utf8",
);

console.log("");
console.log("Direccion publica de la autoridad operativa (esta va al companhero 2):");
console.log(`  ${address}`);
console.log("");
console.log(`Respaldo de la privada: ${backup}`);
console.log("Guardalo tambien en tu gestor de contrasenas: si se pierde, hay que");
console.log("reinicializar la boveda en el programa.");
console.log("");
console.log(`Ya quedo guardada en ${envLocal}`);
console.log("Borra este script cuando termines: rm gen-authority.tmp.mjs");
