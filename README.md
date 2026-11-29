# Oso 🐻 — Cierra el trato sin soltar el dinero

> **Proyecto desarrollado por el equipo ArquiSoft en la Hackathon Dev3Pack 2026.**

Plataforma de **custodia digital (escrow) y verificación de identidad boliviana** para transacciones seguras entre particulares (P2P). Permite pactar ventas de bienes o servicios con precios referenciales en Bolivianos (Bs) y retener señas en **USDC**, liberando los fondos únicamente cuando ambas partes confirman la entrega del trato.

---

## 🧭 ¿Qué problema resuelve?

En el comercio informal y P2P (Facebook Marketplace, grupos de clasificados, etc.) abundan dos riesgos críticos:
1. **El fraude de la seña anticipada**: El comprador transfiere un adelanto y el vendedor desaparece.
2. **La suplantación de identidad y el anonimato**: Ambas partes operan sin certeza de con quién están negociando.

**Oso** elimina la desconfianza:
- **Verificación obligatoria de carnet**: Tanto vendedor como comprador contrastan sus datos oficiales antes de interactuar.
- **Seña retenida en custodia**: El comprador deposita la garantía (USDC). El vendedor sabe que el dinero está asegurado, pero **no puede cobrarlo** hasta cumplir.
- **Cierre por expediente auditado**: Solo el comprador puede liberar los fondos al recibir a conformidad, o se revierte la seña si el trato no se concreta.

---

## 🔬 Radiografía del Proyecto

### 1. Flujo Integral de un Trato (Máquina de Estados)

```
[Vendedor] Verificación CI ──► [Publicar Ficha] (Directa o vía enlace Firecrawl)
                                       │
                                       ▼ (Estado: "publicada")
[Comprador] Verificación CI ─► [Reservar / Retener Seña] (USDC en custodia)
                                       │
                                       ▼ (Estado: "reservada")
                        ┌──────────────┴──────────────┐
                        ▼                             ▼
                [Confirmar Entrega]           [Cancelar / Devolver]
                (Estado: "cumplida")          (Estado: "devuelta")
                        │                             │
                        └───────► Expediente ◄────────┘
                                (Auditoría Final)
```

### 2. Capas de la Arquitectura

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CAPA DE PRESENTACIÓN                          │
│   Next.js 15 (App Router) + React 19 + Tailwind CSS v4 + Motion UI     │
│   - / (Home: Selección de Rol)                                         │
│   - /identidad (Validación de C.I., fecha y complemento)               │
│   - /publicar (Formulario directo o scraping vía enlace)               │
│   - /mercado (Exploración pública de fichas disponibles)               │
│   - /ficha/[id] (Ficha pública compartible con botón de reserva)       │
│   - /pagar/[id] (Retención formal de la seña)                          │
│   - /expediente/[id] (Panel de seguimiento y resolución de custodia)   │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
┌──────────────────────────────────▼─────────────────────────────────────┐
│                       CAPA DE SERVICIOS Y NEGOCIO                      │
│   Route Handlers (API REST en /src/app/api) + Cookies de Sesión        │
│   - /api/verificar (Contraste de identidad y creación de persona)      │
│   - /api/session (Estado de la sesión autenticada)                     │
│   - /api/fichas (Listado y creación con scraping de listings)          │
│   - /api/fichas/[id]/reservar (GET valida; POST verifica y retiene)    │
│   - /api/fichas/[id]/cerrar (Resolución: cumplida o devuelta)          │
└──────────────┬───────────────────┬───────────────────┬─────────────────┘
               │                   │                   │
┌──────────────▼──────┐  ┌─────────▼────────┐  ┌───────▼─────────────────┐
│ INTEGRACIONES CI    │  │  INGESTA INTEL.  │  │ ORQUESTACIÓN EXTERNA    │
│ - Didit API (v3)    │  │  - Firecrawl v2  │  │ - n8n Webhooks          │
│ - Verifik API (v2)  │  │    Scraping auto │  │   (publicar, reservar,  │
│ - Fallback local    │  │    de anuncios   │  │    cerrar trato)        │
│   (Padrón Bolivia)  │  │                  │  │                         │
└──────────────┬──────┘  └──────────────────┘  └─────────────────────────┘
               │
┌──────────────▼─────────────────────────────────────────────────────────┐
│                          CAPA DE PERSISTENCIA                          │
│   - SQLite Nativo con `node:sqlite` (DatabaseSync)                     │
│   - Archivo local en /data/oso.db con migraciones automáticas          │
│   - Migración/Semilla fallback desde /data/store.json                  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🛡️ Motor de Identidad y Reglas de Negocio

El módulo `src/lib/segip.ts` implementa una estrategia de contraste en cascada:
1. **Didit API**: Consulta servicios oficiales de Bolivia (`bol_cedula`) usando credenciales `DIDIT_API_KEY`.
2. **Verifik API**: Consulta secundaria oficial para CI boliviano con `VERIFIK_API_KEY`.
3. **Padrón Local de Pruebas**: Base de datos controlada en memoria para testing y demostraciones sin consumo de cuota externa.

### Reglas Inviolables de Negocio
- **Mayoría de edad estricta**: Se rechaza cualquier persona con menos de 18 años calculados a la fecha actual.
- **Anti-Autotrato**: La misma persona verificada (mismo ID o mismo número de documento) no puede ser simultáneamente vendedor y comprador en un expediente.
- **Roles inmutables por sesión**: Un carnet verificado en un rol no puede usurpar el rol contrario en la misma transacción.
- **Exclusividad de liberación**: Solo el comprador que retuvo la seña tiene la autoridad de marcar el trato como **cumplido** para liberar el dinero.

---

## 🗂️ Estructura del Código

```text
Oso/
├── src/
│   ├── app/                         # Enrutamiento App Router de Next.js
│   │   ├── api/                     # Backend: endpoints REST
│   │   │   ├── fichas/              # CRUD de fichas y sub-rutas /reservar y /cerrar
│   │   │   ├── session/             # Consulta de identidad de sesión
│   │   │   └── verificar/           # Contraste de documento contra Segip/Didit
│   │   ├── expediente/[id]/         # Vista del estado de custodia y resolución
│   │   ├── ficha/[id]/              # Vista detallada de la oferta comercial
│   │   ├── identidad/               # Formulario de verificación de C.I.
│   │   ├── mercado/                 # Catálogo público de fichas activas
│   │   ├── pagar/[id]/              # Pantalla de compromiso y depósito de seña
│   │   ├── publicar/                # Formulario de venta (manual o por URL externa)
│   │   ├── globals.css              # Configuración de estilos globales y variables
│   │   ├── layout.tsx               # Layout raíz de la aplicación
│   │   └── page.tsx                 # Landing page con selector de rol
│   ├── components/                  # Componentes de UI reutilizables
│   │   ├── enter.tsx                # Animación de entrada fluida con Motion
│   │   ├── mark.tsx                 # Isotipo y marca visual del oso
│   │   ├── pollar.tsx               # PollarProvider, y el sitio sigue abriendo sin clave
│   │   ├── shell.tsx                # Contenedor estándar con header y banner de sesión
│   │   └── voice.tsx                # Reproduce el MP3 que devuelven Reservar y Cerrar
│   ├── lib/                         # Núcleo de lógica y dominio
│   │   ├── n8n.ts                   # Notificaciones hacia flujos de automatización
│   │   ├── reserva.ts               # Reglas para reservar, compartidas por el GET y el POST
│   │   ├── segip.ts                 # Contraste de C.I., fechas y validación de edad
│   │   ├── session.ts               # Manejo de cookies seguras de identidad
│   │   ├── solana.ts                # Verifica el pago en la cadena (solo servidor)
│   │   ├── store.ts                 # Driver de SQLite (DatabaseSync) y transacciones
│   │   ├── types.ts                 # Modelos de dominio tipados (Person, Ficha, Role, etc.)
│   │   └── usdc.ts                  # Montos y enlace al explorer, sin dependencias
│   └── types/                       # Declaraciones auxiliares de TypeScript
├── public/                          # Recursos estáticos (SVG, iconos)
├── .env.example                     # Plantilla de variables de entorno requeridas
├── next.config.ts                   # Configuración del compilador Next.js
├── package.json                     # Dependencias y scripts de ejecución
├── postcss.config.mjs               # Configuración de PostCSS para Tailwind v4
└── tsconfig.json                    # Configuración estricta de TypeScript
```

---

## ⚙️ Variables de Entorno

Crea un archivo `.env` en la raíz basado en `.env.example`:

```bash
# Integraciones de Validación de Identidad (Opcionales para dev local, usan mock de padrón si están vacías)
DIDIT_API_KEY=
VERIFIK_API_KEY=

# Extracción Inteligente de Publicaciones.
# Va en .env.local y en Vercel. Sin ella, publicar por enlace devuelve 422 y
# hay que llenar el formulario «En Oso». Consíguela en firecrawl.dev.
FIRECRAWL_API_KEY=

# Webhooks de Orquestación n8n
N8N_PUBLICAR_URL=
N8N_RESERVAR_URL=
N8N_CERRAR_URL=

# Pago de la seña en USDC sobre Solana devnet (ver «Pagos con Pollar»)
NEXT_PUBLIC_POLLAR_API_KEY=
NEXT_PUBLIC_SOLANA_USDC_MINT=
NEXT_PUBLIC_OSO_ESCROW_ADDRESS=
SOLANA_RPC_URL=
```

---

## 🔗 Publicar por enlace con Firecrawl

`readListing`, en `src/app/api/fichas/route.ts`, pide la publicación a
`https://api.firecrawl.dev/v2/scrape` y saca dos cosas del markdown: el **título**
de un encabezado `# `, y el **precio** de un número junto a «Bs». Si falta
cualquiera de las dos, la respuesta es 422 y hay que llenar el formulario «En Oso».

### Qué sitios responden

Probado con la clave real:

| Sitio | Resultado |
| --- | --- |
| Páginas de producto normales | Funcionan. De `multicenter.com` salieron título y precio. |
| Instagram, perfiles y posts | **Funcionan**, HTTP 200. Un post da el título, pero el precio solo sale si está en el texto. |
| Facebook y Facebook Marketplace | **No funcionan.** HTTP 403, «we do not support this site». |
| Un enlace que no existe | HTTP 404. |

Facebook está descartado del lado de Firecrawl, así que para Marketplace hay que
llenar el formulario a mano.

### El formato del precio

Bolivia escribe la moneda adelante, y así vienen las páginas: `Bs359,90`,
`Bs23.499,00`, `Bs. 1.200`. El punto separa los miles y la coma los centavos, que
se descartan. Se acepta también `1200 Bs`, que aparece en los anuncios escritos a
mano. Un `Bs. 0.00` de relleno se ignora, porque pide al menos tres dígitos.

### Cuando falla, el log lo dice

Hay dos motivos distintos y cada uno deja su línea, nunca con la clave:

- Firecrawl rechaza el sitio: `Firecrawl respondió 403 Forbidden` con el cuerpo de la respuesta.
- Firecrawl trae la página pero falta lo que Oso necesita: `Firecrawl leyó la página pero falta lo que Oso necesita` con la URL, el tamaño del markdown, el título, el precio y el inicio del texto.

El segundo es el más común, porque una página puede leerse bien y no tener precio.

---

## 💸 Pagos con Pollar

La seña se cobra en **USDC sobre Solana devnet** con el login y la wallet de
[Pollar](https://pollar.xyz). En el panel de Pollar hay que activar **Solana** y **USDC**:
si el cobro cae en Stellar, no cuenta.

### Variables

| Variable | Para qué sirve |
| --- | --- |
| `NEXT_PUBLIC_POLLAR_API_KEY` | Clave pública de la app en el panel de Pollar. Sin ella el sitio abre igual y la página de pago avisa «Pollar no está configurado». |
| `POLLAR_SECRET_KEY` | La secreta de esa misma app, para cuando el servidor llame a la API de Pollar. **Sin prefijo `NEXT_PUBLIC_`**: ese prefijo la hornearía en el bundle del navegador. Hoy no la lee ninguna línea de código. |
| `NEXT_PUBLIC_SOLANA_USDC_MINT` | Mint de USDC en devnet. El de Circle es `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. |
| `NEXT_PUBLIC_OSO_ESCROW_ADDRESS` | Dirección que recibe la seña: el **PDA de la bóveda** del programa en Rust, `DD1KxkwyHKXMAV2A2NGtLfQpx2xqLGazDH8cTf22Wq8v`. Va el PDA y no su cuenta de USDC, porque `src/lib/solana.ts` agrupa los saldos por dueño. |
| `SOLANA_RPC_URL` | RPC con el que el servidor verifica el pago. Por defecto `https://api.devnet.solana.com`. |
| `NEXT_PUBLIC_OSO_ESCROW_DESTINATION` | Normalmente vacía. Solo si Pollar se niega a mandar a un PDA: acá va la cuenta de token ya derivada, y `NEXT_PUBLIC_OSO_ESCROW_ADDRESS` se queda con el PDA. Una sola variable no sirve para las dos cosas, porque la verificación agrupa por dueño. |
| `OSO_AUTHORITY_ADDRESS` | Dirección pública de la **autoridad operativa**: la wallet con la que el backend firma las operaciones de custodia. El programa en Rust la guarda al inicializar la bóveda y la reconoce para emitir credenciales, registrar depósitos, liberar señas y autorizar devoluciones. Es una cuenta distinta de la que desplegó el programa y de las wallets de Pollar. |
| `OSO_AUTHORITY_SECRET_KEY` | La privada de esa misma wallet, en base58. **Sin prefijo `NEXT_PUBLIC_`**: nunca sale del servidor. Se genera con `scripts/gen-authority.mjs`, que la deja en `.env.local` y respaldada en `~/.config/solana/oso-authority-devnet.json`. |

**Qué de esto va a Vercel.** Las tres `NEXT_PUBLIC_*` y `SOLANA_RPC_URL` no son secretas —el prefijo `NEXT_PUBLIC_` significa justamente que viajan en el bundle que descarga cualquier visitante— así que se pegan tal cual en *Settings > Environment Variables*. `FIRECRAWL_API_KEY` sí es secreta y hace falta: sin ella, publicar por enlace no funciona en el sitio desplegado.

`OSO_AUTHORITY_SECRET_KEY` **no la suban todavía.** Hoy no la lee ninguna línea de código, así que ponerla en el entorno de deploy es exposición sin beneficio. Va el día que el backend firme instrucciones del programa en Rust.

Las tres primeras llevan el prefijo `NEXT_PUBLIC_` porque el navegador también las
necesita. En Pollar, «testnet» equivale a devnet en Solana.

### Cómo funciona el cobro

1. La página pide `GET /api/fichas/[id]/reservar`, que solo valida. Así nadie paga
   una ficha que después no puede reservar.
2. `sendPayment` con `chain: 'SOLANA'` transfiere `depositUsdc` en unidades base
   (USDC tiene seis decimales, así que 50 USDC son `"50000000"`) hacia la bóveda.
   Las wallets que gestiona Pollar solo transfieren, no llaman a un programa propio:
   por eso el pago va a una dirección y el servidor lo verifica aparte.
3. `POST /api/fichas/[id]/reservar` recibe la firma y la wallet, y con
   `getParsedTransaction` exige tres cosas en la cadena antes de tocar la base:
   que la transacción no haya fallado, que el saldo de USDC de la bóveda **suba
   exactamente** la seña, y que el de la wallet que pagó **baje ese mismo monto**.
   Reintenta cada 2 s hasta 30 s, porque Pollar devuelve antes de que el RPC
   tenga la transacción confirmada.
4. Recién si todo cuadra la ficha pasa a `reservada`, con `buyerWallet` y
   `paymentTx` guardados. El expediente muestra el enlace al explorer de devnet.

Una firma que ya pagó otra ficha devuelve **409**. Una que no se puede verificar
devuelve **402** con el motivo: «No encontramos el pago en Solana», «El monto no
coincide con la seña de esta ficha», y así.

### USDC de devnet para probar

Pide USDC de prueba en **[faucet.circle.com](https://faucet.circle.com)**: elige
Solana Devnet y pega la dirección de tu wallet Solana de Pollar, la que la página
de pago muestra abreviada. El faucet entrega 10 USDC por pedido, así que conviene
publicar fichas con señas chicas para las pruebas. Para el gas hacen falta unos
SOL de devnet, de `solana airdrop 1 <wallet> --url devnet` o de
[faucet.solana.com](https://faucet.solana.com).

---

## 🚀 Instalación y Puesta en Marcha

### Prerrequisitos
- **Node.js**: v22 (requerido para `node:sqlite`).
- **npm**, **pnpm** o **yarn**.

### Pasos

1. **Clonar e instalar dependencias**:
   ```bash
   npm install
   ```

2. **Configurar el entorno**:
   ```bash
   cp .env.example .env
   ```

3. **Iniciar en modo desarrollo (con Turbopack)**:
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000) en el navegador.

4. **Compilación para producción**:
   ```bash
   npm run build
   npm run start
   ```

---

## 👥 Equipo de Desarrollo

Proyecto ideado, diseñado y construido por **ArquiSoft** durante la **Hackathon Dev3Pack 2026**:

- **Mirko Baron Vedia**
- **Tayron David Cuellar Arteaga**
- **Ronald Augusto Rodriguez Serrano**
- **Carla Loayza Leiguez**

---

## Lo que falta este fin de semana

Trabajen en una rama propia y abran un pull request hacia `main`. No suban claves ni `.env.local`.

La web ya publica, verifica el carnet con el padrón local, avisa a n8n y reproduce la voz. En Vercel la base SQLite vive en `/tmp`: alcanza para abrir el sitio, y se vacía cuando la función se reinicia. Los tratos que deben quedar están en la copia de n8n hacia Supabase.

Datos de prueba, sin complemento: Carlos Mendoza, carnet `4829156`, nacimiento `08/07/1986`. Ana Flores, carnet `3344556`, nacimiento `19/09/1992`.

### Compañero 1: Pollar y Firecrawl

**Pollar.** El botón «Pagar seña», en `src/app/pagar/[id]/page.tsx`, llama a `src/app/api/fichas/[id]/reservar/route.ts`. Esa ruta solo pasa la ficha a `reservada`. Hay que cobrar `depositUsdc` en USDC sobre Solana, con login y wallet de Pollar, y guardar la firma de la transacción antes de cambiar el estado. En el panel de Pollar activen Solana y USDC. Si el cobro cae en Stellar, ese premio no cuenta. Dejen la verificación del carnet y el aviso a n8n.

**Firecrawl.** En `src/app/api/fichas/route.ts`, la función `readListing` ya llama a `https://api.firecrawl.dev/v2/scrape`. Falta poner `FIRECRAWL_API_KEY` en `.env.local` y en Vercel, y probar un post público de Facebook o Instagram. Sin esa clave, la publicación se hace con el formulario «En Oso».

> **Hecho.** El cobro con Pollar y la verificación en Solana están en la rama `mirko/pollar-firecrawl`; los detalles están arriba, en «Pagos con Pollar». Lo que probamos de Firecrawl, con la clave puesta, está en «Publicar por enlace».

### Compañero 2: programa en Rust

Programa propio con Anchor, Pinocchio o Rust, desplegado al menos en devnet. Escriban la dirección del programa en este README. El programa retiene la seña y la suelta o la devuelve. En la cadena van la wallet, el nivel y el vencimiento. El número de carnet no va a la cadena, ni como hash. La web todavía no llama a ningún programa: dejen la instrucción lista para que el pago de Pollar la use.

> **Direcciones en devnet, leídas de la cadena el 29 de noviembre de 2026.** Las puso acá el compañero 1 al configurar el cobro; corríjanlas si vuelven a desplegar.
>
> | Qué | Dirección |
> | --- | --- |
> | Programa | `HwctrQUL3CdnQNT7fxhVHq8EoNcqLvQWnaboAWzmJCdN` |
> | PDA de la bóveda | `DD1KxkwyHKXMAV2A2NGtLfQpx2xqLGazDH8cTf22Wq8v` — 48 bytes de estado, dueño el programa |
> | Cuenta de USDC de la bóveda | `9599Jv6sVHos7gLSKaHHNfnZ4mbwkM5Ykm39u6qeWo8M` — la ATA canónica de ese PDA |
>
> **Lo que falta para cerrar la custodia.** Hoy la seña **entra** de verdad: el navegador cobra con Pollar y `src/lib/solana.ts` confirma en la cadena que el saldo de USDC del PDA subió exactamente el monto. Pero no sale: el programa no se entera del depósito, y `/api/fichas/[id]/cerrar` solo pasa la ficha a `cumplida` o `devuelta` en SQLite. Los USDC se quedan en el PDA.
>
> Para conectarlo hace falta la interfaz de sus instrucciones: el IDL de Anchor, o los discriminadores y la lista de cuentas de cada una (registrar depósito, liberar seña, autorizar devolución). Con eso el backend las firma con `OSO_AUTHORITY_SECRET_KEY`, la autoridad operativa que ya está generada y que todavía no usa ninguna línea de código.
