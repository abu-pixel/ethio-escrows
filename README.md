# Ethio-Escrow

**Non-Custodial P2P Crypto Exchange & Universal Multi-Niche Escrow Platform**  
Engineered for **Android 8.0+**, **iOS 12.0+**, and **all modern desktop and mobile web browsers** as an installable Progressive Web App backed by a security-hardened Express API and Solidity smart vault.

---

## System Architecture

Ethio-Escrow separates value custody, coordination logic, and cross-platform access across three layers:

```text
+-----------------------------------------------------------------------------+
|                  LAYER 3: PROGRESSIVE WEB APP (React + Vite)                |
|        Android 8.0+ Chrome  |  iOS 12.0+ Safari  |  Desktop Browsers        |
|  - Responsive desktop table/inspector + thumb-zone mobile bottom bar        |
|  - Volatile JS memory Bearer auth (never written to localStorage)           |
|  - WebCrypto SHA-256 independent terms verification + UUID Idempotency-Key  |
+--------------------------------------+--------------------------------------+
                                       | HTTPS + Bearer Token + Idempotency-Key
                                       v
+-----------------------------------------------------------------------------+
|                LAYER 2: HARDENED EXPRESS API (server.ts)                    |
|  - Helmet HTTP headers + tiered express-rate-limit + Zod schema validation  |
|  - scrypt password hashing + constant-time HMAC-SHA256 JWT verification     |
|  - Per-escrow async mutex locks + atomic precondition state transitions     |
|  - Pull-payment claimable balance ledger + immutable Escrow AuditLog        |
+--------------------------------------+--------------------------------------+
                                       | Canonical Terms Digest + Escrow ID
                                       v
+-----------------------------------------------------------------------------+
|               LAYER 1: ON-CHAIN VAULT (contracts/EthioEscrowVault.sol)      |
|  - Non-custodial ETH/Native & ERC-20 (USDT/USDC) escrow lockups             |
|  - Pull-over-push withdrawals (claimableBalances) + ReentrancyGuard         |
|  - Balance-delta checks blocking fee-on-transfer token exploits             |
|  - Role-restricted arbitration (ARBITRATOR_ROLE) for DISPUTED escrows only  |
+-----------------------------------------------------------------------------+
```

---

## Supported Work Fields & P2P Rails

### P2P Crypto <-> ETB Exchange
* **Assets:** `USDT`, `USDC`, `ETH`, `BTC` across `Polygon`, `Arbitrum`, `Tron TRC-20`, `Ethereum`, and `BSC`
* **Ethiopian Payment Rails:** `Telebirr`, `CBE Birr`, `CBE Bank Transfer`, `Bank of Abyssinia`, `Dashen / Amole`
* **Asymmetric Safety Rule:** Crypto is locked before fiat transfer begins and never auto-releases on timeout without seller confirmation or arbitrator ruling.

### Universal Niche Escrows
* `FREELANCE_SOFTWARE` — Software & IT Engineering milestones
* `DESIGN_MEDIA` — Design, branding, and commercial creative rights
* `ECOMMERCE_GOODS` — Physical goods and courier verification
* `REAL_ESTATE_RENTAL` — Security deposits and title transfer holds
* `AUTOMOTIVE_MACHINERY` — Vehicles, VIN/chassis, and mechanical inspection holds
* `AGRICULTURE_COMMODITIES` — Coffee, sesame, dry-port weighbridge & moisture checks
* `DIGITAL_ASSETS_DOMAINS` — Domains, EPP transfers, and IP assignment
* `LOCAL_SERVICES` — Contracting, solar, and on-site trades
* `LOGISTICS_FREIGHT` — Corridor freight and customs clearing
* `CUSTOM` — Custom bilateral agreements

---

## Zero-Trust Security Safeguards

1. **Pull-Over-Push Withdrawals:** Released or refunded funds accumulate in `claimableBalances` and are withdrawn on demand (`POST /api/balances/withdraw` and `withdraw(token)` on-chain), preventing push-payment DoS attacks.
2. **Mandatory Idempotency-Key:** All financial POST routes require a 16–128 char `Idempotency-Key` bound to `(userId, endpoint)` to prevent duplicate execution on unstable mobile networks.
3. **Concurrency-Locked State Machine:** `withEscrowLock` serializes transitions per escrow ID and enforces strict role + status preconditions (`CREATED -> FUNDED -> PROOF_SUBMITTED -> COMPLETED / DISPUTED / REFUNDED`).
4. **Volatile Session Tokens & Scrypt Hashing:** Passwords use `crypto.scryptSync` with random 16-byte salts; HMAC-SHA256 Bearer tokens are held strictly in React memory (never `localStorage`) and verified with `crypto.timingSafeEqual`.
5. **Cryptographic Agreement Binding:** Every escrow generates a deterministic SHA-256 digest over canonical sorted contract fields, verifiable independently in the browser via WebCrypto.

### Complete Platform Capabilities
* **Merchant P2P Offer Desk & Calculator:** Live ETB benchmark strip, two-way Crypto <-> ETB trade calculator, merchant offer creation, pause/resume/removal, and seller receiving instructions (`Telebirr`, `CBE`, `Abyssinia`) displayed once escrows are funded.
* **Multi-Milestone Universal Contracts:** Phased deliverable milestone builder bound directly into the canonical SHA-256 `termsHash`.
* **In-Escrow Coordination & Dispute Pack:** Live deadline countdowns, counterparty chat (`messages`), two-sided dispute counter-evidence (`evidenceItems`), 1–5 star counterparty reputation scoring, and downloadable JSON verified deal receipts.

---

## Repository Structure

```text
.
├── server.ts                          # Express + Vite local dev/prod server on port 3000
├── vercel.json                        # Vercel build & SPA/API routing config
├── api/
│   └── [...path].ts                   # Vercel serverless catch-all Express adapter
├── contracts/
│   └── EthioEscrowVault.sol           # Solidity ^0.8.24 non-custodial vault contract
├── public/
│   ├── manifest.webmanifest           # PWA manifest for Android 8+ & iOS 12+ install
│   ├── sw.js                          # Offline-safe Service Worker (never caches /api/*)
│   ├── icon.svg
│   ├── apple-touch-icon.png
│   ├── pwa-192x192.png
│   └── pwa-512x512.png
└── src/
    ├── server/
    │   ├── app.ts                     # Hardened Express app factory (Helmet, rate limits, /api)
    │   ├── types.ts                   # Server domain & store types
    │   ├── security.ts                # Scrypt, HMAC JWT, rate limiters, idempotency guard
    │   ├── store.ts                   # Atomic file-backed store (/tmp on Vercel) & mutex locks
    │   └── routes.ts                  # Auth, P2P desk, chat, evidence, ratings, arbitration APIs
    ├── types/escrow.ts                # Frontend models & 10-niche template catalog
    ├── lib/api.ts                     # Authenticated + idempotent API & WebCrypto client
    ├── hooks/usePWAInstall.ts         # Android/Desktop install prompt + iOS Safari guide
    ├── components/
    │   ├── AuthModal.tsx              # Sign-in, registration, receiving rails, 2FA PIN & roles
    │   ├── P2PDeskView.tsx            # P2P Crypto <-> ETB orderbook, calculator & my offers
    │   ├── UniversalEscrowView.tsx    # Multi-niche + milestone builder & SHA-256 preview
    │   ├── VaultsView.tsx             # Pull-payment balance desk, chat, evidence, ratings & receipts
    │   ├── ArbitrationView.tsx        # Role-restricted dispute evidence review & BPS ruling console
    │   └── SecurityView.tsx           # WebCrypto hash verifier & Solidity contract view
    └── App.tsx                        # Adaptive 3-zone desktop & mobile thumb-bar shell
```

---

## Quickstart & Deployment

```bash
npm install
npm run dev
```

Open `http://localhost:3000` on desktop, Android 8+ Chrome, or iOS 12+ Safari (use **Share -> Add to Home Screen** on iOS or **Install App** on Android/Chrome to install as a standalone app).

For production builds:
```bash
npm run build
NODE_ENV=production npm start
```

### Vercel Deployment Notes
Set `ETHIO_ESCROW_JWT_SECRET` and `ETHIO_ESCROW_WEBHOOK_SECRET` in your Vercel Project Environment Variables. Note that Vercel serverless functions use ephemeral `/tmp` storage unless connected to an external database (e.g. PostgreSQL / Neon / Supabase) for durable cross-invocation persistence.

