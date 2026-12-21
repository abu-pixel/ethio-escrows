# Ethio-Escrow — Guaranteed Step-by-Step Master Guide

A simple, **P2P-first** crypto app for buying and selling safely with Ethiopian Birr (Telebirr, CBE, and 34 Ethiopian banks and wallets).

Every command in this guide has been checked against the real project files so you can **push, clone, split into 2 separate apps, run locally, test on your phone, collect fees into your own crypto wallets, and launch with zero guesswork.**

> **Important Rule — App-Only (No Website Version):**
> Neither app works inside a normal web browser. If anyone opens the link in Chrome or Safari, they only see a **Download the App** screen and the server blocks browser API calls (`HTTP 403`). Always test and use it as an **installed phone app** or **desktop app window** (Step 5).

---

## Quick Start (3-Minute Proof That Everything Works)

Already inside this project folder? Run these exact commands to confirm everything builds cleanly:

```bash
node -v               # Must be v22.14.0 or newer
npm install
npm run lint          # Must exit with zero errors
npm run build         # Builds Users App
npm run admin:build   # Builds Admin App
```

If all 5 lines succeed, your project is 100% healthy. Follow the numbered steps below in exact order.

---

## What You Need Installed Once

| Tool | Required Version | Check Command | Download |
| --- | --- | --- | --- |
| **Node.js** | **22.14+ (22 LTS)** | `node -v` | https://nodejs.org |
| **npm** | Included with Node | `npm -v` | — |
| **Git** | Any recent version | `git --version` | https://git-scm.com |
| **Android `adb`** *(optional)* | For USB phone testing | `adb version` | Android Studio / Platform Tools |

> **Why Node.js 22.14+ matters:** Both `npm start` (`node server.ts` / `node admin-server.ts`) and the built-in SQLite database (`node:sqlite`) run natively on Node 22.14+ with zero extra build tools.

---

## The Two Apps Inside This Project

Run **`npm run split:repos`** (Step 3) and this single master repo generates **two clean, independent apps**:

| Generated Folder | Who Uses It | Default Port | Main Screens |
| --- | --- | --- | --- |
| `repos/ethio-escrow-users` | Your customers | `3000` | **Buy & Sell** (P2P), **My Trades**, **Send & Receive**, **Other Deals**, **Help**, **My Account & Banks** |
| `repos/ethio-escrow-admin` | Only you (Owner) | `3001` | **Payments**, **Live Orders**, **Bank & Fees**, **Users**, **Earnings & Fee Wallets**, **Safety & Lock** |

Admin files (`AdminDashboardView.tsx`, `AdminUserDetailsPanel.tsx`, `admin-server.ts`) are automatically stripped out of the Users app.

---

## Step 1 — Push This Single Master Repo to GitHub

1. Open https://github.com/new.
2. Repository name: **`ethio-escrow-master`**.
3. Choose **Private**.
4. **Leave all checkboxes EMPTY** (no README, no .gitignore, no license).
5. Click **Create repository** and copy your repo URL.
6. Inside this project's root folder, run:

```bash
git init
git add .
git status
```

**Safety Check:** Look at `git status` before committing. Confirm that **`.env`**, **`node_modules/`**, **`data/`**, and **`repos/`** are **NOT** listed. *(The included `.gitignore` blocks all of them automatically.)*

Now commit and push:

```bash
git commit -m "Ethio-Escrow master project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ethio-escrow-master.git
git push -u origin main
```

---

## Step 2 — Clone That Exact Repo & Run Locally

Use these exact steps on your laptop (or any new computer):

### 2A. Clone & enter the folder
```bash
git clone https://github.com/YOUR-USERNAME/ethio-escrow-master.git
cd ethio-escrow-master
```

### 2B. Create `.env` from `.env.example`

**Mac / Linux:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
copy .env.example .env
```

Generate one strong random secret key (32+ characters):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Open `.env` and paste that key right after `ETHIO_ESCROW_JWT_SECRET=`.
*(You can leave `DATABASE_URL` blank for local testing—the app creates a local database automatically inside `./data`.)*

### 2C. Install & verify clean build
```bash
npm install
npm run lint
npm run build
npm run admin:build
```

### 2D. Start the servers
Open **two terminals** inside `ethio-escrow-master`:

```bash
# Terminal 1 — Users App (port 3000)
npm run dev
```

```bash
# Terminal 2 — Admin App (port 3001)
npm run admin:dev
```

Verify both servers are alive (no browser needed):
```bash
curl http://127.0.0.1:3000/api/health
curl http://127.0.0.1:3001/api/health
```
Both should respond with `"ok"` / HTTP `200`. *(To stop either server, press `Ctrl + C`.)*

---

## Step 3 — Split Safely Into 2 Separate Permanent GitHub Repos

> **Critical Safety Warning (Read Once, Save Yourself Trouble):**
> Every time you run **`npm run split:repos`**, it **completely deletes and rebuilds** the `repos/` folder from scratch.
> Therefore: **never keep your only `.env`, `data/`, or `.git` folder inside `repos/`.**
> Always copy the two generated folders **out** into permanent sibling folders right next to `ethio-escrow-master`.

### 3A. Generate the split folders
From inside `ethio-escrow-master`:
```bash
npm run split:repos
```
You will see:
```text
Successfully generated separated repositories:
 - Users Repo: .../repos/ethio-escrow-users
 - Admin Repo: .../repos/ethio-escrow-admin
```

### 3B. Move both folders OUT to permanent locations

**Mac / Linux:**
```bash
cp -R repos/ethio-escrow-users ../ethio-escrow-users
cp -R repos/ethio-escrow-admin ../ethio-escrow-admin
```

**Windows (PowerShell):**
```powershell
Copy-Item -Recurse repos\ethio-escrow-users ..\ethio-escrow-users
Copy-Item -Recurse repos\ethio-escrow-admin ..\ethio-escrow-admin
```

Your laptop now has 3 clean folders side by side:
```text
your-projects/
  ethio-escrow-master/   <-- Master source (edit here, run split:repos here)
  ethio-escrow-users/    <-- Permanent Users App repo
  ethio-escrow-admin/    <-- Permanent Admin App repo
```

### 3C. Verify BOTH permanent apps build with zero errors
```bash
cd ../ethio-escrow-users
npm install
npm run lint
npm run build

cd ../ethio-escrow-admin
npm install
npm run lint
npm run build
```
*(Return to `../ethio-escrow-master` when finished.)*

### 3D. Create 2 empty repos on GitHub
Go to https://github.com/new (leave all checkboxes **EMPTY** on both):
1. `ethio-escrow-users`
2. `ethio-escrow-admin` *(set to **Private**)*

### 3E. Push each permanent repo separately

**Push Users App:**
```bash
cd ../ethio-escrow-users
git init
git add .
git commit -m "Ethio-Escrow Users App"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ethio-escrow-users.git
git push -u origin main
```

**Push Admin App:**
```bash
cd ../ethio-escrow-admin
git init
git add .
git commit -m "Ethio-Escrow Admin App"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ethio-escrow-admin.git
git push -u origin main
```

### 3F. How to SAFELY update your 2 repos later (Zero Data Loss)
Whenever you make changes inside `ethio-escrow-master`:

1. Regenerate inside `ethio-escrow-master`:
   ```bash
   npm run split:repos
   ```
2. Copy ONLY code files into your permanent repos (never touching `.git`, `.env`, `node_modules`, or `data`):

   **Mac / Linux:**
   ```bash
   rsync -av --delete \
     --exclude '.git' --exclude '.env' --exclude 'node_modules' --exclude 'data' \
     repos/ethio-escrow-users/ ../ethio-escrow-users/

   rsync -av --delete \
     --exclude '.git' --exclude '.env' --exclude 'node_modules' --exclude 'data' \
     repos/ethio-escrow-admin/ ../ethio-escrow-admin/
   ```

   **Windows (PowerShell):**
   ```powershell
   robocopy repos\ethio-escrow-users ..\ethio-escrow-users /E /XD .git node_modules data /XF .env
   robocopy repos\ethio-escrow-admin ..\ethio-escrow-admin /E /XD .git node_modules data /XF .env
   ```

3. Run `npm install && npm run lint && npm run build`, then `git add . && git commit -m "Update" && git push` inside each updated repo.

---

## Step 4 — Connect Live Data Between Users & Admin (`.env`)

For your Admin app to see every user, live order, fee wallet, and alert from your Users app immediately, copy `.env.example` to `.env` inside **both** `ethio-escrow-users` and `ethio-escrow-admin`, and make sure these values match **character for character**:

### Option A — Same Laptop / VPS / Docker (Fastest, Free)
```env
ETHIO_ESCROW_JWT_SECRET=PASTE_YOUR_SAME_32_PLUS_CHAR_SECRET_HERE
ETHIO_ESCROW_IDENTITY_PEPPER=PASTE_SAME_OPTIONAL_SECRET_HERE
ETHIO_ESCROW_DATA_DIR=/FULL/PATH/TO/ethio-shared-data
ETHIO_ESCROW_ENABLE_DEMO=false
```
*(Use an **absolute path** — e.g. `/Users/you/ethio-shared-data` on Mac, `/home/you/ethio-shared-data` on Linux, or `C:\ethio-shared-data` on Windows — so both apps read and write the exact same database file.)*

### Option B — Cloud / 2 Separate Hosts (Recommended for Live Launch)
```env
ETHIO_ESCROW_JWT_SECRET=PASTE_YOUR_SAME_32_PLUS_CHAR_SECRET_HERE
ETHIO_ESCROW_IDENTITY_PEPPER=PASTE_SAME_OPTIONAL_SECRET_HERE
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
ETHIO_ESCROW_ENABLE_DEMO=false
```

**Important Port Values:**
- Inside **`ethio-escrow-users/.env`**: `PORT=3000`
- Inside **`ethio-escrow-admin/.env`**: `ADMIN_PORT=3001`

**Other Useful Optional Variables:**
- `VITE_API_BASE_URL` — Full HTTPS URL of your live API (required when building `.apk` / `.ipa` store packages).
- `ALLOWED_APP_ORIGINS` — Comma-separated allowed app origins (e.g. `https://app.yourdomain.com,capacitor://localhost`).
- `ETHIO_ESCROW_WEBHOOK_SECRET` — Secret header for Android Telebirr/CBE SMS webhooks (`/api/webhooks/etb-sms`).
- `ETHIO_ESCROW_DEPOSIT_<NETWORK>` — Override receiving deposit addresses (`POLYGON`, `ARBITRUM`, `BASE`, `ETHEREUM`, `BSC`, `TRON_TRC20`, `BITCOIN`, `TON`, `SOLANA`). *(If blank, valid addresses are generated automatically.)*

> **Note:** Always restart a running server (`Ctrl + C`, then `npm run dev` or `npm start`) after editing `.env`.

---

## Step 5 — Run & Test on Your Phone or Laptop

Normal web browsers are blocked on purpose. Use one of these **3 guaranteed ways**:

### Way 1 — Laptop Desktop App Window (Fastest Right Now)
Start the backend server in **Terminal 1** (`npm run dev`), then open the desktop window in **Terminal 2**:

| App & Computer | Command in Terminal 2 |
| --- | --- |
| **Users App** (from master or `ethio-escrow-users`) | `npm run desktop:run` |
| **Admin App** on **Mac / Linux** (from master) | `npm run desktop:admin` |
| **Admin App** on **Mac / Linux** (from `ethio-escrow-admin`) | `npm run desktop:run` |
| **Admin App** on **Windows PowerShell** (from master or `ethio-escrow-admin`) | `$env:ETHIO_ESCROW_DESKTOP_APP="admin"; npx electron electron/main.cjs` |

*(The first time `npx electron` runs, npm downloads Electron automatically—just wait a moment.)*

### Way 2 — Android Phone via USB Cable (Best Mobile Test)
1. On your Android phone, turn on **Developer Options → USB Debugging** and plug in the USB cable.
2. Start the server (`npm run dev` inside `ethio-escrow-users` or `ethio-escrow-admin`).
3. In a second terminal on your computer:
   ```bash
   adb devices                      # Confirm your phone shows "device"
   adb reverse tcp:3000 tcp:3000    # Link Users App
   adb reverse tcp:3001 tcp:3001    # Link Admin App
   ```
4. Open Chrome on your phone at `http://localhost:3000` (Users) or `http://localhost:3001` (Admin).
5. Tap **Install App** (or Chrome menu **⋮ → Add to Home screen / Install app**).
6. Close Chrome and open the installed app icon from your phone's home screen.

### Way 3 — iPhone / iPad
1. Open your deployed **HTTPS** app URL in **Safari**.
2. Tap **Share → Add to Home Screen → Add**.
3. Open the app from your Home Screen icon.

---

### Guaranteed Fix — Why Chrome Cannot Download/Install the Admin App (Zero Code Changes · Users App Untouched)

If you **already installed the Users App** and it works great, **do NOT uninstall it and do NOT change any code.** Here is the exact reason Chrome on your phone refuses to install the Admin App — and the 100% guaranteed way to install it right next to your Users App with zero conflict:

#### Why Chrome Blocks Admin Install on the Same Link
1. **Same-Origin Conflict (`/admin` vs `/`):** Your installed Users App already owns `scope: "/"` on its domain/port (for example `localhost:3000` or your main shared URL). Android Chrome will **not** install a second app inside that same website when an app already covers `/`.
2. **Root Service Worker Excludes `/admin`:** Inside the combined server (`vite.config.ts`), `/admin` is intentionally excluded from the Users App's service worker (`navigateFallbackDenylist: [/^\/api\//, /^\/admin/, ...]`), so Chrome never sees a valid standalone installer on `/admin`.
3. **Plain Wi-Fi HTTP Is Blocked by Chrome:** Chrome only allows installing an app from **`https://`** or **`http://localhost`**. Opening `http://192.168.x.x:3001` over Wi-Fi hides the **Install App** button.
4. **Incognito & In-App Browsers Block Install:** Opening the link inside Telegram, WhatsApp, Email, or Chrome Incognito disables app installation completely.

> **Golden Rule:** Never install Admin from the Users URL (`/admin`) and never touch your working Users App. Always install Admin from its **own standalone server** on **port `3001` (`http://localhost:3001`)** or its **own separate `https://` link**.
>
> **Chrome PWA Recognition Fix (Already Applied — Admin Only, Users App Untouched):**
> - **Fixed on `/admin` (shared URL):** Removed the duplicate Users `<link rel="manifest" href="/manifest.webmanifest">` and Users dev service worker script that Vite was injecting into `/admin`, and added a dedicated **`/admin-sw.js`** service worker scoped strictly to `/admin`.
> - **Fixed on standalone Admin (`ethio-escrow-admin`):** Serves **1 exact manifest** (`id: "/?app=ee-admin"`, `start_url: "/"`, `scope: "/"`, `prefer_related_applications: false`), instant service worker (`skipWaiting`, `clientsClaim`, `Service-Worker-Allowed: /`), and explicit Vercel manifest/SW headers (`application/manifest+json`, `no-cache`). The misleading "open in real Chrome" error is also replaced with exact iframe / `/admin` / Chrome popup guidance.
> - **The 2 Guaranteed Ways to Install EE Command on Your Phone:**
>   1. **Standalone Link (Same speed as Users app):** Run `npm run admin:build` then `NODE_ENV=production npm run admin:start` (Windows PowerShell: `$env:NODE_ENV="production"; npm run admin:start`), run `adb reverse tcp:3001 tcp:3001`, and open **`http://localhost:3001`** (no `/admin`) in Chrome — or deploy **`ethio-escrow-admin`** to its own separate **`https://`** URL. (If Chrome skips the auto-popup after a prior dismiss, refresh once or tap **⋮ → Install app**.)
>   2. **Direct Android APK (Zero Chrome needed):** Inside **`ethio-escrow-admin`**, run `npm run mobile:sync && npx @capacitor/cli add android && npx @capacitor/cli open android`, build the APK in Android Studio, and install it directly on your phone.

#### Method 1 — Guaranteed Android Chrome Install via USB Cable (Right Now, Zero Hosting Needed)
Uses **port `3001`**, so Chrome treats **EE Command (Admin)** as a completely separate app from your Users App on **port `3000`**.

1. **Start the standalone Admin server** on your computer (Terminal 1):
   - From **`ethio-escrow-master`**:
     ```bash
     npm run admin:dev
     ```
   - *(Or from your split **`ethio-escrow-admin`** folder: `npm run dev`)*
   - Confirm you see: `Ethio-Escrow Standalone Admin App listening on http://localhost:3001`
2. **Plug in your Android phone** via USB cable with **Developer Options → USB Debugging** turned ON.
3. **Link port `3001` to your phone** (Terminal 2 on your computer):
   ```bash
   adb devices
   adb reverse tcp:3001 tcp:3001
   ```
   *(Make sure `adb devices` shows your phone followed by `device`. Do **not** touch port `3000` — your Users App stays untouched.)*
4. **Open normal Chrome on your phone** (NOT Incognito, NOT Samsung/Telegram in-app browser) and go to this **exact** address:
   ```text
   http://localhost:3001
   ```
   *(Do **not** type `/admin` at the end. Do **not** use `192.168.x.x:3001`.)*
5. **Wait 3 to 5 seconds**, then refresh the page **once** if needed so the Admin service worker finishes registering.
6. Tap **Install EE Admin Now** on the screen — **or** tap Chrome menu **⋮ → Install app** → **Install**.
7. **Close Chrome** and open the new **EE Command** icon from your phone's home screen.
   - You now have **two separate icons** side by side: **EthioEscrow** (Users) and **EE Command** (Admin).
   - Both keep working independently with zero conflict.

#### Method 2 — If Chrome Still Only Shows "Add to Home Screen" (Use Production Build)
If dev mode delays Chrome's **Install app** button on your phone, build the standalone Admin app once so the pre-built service worker and `admin-manifest.webmanifest` load immediately:

- **Mac / Linux (from `ethio-escrow-master`):**
  ```bash
  npm run admin:build
  NODE_ENV=production npm run admin:start
  ```
- **Windows PowerShell (from `ethio-escrow-master`):**
  ```powershell
  npm run admin:build
  $env:NODE_ENV="production"; npm run admin:start
  ```
- *(If you are inside your split **`ethio-escrow-admin`** folder, run `npm run build` then `NODE_ENV=production npm start` on Mac/Linux, or `$env:NODE_ENV="production"; npm start` on Windows PowerShell.)*

Then run `adb reverse tcp:3001 tcp:3001`, open **`http://localhost:3001`** in normal Android Chrome, wait 3 seconds, and tap **Install app**.

#### Method 3 — Install on Any Phone Without a Cable (Separate HTTPS Admin Link)
To install **EE Command** from Chrome on any phone anywhere in the world (with **no USB cable**):

1. Deploy your separated **`ethio-escrow-admin`** repo (Step 3) to its **own separate HTTPS link** — for example `https://admin.yourdomain.com` or its own separate cloud/Vercel project URL (different from your Users App URL).
2. In its environment settings, keep the **exact same** `ETHIO_ESCROW_JWT_SECRET`, `ETHIO_ESCROW_IDENTITY_PEPPER`, and `DATABASE_URL` (or shared `ETHIO_ESCROW_DATA_DIR`) as your Users App.
3. Open that separate **`https://`** Admin link directly in normal **Android Chrome** (no `/admin` at the end) → tap **Install EE Admin Now** or **⋮ → Install app**.
4. *(On **iPhone / iPad**, open that same separate `https://` link in **Safari** → **Share → Add to Home Screen → Add**.)*

#### Method 4 — Direct Android APK (100% Independent of Chrome)
If you want a real installable Android app file without using Chrome at all:
1. Inside **`ethio-escrow-admin`**, create/open `.env` and set your **running Admin server's real URL** (no `/admin` at the end, no trailing `/`):
   ```env
   VITE_API_BASE_URL=https://YOUR-LIVE-ADMIN-SERVER.com
   ```
2. **Verify your server URL first:** open `https://YOUR-LIVE-ADMIN-SERVER.com/api/health` in any browser. It must show JSON (`{"ok":true...}`), **not** a web page.
3. Build, sync, and open Android Studio:
   ```bash
   npm run build
   npx @capacitor/cli add android   # first time only
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   ```
   *(On Mac/Linux from **`ethio-escrow-master`**, use `npm run admin:build` instead of `npm run build` and make sure `capacitor.config.json` points `webDir` to `dist-admin`.)*
4. In Android Studio, build/install the APK directly onto your phone.

#### Fix: Admin APK Says "Could not read the server reply. Please check your connection and try again."
**Why this happens (exact cause):** The Admin APK was built with `VITE_API_BASE_URL` blank (or pointing at a web page instead of your Admin backend). Inside the phone APK, requests like `/api/admin/status` hit the phone's own bundled HTML page (`https://localhost/api/admin/status`) and got HTML back instead of JSON data.

**Exact fix (Admin only — Users App stays untouched):**
1. **Pull the latest code** (`src/lib/adminApi.ts`, `src/admin-main.tsx`, and `README.md`) to your computer (if you are in the split `ethio-escrow-admin` folder, copy those updated files in — or run `npm run split:repos` and copy with Step 3F without overwriting `.env` or `data/`).
   - Fixed in `src/lib/adminApi.ts`: now stops retrying endlessly on missing/HTML replies, tells you immediately when `VITE_API_BASE_URL` is missing or points to a web page, and fixes database export (`downloadDatabaseExport`) to use `resolveApiUrl(...)` + `X-App-Runtime`.
   - Fixed in `src/admin-main.tsx`: skips registering the web service worker inside the native Android APK so bundled assets cannot interfere.
2. **Set `VITE_API_BASE_URL` inside `ethio-escrow-admin/.env`** (must be **baked in at build time** — changing `.env` on the server alone does NOT update an already-built APK):
   ```env
   VITE_API_BASE_URL=https://YOUR-LIVE-ADMIN-SERVER.com
   ```
   - Do **not** put `/admin` or `/` at the end of the URL.
   - Check `https://YOUR-LIVE-ADMIN-SERVER.com/api/health` in any browser first — confirm it returns JSON (`ok: true`), **not** HTML.
   - Make sure your live Admin backend has `https://localhost,capacitor://localhost` reachable (both are already allowed automatically by the server; add any extra custom origins to `ALLOWED_APP_ORIGINS` if needed).
3. **Rebuild the APK** inside `ethio-escrow-admin`:
   ```bash
   npm run build
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   ```
   *(Every time you change `VITE_API_BASE_URL`, you **must** run `npm run build` + `npx @capacitor/cli sync android` + rebuild the APK in Android Studio.)*
4. **Reinstall on your phone:** Uninstall the old Admin APK on your phone, then install the newly built APK from Android Studio.
5. **Only if testing locally over USB (no live `https://` server yet):** Set `VITE_API_BASE_URL=http://localhost:3001`, keep `npm run admin:dev` running, run `adb reverse tcp:3001 tcp:3001`, and only temporarily set `"allowMixedContent": true` in `capacitor.config.json` if Android blocks `http://` *(always set it back to `false` for live `https://` servers)*.

#### Admin Install Quick Check (Zero Complications)
- [ ] **Using normal Chrome** (not Incognito, not Telegram/WhatsApp/Email viewer)
- [ ] **Opening `http://localhost:3001`** (USB `adb reverse`) **or** your separate **`https://`** Admin URL
- [ ] **NOT** adding `/admin` to the end of the standalone Admin URL
- [ ] **NOT** using `http://192.168.x.x:3001` (plain Wi-Fi HTTP disables install)
- [ ] **NOT** uninstalling or clearing data for your already-working Users App
- [ ] If Chrome only shows **Add to Home screen**, wait 5 seconds on the page, refresh once, then check **⋮ → Install app**
- [ ] On some Android phones, check **Settings → Apps → Chrome → Permissions → Install/Shortcuts** if no icon appears on the home screen
- [ ] Remember: after unplugging the USB cable, local `http://localhost:3001` only connects to your laptop while the cable is plugged in and `adb reverse tcp:3001 tcp:3001` is active (for 24/7 phone access without a cable, use **Method 3** with your own `https://` Admin link)

---

## Step 6 — Using the App Daily (Simple Plain-English Guide)

### Admin Security (Free Now · Any Device · Lock Later)
- Starts in **1. Open Mode (Free Now)** with **Any of My Devices** enabled — tap straight in from **any** phone, tablet, or laptop with zero setup headache.
- Tighten whenever you are ready in **Admin → Safety & Lock**:
  1. **Open Mode (Free Now)** — 1-tap entry from any device.
  2. **Password Lock** — requires your Admin password (live strong-password meter built in).
  3. **Face ID + Password** — Face ID / Fingerprint + password backup (locks after 6 wrong tries).
  4. **Maximum Lock** — Admin email + secret key + password + Face ID (locks after 3 wrong tries).
- Switch between **Any of My Devices** and **Approved Devices Only** anytime.
- Upgrading from Open Mode, changing your password, or turning on Approved Devices Only **automatically logs out older Admin sessions** while keeping your current device logged in.
- Generate a one-time **Backup Recovery Key** and save it safely offline.
- Kick out any individual phone/laptop in 1 tap under **Signed-In Admin Devices**.

### Full User Details (Almost Everything Safe in 1 Tap)
Open **Admin → Users** and tap **View Full Details** on any user to see their profile, contact info, city, ID reference, last sign-in time & IP, sign-in count, phone-reset count, One-Person Lock status, balances, Telebirr/bank accounts, crypto apps, recent activity log, trades, offers, withdrawals, transfers, deposits, and safety alerts.
*(Passwords, password hashes, salts, PIN hashes, and recovery-key hashes are **never** shown or sent over the network.)*

### Unlimited Transfers & Multiple Crypto Fee Wallets
- **No maximum transfer limits:** P2P offers, P2P orders, escrows, deposits, and transfers have zero artificial caps (only zero, negative, and invalid numbers are blocked, plus the user's own available balance).
- **Simple, fair fees (win-win):** **1%** in-app trades &amp; peer sends · **1.5%** external send-out · **0%** receiving deposits. *(Adjustable anytime inside **Admin → Bank &amp; Fees** with 1-tap presets: Growth `0.5% / 1%`, Balanced `1% / 1.5%`, Higher Margin `2% / 3%`.)*
- **Route fees into different crypto addresses:**
  1. Open **Admin → Earnings** (**Your Fee Earnings & Crypto Fee Wallets**).
  2. Enter a clear **label**, choose a **coin** (`USDT`, `USDC`, `ETH`, `BTC`), pick a **matching network** (only valid networks appear), paste your wallet address, and tap **Save Fee Wallet**.
  3. Save main and backup wallets per coin/network, toggle **Active / Paused** in 1 tap, copy any address in 1 tap, delete unused wallets, and see live totals collected per coin and per wallet.
  4. Every row in **Fee History** shows the transaction type and the exact destination fee wallet label, network, and address.

### One Person = One Account Only (6-Layer Anti-Farming Lock)
1. **Smart Email & Phone Clean-Up** — catches dot/plus tricks (`a.b+1@gmail.com`), `0911...` vs `+251911...`, and disposable email sites.
2. **Persistent Device Key** — one installed app = one account (`IndexedDB`).
3. **Hardware Device DNA** — detects the same phone/laptop even after reinstalling.
4. **Telebirr & Bank Account Lock** — prevents reusing one Telebirr/CBE/bank account across two profiles (stored only as a keyed one-way hash).
5. **Fayda / ID Blind Lock** — one real ID = one account forever (stored only as a keyed one-way hash).
6. **Crypto Wallet & Wash-Trade Lock** — blocks duplicate wallet addresses and blocks trades between linked accounts.

### Lost Phone Recovery (Zero Worry)
- **Self-service (User):** Install on the new phone → open sign-in → tap **"Lost your old phone? Move your account to this device"** → enter email & password. Old phone signs out immediately and balances stay safe.
- **1-click help (Admin):** Open **Admin → Users** → tap **Reset Phone Lock (Lost Phone)** on the user's card or Full Details view.

### Built-In Anti-Scam Shield
- Crypto locks in escrow first before any Birr is sent.
- Server-enforced seller confirmation checkbox before crypto release.
- Strict duplicate receipt blocking (`FT-123 45` === `FT12345`).
- Automatic chat scam warnings (flags Telegram/WhatsApp moves, screenshots, SMS-only proof, third-party payers, "release first").
- QR-checked crypto addresses and 1-tap **Report Scam & Stop Trade**.

---

## Step 7 — Add Future Features in 5 Minutes (Plug-In Design)

### New Screen / Tab (Users App)
1. Create `src/components/MyNewView.tsx`.
2. Add **1 entry** to **`src/features/registry.ts`** (updates both desktop top bar and phone bottom bar automatically).
3. Render `<MyNewView />` for that `id` in `src/App.tsx`.

### New Backend API Route
1. Create `src/server/features/myFeature.ts`:
   ```ts
   export function registerMyFeature(apiRouter) {
     apiRouter.get('/my-feature', (_req, res) => res.json({ ok: true }));
   }
   ```
2. Add **1 line** in **`src/server/features/index.ts`** (`REGISTERED_FEATURES`).
   *(Security headers, rate limits, and the app-only lock apply automatically.)*

When ready, run Step 3F to update both separated repos cleanly.

---

## Step 8 — Production Run & App Store Launch

### Production Server Command (No Dev Overhead)
Build first, then start with Node 22.14+:

**Mac / Linux:**
```bash
npm run build
NODE_ENV=production npm start
```

**Windows (PowerShell):**
```powershell
npm run build
$env:NODE_ENV="production"; npm start
```

### Build Native Store Packages
Set `VITE_API_BASE_URL=https://your-live-api-domain.com` in `.env` first, then:

| Platform / Store | Config | Command |
| --- | --- | --- |
| **Android APK / AAB** (Play Store, Samsung, Huawei) | `capacitor.config.json` | `npm run mobile:sync && npx @capacitor/cli add android && npx @capacitor/cli open android` |
| **iPhone / iPad App Store** *(Mac only)* | `capacitor.config.json` | `npm run mobile:sync && npx @capacitor/cli add ios && npx @capacitor/cli open ios` |
| **Windows / Mac / Linux Desktop** | `electron/main.cjs` | Test via Step 5 Way 1, package with `electron-builder` |

### Final Go-Live Checklist
- [ ] `npm run lint` and `npm run build` pass cleanly in both `ethio-escrow-users` and `ethio-escrow-admin`
- [ ] `ETHIO_ESCROW_ENABLE_DEMO=false` on both live servers
- [ ] Identical `ETHIO_ESCROW_JWT_SECRET` (32+ chars) and `ETHIO_ESCROW_IDENTITY_PEPPER` on both live servers
- [ ] Identical `DATABASE_URL` (or shared absolute `ETHIO_ESCROW_DATA_DIR`) on both live servers
- [ ] Your own fee collection crypto wallet addresses saved and double-checked in **Admin → Earnings**
- [ ] Admin upgraded from **Open Mode** to **Password Lock**, **Face ID + Password**, or **Maximum Lock**
- [ ] **Backup Recovery Key** generated and saved offline

---

## Step 9 — Instant Error Fixes (Troubleshooting Table)

| Error / What You See | Exact Fix |
| --- | --- |
| **Chrome shows "Download the App" or `HTTP 403`** | Normal! Browsers are blocked by design. Open via **Step 5** (`desktop:run`, Android `adb reverse` + Install App, or iPhone Add to Home Screen). |
| **Admin APK says "Could not read the server reply" (or "no server address set")** | Your APK was built with `VITE_API_BASE_URL` blank or pointing to a web page. Follow **Step 5 → Fix: Admin APK Says "Could not read the server reply"** above: set `VITE_API_BASE_URL=https://YOUR-LIVE-ADMIN-SERVER.com` (no `/admin`, no trailing `/`) in `.env`, verify `/api/health` returns JSON, run `npm run build && npx @capacitor/cli sync android`, rebuild in Android Studio, and reinstall the APK. |
| **Chrome cannot install / download the Admin App on my phone** | Never install Admin from `/admin` on the Users link or from `http://192.168.x.x:3001`. Follow **Step 5 → Guaranteed Fix** above: run standalone Admin on port `3001` + `adb reverse tcp:3001 tcp:3001` + open `http://localhost:3001` in normal Chrome (or deploy `ethio-escrow-admin` to its own separate `https://` URL). Your Users App stays untouched. |
| **`'ETHIO_ESCROW_DESKTOP_APP' is not recognized` (Windows)** | Use the Windows PowerShell command from Step 5: `$env:ETHIO_ESCROW_DESKTOP_APP="admin"; npx electron electron/main.cjs` |
| **`node:sqlite` or `ERR_UNKNOWN_FILE_EXTENSION` error** | Your Node.js is older than `v22.14`. Install **Node.js 22 LTS** from https://nodejs.org and reopen your terminal. |
| **`npm run split:repos` wiped my `.env` or `.git` inside `repos/`** | Always copy split repos OUT into `../ethio-escrow-users` and `../ethio-escrow-admin` (Step 3B) and update via `rsync`/`robocopy` (Step 3F). |
| **Admin shows different users/orders than Users App** | Set the **exact same** `ETHIO_ESCROW_JWT_SECRET` and **exact same** `DATABASE_URL` (or absolute `ETHIO_ESCROW_DATA_DIR`) in both `.env` files, then restart both servers. |
| **`remote origin already exists`** | Run `git remote remove origin`, then run `git remote add origin <your-url>` again. |
| **`rejected (fetch first)` when pushing** | Make sure the new GitHub repo was created completely empty (no README, .gitignore, or license checked). |
| **`EADDRINUSE: address already in use :::3000` (or `3001`)** | Close the older terminal running `npm run dev` / `npm run admin:dev`, or change `PORT` / `ADMIN_PORT` in `.env`. |
| **`adb: command not found` or phone missing** | Install Android Platform Tools, enable **USB Debugging**, unlock the phone, tap **Allow**, then run `adb devices`. |
| **Wrong network error when saving a fee wallet** | Choose a network compatible with the coin (for example, `USDT` cannot use `BITCOIN`). |
| **Forgot Admin password** | Use your saved **Backup Recovery Key** on the Admin sign-in screen to reset access. |
| **User lost their phone** | Tell them to tap **"Lost your old phone? Move your account to this device"** at sign-in, OR tap **Reset Phone Lock (Lost Phone)** in **Admin → Users**. |
| **Changes to `.env` did not take effect** | Stop the server (`Ctrl + C`) and start it again (`npm run dev` or `npm start`). |

---

*Clean, zero-surprises setup — built to clone once, split cleanly, run without errors, and scale safely.*
