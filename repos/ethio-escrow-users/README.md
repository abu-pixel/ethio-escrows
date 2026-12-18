# Ethio-Escrow — Users App (Phone & Laptop App Only · No Web Version)

Standalone **Users Application** repository for **Ethio-Escrow**. This project has **no web version**—it functions strictly as a **downloaded / installed app on your phone or laptop** (if anyone wants service, they must download and open the app on their phone or laptop).

The Admin Operator dashboard lives in its own separate **`ethio-escrow-admin`** repository (`/admin` and `/api/admin/*` return `404` here).

## Zero-Web-Version Policy (Strict Device App Lock)

* **Zero Browser Service (`DownloadAppGate` + `HTTP 403`):** Visiting the host in a standard Chrome/Safari tab renders **only** the **Download & Install App** screen—zero P2P orderbooks, escrows, registration forms, or services exist on the web, and all `/api/*` service endpoints unconditionally return `HTTP 403` to regular browser tabs.
* **Unlocked Inside the Downloaded Device App:** Once installed onto a phone Home Screen (`display-mode: standalone`), packaged as a native Android/iOS Capacitor app (`capacitor.config.json`), or launched as a Laptop Desktop App (`electron/main.cjs` / installed desktop shell), Account Creation, Sign-In, P2P Trading, Universal Escrows, and the External Crypto App Bridge unlock immediately.

## Easy, Error-Free Ways to Run on Your Phone & Laptop

1. **Android Phone (USB — Best Local Testing, Zero SSL Errors):**
   ```bash
   npm install && npm run dev
   adb reverse tcp:3000 tcp:3000
   ```
   Open `http://localhost:3000` on your Android phone -> tap **Install App** -> launch **EthioEscrow** from your home screen. (`localhost` via USB unlocks full Camera QR, WebCrypto, Biometrics, and 1-tap Chrome install!)
2. **Laptop Desktop App (Electron Window — `electron/main.cjs`):**
   ```bash
   npm run dev
   # In a second terminal:
   npm run desktop:run
   ```
   Opens **Ethio-Escrow** directly as a dedicated native desktop window with zero browser tabs.
3. **Android Phone / iPhone / Laptop over HTTPS:**
   * **Android Chrome:** Tap **Install Now** (or Menu `⋮` -> **Install app**) -> launch **EthioEscrow**.
   * **iPhone / iPad Safari:** Tap **Share** -> **Add to Home Screen** -> launch **EthioEscrow**.
   * **Windows / macOS / Linux Laptop:** Click **Install App** in your installer bar -> run from your Desktop / Applications folder.
4. **Native Android APK / iOS App (`capacitor.config.json` Included):**
   ```bash
   npm run mobile:sync
   npx @capacitor/cli add android
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   ```
   Set `VITE_API_BASE_URL=https://your-api-domain.com` when building native binaries.

## Connecting Live Data with `ethio-escrow-admin`

Set **identical** values in both **`ethio-escrow-users`** and **`ethio-escrow-admin`**:

1. `ETHIO_ESCROW_JWT_SECRET` (same `>= 32` char secret)
2. **Either** `DATABASE_URL` (same Neon Postgres string) **or** `ETHIO_ESCROW_DATA_DIR` (same persistent volume/folder).

## Key Features Included

* **34 Ethiopian Payment Methods:** Telebirr, CBE Birr, CBE Transfer, Bank of Abyssinia, Dashen / Amole, Awash / AwashBirr, Coopbank, Oromia Bank, Tsehay Bank, M-PESA Ethiopia, Wegagen, Hibret, NIB, Zemen, Bunna, Berhan, Abay, Enat, Lion, Addis, Global, ZamZam, Hijra, Shabelle, Siinqee, Ahadu, Amhara, Tsedey, Goh Betoch, Gadaa, Rammis, HelloCash, Kacha, and Chapa.
* **Dual Fee Policy:** **5%** in-app fee (P2P, Multi-Niche Escrows, Peer Transfers) and **10%** fee on external sends to apps like Bybit, MEXC, or Binance (`0%` on receiving deposits).
* **Zero-Typing Address Safeguards:** QR Scan, Clipboard URI/Checksum Paste, or Web3 `personal_sign` only—no manual typing mistakes.
