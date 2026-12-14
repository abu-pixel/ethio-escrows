# Ethio-Escrow

**P2P Crypto Exchange & Multi-Niche Escrow Platform for Ethiopia**

Ethio-Escrow is a full-stack TypeScript web application (React + Vite + Express) with an isolated Operator Admin portal (`/admin`), direct Ethiopian ETB payment-rail receipt verification (`Telebirr`, `CBE Birr`, `CBE Transfer`, `Bank of Abyssinia`, `Dashen / Amole`), optional Android SMS-forwarder webhook automation, EVM wallet transaction verification (`Polygon`, `Arbitrum`, `Base`, `Polygon Amoy`), and Google Play Store Trusted Web Activity (TWA) / PWA support.

---

## Table of Contents

1. [Key Features](#key-features)
2. [Prerequisites & Quick Start](#prerequisites--quick-start)
3. [Environment Variables](#environment-variables)
4. [First-Time Owner Setup (`/admin`)](#first-time-owner-setup-admin)
5. [How Transactions & Settlement Modes Work](#how-transactions--settlement-modes-work)
6. [Optional Android SMS Auto-Verification](#optional-android-sms-auto-verification)
7. [Security & Anti-Scam Architecture](#security--anti-scam-architecture)
8. [Google Play Store (TWA) & Legal Compliance](#google-play-store-twa--legal-compliance)
9. [Deployment Notes](#deployment-notes)
10. [Project Structure](#project-structure)

---

## Key Features

* **Two Completely Separated Apps:**
  * **User Platform (`/`):** Register/sign in, browse/post P2P Crypto <-> ETB offers, create 10-niche universal milestone contracts, verify ETB receipts, coordinate in escrow chat, report suspicious activity, claim balances, and manage/delete account data.
  * **Operator Admin Portal (`/admin`):** Served as a separate HTML bundle (`admin.html`) with `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`. Protected by hardware WebAuthn biometrics (Face ID / Touch ID / Fingerprint), device fingerprint + IP session binding, optional server-side Owner Seal, and an automatic permanent ban firewall.
* **Dual Settlement Modes (Operator Controlled):**
  * **`DIRECT_P2P`:** Buyer transfers ETB directly to the seller's verified Ethiopian rail with a unique payment memo and pastes the receipt/SMS confirmation.
  * **`OPERATOR_HOLDING`:** Buyer sends ETB to an active Operator holding bank/wallet account managed from `/admin`. The Admin confirms funds received in bank (`HELD_BY_OPERATOR`) before dispatching payout.
* **Zero Business-License ETB Verification:** No third-party payment processor registration is required. Generates unique `EE-...` payment memos, extracts Telebirr/CBE/bank transaction IDs, and links to official receipt portals.
* **On-Chain EVM Verification (`viem`):** Supports MetaMask/EIP-1193 signing and transaction receipt verification on **Polygon**, **Arbitrum**, **Base**, and **Polygon Amoy** using built-in public RPC fallback pools (or custom Alchemy/private RPC URLs). Includes an optional Solidity escrow vault (`contracts/EthioEscrowVault.sol`).
* **Low-Network & Mobile Resilience:** Automatic request timeouts (`15s`), retry-with-backoff on safe GET requests, offline-safe public offer caching, error-recovery boundaries, and responsive desktop + mobile bottom-bar layouts.

---

## Prerequisites & Quick Start

* **Node.js:** v22.6+ recommended (`node server.ts` runs natively on Node 22+, or use `npx tsx server.ts` on Node 20).
* **npm:** v10+

### 1. Clone and Install Dependencies

```bash
git clone <your-github-repo-url>
cd <repo-folder>
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` for local development (`.env` is gitignored and must never be committed):

```bash
cp .env.example .env
```

Edit `.env` with your own values (see [Environment Variables](#environment-variables) below).

### 3. Run in Development Mode

```bash
npm run dev
```

* User App: `http://localhost:3000`
* Admin Portal: `http://localhost:3000/admin`

### 4. Type-Check, Build, and Run in Production

```bash
npm run lint      # Runs tsc --noEmit
npm run build     # Builds both user (index.html) and admin (admin.html) bundles into dist/
NODE_ENV=production npm start
```

*(If running on Node 20 instead of Node 22+, start production with `NODE_ENV=production npx tsx server.ts`.)*

---

## Environment Variables

Configure these in `.env` (local) or your hosting provider's Secrets / Environment Variables panel:

| Variable | Required? | Description |
| :--- | :--- | :--- |
| `ETHIO_ESCROW_JWT_SECRET` | **Recommended (Production)** | Server-side HMAC signing secret (at least 32 random characters). If omitted, an ephemeral random secret is generated on startup (sessions reset on restart). |
| `ETHIO_ESCROW_WEBHOOK_SECRET` | Optional | Shared secret (at least 8 characters) required to authenticate automated ETB SMS webhooks (`POST /api/webhooks/etb-sms`). |
| `ETHIO_ESCROW_ADMIN_EMAIL` | **Recommended** | Exclusive owner email allowed to claim first-time Admin enrollment/recovery on `/admin` (e.g. `you@example.com`). |
| `ETHIO_ESCROW_ADMIN_PASSCODE` | **Recommended** | Owner passcode (at least 12 characters recommended, minimum 8) used for `/admin` enrollment, fallback login, and emergency recovery. |
| `ETHIO_ESCROW_OWNER_SEAL` | Optional (Recommended) | Additional owner activation key (at least 16 characters) required alongside email/passcode during `/admin` biometric enrollment and emergency recovery. |
| `ETHIO_ESCROW_ENABLE_DEMO` | Optional (`false`) | Set to `false` in production so public users must register real accounts. Set to `true` only in preview/testing environments to allow one-click demo personas. |
| `ANDROID_TWA_PACKAGE_NAME` | Optional (`et.ethioescrow.twa`) | Android Application ID emitted in `/.well-known/assetlinks.json`. Must match lowercase dot-separated package format (`com.example.app`). Invalid strings safely fall back to `et.ethioescrow.twa`. |
| `ANDROID_TWA_SHA256_FINGERPRINT` | Optional | Google Play App Signing SHA-256 certificate fingerprint (`AA:BB:CC:...`, 95 characters; comma-separated if multiple). Non-SHA-256 values are ignored so nothing sensitive is exposed at `/.well-known/assetlinks.json`. |
| `POLYGON_RPC_URL` | Optional | Custom HTTPS RPC endpoint for Polygon PoS (overrides built-in public RPC fallback pool). |
| `ARBITRUM_RPC_URL` | Optional | Custom HTTPS RPC endpoint for Arbitrum One (overrides built-in public RPC fallback pool). |
| `BASE_RPC_URL` | Optional | Custom HTTPS RPC endpoint for Base Mainnet (overrides built-in public RPC fallback pool). |
| `VAULT_ADDRESS_POLYGON` | Optional | Deployed `EthioEscrowVault.sol` `0x...` address on Polygon. |
| `VAULT_ADDRESS_ARBITRUM` | Optional | Deployed `EthioEscrowVault.sol` `0x...` address on Arbitrum. |
| `VAULT_ADDRESS_BASE` | Optional | Deployed `EthioEscrowVault.sol` `0x...` address on Base. |

> **Security Note:** Never paste passwords, emails, or private keys into `ANDROID_TWA_PACKAGE_NAME` or `ANDROID_TWA_SHA256_FINGERPRINT`. Those two values are designed for the public `/.well-known/assetlinks.json` endpoint required by Android.

---

## First-Time Owner Setup (`/admin`)

1. Start the server over **HTTPS** (in production/cloud preview) or **`http://localhost:3000`** (WebAuthn requires a secure context).
2. Open `/admin` on your primary personal phone or laptop.
3. Complete the **One-Time Master Operator Enrollment**:
   * Enter your owner email (must match `ETHIO_ESCROW_ADMIN_EMAIL` if configured), backup passcode (`ETHIO_ESCROW_ADMIN_PASSCODE`), and `ETHIO_ESCROW_OWNER_SEAL` (if configured).
   * Confirm **Face ID / Touch ID / Fingerprint** when prompted by your browser.
4. Save the one-time **Master Recovery Key** (`EE-OP-...`) offline in a password manager.
5. Once enrolled, `masterEnrollmentLocked` is set to `true`:
   * Public/legacy `/admin/bootstrap` and password-only `/admin/login` are disabled.
   * Subsequent `/admin` unlocks verify your hardware passkey + active device fingerprint + IP session binding.
   * Failed authentication attempts trigger an IP + device strike counter (permanent ban on 2 failed password/recovery/assertion attempts, or immediate permanent ban on forged tokens, device/IP hijack mismatches, or privilege escalation probes).

---

## How Transactions & Settlement Modes Work

### 1. P2P Crypto <-> ETB Orders
* Verified **Tier 1+** users (or merchants) trade `USDT`, `USDC`, `ETH`, or `BTC` against Ethiopian Birr (`ETB`).
* **Asymmetric Protection:** The crypto seller funds/locks the escrow first (`FUNDED`) before the ETB buyer is shown the destination rail details and payment memo (`EE-...`).
* **Crypto Seller Fee:** Configurable in `/admin` (`cryptoSellerFeeRate`, default `10%` / `0.10`), calculated explicitly on crypto deals and recorded in `feeRevenues`.
* **No Timeout Auto-Release on Crypto:** P2P crypto orders never auto-release when timers expire; unresolved orders must go to Arbitration or Admin override.

### 2. Settlement Modes
* **`DIRECT_P2P` Mode:** Buyer sends ETB directly to the seller's configured Telebirr / CBE / Abyssinia / Dashen account with the generated `EE-...` memo, submits the transaction reference/SMS, and the seller confirms receipt to release the trade.
* **`OPERATOR_HOLDING` Mode:** Buyer sends ETB to the active Operator holding account configured in `/admin`. The Admin inspects the incoming bank/wallet transfer, clicks **Confirm Held in Bank**, and after both sides fulfill terms, clicks **Dispatch Payout** (or resolves disputes directly).

### 3. Universal Multi-Niche Contracts
Supports `FREELANCE_SOFTWARE`, `DESIGN_MEDIA`, `ECOMMERCE_GOODS`, `REAL_ESTATE_RENTAL`, `AUTOMOTIVE_MACHINERY`, `AGRICULTURE_COMMODITIES`, `DIGITAL_ASSETS_DOMAINS`, `LOCAL_SERVICES`, `LOGISTICS_FREIGHT`, and `CUSTOM` contracts with milestone definitions hashed into a canonical SHA-256 `termsHash` verifiable client-side via WebCrypto.

---

## Optional Android SMS Auto-Verification

If you run an Android SMS-forwarder app on the phone receiving ETB payments (Telebirr / CBE):

* **Endpoint:** `POST /api/webhooks/etb-sms`
* **Header:** `x-webhook-secret: <ETHIO_ESCROW_WEBHOOK_SECRET>` (or HMAC-SHA256 signature header `x-ethio-escrow-signature`)
* **JSON Payload:**

```json
{
  "sender": "Telebirr",
  "message": "Confirmed. You received ETB 12,500.00 ... Memo: EE-1042 ... Txn ID: TX981234AB",
  "receivedAt": "2026-12-14T10:00:00Z"
}
```

When the webhook verifies the secret, matches the `EE-...` payment memo and ETB amount (within a 1 ETB rounding tolerance), and checks that the transaction reference has not been used on another escrow, the order is automatically marked `PROOF_SUBMITTED` and logged in the escrow audit trail.

---

## Security & Anti-Scam Architecture

* **Auth & Session Hardening:** Passwords hashed with `crypto.scryptSync` and random 16-byte salts. User JWTs carry a `tokenVersion` checked on every request so Operator session revocation takes effect immediately. Tokens are kept strictly in memory (`localStorage` never stores auth tokens or private user data).
* **Concurrency & Double-Spend Prevention:**
  * Mandatory `Idempotency-Key` header (16–128 chars) on financial mutations.
  * Per-escrow mutex lock (`withEscrowLock`) and per-user balance mutex lock (`withUserLock`) preventing concurrent double-withdrawals or conflicting state transitions.
  * Duplicate ETB receipt/SMS references and on-chain transaction hashes are blocked across all escrows.
* **Integrity & Conflict-of-Interest Controls:**
  * Canonical SHA-256 `termsHash` is re-verified before releasing or resolving escrows.
  * Self-escrow, self-trade, and arbitration by any escrow participant are rejected server-side.
  * Self-registration cannot grant `ARBITRATOR` role or `Tier 2` KYC status (both require Operator Admin governance).
* **Emergency & Fraud Controls:**
  * Either party can freeze an active order to `DISPUTED` via `POST /api/escrows/:id/report`.
  * The Operator Admin can enable a **Global Emergency Platform Freeze**, freeze/unfreeze individual accounts, revoke user tokens, permanently ban IPs/devices/accounts, or execute escrow force-actions (`FREEZE_TO_DISPUTE`, `APPROVE_PROOF`, `FORCE_REFUND_BUYER`, `FORCE_RELEASE_PAYOUT`).

---

## Google Play Store (TWA) & Legal Compliance

The project includes the endpoints and screens required for packaging as an Android Trusted Web Activity (TWA) via **PWABuilder** or **Bubblewrap**:

* **Digital Asset Links:** `GET /.well-known/assetlinks.json` serves `delegate_permission/common.handle_all_urls` for `ANDROID_TWA_PACKAGE_NAME` and `ANDROID_TWA_SHA256_FINGERPRINT`.
* **Web App Manifest & Service Worker:** `/manifest.webmanifest` and `/sw.js` (caches static UI assets only; explicitly bypasses `/api/*`, `/admin`, and `/.well-known/*`).
* **Policy Pages & Account Deletion:**
  * `/privacy` — Privacy & Data Safety disclosure
  * `/terms` — Anti-Scam Terms & Escrow Rules
  * `DELETE /api/auth/me` — Self-service account & profile deletion (blocked while the user has active escrows or unclaimed balances so funds are never lost)

---

## Deployment Notes

* **Persistent VM / VPS / Docker / Cloud Run with Persistent Disk (Recommended):**
  * By default, state is stored atomically in `data/ethio-escrow-db.json` (gitignored). Ensure `data/` is on a persistent volume/disk so user accounts, escrows, audit logs, and Admin passkey credentials survive restarts.
* **Vercel (`vercel.json` & `api/[...path].ts`):**
  * On Vercel serverless, `store.ts` automatically writes to `/tmp/ethio-escrow-data`, which is **ephemeral** and resets between cold starts. For multi-instance or serverless production hosting, migrate `src/server/store.ts` to an external database (such as PostgreSQL or Firestore).
* **Important Launch Checklist:**
  1. Set `ETHIO_ESCROW_JWT_SECRET`, `ETHIO_ESCROW_ADMIN_EMAIL`, `ETHIO_ESCROW_ADMIN_PASSCODE`, `ETHIO_ESCROW_OWNER_SEAL`, and `ETHIO_ESCROW_ENABLE_DEMO=false`.
  2. Deploy over HTTPS and immediately enroll your Face ID / Fingerprint at `/admin` to lock ownership.
  3. After uploading your `.aab` to Google Play Console, copy the **App signing** SHA-256 fingerprint into `ANDROID_TWA_SHA256_FINGERPRINT`.

---

## Project Structure

```text
.
├── server.ts                          # Express + Vite dev/prod server entry (port 3000)
├── index.html                         # User app HTML shell
├── admin.html                         # Isolated Admin Command HTML shell
├── vercel.json                        # Vercel routing config
├── api/
│   └── [...path].ts                   # Vercel serverless Express bridge
├── contracts/
│   └── EthioEscrowVault.sol           # Optional Solidity ^0.8.24 non-custodial vault contract
├── public/
│   ├── .well-known/assetlinks.json    # Static fallback template (overridden dynamically by server)
│   ├── manifest.webmanifest           # PWA / TWA manifest
│   ├── sw.js                          # Offline-safe Service Worker (ignores /api, /admin, /.well-known)
│   ├── icon.svg
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
└── src/
    ├── server/
    │   ├── app.ts                     # Helmet, Permissions-Policy, Asset Links, /admin headers, /api
    │   ├── payments.ts                # ETB receipt parser, SMS checks, viem EVM RPC verification
    │   ├── routes.ts                  # Auth, account deletion, P2P, escrows, webhooks, /admin APIs
    │   ├── security.ts                # scrypt, HMAC JWT, device binding, firewall, idempotency
    │   ├── store.ts                   # Atomic JSON store + per-escrow & per-user mutex locks
    │   └── types.ts                   # Backend domain & security types
    ├── lib/
    │   ├── api.ts                     # User API client (15s timeout, GET retries, WebCrypto hash)
    │   ├── adminApi.ts                # Isolated Admin API client + WebAuthn device fingerprint
    │   └── web3.ts                    # MetaMask / EIP-1193 wallet connector
    ├── hooks/
    │   └── usePWAInstall.ts           # Install prompt & iOS Safari instructions
    ├── types/
    │   └── escrow.ts                  # Shared UI models & 10-niche contract templates
    ├── components/
    │   ├── AdminDashboardView.tsx     # Isolated Operator Admin Command UI
    │   ├── ArbitrationView.tsx        # Dispute evidence review & BPS ruling UI
    │   ├── AuthModal.tsx              # Sign-in, registration, support profile & security PIN
    │   ├── ErrorBoundary.tsx          # Crash recovery boundary
    │   ├── LegalSupportModal.tsx      # Privacy, Terms, Support & Delete Account modal
    │   ├── P2PDeskView.tsx            # P2P Crypto <-> ETB orderbook & calculator
    │   ├── SecurityView.tsx           # WebCrypto terms verifier & contract reference
    │   ├── UniversalEscrowView.tsx    # 10-niche & milestone contract builder
    │   └── VaultsView.tsx             # Escrow actions, receipt verifier, chat, scam report & claims
    ├── App.tsx                        # Main user application shell (lazy-loaded tabs, public cache)
    ├── AdminPortalApp.tsx             # Isolated Operator Admin shell (/admin)
    ├── main.tsx                       # User app entrypoint
    └── admin-main.tsx                 # Isolated Admin portal entrypoint
```

---

## License

Private / Proprietary unless specified otherwise by the repository owner.
