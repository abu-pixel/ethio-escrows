# Ethio-Escrow

**P2P Crypto Exchange & Multi-Niche Escrow Platform for Ethiopia**

Ethio-Escrow is a full-stack TypeScript application (React + Vite + Express + built-in SQLite WAL) designed with two completely separated apps: a public **Users App** and an isolated **Standalone Admin Command App**. It supports **34 Ethiopian banks and digital wallets** (`Telebirr`, `CBE Birr`, `CBE Transfer`, `Bank of Abyssinia`, `Dashen / Amole`, `Awash / AwashBirr`, `Coopbank`, `Oromia Bank`, `Tsehay Bank`, `M-PESA Ethiopia`, `Wegagen`, `Hibret`, `NIB`, `Zemen`, `Bunna`, `Berhan`, `Abay`, `Enat`, `Lion`, `Addis`, `Global`, `ZamZam`, `Hijra`, `Shabelle`, `Siinqee`, `Ahadu`, `Amhara`, `Tsedey`, `Goh Betoch`, `Gadaa`, `Rammis`, `HelloCash`, `Kacha`, `Chapa`), optional Android SMS-forwarder webhook automation, on-chain EVM verification (`Polygon`, `Arbitrum`, `Base`, `Polygon Amoy`), one-click switching between Direct Buyer/Seller and Operator Holding escrow modes, and packaging for any mobile app store or web host.

---

## Table of Contents

1. [Architecture: Two Separate Apps](#architecture-two-separate-apps)
2. [Free Built-In Database & Admin CSV/JSON Export](#free-built-in-database--admin-csvjson-export)
3. [Prerequisites & Local Quick Start](#prerequisites--local-quick-start)
4. [Upgrading an Existing Phone Test Install (Zero Trouble)](#upgrading-an-existing-phone-test-install-zero-trouble)
5. [Avoiding Errors When Cloning to Your Computer](#avoiding-errors-when-cloning-to-your-computer)
6. [Environment Variables](#environment-variables)
7. [Admin Access & 1-Click Mode Switch](#admin-access--1-click-mode-switch)
8. [How Transactions & SMS Verification Work](#how-transactions--sms-verification-work)
9. [Security & Anti-Scam Controls](#security--anti-scam-controls)
10. [Deploying Anywhere (Not Locked to Any Vendor)](#deploying-anywhere-not-locked-to-any-vendor)
11. [Publishing to Any App Store](#publishing-to-any-app-store)
12. [Project Structure](#project-structure)

---

## Architecture: Two Separate Apps

You do **not** have to mix regular users and the operator panel:

| App | Entry Server | Build Output | Purpose |
| :--- | :--- | :--- | :--- |
| **Users App** | `server.ts` (`PORT=3000`) | `dist/` (`npm run build`) | Registration/sign-in, P2P Crypto <-> ETB desk, 10-niche milestone contracts, ETB receipt/SMS verification, escrow chat, dispute reporting, balance claims, and self-service account deletion. Contains no links or UI to Admin. |
| **Standalone Admin App** | `admin-server.ts` (`ADMIN_PORT=3001`) | `dist-admin/` (`npm run admin:build`) | Isolated Operator Command dashboard served at `/`. Blocks all public user routes, ships with its own PWA manifest (`/admin-manifest.webmanifest`), enforces `no-store` & `noindex`, and provides 10-second live monitoring. |

* **Full Isolation in Production:** Set `DISABLE_PUBLIC_ADMIN_PORTAL=true` on `server.ts` so `/admin` and `/api/admin/*` return `404` on the public Users domain, while running `admin-server.ts` on your private port/subdomain.
* **Single-Server Preview Mode:** Leave `DISABLE_PUBLIC_ADMIN_PORTAL=false` (default) during local testing to access Users at `http://localhost:3000` and Admin at `http://localhost:3000/admin`.

---

## Free Built-In Database & Admin CSV/JSON Export

Ethio-Escrow uses Node.js 22's built-in **`node:sqlite` (SQLite WAL mode)** stored on disk at `data/ethio-escrow.db` (plus an atomic JSON mirror `data/ethio-escrow-db.json` for cross-process compatibility and fallback on older runtimes).

* **Zero Monthly Database Cost:** No external paid database service is required to run in production on a VPS, Docker container, or persistent cloud disk.
* **Indexed Relational Tables:** Automatically maintains `users`, `escrows`, `incidents` (disputes & fraud reports), `p2p_offers`, `withdrawals`, `security_events`, and `app_state_snapshot` inside WAL transactions.
* **Automatic Migration:** If you already have a `data/ethio-escrow-db.json` file from an earlier run, it is automatically imported into `data/ethio-escrow.db` on startup.
* **Built-In Admin Data & Export Tools:** Inside Admin -> **Users & Support Data**, inspect database size and record counts, review every user's support coordinates (phone, Telegram, city/region, ID reference, bank rails), and export any dataset in 1 click:
  * Users & Support Directory (`CSV`)
  * Disputes & Incidents (`CSV`)
  * All Escrow Orders (`CSV`)
  * Security & Intrusion Audit Log (`CSV`)
  * Full Database Backup (`JSON`)

---

## Prerequisites & Local Quick Start

* **Node.js:** `v22.18+` recommended for `npm start` (`node server.ts` uses native TypeScript execution + built-in `node:sqlite`), or `v20+` when running with `npm run dev` / `npm run admin:dev` (automatic JSON database fallback is built in). Check yours with `node -v`.
* **npm:** `v10+`

### 1. Clone and Install Dependencies

```bash
git clone <your-github-repo-url>
cd <repo-folder>
npm install
```

### 2. Configure `.env`

```bash
cp .env.example .env
```

Edit `.env` and fill at least `ETHIO_ESCROW_JWT_SECRET`, `ETHIO_ESCROW_ADMIN_EMAIL`, and `ETHIO_ESCROW_ADMIN_PASSCODE` (see [Environment Variables](#environment-variables)). Both `server.ts` and `admin-server.ts` automatically load `.env` at startup via `dotenv/config`. Never commit `.env`.

### 3. Run in Development

**Option A — Two Completely Separate Servers (Recommended):**

```bash
# Terminal 1: Users App only (port 3000; blocks /admin routes)
DISABLE_PUBLIC_ADMIN_PORTAL=true npm run dev

# Terminal 2: Standalone Admin App only (port 3001; serves Admin at /)
npm run admin:dev
```

* Users App: `http://localhost:3000`
* Standalone Admin App: `http://localhost:3001`

**Option B — Single-Server Local Mode:**

```bash
npm run dev
```

* Users App: `http://localhost:3000`
* Admin Portal: `http://localhost:3000/admin`

### 4. Type-Check, Build, and Run in Production

```bash
npm run lint         # TypeScript check (tsc --noEmit)
npm run build        # Builds Users App -> dist/
npm run admin:build  # Builds Standalone Admin App -> dist-admin/

# Run as separate production services pointing at the same data folder:
DISABLE_PUBLIC_ADMIN_PORTAL=true NODE_ENV=production npm start
NODE_ENV=production npm run admin:start
```

---

## Upgrading an Existing Phone Test Install (Zero Trouble)

If you already installed or opened the **Users App** on your phone while testing an earlier version:

* **No Account or Escrow Loss:** All existing user accounts, balances, escrows, and P2P offers remain valid. The server automatically normalizes older database snapshots (`data/ethio-escrow.db` and `data/ethio-escrow-db.json`) on startup without wiping or breaking prior records.
* **Backwards-Compatible APIs:** All newly added Ethiopian bank fields (`receivingRails.dashen`, `awash`, `coopBank`, `oromiaBank`, `tsehayBank`, `mpesa`, `otherBanks`) and settlement options are optional on the server, so even an older cached mobile build continues working against the updated backend.
* **Automatic Cache Refresh on Phone (`sw.js`):** The Service Worker cache version is bumped (`ethio-escrow-shell-v5`) and `src/main.tsx` checks for updates automatically when the app opens online, purging stale shell files cleanly.
* **If Your Phone Still Shows the Previous UI:** Simply pull down to refresh once or fully close and reopen the installed app/tab while online so the updated Service Worker takes effect. (Only an old offline cache causes a mismatch; you do **not** need to uninstall unless you rebuilt a signed APK with a different package ID or signing key.)

---

## Avoiding Errors When Cloning to Your Computer

Follow these quick checks after `git clone` so the app runs cleanly on the first try:

| Common Issue | Why It Happens | Fix / Already Handled |
| :--- | :--- | :--- |
| **`node server.ts` fails on older Node (`ERR_UNKNOWN_FILE_EXTENSION` for `.ts`)** | Native TypeScript stripping requires Node `22.18+` (or `22.6+` with flag). | Upgrade Node to `22.18+` / `22 LTS`, **or** run via `npm run dev` / `npx tsx server.ts` (and `npm run admin:dev`). |
| **`node:sqlite` not found on Node 20** | Built-in `node:sqlite` was added in Node `22.5+`. | Automatic fallback is built in: `src/server/sqliteStore.ts` falls back cleanly to atomic JSON (`data/ethio-escrow-db.json`) without crashing. |
| **`Production build missing` (`503`) on `npm start`** | Running `NODE_ENV=production npm start` before building frontend assets. | Run `npm run build && npm run admin:build` first, or use `npm run dev` / `npm run admin:dev` locally. |
| **`.env` variables not recognized** | Missing `.env` file after cloning (`.env` is gitignored). | Run `cp .env.example .env` and fill your secrets. Both servers load `.env` automatically on startup. |
| **Port `3000` or `3001` already in use (`EADDRINUSE`)** | Another local dev server is already running on that port. | Set `PORT=3005` or `ADMIN_PORT=3006` in `.env` (or stop the other process). |
| **Different Admin/User records between two terminals** | Running Users and Admin from different directories. | Start both from the same project folder (or point `ETHIO_ESCROW_DATA_DIR` and `ETHIO_ESCROW_JWT_SECRET` to the same values in `.env`). |

---

## Environment Variables

Set these in `.env` (local) or your host's environment/secrets manager:

| Variable | Required? | Description |
| :--- | :--- | :--- |
| `ETHIO_ESCROW_JWT_SECRET` | **Recommended (Production)** | Server HMAC signing secret (`>= 32` random chars). **Must be identical** on both Users App and Standalone Admin App so sessions remain valid across restarts. |
| `ETHIO_ESCROW_ADMIN_EMAIL` | Optional (Needed for `BIOMETRIC`/`FORTRESS`) | Owner email verified when Admin security is raised to `BIOMETRIC` or `FORTRESS` (e.g. `owner@yourdomain.com`). Not required in default `OPEN` or `PASSCODE` modes. |
| `ETHIO_ESCROW_ADMIN_PASSCODE` | Optional (Can set in Admin UI) | Fallback owner passcode (`12+` chars recommended, min `8`). You can also set or rotate an Admin password directly inside the Admin UI. |
| `ETHIO_ESCROW_OWNER_SEAL` | Optional (Needed for `FORTRESS`) | Secondary hardware/master secret (`>= 16` chars) enforced when Admin security is raised to `FORTRESS`. |
| `ETHIO_ESCROW_WEBHOOK_SECRET` | Optional | Shared secret (`>= 8` chars) used to verify automated ETB SMS webhooks (`POST /api/webhooks/etb-sms`). |
| `ETHIO_ESCROW_ENABLE_DEMO` | Optional (`false`) | Keep `false` in production so users must register real accounts. Set `true` only for sandbox testing. |
| `ETHIO_ESCROW_DATA_DIR` | Optional (`./data`) | Directory holding `ethio-escrow.db` and `ethio-escrow-db.json`. Point both servers to the same persistent directory/volume. |
| `ADMIN_PORT` | Optional (`3001`) | Port for `admin-server.ts`. |
| `PORT` | Optional (`3000`) | Port for `server.ts`. |
| `DISABLE_PUBLIC_ADMIN_PORTAL` | Optional (`false`) | Set `true` on `server.ts` so the public Users App serves `404` for `/admin` and `/api/admin/*`. |
| `ANDROID_TWA_PACKAGE_NAME` | Optional (`et.ethioescrow.twa`) | Android App Package ID exposed publicly at `/.well-known/assetlinks.json`. Must be lowercase dot-separated (`com.example.app`). |
| `ANDROID_TWA_SHA256_FINGERPRINT` | Optional | Public app signing SHA-256 certificate fingerprint(s) (`AA:BB:CC:...`, comma-separated if multiple) exposed at `/.well-known/assetlinks.json`. |
| `POLYGON_RPC_URL` / `ARBITRUM_RPC_URL` / `BASE_RPC_URL` | Optional | Custom HTTPS JSON-RPC URLs if you prefer private RPC nodes instead of the built-in public fallback pools. |
| `VAULT_ADDRESS_POLYGON` / `VAULT_ADDRESS_ARBITRUM` / `VAULT_ADDRESS_BASE` | Optional | Deployed `contracts/EthioEscrowVault.sol` `0x...` address per chain. |

> Never put passwords or private keys inside `ANDROID_TWA_PACKAGE_NAME` or `ANDROID_TWA_SHA256_FINGERPRINT`—Android reads `/.well-known/assetlinks.json` publicly.

---

## Admin Access & 1-Click Mode Switch

### Instant Open Entry + Progressive Security Hardening
The Standalone Admin App is designed so you can enter effortlessly right away and tighten security step-by-step from inside the dashboard whenever you are ready:
1. **Default `OPEN` Mode (Free Instant Access):** Out of the box, opening the Admin App (`http://localhost:3001` or `/admin`) logs you straight into Admin Command with zero password or email setup, giving you immediate access to every control, user, escrow, holding account, and setting.
2. **Harden Security Over Time (Inside Admin -> `Security & Firewall`):** Click the top security banner or open **Security & Firewall -> Admin Access Security** anytime to step up protection in one click:
   * **`OPEN` (Free Instant Access):** Direct 1-tap entry with no credentials and no automatic login lockouts. Best while testing or configuring your platform privately.
   * **`PASSCODE` (Password Lock):** Require a passcode you set right in the Admin UI (or `ETHIO_ESCROW_ADMIN_PASSCODE` in `.env`) before opening Admin.
   * **`BIOMETRIC` (Passcode + Face ID / Fingerprint):** Require passcode/email verification and enable WebAuthn Face ID / Touch ID / Fingerprint unlock + device binding.
   * **`FORTRESS` (Max Lock):** Require Owner Email + Passcode + `ETHIO_ESCROW_OWNER_SEAL` + bound Biometric/Device verification with strict 3-strike auto-banning.
3. **Sessions:** Valid for **7 days** (revocable anytime with **Lock & Revoke Session**) and tolerate normal mobile 4G/Wi-Fi IP changes without false lockouts.

### 1-Click Global Settlement Mode Switch
Right at the top of the Admin Dashboard, switch the entire platform anytime in one tap:
1. **`DIRECT_P2P` (Buyer/Seller Birr Message Verify):** Buyer sends ETB directly to the seller's verified Ethiopian bank/Telebirr account using a unique `EE-...` memo and pastes the receipt/SMS reference for verification.
2. **`OPERATOR_HOLDING` (My Account Holding Escrow):** Buyer sends ETB to your active Operator holding account configured under **Mode & Holding Accounts**. You confirm receipt (`CONFIRM_HELD`) and dispatch payout (`DISPATCH_PAYOUT`) after terms are met.
3. **Self-Switch Lock:** One-tap toggle between allowing users to choose a mode per trade or forcing your chosen mode globally.

---

## How Transactions & SMS Verification Work

* **Asymmetric Crypto Protection:** In P2P crypto orders (`USDT`, `USDC`, `ETH`, `BTC`), the crypto seller funds/locks escrow first before the ETB buyer receives destination payment details and the unique `EE-...` memo.
* **Configurable Crypto Seller Fee:** Set any fee rate (`0%`–`25%`, default `10%`) in Admin -> **Mode & Holding Accounts**.
* **Multi-Niche Contracts:** Supports 10 non-crypto & milestone categories (`FREELANCE_SOFTWARE`, `DESIGN_MEDIA`, `ECOMMERCE_GOODS`, `REAL_ESTATE_RENTAL`, `AUTOMOTIVE_MACHINERY`, `AGRICULTURE_COMMODITIES`, `DIGITAL_ASSETS_DOMAINS`, `LOCAL_SERVICES`, `LOGISTICS_FREIGHT`, and `CUSTOM`) with client/server SHA-256 `termsHash` verification.
* **Optional Android SMS Auto-Verification:** Point an Android SMS-forwarder app on your receiving phone to `POST /api/webhooks/etb-sms` with header `x-webhook-secret: <ETHIO_ESCROW_WEBHOOK_SECRET>` (or HMAC header `x-ethio-escrow-signature`):

```json
{
  "sender": "Telebirr",
  "message": "Confirmed. You received ETB 12,500.00 ... Memo: EE-1042 ... Txn ID: TX981234AB",
  "receivedAt": "2026-12-16T10:00:00Z"
}
```

When verified, the webhook matches the memo and ETB amount (within 1 ETB rounding tolerance), rejects duplicate transaction references, and automatically updates the escrow to `PROOF_SUBMITTED`.

---

## Security & Anti-Scam Controls

* **Password & Token Hygiene:** User passwords and 6-digit release PINs use `crypto.scryptSync` with random 16-byte salts. Auth tokens are kept strictly in memory (never in `localStorage`) and verified against server `tokenVersion` so Admin session revocation is instant.
* **Financial Concurrency Locks:** Mandatory `Idempotency-Key` headers (16–128 chars), per-escrow locks (`withEscrowLock`), per-user balance locks (`withUserLock`), and cross-escrow duplicate-reference blocking.
* **Fraud Prevention:** Self-escrow and participant arbitration are blocked server-side. Users can click **Report Scam / Freeze** on any active escrow to lock funds immediately into Arbitration/Operator review.
* **Admin Firewall:** Privilege escalation probes (presenting a regular user token to `/api/admin/*`) trigger immediate permanent bans. Login strike limits adapt to your chosen Admin security tier (no auto-ban in `OPEN`, 10 retries in `PASSCODE`, 6 in `BIOMETRIC`, 3 in `FORTRESS`).

---

## Deploying Anywhere (Not Locked to Any Vendor)

This project runs on standard **Node.js 22** with built-in **SQLite WAL** (`data/ethio-escrow.db`). You can deploy it on **any server or container host** you choose:

### Option 1: Docker / Docker Compose (Any Cloud, VPS, Coolify, DigitalOcean, Hetzner, AWS, Fly.io)
A multi-stage `Dockerfile` is included at the repository root.

```bash
# 1. Build image
docker build -t ethio-escrow .

# 2. Run Users App (with persistent SQLite volume mounted at /app/data)
docker run -d \
  --name ethio-escrow-users \
  -p 3000:3000 \
  -v ethio_escrow_data:/app/data \
  -e PORT=3000 \
  -e DISABLE_PUBLIC_ADMIN_PORTAL=true \
  -e ETHIO_ESCROW_JWT_SECRET="<32+ char secret>" \
  -e ETHIO_ESCROW_ADMIN_EMAIL="<your-email>" \
  -e ETHIO_ESCROW_ADMIN_PASSCODE="<strong-passcode>" \
  -e ETHIO_ESCROW_ENABLE_DEMO=false \
  ethio-escrow

# 3. Run Standalone Admin App sharing the SAME data volume & JWT secret
docker run -d \
  --name ethio-escrow-admin \
  -p 3001:3001 \
  -v ethio_escrow_data:/app/data \
  -e ADMIN_PORT=3001 \
  -e ETHIO_ESCROW_JWT_SECRET="<same 32+ char secret>" \
  -e ETHIO_ESCROW_ADMIN_EMAIL="<your-email>" \
  -e ETHIO_ESCROW_ADMIN_PASSCODE="<strong-passcode>" \
  ethio-escrow npm run admin:start
```

### Option 2: Ubuntu / Linux VPS (PM2 + Nginx / Caddy Reverse Proxy)

```bash
# Install Node 22, clone repo, then:
npm ci
npm run build
npm run admin:build

# Put secrets in .env, then launch both isolated processes via PM2:
DISABLE_PUBLIC_ADMIN_PORTAL=true NODE_ENV=production pm2 start npm --name ethio-users -- start
NODE_ENV=production pm2 start npm --name ethio-admin -- run admin:start
pm2 save
```

Point `yourdomain.com` -> `127.0.0.1:3000` and `admin.yourdomain.com` -> `127.0.0.1:3001` with HTTPS enabled (Caddy or Certbot + Nginx).

### Option 3: Render / Railway / Fly.io / Google Cloud Run
* **Build Command:** `npm ci && npm run build && npm run admin:build`
* **Start Command:** `npm start` (and optional second service for `npm run admin:start`)
* **Persistent Disk:** Attach a persistent disk/volume at `/app/data` and set `ETHIO_ESCROW_DATA_DIR=/app/data`.
* **Health Check Path:** `GET /api/health`

### Option 4: Vercel Serverless Caveat
`vercel.json` and `api/[...path].ts` are included for convenience, **however** serverless platforms have ephemeral `/tmp` storage that resets on cold starts. For real user money/records, host on Docker, VPS, Render, Railway, or Fly.io with a persistent volume attached to `ETHIO_ESCROW_DATA_DIR` (or swap `src/server/store.ts` to an external database).

---

## Publishing to Any App Store

Ethio-Escrow has **zero Google Play Services dependencies** and ships with standard PWA manifests (`/manifest.webmanifest` and `/admin-manifest.webmanifest`), offline-safe static caching (`/sw.js`), `/privacy`, `/terms`, and self-service `DELETE /api/auth/me`:

| Store / Platform | Packaging Method | Key Notes |
| :--- | :--- | :--- |
| **Google Play Store** | Trusted Web Activity (`.aab`) via PWABuilder or Bubblewrap | Set `ANDROID_TWA_PACKAGE_NAME` and copy your Play Console **App signing** SHA-256 into `ANDROID_TWA_SHA256_FINGERPRINT` so `/.well-known/assetlinks.json` hides the browser bar. |
| **Amazon Appstore (Fire OS)** | Signed `.apk` with Android System WebView (PWABuilder WebView fallback or Capacitor) | Fire Tablets use Amazon Silk / System WebView without Google Play Services or Chrome. Use a WebView-backed APK rather than Chrome-only TWA, and link `/privacy` in Amazon Developer Console. |
| **Samsung Galaxy Store** | Signed `.apk` (WebView/Capacitor or TWA) | Add your release signing key SHA-256 to `ANDROID_TWA_SHA256_FINGERPRINT` (comma-separated) if using App Links. |
| **Huawei AppGallery** | Signed `.apk` (Capacitor / PWABuilder WebView) | Contains zero Google Mobile Services (`GMS`) dependencies, so it runs directly on HMS-only Android devices. |
| **Direct APK Sideloading** | Signed `.apk` hosted on your own site/Telegram | Users on Android 8+ can install directly without Google Play Services. |
| **Microsoft Store (Windows)** | `.msix` via PWABuilder | Package your live HTTPS URL directly from `/manifest.webmanifest`. |
| **iOS & Desktop PWA** | Native browser **Add to Home Screen / Install** | Works offline-resiliently in Safari 12+, Chrome, Edge, and Firefox; Standalone Admin App can also be installed separately via `EE Command`. |

---

## Project Structure

```text
.
├── Dockerfile                         # Node 22 multi-stage container for Users & Admin apps
├── .dockerignore
├── server.ts                          # Users App server (PORT 3000; supports DISABLE_PUBLIC_ADMIN_PORTAL=true)
├── admin-server.ts                    # Standalone Admin App server (ADMIN_PORT 3001; Admin UI + APIs only)
├── vite.config.ts                     # Builds Users App -> dist/
├── vite.admin.config.ts               # Builds Standalone Admin App -> dist-admin/
├── index.html                         # Users App HTML entry
├── admin.html                         # Standalone Admin Command HTML entry
├── vercel.json                        # Optional Vercel routing config
├── api/
│   └── [...path].ts                   # Optional Vercel serverless bridge
├── contracts/
│   └── EthioEscrowVault.sol           # Optional Solidity ^0.8.24 non-custodial vault contract
├── public/
│   ├── manifest.webmanifest           # Users App PWA / store manifest
│   ├── admin-manifest.webmanifest     # Standalone Admin App manifest ("EE Command")
│   ├── sw.js                          # Offline-safe Service Worker (never caches /api, /admin, /.well-known)
│   └── ...icons & static assetlinks
└── src/
    ├── server/
    │   ├── app.ts                     # Express factory, isolation rules, /.well-known/assetlinks.json
    │   ├── sqliteStore.ts             # Free built-in SQLite WAL engine (node:sqlite) & CSV/JSON exporter
    │   ├── store.ts                   # State persistence, locks, strikes, and domain queries
    │   ├── payments.ts                # ETB receipt parser, SMS checks, viem EVM RPC verification
    │   ├── routes.ts                  # User, P2P, Escrow, Webhook, and Admin APIs
    │   ├── security.ts                # scrypt, HMAC JWT, device binding, firewall, idempotency
    │   └── types.ts                   # Backend domain & security types
    ├── lib/
    │   ├── api.ts                     # Users API client (timeouts, GET retries, WebCrypto hash)
    │   ├── adminApi.ts                # Isolated Admin API client (30s timeout, WebAuthn, CSV/JSON export)
    │   ├── deviceId.ts                # IndexedDB hardware device fingerprint
    │   └── web3.ts                    # MetaMask / EIP-1193 wallet connector
    ├── components/                    # Users UI components + AdminDashboardView.tsx
    ├── App.tsx                        # Users App shell (unchanged separation from Admin)
    ├── AdminPortalApp.tsx             # Standalone Admin Command shell
    ├── main.tsx                       # Users entrypoint
    └── admin-main.tsx                 # Admin entrypoint
```

---

## License

Private / Proprietary unless specified otherwise by the repository owner.
