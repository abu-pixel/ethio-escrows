# Ethio-Escrow — Standalone Admin App (`EE Command` · No Web Version)

Isolated **Operator Command & Live Monitoring** app repository for **Ethio-Escrow**. This app has **no web version**—it can only be accessed after downloading and installing it onto your **phone Home Screen** or **laptop Desktop** (web browser visits show only the download screen, and all `/api/admin/*` endpoints unconditionally return `HTTP 403` to regular browser tabs).

The public **Users App** lives in its own separate **`ethio-escrow-users`** repository.

## Running as a Downloaded Phone or Laptop App

1. **Android Phone (USB — Zero Errors):**
   ```bash
   npm install && npm run dev
   adb reverse tcp:3001 tcp:3001
   ```
   Open `http://localhost:3001` in Android Chrome -> tap **Install Admin App** -> open **EE Command** from your Home Screen.
2. **Laptop Desktop App (Electron Window — `electron/main.cjs`):**
   ```bash
   npm run dev
   # In a second terminal:
   npm run desktop:run
   ```
   Launches **EE Command** inside its own dedicated desktop window with zero browser chrome.
3. **iPhone / iPad (Safari):** Open your HTTPS Admin host -> tap **Share** -> **Add to Home Screen** -> launch **EE Command**.
4. **Windows / macOS / Linux Laptop (Standalone Shell):** Click **Install Admin App** -> open directly from your Desktop / Applications folder.
5. **Native Android APK (`capacitor.config.json` Included):**
   ```bash
   npm run mobile:sync
   npx @capacitor/cli add android
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   ```

## Instant Open Access & Progressive Security Hardening

* **Default `OPEN` Mode:** Out of the box, opening **EE Command** logs you straight into the operator console with zero password or email required.
* **Tighten Security Anytime:** Inside **Security & Firewall -> Admin Access Security**, raise protection anytime from `OPEN` -> `PASSCODE` -> `BIOMETRIC` (Face ID / Touch ID / Fingerprint) -> `FORTRESS`.

## Connecting Live Data with `ethio-escrow-users`

Set **identical** values in both **`ethio-escrow-admin`** and **`ethio-escrow-users`**:

1. `ETHIO_ESCROW_JWT_SECRET` (same `>= 32` char secret)
2. **Either** `DATABASE_URL` (same Neon Postgres connection string) **or** `ETHIO_ESCROW_DATA_DIR` (same persistent volume/folder).
