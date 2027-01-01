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

## Step 10 — Deep Recovery Guide: Releasing Stale Device Locks on Seed Accounts (`DUPLICATE_DEVICE_KEY` / `DUPLICATE_DEVICE_DNA`)

### 1. Why This Happened (Exact Root Cause)
When a physical Android phone (`R9GMC009EVJ`, Capacitor WebView origin `https://localhost`) tried to register a brand-new account via `POST /api/auth/register`, the server rejected every attempt with **HTTP `409`** and:
> `"Another account is already linked to this same device. One person may only have one account — please sign in instead."`

Here is the exact code chain that caused it:
1. **`src/server/antiFarm.ts` (`checkOnePersonConflict`, lines `169–302`):**
   - Lines **`214–223`**: Checks whether any other user already has the same `registeredDeviceHash` (`DUPLICATE_DEVICE_KEY`).
   - Lines **`225–234`**: Checks whether any other user already has the same `deviceDnaHash` (`DUPLICATE_DEVICE_DNA`).
   - Both checks are strictly enforced and were **NOT** disabled or weakened.
2. **`src/server/security.ts` (lines `89–103`):**
   - `getDeviceFingerprintHash(req)` (lines `89–95`) hashes the `x-device-fingerprint` header with SHA-256.
   - `getDeviceDnaHashFromRequest(req)` (lines `97–103`) hashes `dna:<x-device-dna>` with SHA-256.
3. **`src/server/store.ts` (lines `121–209`):**
   - `buildInitialState()` seeds three default accounts inside `ethio_escrow_state` (row `id = 'main'`, JSONB column `data`):
     - `usr_client_selam` (`selam@ethioescrow.et`)
     - `usr_merchant_addisfx` (`addisfx@ethioescrow.et`)
     - `usr_arb_council` (`arbitrator@ethioescrow.et`)
4. **`src/server/routes.ts` (`POST /api/auth/login`, lines `447–452`):**
   - Whenever a user logs into an account whose `registeredDeviceHash` or `deviceDnaHash` is still blank (including a seed account), the server lazily stamps that phone's device hashes onto that account.
   - Once stamped, `POST /api/auth/register` (`src/server/routes.ts:322–346`) blocks any new sign-up from that same phone with HTTP `409` before a real user record is ever created.
5. **Why `GET /api/admin/users` and direct reset were hard to use:**
   - Previously, `src/server/routes.ts` only exposed `GET /api/admin/dashboard` (line `4120`) and `PATCH /api/admin/users/:id/control` (line `4720`), with **no standalone `GET /api/admin/users`** route and **no dedicated `POST /api/admin/users/:id/reset-device-lock`** route.
   - `PATCH /api/admin/users/:id/control` did not force-refresh remote Postgres (`syncStateFromRemoteIfStale(true)`) before reading `target`, set the fields to `undefined` instead of using `delete`, and did not report which fields were actually cleared.
6. **Why Postgres persistence errors could look invisible:**
   - `src/server/store.ts` lines `633` (`loadStateFromNeon`) and `742` (`persistState`) caught errors silently without logging them.
   - **Important driver note:** In this master codebase, `src/server/store.ts:38–39` uses `@neondatabase/serverless` (`neon(rawDatabaseUrl)`), which speaks Neon's HTTP SQL protocol. If your Railway deployment runs standard TCP Postgres without an HTTP proxy (or if you swapped `store.ts` to `pg` in your deploy fork), any Postgres write failure will now log clearly in Railway logs (`[store] Failed to persist state to remote Postgres...`) **without** exposing `DATABASE_URL`.
7. **Note on `src/server/sqliteStore.ts`:**
   - The relational SQLite `users` table (`sqliteStore.ts:65–83`) does **not** store `registeredDeviceHash` or `deviceDnaHash`. Those fields live inside the JSON snapshot (`app_state_snapshot.state_json` at lines `59–63`, `196–200`, and Postgres `ethio_escrow_state.data.users`).
8. **What was intentionally NOT touched:**
   - **CORS (`src/server/app.ts`)** was **NOT** modified (`X-Device-Dna` and `https://localhost` preflight remain completely intact).
   - **One-person-one-account protection (`checkOnePersonConflict` in `src/server/antiFarm.ts`)** was **NOT** weakened or bypassed.

---

### 2. Every Fix Added (Minimal & Reversible)
1. **`src/server/routes.ts`:**
   - Imported `syncStateFromRemoteIfStale` from `./store.ts`.
   - Added **`GET /api/admin/users`** (`requireAdmin`): calls `await syncStateFromRemoteIfStale(true)` and returns `{ users: listAllUsersForAdmin() }` so Admin always sees the latest users stored in Postgres (including newly registered accounts and safe `deviceLocked` / `deviceDnaLocked` booleans).
   - Added **`POST /api/admin/users/:id/reset-device-lock`** (`requireAdmin`):
     - Accepts optional `{ "reason": "..." }` (validated with Zod, max 300 chars).
     - Force-syncs Postgres (`await syncStateFromRemoteIfStale(true)`).
     - Works for **both** real accounts **and** seed accounts (`usr_client_selam`, `usr_merchant_addisfx`, `usr_arb_council`).
     - Deletes both `target.registeredDeviceHash` and `target.deviceDnaHash` using `delete`.
     - Increments `target.tokenVersion` (logs out stale sessions) and `target.deviceResetCount`.
     - Appends an `ADMIN_DEVICE_RESET` entry to `target.activityLog` (with 12-char hash prefixes only — never raw hashes).
     - Persists to Postgres + local SQLite/JSON via `await updateUser(target)`.
     - Logs an `ADMIN_DEVICE_LOCK_RESET` entry in `securityEvents` via `await recordSecurityEvent(...)`.
     - Returns `{ reset: true, userId, wasDeviceLocked, wasDeviceDnaLocked, clearedFields, user }`.
     - Never deletes any user record, balance, escrow, offer, or withdrawal.
   - Upgraded **`PATCH /api/admin/users/:id/control`**:
     - Calls `await syncStateFromRemoteIfStale(true)` before reading `target`.
     - Uses `delete target.registeredDeviceHash; delete target.deviceDnaHash;` when `resetDeviceLock: true`.
     - Includes `wasDeviceLocked`, `wasDeviceDnaLocked`, and `clearedFields` in the JSON response when `resetDeviceLock: true`.
2. **`src/server/store.ts`:**
   - Added safe `console.error` diagnostics in `loadStateFromNeon` and `persistState` `catch` blocks so any Postgres load/write error shows immediately in Railway logs (without ever printing `DATABASE_URL` or user secrets).
3. **`scripts/release-device-lock.mjs` (New one-time cleanup script):**
   - Refuses to run unless **`ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1`** is set.
   - Requires **`DATABASE_URL`** and at least one explicit selector:
     - `CLEAR_SEED_ACCOUNTS=1` *(targets ONLY `usr_client_selam`, `usr_merchant_addisfx`, `usr_arb_council`)*
     - `TARGET_USER_ID=usr_client_selam,usr_merchant_addisfx`
     - `TARGET_DEVICE_HASH=<64-char sha256>`
     - `TARGET_DEVICE_DNA_HASH=<64-char sha256>`
   - Supports **`DRY_RUN=1`** (or `--dry-run`) to preview changes with **zero** database writes.
   - **Idempotent:** if no targeted bindings exist, it performs zero writes and exits `0`.
   - **Safe concurrency:** reads `updated_at::text AS updated_at_raw` and writes with `WHERE id = $2 AND updated_at = $3::timestamptz` so concurrent registrations are never overwritten.
   - **Driver flexibility:** automatically uses `pg` (TCP Postgres for Railway) if installed, or falls back to `@neondatabase/serverless` (HTTP). Zero changes to `package.json`.
   - Never deletes users, balances, escrows, offers, or withdrawals, and logs `SCRIPT_DEVICE_RESET` + `ADMIN_DEVICE_LOCK_RESET` audit entries.

---

### 3. How Registration Writes to Postgres & Shows in Admin
- **Write path (`POST /api/auth/register`):**
  1. `src/server/routes.ts:322–346` runs `checkOnePersonConflict(...)`.
  2. `src/server/routes.ts:352–389` builds `newUser` with `registeredDeviceHash`, `deviceDnaHash`, and `identityHashes`.
  3. `src/server/routes.ts:397` awaits `createUser(newUser)`.
  4. `src/server/store.ts:808–813` sets `state.users[user.id] = { tokenVersion: 1, ...user }` and awaits `persistState()`.
  5. `src/server/store.ts:710–747` writes local SQLite/JSON (`writeLocalStateSync`) and then executes the parameterized Postgres upsert:
     `INSERT INTO ethio_escrow_state (id, data, updated_at) VALUES ('main', $1::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW() RETURNING updated_at`.
- **Admin read path:**
  - `GET /api/admin/users` (newly added in `src/server/routes.ts`) calls `await syncStateFromRemoteIfStale(true)` and returns `listAllUsersForAdmin()` (`src/server/store.ts:1592–1596`).
  - `GET /api/admin/dashboard` (`src/server/routes.ts:4120–4137`) also returns `users: listAllUsersForAdmin()` (line `4124`), exposing safe booleans `deviceLocked` and `deviceDnaLocked` (`src/server/store.ts:1572–1573`).

---

### 4. Exact Commands to Clear the Stale Lock on Railway Postgres

#### Option A — One-Time Cleanup Script (Recommended for Railway Postgres)
If you are using a standard Railway TCP `DATABASE_URL`, temporarily install `pg` (without modifying `package.json`):
```powershell
npm install --no-save pg
```

**1) Dry run first (PowerShell — zero writes):**
```powershell
$env:DATABASE_URL="PASTE_YOUR_RAILWAY_DATABASE_URL"
$env:ETHIO_ESCROW_RELEASE_DEVICE_LOCK="1"
$env:CLEAR_SEED_ACCOUNTS="1"
$env:DRY_RUN="1"
node scripts/release-device-lock.mjs
```

**2) Apply for real (PowerShell):**
```powershell
Remove-Item Env:DRY_RUN -ErrorAction SilentlyContinue
node scripts/release-device-lock.mjs
```

**3) Clean up env vars from your shell right after:**
```powershell
Remove-Item Env:ETHIO_ESCROW_RELEASE_DEVICE_LOCK, Env:CLEAR_SEED_ACCOUNTS, Env:DATABASE_URL -ErrorAction SilentlyContinue
```

*(On **Mac / Linux Bash**, run: `ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1 CLEAR_SEED_ACCOUNTS=1 DRY_RUN=1 DATABASE_URL="..." node scripts/release-device-lock.mjs` and remove `DRY_RUN=1` to apply. You can also target a single user with `TARGET_USER_ID=usr_client_selam` or a specific hash with `TARGET_DEVICE_DNA_HASH=<64-hex>`.)*

#### Option B — Direct Admin API Call (After Redeploy)
Replace `ADMIN_TOKEN` with your Admin Bearer token and `usr_client_selam` with whichever seed account(s) have `deviceLocked: true` or `deviceDnaLocked: true` in `GET /api/admin/users`:
```powershell
curl.exe -sS -X POST "https://ethio-escrow-users-deploy-production.up.railway.app/api/admin/users/usr_client_selam/reset-device-lock" `
  -H "Content-Type: application/json" `
  -H "X-App-Runtime: desktop-app" `
  -H "Authorization: Bearer $ADMIN_TOKEN" `
  -d '{"reason":"Release stale seed binding for owner phone R9GMC009EVJ"}'
```

---

### 5. Verification Commands & Expected Outputs

**1) Check CORS preflight is untouched (PowerShell):**
```powershell
curl.exe -i -X OPTIONS "https://ethio-escrow-users-deploy-production.up.railway.app/api/auth/register" `
  -H "Origin: https://localhost" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type,x-app-runtime,x-device-fingerprint,x-device-dna"
```
Expected: `HTTP/1.1 204 No Content` with `Access-Control-Allow-Origin: https://localhost` and `X-Device-Dna` included in `Access-Control-Allow-Headers` (unchanged from before).

**2) Confirm seed accounts have cleared locks (`deviceLocked: false`, `deviceDnaLocked: false`):**
```powershell
curl.exe -sS "https://ethio-escrow-users-deploy-production.up.railway.app/api/admin/users" `
  -H "X-App-Runtime: desktop-app" `
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: JSON `{ "users": [ ... ] }` where `usr_client_selam`, `usr_merchant_addisfx`, and `usr_arb_council` all show `"deviceLocked": false, "deviceDnaLocked": false`.

**3) Watch Android phone logs while registering on device `R9GMC009EVJ`:**
```powershell
adb -s R9GMC009EVJ logcat -c
adb -s R9GMC009EVJ logcat -v time *:S Capacitor:V Capacitor/Console:V chromium:W
```
Expected: No `CORS` error and no `409 DUPLICATE_DEVICE_KEY` / `DUPLICATE_DEVICE_DNA`. Registration returns `HTTP 201` with `{ token, user }`, and re-running step 2 (`GET /api/admin/users`) immediately lists the new user account with `deviceLocked: true`.

---

### 6. Commit, Push & Rollback Steps

**Commit and push from `C:\Users\User\Desktop\ethio-escrow-users`:**
```powershell
git status
git add src/server/routes.ts src/server/store.ts scripts/release-device-lock.mjs README.md
git commit -m "Add audited admin device-lock reset endpoints, GET /api/admin/users, and guarded cleanup script"
git push origin main
```

**Rollback (if ever needed):**
1. **Revert code:** `git revert HEAD && git push origin main` (Railway redeploys the previous commit automatically).
2. **Restore DB row (only if you saved a backup JSON first):**
   - Always take a quick backup before running the cleanup script in Railway's Postgres Query tab:
     `SELECT data FROM ethio_escrow_state WHERE id = 'main';`
   - To restore, update `ethio_escrow_state` row `id = 'main'` back to that saved JSON snapshot.
3. **Note:** Clearing `registeredDeviceHash` / `deviceDnaHash` on a seed account is non-destructive; balances, escrows, offers, and account records are never removed.

---

## Step 11: Zero-Burnout Recovery, Stay-Signed-In Sessions, Soft Unfinished-Setup Release & Live Admin Activity Feed

This update removes unnecessary user frustration and burnout while **keeping full protection against intruders, hijackers, and real account farming**. Every single change aligns cleanly with the existing Users app, Admin app, CORS settings (`src/server/app.ts` untouched), and Railway Postgres / SQLite persistence.

### 1. What Problems This Permanently Fixes
1. **Auto-Sign-Out on Return (Root Cause Fixed):**
   - Previously, `src/App.tsx` kept the user's Bearer token only in volatile React memory (`useState(null)`), and `src/server/security.ts` expired user tokens after `12h`. Closing the app, switching apps, or letting a network blip happen signed users out automatically.
   - **Fix:** Sessions now persist cleanly in `localStorage` (`ethio-escrow-session-v1`), hydrate immediately on boot (zero sign-out flash), refresh silently on return (`visibilitychange` & `online` events), and use a configurable **90-day** server-signed token (`ETHIO_ESCROW_SESSION_TTL_DAYS`, clamped `7..365`, default `90`). Users stay signed in until **they explicitly tap Sign Out** or the server confirms **HTTP `401`** (revoked by password reset, lost-phone move, Admin reset, or account deletion). Offline mode, timeouts, and temporary `5xx` errors **never** log users out.
2. **Forgot Email / Forgot Password / Forgot Both (100% Automated, Zero Waiting):**
   - Previously, there was no self-service way for a user to find a forgotten email/phone hint or reset a forgotten password.
   - **Fix:** Every new account receives a one-time **Backup Recovery Code** (`EE-XXXX-XXXX-XXXX`, stored strictly as a scrypt hash + salt — never plaintext). Users can also generate/replace one anytime under **My Account**. Inside **Sign In → Forgot email, phone, or password?**:
     - **Step 1 · Find My Account:** checks this phone automatically (or optional email/phone hint) and shows only **masked** hints (`ab***@gmail.com`, `Ab*** B***`), never raw private data.
     - **Step 2 · Reset Password & Sign Back In:**
       - **Same Phone:** allowed only when `deviceHash` or `deviceDnaHash` matches the account + exact full name + 6-digit security PIN (if enabled).
       - **Any Phone (Backup Recovery Code):** verifies the scrypt-hashed code with constant-time comparison and binds the new device cleanly.
       - **Intruder Block:** a stranger on a different phone **without** a valid Backup Recovery Code is blocked with **HTTP `403`** and logged in Admin Security Alerts (`ACCOUNT_RECOVERY_BLOCKED_NEW_DEVICE`).
       - Every successful reset bumps `tokenVersion` (immediately signs out old sessions), rotates a **new** Backup Recovery Code, logs `PASSWORD_RESET` + `USER_PASSWORD_RESET`, and signs the user right back in.
3. **Unfinished Empty Sign-Up Lockout (Softened Safely — Anti-Farm Kept Strong):**
   - Scenario covered: a real person fills in name, password, and email/phone, never adds a bank/Telebirr/wallet/ID, signs out, forgets everything, and tries registering again on the same phone.
   - **Fix:** `isAccountIncompleteAndEmpty(userId)` in `src/server/store.ts` returns `true` **only** when an account has:
     - `0` balance across every coin, `0` escrows, `0` P2P offers, `0` withdrawals, `0` crypto transfers, `0` deposit intents, `0` linked crypto destinations
     - no saved Telebirr, CBE, Abyssinia, Dashen, Awash, Coop, Oromia, Tsehay, M-PESA, or `otherBanks` rails
     - unverified wallet, no ID document reference, `kycTier < 2`
     - not frozen, not banned, not `ARBITRATOR`, and not a seed account (`usr_client_selam`, `usr_merchant_addisfx`, `usr_arb_council`)
   - When `POST /api/auth/register` hits `DUPLICATE_DEVICE_KEY` / `DUPLICATE_DEVICE_DNA` against a strictly empty unfinished setup on that **same device**:
     - First reply returns **HTTP `409`** with `recoverableEmptyAccount: true` and calm masked hints, showing two 1-tap buttons: **Release Empty Setup & Start Fresh** and **Recover Existing Setup**.
     - Re-submitting with `replaceAbandonedSetup: true` (or tapping **Clear Empty Setup & Start Fresh**) releases ONLY the stale device bindings via `releaseAbandonedDeviceSetup(...)`, logs `ABANDONED_SETUP_REPLACED`, and re-runs full `checkOnePersonConflict(...)` so duplicate emails, phones, disposable emails, banks/Telebirr, IDs, and funded/real accounts remain **100% blocked**.
4. **Ultra-Automated Self-Service Help (`src/components/SelfServiceHelpView.tsx`):**
   - Added a **Forgot Email, Password, or Stuck Setup?** quick-fix card and searchable instant answers for forgotten login, abandoned empty sign-up recovery, Backup Recovery Codes, and staying signed in across restarts.
5. **Fast Real-Time Admin Visibility (Live User Activity Feed & Faster Sync):**
   - `POST /api/auth/login` now **awaits** `updateUser(user)` instead of fire-and-forget, and `POST /api/auth/logout` records clean sign-outs immediately.
   - Added **`GET /api/admin/activity`** (`requireAdmin`, force-syncs remote Postgres) and included **`liveActivity`** in `GET /api/admin/dashboard`.
   - Upgraded `src/components/AdminDashboardView.tsx`:
     - Auto-refresh interval tightened from `10s` to **`5s`** while visible, plus instant refresh on tab/app resume (`visibilitychange`).
     - Added searchable, filterable **Live User Activity** feed inside **Live Orders** showing every sign-up, sign-in, sign-out, password reset, recovery code update, abandoned setup release, trade, transfer, and blocked attempt newest-first with timestamps and IPs.
     - Updated **Users** directory cards to display `Incomplete setup`, `Backup code saved`, `Password resets`, and `Phone locked` status (checking both `deviceLocked` and `deviceDnaLocked`), and wired **Lost Phone Reset** directly to `POST /api/admin/users/:id/reset-device-lock` with immediate confirmation of cleared fields.

### 2. Every File Updated in Step 11
- **`src/server/types.ts`**: Added optional `recoveryCodeHash`, `recoveryCodeSalt`, `recoveryCodeUpdatedAt`, `passwordResetCount`, `abandonedResetCount`, `setupReleasedAt`, `lastSeenAt` on `UserRecord` (hashes/salts are never sent to clients).
- **`src/types/escrow.ts`**: Added `hasRecoveryCode`, `passwordResetCount`, `lastSeenAt`, `isIncompleteSetup`, `abandonedResetCount`, `setupReleasedAt`, and `AdminLiveActivityItem`.
- **`src/server/security.ts`**: Added `generateUserRecoveryCode`, `normalizeRecoveryCode`, `maskIdentifierHint`, `maskNameHint`, and extended `signAuthToken` TTL to 90 days (env-configurable via `ETHIO_ESCROW_SESSION_TTL_DAYS`).
- **`src/server/store.ts`**: Added `SEED_ACCOUNT_IDS`, `hasSavedReceivingRails`, `isAccountIncompleteAndEmpty`, `releaseAbandonedDeviceSetup`, `listGlobalActivityForAdmin`, and enriched `buildAdminUserEntry`.
- **`src/server/routes.ts`**:
  - Updated `sanitizeUser` (safe booleans/counts only).
  - Upgraded `POST /api/auth/register` (soft empty-setup recovery + one-time `recoveryCode`).
  - Upgraded `POST /api/auth/login` (awaited persistence + friendlier error copy).
  - Added `POST /api/auth/logout`, `POST /api/auth/lookup-account`, `POST /api/auth/reset-password`, `POST /api/auth/recovery-code/rotate`, `POST /api/auth/release-abandoned-device`.
  - Added `GET /api/admin/activity` and included `liveActivity` in `GET /api/admin/dashboard`.
- **`src/lib/api.ts`**: Exported `ApiError` / `ApiErrorMeta` so recovery flags survive errors; added `logout`, `lookupAccount`, `resetPassword`, `rotateRecoveryCode`, `releaseAbandonedDevice`, and `replaceAbandonedSetup` on `register`.
- **`src/App.tsx`**: Persisted session across app restarts/reloads/backgrounding, added `visibilitychange` silent refresh, only clears session on explicit Sign Out or confirmed HTTP `401`, and renders a one-time Copy/Dismiss **Save Your Backup Recovery Code** banner after registration or password reset.
- **`src/components/AuthModal.tsx`**: Added **Recover** tab (masked account lookup + same-device / backup-code password reset), inline 1-tap **Release Empty Setup & Start Fresh** recovery card, **Backup Recovery Code** generator inside My Account, and calm reassuring copy.
- **`src/components/SelfServiceHelpView.tsx`**: Added **Forgot Email, Password, or Stuck Setup?** quick-fix card and 3 new searchable self-service FAQs.
- **`src/lib/adminApi.ts`**: Added `getLiveActivity`, `getUsers`, `resetUserDeviceLock`, and `liveActivity` in `getDashboard`.
- **`src/components/AdminDashboardView.tsx`**: Added `5s` visibility-aware auto-sync, searchable **Live User Activity** panel in **Live Orders**, new user status flags, and explicit `resetUserDeviceLock` wiring on **Lost Phone Reset**.
- **`src/server/app.ts` (CORS)**: **NOT modified.**
- **`metadata.json`**: **NOT modified.**

### 3. Optional Environment Variable
- `ETHIO_ESCROW_SESSION_TTL_DAYS` *(optional, default `90`, valid range `7..365`)* — documented in `.env.example`. Controls how long a signed-in user stays logged in before needing to re-enter credentials. Revoking sessions via password reset, lost-phone move, or Admin control always invalidates old tokens immediately regardless of TTL.

### 4. Final Pre-Launch Audit Fixes Included
1. **6-Digit PIN Verification Bug Fixed (`src/server/routes.ts`):** `POST /api/auth/reset-password` now verifies the stored `salt:hash` scrypt PIN format via `verifyPassword` (with constant-time SHA-256 fallback for legacy rows) so users with 6-digit PIN enabled can always reset their password smoothly on their own phone.
2. **Master Repo CORS Alignment (`src/server/app.ts`):** Added `X-Device-Dna` to `Access-Control-Allow-Headers` so fresh clones and split repos work out of the box on Capacitor Android (`https://localhost`) without preflight errors.
3. **Instant Cross-Server Admin Dashboard Sync (`src/server/routes.ts`):** `GET /api/admin/dashboard` now awaits `syncStateFromRemoteIfStale(true)` before returning data so split Users + Admin deployments sharing Postgres reflect every action in Admin immediately.
4. **Account Deletion Audit Event (`src/server/routes.ts`):** `DELETE /api/auth/me` now logs `USER_ACCOUNT_DELETED` to `securityEvents` so deletions stay visible in Admin's **Live User Activity** feed.
5. **False-Positive Bank Status Fixed (`src/components/SelfServiceHelpView.tsx`):** Switched `hasBankSaved` to `formatReceivingRailsEntries(...)` so empty `otherBanks: {}` objects never falsely show `"Saved & ready"`.
6. **Smoother Recovery Modal (`src/components/AuthModal.tsx`):** Opening the **Recover** tab now auto-checks the current device immediately (revealing masked hints and any required 6-digit PIN box on the first tap), stale messages clear cleanly when reopening the modal, and duplicate *non-empty* account conflicts also offer a 1-tap **Recover My Existing Account** button.
7. **Accurate Privacy & Support Copy (`src/components/LegalSupportModal.tsx`):** Updated Privacy Policy disclosure to accurately explain persistent device sign-in sessions and server-side revocation, and added self-service recovery guidance in Support Steps.
8. **Shared Safe 6-Digit PIN Helper (`src/server/routes.ts`):** Unified PIN validation via `verifyUserPin` across password reset, escrow release, withdrawal, and crypto transfer so all four flows handle scrypt `salt:hash` and legacy SHA-256 formats identically without crashes.
9. **Server-Side Session Revocation on Sign Out (`src/server/routes.ts`):** `POST /api/auth/logout` now increments `tokenVersion` so explicit Sign Out immediately invalidates that session token server-side, plus `POST /api/auth/recovery-code/rotate` is now rate-limited with `authRateLimiter`.
10. **Bypass-Hash Guards & Full Admin Remote Sync (`src/server/routes.ts`, `src/server/antiFarm.ts`):** `POST /api/auth/move-device` and `areLikelySamePerson` ignore `bypass_` fallback hashes, `move-device` updates `lastSeenAt`, and `GET /api/admin/database/stats`, `GET /api/admin/security`, and `GET /api/admin/users/:id/details` force-sync Postgres before responding.
11. **Standalone Admin Service Worker Headers (`src/server/app.ts`, `admin-server.ts`, `scripts/split-repos.mjs`):** Added `/admin-sw.js` alongside `/sw.js` and `/dev-sw.js` so standalone Admin installs receive proper `Service-Worker-Allowed: /` and `no-cache` headers.
12. **Native APK Config Check & Modal Cleanup (`src/lib/api.ts`, `src/components/AuthModal.tsx`):** Added the clear missing-`VITE_API_BASE_URL` error guard for native Capacitor builds in the Users API client and cleared one-time backup recovery codes from modal state on close.
13. **Counterparty Privacy Masking & Fresh Exports (`src/server/routes.ts`):** Masked user email/phone identifiers on the public `GET /api/counterparties` endpoint so raw contact details can never be scraped (while trade matching keeps using account IDs), and added `syncStateFromRemoteIfStale(true)` to `GET /api/admin/database/export` so exports always include the latest Postgres records.

---

## Step 12 — Free Telegram Recovery & 6-Digit Code Setup (3 Minutes, Super Easy)

You do **not** need a paid SMS provider. If you want users to be able to recover their account with a **free 6-digit Telegram code**—even if they lose **both** their phone **and** their Backup Recovery Code—follow these 4 quick steps. (If you leave these blank, everything else in the app continues working normally with zero errors.)

### 1. Create Your Free Bot in Telegram (1 minute)
1. Open Telegram and search for **`@BotFather`** (verified blue checkmark).
2. Send `/newbot`.
3. Choose a friendly name (for example: `Ethio-Escrow Recovery`).
4. Choose a username ending in `bot` (for example: `EthioEscrowRecoveryBot`).
5. Copy the **HTTP API Token** that `@BotFather` gives you.

### 2. Add 3 Environment Variables to Your Users Server (1 minute)
In **Railway → your Users service → Variables** (and in your local `.env` if testing), add:

```env
TELEGRAM_BOT_TOKEN=paste_your_botfather_token_here
TELEGRAM_BOT_USERNAME=EthioEscrowRecoveryBot
TELEGRAM_WEBHOOK_SECRET=make_up_a_long_random_secret_at_least_20_chars
```

- Do **not** include `@` in `TELEGRAM_BOT_USERNAME`.
- Keep `TELEGRAM_WEBHOOK_SECRET` private (at least 16 characters, letters/numbers/dashes only).
- Save & redeploy your Users server.

### 3. Connect Telegram to Your Server (1 copy-paste command)
Run this **once** (replace the 3 capitalized placeholders with your real values):

```bash
curl -X POST "https://api.telegram.org/botYOUR_BOT_TOKEN/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://YOUR-USERS-SERVER-URL/api/webhooks/telegram",
    "secret_token": "YOUR_TELEGRAM_WEBHOOK_SECRET"
  }'
```

You should see `{"ok":true,"result":true,"description":"Webhook was set"}`.

### 4. How Users Use It (Zero Confusion, Hijack-Proof)
- **Linking once:** Inside the app, open **Account → Telegram Recovery → Link Telegram → Open Telegram & Press Start**, then return and tap **Refresh Status**.
- **Safety guarantee:** The server **never** trusts a typed `@username`. It only binds the user's permanent numeric Telegram Chat ID through a **one-time, expiring 15-minute link token**, and enforces **1 Telegram account = 1 Ethio-Escrow account**.
- **Recovering later:** In **Sign In → Recover**, choose **Telegram Code → Send 6-Digit Code to Telegram**, enter the 6-digit code + new password, and you are signed right back in (with all old sessions revoked automatically).
- **Brute-force protection:** Codes are generated with CSPRNG, stored scrypt-hashed, expire after **10 minutes**, enforce a **60-second resend cooldown**, and automatically lock out after **5 wrong tries**.

### Quick Troubleshooting
| What happened | Quick fix |
| :--- | :--- |
| Button says Telegram is not turned on yet | Confirm `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` are set on your **Users** server and redeploy. |
| User pressed Start, but Refresh Status still says Not linked | Double-check Step 3 (`setWebhook` URL ends in `/api/webhooks/telegram`) and that `secret_token` matches `TELEGRAM_WEBHOOK_SECRET` exactly. |
| Code does not arrive | Make sure the user didn't block the bot in Telegram; ask them to open the bot chat once and tap **Send 6-Digit Code to Telegram** again. |

---

## Step 13 — Forgot Email Button, Instant Preview Roles Removed & Permanent Railway Sessions

1. **Clear "Forgot Email / Phone?" & "Forgot Password?" Buttons (`src/components/AuthModal.tsx`):**
   - Under **Sign In**, users now see two dedicated, easy-to-spot buttons: **Forgot Email / Phone?** and **Forgot Password?**.
   - Both immediately open the **Recover** tab and auto-check the current phone to show masked account hints and reset options.
   - **Create Account** also shows **"Already made an account? Forgot email or password?"** so nobody feels stuck.
2. **Instant Preview Roles Turned OFF by Default (`src/server/store.ts`, `src/App.tsx`):**
   - The 3 demo role buttons (**Trader / Buyer**, **P2P Merchant**, **Arbitrator**) under **"Instant Preview Roles (Full API & Escrow Workflow)"** previously defaulted to ON, which confused real users.
   - `allowSandboxDemo` now defaults strictly to `false` (`process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true'`), automatically migrates existing Railway Postgres databases off on boot, and strips stale cached `allowSandboxDemo` flags so the buttons never flash.
3. **Permanent Sessions Across App Close & Railway Restarts (`src/server/runtimeSecrets.ts`, `src/server/security.ts`, `src/server/antiFarm.ts`, `src/server/store.ts`):**
   - Previously, if `ETHIO_ESCROW_JWT_SECRET` was blank on Railway, every container restart rotated the signing key and returned HTTP `401`—which wiped the user's saved session and asked them to sign up again!
   - **Fix:** Secrets now resolve in this safe order: (1) explicit env var (`ETHIO_ESCROW_JWT_SECRET` / `ETHIO_ESCROW_IDENTITY_PEPPER` / `ETHIO_ESCROW_WEBHOOK_SECRET`), (2) deterministic HMAC derived from your private `DATABASE_URL` (identical across every Railway restart & split repo), or (3) a local `data/.runtime-secrets.json` file (`0600`).
   - Transient Railway Postgres wake-up errors now retry automatically instead of sticking on empty local state, so closing and reopening the Users app keeps you signed in permanently until you tap **Sign Out**.

> **Important for your live Railway Users app & APK:** Redeploy your Users repo on Railway and rebuild/reinstall the updated Users APK so these 3 fixes appear on your phone. Your existing Railway Postgres data stays 100% intact.

---

## Step 14 — All Fake Seed/Example Data Removed & Automatic Railway Cleanup

To make sure users only ever see **100% real accounts, real offers, and real escrows** (with zero confusing example offers like **"AddisFX Verified Liquidity"**), all synthetic seed data has been removed from both fresh databases and existing Railway Postgres databases:

1. **Removed From Fresh Databases (`src/server/store.ts`):**
   - Removed all 3 fake seed accounts (`usr_client_selam`, `usr_merchant_addisfx`, `usr_arb_council`) and their hardcoded demo passwords.
   - Removed all 4 fake **"AddisFX Verified Liquidity"** P2P offers (`p2p_usdt_poly_1`, `p2p_usdc_arb_1`, `p2p_eth_trc_buy_1`, `p2p_btc_1`).
   - Removed the fake sample escrow (`ESC-2026-1042`), fake `claimableBalances`, and fake placeholder holding account numbers (`+251 900 000 000`, `1000492019482`).
   - Fresh installs now start completely clean: `users: {}`, `p2pOffers: []`, `escrows: {}`, `claimableBalances: {}`, and `holdingAccounts: []`.
2. **Safe, Automatic One-Time Cleanup on Existing Railway Postgres (`seedDataPurgedVersion: 1`):**
   - On server startup, `normalizeDatabaseState` (`src/server/store.ts`) runs a one-time, idempotent migration tracked by `platformSettings.seedDataPurgedVersion` (`src/server/types.ts`).
   - It automatically deletes only the known synthetic seed offers, `ESC-2026-1042`, unedited fake placeholder holding account numbers, unused fake seed users, and their fake balances, then persists the clean state back to Railway Postgres and local storage.
   - **Real data safety guarantee:** Real user accounts, real P2P offers, real escrows, real withdrawals, real transfers, and any operator-edited holding accounts are **never** touched. If a legacy seed ID is still referenced by a real escrow/withdrawal/transfer, that record is preserved and only its stale device lock is cleared.
3. **Clean Frontend Empty States & Neutral Placeholders:**
   - **Buy Crypto (`src/components/P2PDeskView.tsx`):** Shows **"No live offers posted yet"** with a clear note to post the first real offer via **Post Offer** when no real offers exist.
   - **Cache Reset (`src/App.tsx`):** Bumped the public cache key from `ethio-escrow-public-cache-v1` to `v2` and clears `v1` on boot so phones immediately drop any previously cached fake `AddisFX` offers.
   - **Neutral Forms (`src/components/SecurityView.tsx`, `src/components/AdminDashboardView.tsx`):** Removed leftover hardcoded fake names and IDs (`Bole Logistics ERP`, `usr_client_selam`, `usr_dev_dawit`, `Selam Tadesse`).

> **To apply on your live phone & Railway server:** Redeploy your updated Users repo on Railway (the one-time purge runs automatically on first boot and saves back to Postgres), and rebuild/reinstall your Users APK so the updated empty states and cache reset take effect on your phone.

---

## Step 15 — Railway `pg` Build Fix, New Users Logo, Permanent Sessions, Browser Wallet Bridge & Simple KYC

This update fixes the Railway TypeScript build failure, gives the **Users app only** an unforgettable neutral logo (Admin logo stays 100% untouched), makes logins stay signed in permanently across app closes and server restarts, eliminates the MetaMask/Trust/Coinbase `net::ERR_CONNECTION_REFUSED` error with a clean browser wallet-connect bridge, and simplifies KYC, wallet binding, and Forgot Email/Password recovery.

### 1. Railway Build Fix (`pg`, `@types/pg`, and `PlatformAdminSettings`)
- **What caused the Railway failure in commit `a0ff0fb`:** Your Railway fork's `src/server/store.ts` imports `pg`, which had been dropped from `package.json` when syncing master, and `sandboxDemoPolicyVersion` / `seedDataPurgedVersion` needed to be declared on `PlatformAdminSettings` in `src/server/types.ts`.
- **Permanent fix:**
  - Added both **`pg`** and **`@types/pg`** to `package.json`.
  - Updated `scripts/split-repos.mjs` so both `ethio-escrow-users` and `ethio-escrow-admin` always keep **`pg`** and **`@types/pg`** whenever you run `npm run split:repos` and sync master again.
  - Confirmed `sandboxDemoPolicyVersion?: number` and `seedDataPurgedVersion?: number` are declared on `PlatformAdminSettings` in `src/server/types.ts`.

### 2. New Unforgettable Users App Logo *(Admin Logo Untouched)*
- **Easy to describe in one sentence:** *"Two linked white rings held by a gold diamond inside a dark emerald rounded square."*
- Zero clutter, zero letters, zero bias — unmistakably recognizable as a phone app icon, splash emblem, or tiny header mark.
- **Files added/updated (Users app only):**
  - `public/users-icon.svg`, `public/users-icon-maskable.svg`
  - `public/users-pwa-192x192.png`, `public/users-pwa-512x512.png`, `public/users-apple-touch-icon.png`, `public/users-pwa-maskable-512x512.png`
  - `src/components/UsersBrandMark.tsx`, `index.html`, `vite.config.ts`, `src/components/DownloadAppGate.tsx`, `src/App.tsx`, and `scripts/split-repos.mjs`
- **Admin app untouched:** `public/icon.svg`, `public/pwa-*.png`, `public/apple-touch-icon.png`, and `vite.admin.config.ts` keep the original Admin shield logo.

### 3. Permanent Sign-In Sessions (Never Auto-Logged Out)
- **Dual browser/app backup (`src/lib/sessionStorage.ts`):** Saves the active session in **both** `localStorage` and **IndexedDB** (`ethio_escrow_auth`) and calls `navigator.storage.persist()` so Android/iOS WebViews never silently evict your session when closing the app.
- **Silent rolling token refresh (`GET /api/auth/me`):** Automatically returns a fresh 90-day `refreshedToken` whenever less than 60 days remain, so active users stay signed in indefinitely without re-entering credentials.
- **No false `401` logouts on server wake-up (`src/server/security.ts`):** `requireAuth` now force-syncs Postgres (`syncStateFromRemoteIfStale(true)`) before ever returning `401`, and returns retryable `503` (`code: 'DB_RETRY'`) if Postgres is still waking up — so closing the app or hitting a Railway restart never signs you out.
- You are only signed out if you explicitly tap **Sign Out** or your account is deleted / reset.

### 4. Browser Wallet-Connect Bridge (Fixes `net::ERR_CONNECTION_REFUSED`)
- **Why MetaMask/Trust/Coinbase showed `net::ERR_CONNECTION_REFUSED`:** Inside the Android APK, the app runs at `https://localhost`. Old deep links pointed wallets to `https://metamask.app.link/dapp/localhost`, which the wallet browser cannot load.
- **Clean permanent fix (`src/server/walletBridge.ts`, `src/server/app.ts`, `src/server/routes.ts`, `src/lib/web3.ts`):**
  - Added a standalone public HTTPS page **`GET /connect-wallet?ticket=...`** backed by HMAC-signed, 15-minute single-use tickets (`POST /api/auth/wallet-link/start`, `/challenge`, `/complete`, and `GET /api/auth/wallet-link/status`).
  - Uses EIP-6963 + `window.ethereum` detection and real EIP-191 signature verification (`verifyMessage`) — no password required in the browser.
  - Strictly guards `getMobileWalletDeepLinks` so it **never** generates `localhost`, `127.0.0.1`, or private-IP wallet links.
  - Inside the app, tapping **MetaMask**, **Trust Wallet**, or **Coinbase Wallet** opens your real HTTPS `/connect-wallet` page, connects in 1 tap in the wallet browser, and the app automatically detects completion every 2.5 seconds (and on return via `visibilitychange`) and saves the verified wallet straight to Railway Postgres.
  - Enforces One-Person duplicate wallet protection and also provides a **Copy Browser Link** button plus a collapsible **Or paste your wallet address directly (`0x...`)** fallback.

### 5. Simple KYC, Easy Wallet Card & Unmistakable Recovery Buttons
- **Inline recovery links (`src/components/AuthModal.tsx`):** Added **Forgot email / phone?** beside the email/phone input and **Forgot password?** beside the password input on **Sign In**, alongside the clear 2-button bar on both **Sign In** and **Create Account**.
- **Guided Wallet Connection card:** Plain-English 3-step guide, 3 large wallet buttons (**MetaMask**, **Trust Wallet**, **Coinbase Wallet**), live status polling, and copyable browser link.
- **Plain-English KYC tiers:** Renamed technical levels to **Basic** (Browse only), **Ready to Trade** (Buy & Sell), and **Trusted Pro** (Admin approves).

> **Final step to go live:** Push your synced Users repo (run `npm run split:repos` first if you use the split repos) to Railway so it builds cleanly with `pg` + `@types/pg` and serves `/connect-wallet`, then rebuild and reinstall the Users APK so the new twin-rings logo, permanent session backup, wallet buttons, and recovery UI appear on your phone. *(Make sure `PUBLIC_APP_URL` or `VITE_API_BASE_URL` points to your live `https://` Users server URL — Railway's `RAILWAY_PUBLIC_DOMAIN` is also detected automatically.)*

---

## Step 16 — Iconic "Gold Key" Users Logo, Zero Silent Logouts, 5-Second Wallet Binding & Forgot Password on Sign Up

1. **Unforgettable 2-Word Users App Logo — "Gold Key" *(Admin Logo 100% Untouched)*:**
   - Replaced the abstract emblem with a bold, unmistakable **Gold Key on a green rounded square** — as instant to describe as Duolingo's *"green owl"* or Telegram's *"white paper plane on blue"*.
   - Updated `public/users-icon.svg`, `public/users-icon-maskable.svg`, `public/users-pwa-192x192.png`, `public/users-pwa-512x512.png`, `public/users-apple-touch-icon.png`, `public/users-pwa-maskable-512x512.png`, `src/components/UsersBrandMark.tsx`, and the inline icon inside `src/server/walletBridge.ts`.
   - The **Admin app** (`public/icon.svg`, `public/pwa-*.png`, `public/apple-touch-icon.png`, `vite.admin.config.ts`) was **not** changed.

2. **No More Silent Auto-Logouts (`src/lib/api.ts`, `src/App.tsx`, `src/server/routes.ts`):**
   - `ApiError` now preserves the server's exact `code` (`TOKEN_REVOKED`, `ACCOUNT_NOT_FOUND`, `SESSION_EXPIRED`, `DB_RETRY`).
   - Your saved login is now wiped automatically **only** when you tap **Sign Out** or the server explicitly confirms `TOKEN_REVOKED` (password reset / lost-phone move / admin reset) or `ACCOUNT_NOT_FOUND` (account deleted). Server restarts, network blips, or backgrounding **never** silently erase your login and send you back to Sign Up.
   - If a token genuinely expires (`SESSION_EXPIRED`), your saved account stays visible with a calm 1-tap **Confirm Password** banner instead of wiping everything.
   - Sessions are also flushed synchronously on `visibilitychange` (`hidden`) and `pagehide` so closing the app on Android right after signing in never loses the session.
   - `GET /api/auth/me` now silently refreshes your 90-day session token whenever less than `89` days remain, so active use keeps you signed in continuously.

3. **5-Second Wallet Binding + Universal Wallet Signing (`src/components/AuthModal.tsx`, `src/server/walletBridge.ts`, `src/lib/web3.ts`, `src/server/routes.ts`):**
   - **Open-by-default Paste & Bind card:** The `0x...` wallet address box is now right at the top of **Bind Your Crypto Wallet** with a 1-tap **Paste** button and big **Bind My Wallet Address** button — no hidden collapsed links, works in 5 seconds on every phone.
   - `POST /api/auth/security` now checksums saved addresses with `getAddress(...)` and clears `walletVerified` only when switching to a *different* address.
   - **Better browser verify compatibility:** Removed the `target="_blank"` trap inside Capacitor Android WebView on the **MetaMask**, **Trust Wallet**, and **Coinbase Wallet** links, extended provider injection wait to `2s`, and switched `personal_sign` to **UTF-8 hex encoding** (with plain-text fallback) so MetaMask, Trust Wallet, and Coinbase Wallet sign cleanly without `Invalid params` errors.

4. **Forgot Password & Forgot Email/Phone Directly on the Sign Up Page (`src/components/AuthModal.tsx`):**
   - Added **Forgot email or password?** banner at the top of **Create Account (Sign Up)**, inline **Forgot email / phone?** beside the Phone/Email label, and inline **Forgot password?** beside the Password label — matching the **Sign In** screen so users can jump straight to automatic account lookup & password reset from anywhere.

> **Important reminder:** Redeploy your synced Users repo on Railway **and** rebuild/reinstall the Users APK on your phone so the new **Gold Key** icon, permanent session handling, 5-second wallet binder, and Sign Up recovery links appear live. *(Your existing Railway Postgres database and Admin app stay 100% untouched.)*

---

## Step 17 — Zero-Extra-Apps Wallet Binding (Beginner-Friendly, Works With Any Wallet)

Users **no longer need to download MetaMask, Trust Wallet, Coinbase Wallet, or any other space-taking app** to use Ethio-Escrow:

1. **Option 1 — Free Built-In Wallet (Ready Immediately · 0 MB Extra Storage):**
   - Inside **My Account & Banks → Your Crypto Wallet**, beginners clearly see their ready-to-use built-in wallet address with a 1-tap **Copy** button and a clear reassurance that no extra wallet app is needed.
2. **Option 2 — Bind Any Existing Address in 1 Tap (`src/components/AuthModal.tsx`, `src/server/routes.ts`):**
   - Supports **0x...** (Binance / Bybit / OKX / KuCoin / Trust / MetaMask / Polygon / Base / ERC-20 / BEP-20), **TRC-20 (`T...`) USDT**, and **Bitcoin (`bc1...` / `1...` / `3...`)** — all from the exact same simple input box.
   - Includes a 1-tap **Paste** button, a **QR Photo** screenshot reader (`jsqr`), and live auto-detection feedback right below the input.
   - The server (`POST /api/auth/security`) now automatically cleans extra spaces, newlines, `ethereum:`/`@chainId` QR prefixes, and surrounding text using `extractCryptoPayloadFromScanOrPaste`, while keeping the **One-Person duplicate wallet lock** 100% enforced.
   - TRC-20 and Bitcoin addresses save directly via the existing `/api/transfers/linked-destinations` route and appear right below the card immediately (zero clashes with Transfers or Admin).
3. **Advanced Browser Signature (Optional & Tucked Away):**
   - MetaMask / Trust / Coinbase browser verification stays available behind a clean collapsible link (*"Optional: Already have MetaMask / Trust / Coinbase? Verify signature"*) so beginners are never confused or pressured to download extra apps.

> **To see this on your phone:** Push/redeploy the updated Users repo on Railway and rebuild/reinstall your Users APK.

---

## Step 18 — 1-Tap Auto-Bind Wallet (Even Simpler, Zero Extra Apps)

1. **Pick Your App → 1-Tap Auto-Bind (`src/components/AuthModal.tsx`):**
   - Big one-tap tiles for **Binance**, **Bybit**, **OKX**, **Trust**, **MetaMask**, and **Other**.
   - **Tap to Paste & Bind** reads your clipboard and binds automatically in a single tap — no extra "Save" step needed.
   - **Upload QR Photo** scans any saved deposit QR screenshot and binds automatically.
   - Pasting directly into the address box also auto-binds immediately and shows a clear green confirmation (`Bound! <App> · <address>`).
   - Supports **0x...** (EVM), **TRC-20 (`T...`)**, **Bitcoin (`bc1...` / `1...` / `3...`)**, **Solana**, and **TON** using the existing secure backend routes (keeping the **One-Person duplicate wallet lock** intact).
2. **Calm Guidance in Trades View (`src/components/VaultsView.tsx`):**
   - If a user taps a browser-wallet action without an extension open, they now see a calm plain-English message reassuring them they do not need to download any extra app and can simply paste their transaction ID from the wallet they already use.

> **To see this on your phone:** Redeploy your synced Users repo on Railway and rebuild/reinstall the Users APK.

---

## Step 19 — Complete Wallet-Binding Hardening (Zero Gaps, Zero Traps)

1. **Beginner Safety Shield (`src/lib/cryptoAddress.ts`, `src/components/AuthModal.tsx`, `src/server/routes.ts`):**
   - **Never accepts secret recovery phrases or private keys:** If someone accidentally pastes 12/24 words or a 64-hex private key / transaction hash, the box clears immediately with a clear warning and **never** sends it to the server.
   - **No silent tx-hash truncation:** Transaction IDs (`0x` + 64 hex) are explicitly rejected instead of sliced into bogus 40-hex addresses.
   - **Zero / burn / precompile address block:** Known dead/null/system addresses are blocked everywhere so funds can never be trapped.
   - **More wallet URI formats + live checksum preview:** Supports `ethereum:`, `eth:`, `bnb:`, `bsc:`, `polygon:`, `matic:`, `arbitrum:`, `base:`, `tron:`, `trc20:`, `bitcoin:`, `btc:`, `solana:`, `sol:`, `ton:`, and `usdt:` QR codes; live preview now verifies the full checksum before binding.
2. **Airtight Duplicate-Wallet & Replay Locks (`src/server/routes.ts`, `src/server/app.ts`, `src/server/walletBridge.ts`):**
   - Cross-checked **every** wallet-binding route (`/auth/security`, `/auth/verify-wallet`, `/auth/wallet-link/complete`, and `/transfers/linked-destinations`) against **both** primary wallets **and** saved external destinations — so one account can never bind or verify another account's address.
   - Added banned-account checks, challenge timestamp freshness (`15 min`), memo/tag control-character stripping, URI network-mismatch rejection, and account/address binding on signature-verified destinations.
   - `/connect-wallet` now sends `Referrer-Policy: no-referrer`, rejects already-used one-time tickets immediately on page load, and escapes all displayed messages cleanly.
3. **Smoother Everyday Use (`src/components/AuthModal.tsx`):**
   - **1-tap Remove** (with inline Confirm/Cancel) for saved TRC-20 / Bitcoin / Solana / TON wallets directly inside **My Account & Banks**.
   - Shows saved exchange **Memo/Tag** beside linked destinations and an accurate **Verified owner / Ready to use** badge.
   - Validates QR uploads (image type, max 10 MB) and scales large phone screenshots down to `1024px` before scanning for fast, crash-free reads.

> **To see this on your phone:** Redeploy your synced Users repo on Railway and rebuild/reinstall the Users APK. *(Admin app and Railway Postgres schema remain 100% untouched.)*

---

## Step 20 — Pre-Launch Anti-Scam, Anti-Collusion & Smooth Real-Escrow Hardening

1. **Real Anti-Cheat Escrow Engine (`src/server/routes.ts`, `src/server/store.ts`):**
   - **Collision-proof trade IDs:** Switched from 4-digit random numbers to 6-hex collision-checked IDs (`16.7M+` combinations) so no live trade can ever overwrite another.
   - **Atomic offer liquidity locking:** Added `reserveP2POfferLiquidity` with rollback on error so two buyers tapping **Buy** at the exact same moment can never oversell an offer.
   - **Honest merchant stats & valid offers only:** Completion rates now come from real completed trades (no hardcoded `99.5%`), and impossible offers whose total value is below their own minimum ETB limit are blocked.
   - **Zero same-person / wash-trade loopholes:** Blocked linked accounts or shared devices from opening escrows together (`POST /escrows`), ruling as arbitrator (`POST /escrows/:id/resolve`), or farming ratings (`POST /escrows/:id/rate`).
   - **No fake receipt reuse or simulated SMS cheating:** Duplicate Telebirr/CBE receipt codes are blocked across **all** escrows (both P2P and ETB), short/blank fake proof strings are rejected, unilateral refunds are blocked once Operator-Holding funds are held/dispatched, and `POST /webhooks/etb-sms/test` is strictly blocked in live production mode.
2. **Real-Time Trade Chat Protection (`src/components/VaultsView.tsx`, `src/types/escrow.ts`):**
   - Persisted `scamWarning` directly on chat messages so **both** parties and arbitrators immediately see calm amber safety alerts if anyone mentions *"release first"*, *"move to Telegram/WhatsApp"*, *"different account"*, or *"OTP/PIN"*.
   - Kept every flow calm with zero blocking browser popups (`alert`/`confirm`/`prompt`) and clear Cancel / Open Dispute exits so users never feel trapped.

> **Ready to launch:** Redeploy your synced Users repo on Railway and rebuild/reinstall the Users APK. *(Admin app and Railway Postgres schema stay 100% untouched.)*

---

## Step 21 — Deposit-Locked Sell Offers, 3-Strike Anti-Spam Ladder & Fair P2P Policies

1. **Deposit-and-Lock Sell Offers (`src/server/store.ts`, `src/server/routes.ts`, `src/components/P2PDeskView.tsx`):**
   - Sellers can only publish a **Sell Crypto** offer up to the amount actually deposited in their **Available** balance (e.g., if you have `200 USDT` and list `100 USDT`, exactly `100 USDT` locks safely and the other `100 USDT` stays free to trade or withdraw).
   - Locked funds live in a separate `lockedBalances` bucket and **cannot** be withdrawn, transferred internally, sent externally, or double-promised to another offer.
   - **No KYC Tier 2 roadblock for backed Sell offers:** Any verified Level 1+ account with real deposited crypto can post a Sell offer immediately.
   - Editing an offer locks or unlocks the difference automatically. Removing an offer unlocks all remaining unused crypto straight back to **Available**.
   - Settling, cancelling, refunding, or arbitrating an offer-locked trade consumes or returns funds cleanly from `lockedBalances` (zero phantom balance creation, zero trapped funds).

2. **Clear Available vs. Locked Balances (`src/components/P2PDeskView.tsx`, `src/App.tsx`):**
   - Shows a live breakdown of **Available**, **Locked in Ads**, and **Locked in Trades** for each asset.
   - **My Offers** is visible to every signed-in user with a clear reassurance showing how much unlocks when removed.

3. **Escalating 3-Strike Buyer Anti-Spam Ladder (`src/server/store.ts`, `src/server/routes.ts`):**
   - Per 24-hour rolling window for unpaid cancellations or letting orders expire unpaid:
     - **Strike 1:** Warning + **15-minute trading pause**.
     - **Strike 2:** Final warning + **1-hour trading pause** + open Buy offers auto-paused.
     - **Strike 3:** **24-hour trading freeze** + open Buy offers auto-paused + Admin alert logged in security events.
     - **Repeat offender (hits 3 strikes twice in 7 days):** **Permanent auto-ban** (revokes sessions and adds account to `bannedEntities`).
   - **Fair exemptions (NO strike):** Seller cancels, buyer cancels within **2 minutes** of creating before paying, or buyer actually submitted payment proof / opened a dispute.
   - **Admin override:** `PATCH /api/admin/users/:id/control` supports `clearStrikesAndCooldown: true` so Admin can rescue a genuine mistake anytime.

4. **Short Payment Window & Anti-Dust / New-Buyer Caps (`src/server/routes.ts`):**
   - P2P orders now use a **30-minute payment window** so a seller's locked crypto never sits frozen for hours.
   - Enforces minimum **100 ETB** offer size (no dust spam), caps new Level 1 accounts (`maxEtb <= 250,000 ETB` on Buy offers), and caps first-time buyers (`completedCount === 0 && kycTier < 2`) at **100,000 ETB** on their first trade.

5. **Strict Payment-Name-Match Rule (`src/components/VaultsView.tsx`, `src/server/routes.ts`):**
   - Buyers must tick a confirmation box before marking ETB paid confirming the transfer came from a Telebirr or bank account in **their own Ethio-Escrow account name** (no third-party payments).

6. **12-Hour Security Withdrawal Cooldown (`src/server/routes.ts`, `src/components/P2PDeskView.tsx`):**
   - After a **password reset** (`/auth/reset-password`) or **moving account to a new phone** (`/auth/move-device`), external withdrawals and transfers pause automatically for **12 hours** while viewing, deposits, and normal trading remain open.

> **To see this live on your phone:** Redeploy your synced Users repo on Railway and rebuild/reinstall the Users APK. *(Admin app, Postgres connection, and existing database rows remain 100% compatible.)*

---

## Step 22 — Buy-Ad Crypto Locking, Auto-Expiry Sweeper, Typo Guard, Order Caps, Telegram Alerts & Admin Controls

1. **Crypto Locks When Accepting a *Buy* Offer Too (`src/server/routes.ts`):**
   - Previously Deposit-and-Lock protected *Sell* ads (`SELL_CRYPTO`); now sellers accepting a *Buy* ad (`BUY_CRYPTO`) must also hold enough real deposited crypto, which locks immediately in `lockedBalances` (`offerSide: 'BUY_CRYPTO'`) so neither side can ever bluff or disappear mid-trade.
   - Cancelling or expiring a `BUY_CRYPTO` trade returns the seller's crypto straight back to the seller's **Available** balance while restoring the buyer's open ad quota separately.

2. **Open Unpaid Order & Active Offer Limits (`src/server/routes.ts`):**
   - New/Level 1 accounts can hold up to **2** open unpaid P2P buy orders at once (trusted Level 2+ accounts with 3+ completed trades: **5**), stopping one person from locking up many sellers at the same time.
   - Active live offers are capped at **5** per Level 1 user (**15** for Level 2+).

3. **Automatic 30-Minute Expiry Sweeper (`src/server/routes.ts`):**
   - A background safety job runs every **60 seconds** (`sweepExpiredUnpaidP2POrders`) to automatically close unpaid P2P orders past their 30-minute window, unlock the seller's crypto immediately, record the buyer's unpaid strike, and notify both parties.

4. **Price-Typo ("Fat-Finger") Guard (`src/server/routes.ts`, `src/components/P2PDeskView.tsx`):**
   - Compares new/edited prices against the live market median for the same asset (with wide fallback bounds on a fresh app).
   - Hard-blocks extreme typos deviating more than **±75%** (such as typing `13 ETB` instead of `130 ETB`), and warns at **±40%** with an explicit **Confirm unusual price** checkbox before posting.

5. **Real-Time Telegram Alerts for Money Events (`src/server/routes.ts`):**
   - Users with Telegram linked automatically receive non-blocking alerts for new P2P orders, payment marked paid, crypto released, cancelled/expired orders, disputes/scam-freezes, and withdrawals/external transfers.

6. **One-Click Admin Strike & Cooldown Controls (`src/server/store.ts`, `src/components/AdminDashboardView.tsx`, `src/components/AdminUserDetailsPanel.tsx`):**
   - Admin now sees live badges for `X/3 strikes (24h)`, `Trade pause active`, and `Withdraw hold`, plus a one-click **Clear Strikes** / **Clear Strikes & Holds** button directly in both the user list and full user details drawer.

> **To deploy:** Redeploy both synced repos (Users & Admin) on Railway and rebuild/reinstall your Users APK.

---

## Step 23 — Official Telebirr/CBE Receipt Verification, QR Scanner & SMS Shortcode Guard

1. **Direct Server-Side Telebirr & CBE Receipt Verification (`src/server/receiptVerifier.ts`, `src/server/routes.ts`):**
   - When a buyer submits a Telebirr link/reference or CBE `FT...` reference (via `SUBMIT_PROOF`, `/escrows/:id/submit-sms-receipt`, or the Android SMS webhook), the server fetches the official HTTPS receipt page/PDF directly with a strict timeout and size cap — using pure Node built-in HTML and PDF `FlateDecode` text extraction (zero new dependencies).
   - Cross-checks **all 5 fields** automatically against the escrow order:
     1. **Strict Official Domain Allowlist** — only `https://transactioninfo.ethiotelecom.et/receipt/...` and `https://apps.cbe.com.et:100/?id=FT...` are permitted; lookalike phishing links, unofficial PDF hosts, embedded credentials, and non-public/IP addresses are blocked immediately (`400`).
     2. **Reference ID** — matches the submitted code and is never reused across another escrow.
     3. **Exact ETB Amount** — matches or exceeds the order total.
     4. **Receiver Account / Name** — matches the seller's saved payout account (or Operator Holding account).
     5. **Sender Name & Timestamp** — sender name matches the buyer's registered account name (blocks stolen/third-party bank triangulation scams), and the payment timestamp must be **after** the order was created (blocks replaying an old real receipt).
   - Graceful fallback: if Telebirr/CBE is slow, down, shows a CAPTCHA, or blocks a non-Ethiopian server IP, the check records **`UNREACHABLE`** (manual check needed) instead of rejecting or trapping a legitimate payer.
   - Banks without public online receipt verification portals return **`MANUAL_REQUIRED`** so sellers always know to confirm directly inside their bank app.
   - **`CBE_BIRR` URL Bug Fixed (`src/server/payments.ts`):** `CBE_BIRR` no longer redirects users to Telebirr's verification URL.

2. **In-App Receipt QR Scanner & Status Card (`src/components/VaultsView.tsx`, `src/lib/api.ts`):**
   - Buyers can now tap **Scan Receipt QR** (live camera) or **Read QR from Photo** directly inside the Direct Ethiopian Transfer & Receipt Verifier form (powered by the already-installed `jsqr` library).
   - Displays a scannable **Official Bank Portal Verification** card showing each individual check (`Official Domain`, `Reference`, `ETB Amount`, `Receiver`, `Sender Name`, `After Order Time`), mismatch warnings, and a one-click **Re-check Receipt** button (`POST /api/escrows/:id/verify-receipt`).
   - Clear reminder in the UI: screenshots and uploaded PDF files alone are never accepted, and crypto **never auto-releases** on SMS or receipt alone — sellers must still confirm funds arrived in their own bank app.

3. **Official SMS Sender Shortcode Guard (`src/server/payments.ts`, `src/server/routes.ts`):**
   - The live Android SMS Bridge webhook (`POST /api/webhooks/etb-sms`) now rejects spoofed or personal mobile sender numbers (e.g. `+2519...`, `09...`) and accepts only official Ethiopian bank shortcodes (`127`, `TELEBIRR`, `CBE`, `CBEBIRR`, `MPESA`, `SAFARICOM`, `ABYSSINIA`, `DASHEN`, `AWASH`, etc.).
   - Also scans forwarded SMS messages for unofficial phishing URLs and triggers the official bank-portal cross-check outside the escrow lock.

4. **Admin Dispute Re-Verification (`src/lib/adminApi.ts`, `src/components/AdminDashboardView.tsx`):**
   - Admin sees the live portal verification status, verified SMS shortcode badge, and any mismatch reasons right beside **Verify Bank Receipt**, plus a one-click **Re-Verify Bank Receipt** button (`POST /api/admin/escrows/:id/verify-receipt`).

> **To deploy:** Redeploy both synced repos (Users & Admin) on Railway and rebuild/reinstall your Users APK. Note: because Railway runs outside Ethiopia, Telebirr/CBE portals may occasionally rate-limit or block foreign server IPs — the verifier automatically falls back to manual bank-app confirmation without blocking real trades.

---

## Step 24 — Real Fail-Closed Deposit Addresses, TRC-20/BSC/EVM On-Chain Verification & Honest Wallet UX

1. **Removed All Fake / Placeholder Addresses (`src/server/security.ts`, `src/lib/cryptoAddress.ts`, `src/server/payments.ts`, `src/server/routes.ts`):**
   - Deleted `generateWalletAddress()` — new signups no longer receive a random keyless `0x...` address (`walletAddress` starts empty until the user actually connects their own wallet).
   - Deleted `deriveChecksumValidCustodyAddress()` — the server **never** generates a fallback hash-derived deposit address when an environment variable is missing.
   - `getPlatformDepositAddress(network)` now **fails closed** (returns `null`) unless you explicitly configure a valid real wallet you control in `ETHIO_ESCROW_DEPOSIT_<NETWORK>`.

2. **Real Automated On-Chain Deposit Verification (`src/server/payments.ts`, `src/server/routes.ts`):**
   - Added automated **TRON TRC-20** verification via **TronGrid** (`verifyTronTrc20DepositTx`) against official USDT (`TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t`) and USDC (`TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8`) contracts.
   - Expanded EVM verification (`verifyEvmDepositTx`) to cover **BSC (BEP-20)** and **Ethereum** alongside **Polygon**, **Arbitrum**, and **Base**.
   - **Closed the self-credit hole:** `POST /api/transfers/deposit-confirm` now rejects `EXCHANGE_WITHDRAWAL_RECEIPT` (`400`), rejects any network without automated verification (`BITCOIN`, `TON`, `SOLANA` return `503` on deposit-intent until wired), verifies the exact real on-chain transfer amount from logs/events, blocks any claimed amount higher than what arrived on-chain, and always credits the exact verified amount.

3. **Honest Wallet & Network-Locked Deposit UX (`src/components/AuthModal.tsx`, `src/components/TransfersView.tsx`):**
   - Replaced the misleading `"Active wallet (no extra app needed)"` card with clear personal-wallet status.
   - Deposit selector now labels every network **`LIVE`** vs **`PAUSED`**, disables generation for unconfigured networks, shows an amber banner when no treasury wallets are live, and displays a bold red **network-lock warning** (`ONLY send <coin> on <network> to this T.../0x... address`).
   - Removed the exchange-receipt dropdown so users submit pure blockchain TXIDs for instant server-side verification.

4. **Admin Deposit Treasury Readiness Panel (`src/components/AdminDashboardView.tsx`, `src/lib/adminApi.ts`):**
   - Added a **Deposit Treasury Readiness (Fail-Closed)** panel right above **Where Your Fees Go**, listing every network's live/paused status, exact env-var key name, masked/preview configured address, and auto-verification support so you can confirm your real address before accepting any deposit.

5. **Railway Environment Variables Required Before Going Live:**
   - Set one or more real self-custody wallet addresses you personally control (no trailing spaces, exact format):
     - `ETHIO_ESCROW_DEPOSIT_TRON_TRC20` (starts with `T...` — TronLink / Trust Wallet / Binance self-custody TRC-20 address)
     - `ETHIO_ESCROW_DEPOSIT_POLYGON` (`0x...`)
     - `ETHIO_ESCROW_DEPOSIT_BSC` (`0x...`)
     - `ETHIO_ESCROW_DEPOSIT_ARBITRUM` (`0x...`)
     - `ETHIO_ESCROW_DEPOSIT_BASE` (`0x...`)
     - `ETHIO_ESCROW_DEPOSIT_ETHEREUM` (`0x...`)
   - Optional (recommended for reliability & higher rate limits): `TRONGRID_API_KEY`, `BSC_RPC_URL`, `ETHEREUM_RPC_URL`.

> **Before testing with $1:** Redeploy both synced repos (Users & Admin) on Railway, rebuild/reinstall your Users APK, open Admin **Deposit Treasury Readiness**, and confirm your target network shows **`LIVE`** with your exact wallet address.

---

## Step 25 — Zero-Surprise Money-Safety Hardening (Anti-Replay, Asset Lock, Honest Payouts & Admin Rescue)

1. **Blocked Asset/Network Deposit Traps (`src/server/payments.ts`, `src/server/routes.ts`, `src/components/TransfersView.tsx`):**
   - Added a single authoritative `getSupportedDepositAssets(network)` source of truth (`USDT`/`USDC` on TRON, Polygon, and BSC; `USDT`/`USDC`/`ETH` on Arbitrum and Ethereum; `USDC`/`ETH` on Base).
   - Previously, users could create a deposit instruction for `ETH` on Polygon/BSC (not supported by the verifier) — now blocked on both backend (`400`) and UI dropdown before any money is ever sent.
   - Receive screen automatically selects your first `LIVE` network on load and shows a clear 24-hour validity window on instructions.

2. **Anti-Replay, Batch Transfers, Indexing Lag & Wrong-Chain Diagnostics (`src/server/payments.ts`, `src/server/store.ts`, `src/server/routes.ts`):**
   - **Block-Timestamp Anti-Replay:** Both TRON TRC-20 and EVM verifiers reject transactions confirmed before the deposit instruction was created (5-minute clock-skew allowance), blocking anyone from replaying or stealing older treasury transfers.
   - **24-Hour Instruction Expiry:** Stale `AWAITING_TX` deposit instructions expire after 24 hours (`EXPIRED`).
   - **Batch Transfer Summation:** Sums all matching `Transfer` events to the treasury address in a single transaction instead of stopping at the first event.
   - **Normalized Duplicate TX Check:** Strips optional `0x` prefix and lowercases 64-hex hashes so `<txid>` and `0x<txid>` can never be credited twice.
   - **TronGrid Indexing Lag Detection:** Returns a friendly retry message (`409`) when a TRON transfer is confirmed on-chain but TronGrid hasn't indexed its event yet (instead of a false mismatch).
   - **Wrong-Chain EVM Detection:** If an EVM TXID isn't found on the selected network, the server checks your other live EVM chains read-only and tells the user immediately if they sent to the same `0x...` address on the wrong chain.

3. **Platform Treasury Self-Binding Protection (`src/server/payments.ts`, `src/server/routes.ts`):**
   - Users are blocked from saving any configured `ETHIO_ESCROW_DEPOSIT_*` treasury address as their personal wallet (`wallet-link/prepare`, `wallet-link/complete`) or external withdrawal destination (`linked-destinations`).

4. **Honest Withdrawal Statuses & Admin Payout Queue (`src/server/store.ts`, `src/server/routes.ts`, `src/lib/adminApi.ts`, `src/components/AdminDashboardView.tsx`):**
   - External crypto sends and withdrawals now start as **`PENDING_PAYOUT`** instead of falsely showing `COMPLETED` before funds are sent on-chain.
   - Added `POST /api/admin/withdrawals/:id/settle` with one-click **Mark Paid** (records the real outbound TXID/bank ref and marks the transfer `COMPLETED`) and **Refund** (atomically returns the full gross balance, removes the reversed fee revenue row, and notifies the user on Telegram).
   - Added optional `TELEGRAM_ADMIN_CHAT_ID` env var for instant operator alerts on new withdrawals and verified deposits.
   - Added a **Recent Crypto Deposits** view inside Admin **Deposit Treasury Readiness** and clarified that treasury deposit wallets are separate from fee-tagging wallets.

> **To deploy:** Redeploy both synced repos (Users & Admin) on Railway, optionally add `TELEGRAM_ADMIN_CHAT_ID`, and rebuild/reinstall your Users APK.

---

## Step 26 — Final Production Audit, Mainnet-Only Escrow Checks & Launch Sign-Off Checklist

1. **Testnet Blocked on Live Escrows (`src/server/payments.ts`, `src/server/routes.ts`, `src/components/VaultsView.tsx`):**
   - Removed **`Polygon Amoy`** (testnet) from live escrow verification schemas (`verify-onchain`, `verify-onchain-lock`), public chain capabilities (unless `ETHIO_ESCROW_ALLOW_TESTNETS=true` is explicitly set for staging), and the escrow UI dropdown.
   - Worthless testnet tokens can never fund or settle real live escrows.

2. **Fail-Closed On-Chain Escrow Verification (`src/server/payments.ts`, `src/server/routes.ts`):**
   - **Untrusted vault override blocked:** Arbitrary client-supplied `customVaultAddress` values are rejected (`CONTRACT_MISMATCH`) unless they match a server-configured `VAULT_ADDRESS_*` contract. Removed the confusing `Optional Vault Contract 0x...` input from `VaultsView.tsx`.
   - **Mandatory counterparty wallet:** Direct Wallet Settlement mode now fails closed (`RECIPIENT_WALLET_MISSING`) instead of skipping the recipient check when the counterparty has not bound a wallet.
   - **Exact amount & batch summation:** Sums all matching ERC-20 `Transfer` events to the counterparty and verifies the total (or native `ETH` value) meets or exceeds the escrow amount (or `netRecipientAmount` on `SETTLE_PAYOUT`).
   - **Block-timestamp anti-replay:** Rejects transactions confirmed before the escrow was created (5-minute clock-skew allowance).
   - **Strict asset/chain lock:** Both `verifyOnchainEscrowTx` and `verifyOnchainWalletBalance` reject unsupported coins on a chain (for example, `USDT` on Base or `ETH` on Polygon).
   - **Upfront participant checks:** Both on-chain endpoints check participant/funder authorization before calling external RPC nodes.

3. **Platform Treasury Address Blocked on Every Wallet-Bind Path (`src/server/routes.ts`):**
   - Added `isConfiguredPlatformDepositAddress(...)` protection to `PATCH /api/auth/profile` and the browser signature wallet-bind endpoint, matching `wallet-link/prepare`, `wallet-link/complete`, and `linked-destinations`.

4. **One-Click Deployment Readiness Check (`GET /api/health`):**
   - `/api/health` now returns a safe, non-secret `readiness` summary (`databaseMode`, `depositNetworksLiveCount`, `depositNetworksLive`, `smsWebhookConfigured`, `telegramConfigured`, `demoModeEnabled`, `testnetsEnabled`) so you can confirm your Railway setup in one request.

5. **Final 5-Item Railway Launch Checklist (Before Sending Real Money):**
   - [ ] Set your real self-custody wallet address(es) in Railway (`ETHIO_ESCROW_DEPOSIT_TRON_TRC20`, `POLYGON`, `BSC`, `ARBITRUM`, `BASE`, and/or `ETHEREUM`) and optionally `TELEGRAM_ADMIN_CHAT_ID`.
   - [ ] Push & redeploy **both** synced repos (Users & Admin) on Railway with identical `DATABASE_URL` and `ETHIO_ESCROW_JWT_SECRET`.
   - [ ] Open `https://<your-users-domain>/api/health` and confirm `databaseMode: "postgres"`, `demoModeEnabled: false`, `testnetsEnabled: false`, and `depositNetworksLiveCount >= 1`.
   - [ ] Open Admin **Deposit Treasury Readiness** and confirm every target network shows **`LIVE`** with your exact wallet address.
   - [ ] Rebuild/reinstall the updated Users APK, then run one small live test transfer on a `LIVE` network and confirm it credits automatically.

---

## Step 27 — Seamless Lost-Phone Sign-In & Automatic Old-Device Sign-Out

1. **Single Active Device Enforced on Sign-In (`src/server/routes.ts`):**
   - Previously, signing in with your existing email/phone and password on a **new phone** kept your old phone signed in and did not move your device lock.
   - Now, `POST /api/auth/login` detects a new phone automatically, checks that the new phone does not belong to a different person (`409` if so), verifies your **6-digit security PIN** if you enabled one (`NEW_DEVICE_PIN_REQUIRED`), immediately **signs out every old device** (`tokenVersion += 1`), moves your account lock to the new phone, starts a **12-hour withdrawal safety hold**, logs the move in Admin security alerts, and sends a Telegram alert if linked.
   - Signing in on the **same phone** remains completely frictionless (zero cooldown, zero extra prompts).

2. **One-Tap "Sign In & Move From Old Phone" Flow (`src/components/AuthModal.tsx`, `src/lib/api.ts`):**
   - Trying to **Create Account** with an email/phone that already exists now displays a primary **"Sign In & Move From Old Phone"** button that switches straight to **Sign In** with your email/phone pre-filled (no more dead-end loops into Backup Code recovery when you already know your password).
   - **Sign In** now includes a clear **"Lost your old phone? Sign in here to sign it out"** link and an inline 6-digit PIN box when required.

3. **Automatic Old-Phone Sign-Out Banner (`src/App.tsx`):**
   - Added a lightweight visible-only 20-second session check so an open old phone signs itself out automatically right after the new phone signs in, showing a clear warning banner explaining why it was signed out.

> **To deploy:** Redeploy your synced Users repo on Railway and rebuild/reinstall your Users APK on both phones to see the automatic move and sign-out behavior live.

---

## Step 28 — Exchange-Standard Account Security Parity (Binance / Bybit / OKX / Telegram Patterns)

1. **Per-Account Brute-Force Login Lockout (`src/server/routes.ts`, `src/server/types.ts`):**
   - After **5 consecutive wrong password attempts** on the same account, sign-in pauses automatically for **15 minutes** (`429 ACCOUNT_TEMPORARILY_LOCKED`), logs a high-severity security event, and alerts the owner on Telegram if linked. Resets automatically on a successful sign-in or password reset.

2. **In-App Change Password (`POST /api/auth/change-password`, `src/components/AuthModal.tsx`):**
   - Signed-in users can now change their password directly inside **My Account** (verifying current password + 6-digit PIN if enabled), which automatically signs out all other devices, triggers a **12-hour withdrawal safety hold**, logs the event, and sends a Telegram alert if linked.

3. **Active Device Summary, Safety-Hold Countdown & "Sign Out All Other Devices" (`POST /api/auth/revoke-other-sessions`, `src/components/AuthModal.tsx`):**
   - **My Account** now shows your last sign-in timestamp, last IP, device-switch count, any active **12-hour withdrawal safety hold** countdown, and a one-tap **Sign Out All Other Devices** button (keeps your current phone signed in while immediately revoking every other session).

4. **Unlocked-Phone Protection on 6-Digit PIN (`POST /api/auth/security`, `src/components/AuthModal.tsx`):**
   - Turning **off** the 6-digit security PIN now requires entering your **current 6-digit PIN or account password** (`403 PIN_DISABLE_REQUIRES_AUTH` if missing/wrong) and alerts Telegram on both enable and disable.

> **To deploy:** Redeploy your synced Users repo on Railway and rebuild/reinstall your Users APK.

---

## Step 29 — Cleaner Wallet UX (Deposit / Withdraw / History), Less Clutter & Verified-Only ID Lock

1. **Unmistakable `My Crypto Wallet` Card on Home (`src/components/P2PDeskView.tsx`, `src/features/registry.ts`, `src/App.tsx`):**
   - Added a clear **My Crypto Wallet** card right below the home header with your available `USDT`, `USDC`, `ETH`, and `BTC` balances (plus locked total badge when funds are locked) and 3 plain buttons: **Deposit**, **Withdraw**, and **History**.
   - Renamed the navigation tab from **Send & Receive** to **Wallet & Transfers** (short label **Wallet** on mobile bottom bar).

2. **Simplified Wallet Tabs & Unified `History` Timeline (`src/components/TransfersView.tsx`):**
   - Replaced wordy tab labels with clean **Deposit**, **Withdraw / Send**, **History**, and **Saved Addresses** tabs.
   - Combined deposits, withdrawals, and peer transfers into one newest-first **History** timeline with quick filters (**All**, **Deposits**, **Withdrawals**, **Peer Sends**), showing amount, fee, status, date, and reference/TXID.

3. **Removed Cluttered Wallet-Binding Card from `My Account` (`src/components/AuthModal.tsx`):**
   - Replaced the oversized wallet-binding form inside **My Account** with a concise pointer to the **Wallet** tab. All backend wallet-bridge routes remain intact so nothing breaks.

4. **Removed Self-Typed `Fayda` / `ID Ref #` Inputs & Locked Verified IDs (`src/components/AuthModal.tsx`, `src/server/routes.ts`):**
   - Removed the self-editable **Fayda / ID Ref #** inputs from **Create Account** and **My Account** so nobody can type fake ID numbers.
   - Once an account is Admin-verified (`kycTier >= 2`), `POST /api/auth/security` strictly locks `idDocumentType` and `idNumberRef` server-side so even direct API calls cannot modify a verified ID, and **My Account** displays a read-only **Verified ID locked by Admin** badge.

> **To deploy:** Redeploy your synced Users repo on Railway and rebuild/reinstall your Users APK.

---

## Step 30 — 6% External Withdrawal Fee, Per-Network Gas Buffer & Minimum Withdrawals

1. **Shared Gas-Protected Fee Module (`src/lib/cryptoFees.ts`):**
   - Set default fees to **0% deposit**, **1.0% in-app P2P / peer send**, and **6.0% external withdrawal** (`DEFAULT_EXTERNAL_FEE_RATE = 0.06`, adjustable in Admin `0–25%`).
   - Added a **fixed per-network gas buffer & minimum withdrawal** so small payouts never drain the operator's treasury wallet on gas:
     - **Base / Polygon / Solana:** `0.10 USDT/USDC` gas buffer · min `2` (`0.0001 ETH` / min `0.001 ETH`)
     - **Arbitrum / BSC / TON:** `0.15 USDT/USDC` gas buffer · min `2`
     - **TRON (TRC-20):** `2.50 USDT/USDC` gas buffer · min `10`
     - **Ethereum (ERC-20):** `3.50 USDT/USDC` gas buffer · min `15` (`0.0012 ETH` / min `0.005 ETH`)
     - **Bitcoin:** `0.00005 BTC` gas buffer · min `0.0002 BTC`

2. **Automatic DB Migration & Server Enforcement (`src/server/store.ts`, `src/server/routes.ts`, `src/server/payments.ts`, `src/server/sqliteStore.ts`):**
   - Added `feePolicyVersion: 5` migration inside `normalizeDatabaseState` so existing Railway Postgres / SQLite databases automatically upgrade the legacy `1.5%` (`0.015`) default to **`6.0%` (`0.06`)** without touching custom Admin rates.
   - Both `POST /api/transfers/send` and `POST /api/balances/withdraw` validate against `calculateExternalWithdrawalQuote(...)`, store `serviceFeeAmount` and `networkFeeAmount` alongside `feeAmount` (total fee), and include the exact service + gas breakdown in Telegram alerts.
   - Admin refunds still restore the **full gross amount** (`net + serviceFee + networkGasFee`) atomically and remove the reversed fee revenue row.

3. **Users & Admin UI Updates (`TransfersView.tsx`, `VaultsView.tsx`, `AdminDashboardView.tsx`, `LegalSupportModal.tsx`, `SelfServiceHelpView.tsx`):**
   - **Wallet → Withdraw / Send** now shows **External Service Fee (`6%`)**, **Network Gas Fee**, **Net Delivered**, the network's minimum withdrawal, and blocks below-minimum submits with a clear warning.
   - **Admin** presets now highlight **`Recommended · Gas-Safe (1% / 6%)`**, show the gas buffer in the live 1,000 USDT example, and display the gas breakdown in the Crypto Transfers Monitor.
   - Updated **Safety & Fees** copy inside `LegalSupportModal.tsx` and fallbacks in `VaultsView.tsx` and `SelfServiceHelpView.tsx`.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway and rebuild/reinstall your Users APK (and Admin app if you install it separately).

---

## Step 31 — Deposit Verification Hardening & 48-Hour External Transaction Notice

1. **Fixed EVM Deposit Not-Found & Wrong-Network Detection (`src/server/payments.ts`):**
   - Added `fetchReceiptOrThrowNotFound` around `viem`'s `getTransactionReceipt` inside both `verifyEvmDepositTx` and `verifyOnchainEscrowTx`.
   - Previously, `viem` threw `TransactionReceiptNotFoundError` instead of returning `null`, which masked pending/missing transactions as a `502` error and prevented the automatic cross-chain wrong-network detector (`findDepositOnOtherConfiguredEvmChain`) from running.
   - Now pending transactions accurately return `404` (*wait 1–2 minutes and try again*), and transfers accidentally sent on another configured EVM network immediately tell the user which chain received the funds.

2. **Pasted Explorer URL Support & Canonical TX Hashes (`src/lib/cryptoAddress.ts`, `src/server/routes.ts`, `src/components/TransfersView.tsx`):**
   - Added `extractTxHashFromInput` so users can paste either a raw TXID **or** a full block explorer URL (Tronscan, Polygonscan, Basescan, Arbiscan, BscScan, Etherscan) without getting format errors.
   - Increased `POST /api/transfers/deposit-confirm` `txHash` max length to `240` and stored the canonical normalized `verifiedTxHash` returned by the blockchain verifier (`0%` deposit fee unchanged).
   - Fixed **Wallet → Deposit** auto-selection so switching to the first `LIVE` network also switches the asset dropdown if needed, and normalized `History` TX references so credited deposits never appear twice.

3. **48-Hour External Transaction Delay Notice (`TransfersView.tsx`, `VaultsView.tsx`, `LegalSupportModal.tsx`, `SelfServiceHelpView.tsx`, `src/server/routes.ts`):**
   - Clearly informs users before and after submitting an external withdrawal—as well as in **History** (`Pending (up to 48h)`), **Safety & Fees**, **Help FAQs**, and Telegram alerts—that external transactions may be delayed up to **48 hours** for security review and manual processing.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway and rebuild/reinstall your Users APK (and Admin app if you install it separately).

---

## Step 32 — Operator Payout Clarity, Manual Deposit Recovery & UI Gap Closure

1. **Full Copyable Payout Address, Memo/Tag, Gas Breakdown & 48h SLA in Admin (`src/server/store.ts`, `src/types/escrow.ts`, `src/components/AdminDashboardView.tsx`):**
   - `listAllWithdrawalsForAdmin` now attaches the full unmasked `destinationAddress` and `memoTag` from the matching transfer/destination record so the operator can pay straight from **Admin → All User Withdrawals** with a 1-tap **Copy Address** button.
   - Displays the **pending count** in the section title, exact **Gross / Service Fee / Gas / Net to Send** breakdown, and a live **48-hour SLA countdown** (`XXh left of 48h` / `OVERDUE`).
   - Fixed stale initial fee input defaults inside Admin (`5.0% / 10.0%` → `1.0% / 6.0%`).

2. **Audited Manual Deposit Credit for Expired or Wrong-Chain Deposits (`src/server/store.ts`, `src/server/routes.ts`, `src/lib/adminApi.ts`, `src/components/AdminDashboardView.tsx`):**
   - Added **`POST /api/admin/deposits/:intentId/credit`** (`completeDepositIntentByAdmin`) plus an expandable **Manual Credit** action inside **Admin → Recent Crypto Deposits** for `AWAITING_TX` / `EXPIRED` intents.
   - Extracts TXIDs from pasted explorer URLs, blocks duplicate/replayed TX hashes globally, prevents double-crediting (`409 ALREADY_CREDITED`), credits at **`0%` deposit fee** inside the per-user lock, supports recording the actual chain received, logs `ADMIN_DEPOSIT_MANUAL_CREDIT` to security alerts, and notifies the user on Telegram if linked.

3. **Users Wallet & Vaults Parity (`src/components/VaultsView.tsx`, `src/components/TransfersView.tsx`):**
   - **Vaults** external withdrawals now show the live **Gross / `6%` Fee / Gas / Net Delivered** quote and disable **Withdraw Now** with an inline warning when below the network minimum.
   - **Wallet & Transfers** removes internal server env var names from the user-facing Deposit paused notice, clears stale TXID inputs when creating or switching deposit instructions, disables **Send** when exceeding available balance, and shows inline error/success banners right above the submit buttons on mobile.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway and rebuild/reinstall your Users APK (and Admin app if you install it separately).

---

## Step 33 — Explorer Verification Links, Withdrawal Audit Logs, Spam Cap & Payout Controls

1. **Clickable `Verify TX ↗` Explorer Links (`src/lib/cryptoAddress.ts`, `TransfersView.tsx`, `AdminDashboardView.tsx`):**
   - Added pure safe `getTxExplorerUrl(network, txHash)` supporting TRON, Polygon, Arbitrum, Base, BSC, Ethereum, Bitcoin, and Solana (strictly validates hash format and returns `null` for internal ledger refs).
   - Added **Verify TX ↗** links across **Wallet → History**, **Admin → Recent Crypto Deposits**, and **Admin → All User Withdrawals**.

2. **Stronger Audit Logging & Guards (`src/server/routes.ts`):**
   - Added `ADMIN_WITHDRAWAL_PAID` and `ADMIN_WITHDRAWAL_REFUNDED` security audit events inside `POST /api/admin/withdrawals/:id/settle` so every payout and refund appears in **Admin → Live User Activity**.
   - Added user activity logging (`WITHDRAWAL`) and a fallback `BELOW_MINIMUM` / `AMOUNT_TOO_SMALL` error handler on crypto withdrawals inside `POST /api/balances/withdraw`.
   - Capped active non-expired `AWAITING_TX` deposit instructions at `10` per user (`429`) to prevent DB spam.

3. **Admin Payout Filter, Refund Notes & Clean Labels (`AdminDashboardView.tsx`, `P2PDeskView.tsx`, `VaultsView.tsx`, `src/server/routes.ts`):**
   - Added **All / Pending Only** filter toggle and per-row editable **Refund reason** input inside **Admin → All User Withdrawals**.
   - Updated the last remaining stale `"Crypto Apps"` hints across `P2PDeskView.tsx`, `VaultsView.tsx`, and `/api/balances/withdraw` to **`Wallet`**.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway and rebuild/reinstall your Users APK (and Admin app if you install it separately).

---

## Step 34 — Hidden Ledger & Security Edge-Case Fixes

1. **Account Deletion Guard for Locked Funds & Pending Payouts (`src/server/routes.ts`, `src/server/store.ts`):**
   - `DELETE /api/auth/me` now blocks deleting an account if the user has any **`lockedBalances`** (open Sell offers) or any **`PENDING_PAYOUT` withdrawal** (up to 48 hours), preventing accidental loss of locked funds or orphaned payouts.
   - `isAccountIncompleteAndEmpty` now also checks **`lockedBalances`** so locked funds can never be misclassified as an empty abandoned setup.

2. **Global TXID Replay Guard Across All Tables (`src/server/store.ts`):**
   - `isDepositTxHashUsedGlobally` now checks **`depositIntents`**, **`escrows`**, **`cryptoTransfers`**, **and** **`withdrawals.payoutTxRef`** (normalized case-insensitive / `0x`-stripped), so no outbound payout TXID or past transfer hash can ever be reused as a deposit.
   - `createDepositIntent` now preserves `CREDITED` deposit records when trimming older unused instructions past 50 items.

3. **Admin Double-Pay Reference Guard (`src/server/store.ts`, `src/server/routes.ts`):**
   - `settleWithdrawalByAdmin` (`MARK_PAID`) rejects any `payoutTxRef` already used on another `PAID` withdrawal (`409 DUPLICATE_PAYOUT_REF`), protecting the operator from accidentally pasting the same TXID twice.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway and rebuild/reinstall your Users APK (and Admin app if you install it separately).

---

## Step 35 — Zero-Disaster Anti-Mint, Atomic Settlement & Cross-Service Postgres Protection

1. **Blocked Infinite Fake-Funding Escrow Exploit (`src/server/store.ts`, `src/server/routes.ts`):**
   - Previously, `POST /api/escrows` (`fundImmediately: true`, checked by default) and `MARK_FUNDED` marked escrows `FUNDED` (`LEDGER_RESERVED`) **without deducting real balance**, and cancelling, releasing, or resolving disputes credited real withdrawable balances even when zero funds were ever locked.
   - `createFundedEscrowAtomic` and `debitClaimableBalanceToLock` now **deduct real `claimableBalances` into `lockedBalances`** before an escrow can be marked `FUNDED`.
   - `isEscrowBackedByRealFunds` now gates every release, dispute payout, and refund — unfunded `CREATED` or unbacked escrows can **never** mint free withdrawable balance.
2. **Single-Write Atomic Escrow Settlements (`src/server/store.ts`, `src/server/routes.ts`):**
   - Replaced separate multi-write balance/fee/status updates with **`atomicReleaseEscrow`**, **`atomicResolveDisputeEscrow`**, and **`atomicCancelOrRefundEscrow`** across `RELEASE`, `CANCEL_OR_TIMEOUT`, inspection timeout auto-release, Arbitration `RESOLVE`, **Admin Holding Dispatch**, and **Admin Force Release/Refund**.
   - Locked-balance consumption, recipient credit(s), fee revenue recording, audit log entry, and final status update now commit together in **one single database write** — closing the mid-settlement double-payout window.
3. **Cross-Service Postgres Optimistic Locking & Rollback (`src/server/store.ts`, `src/server/app.ts`):**
   - Added a non-destructive `version BIGINT NOT NULL DEFAULT 1` column (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`) to `ethio_escrow_state`.
   - `persistState()` now uses **compare-and-swap (`UPDATE ... WHERE id = 'main' AND version = $2`)**, retries transient network blips, **never** silently swallows Postgres write failures, rolls back in-memory state on failure (`503 DATABASE_WRITE_FAILED`), and reloads authoritative state on cross-service collisions (`409 STATE_CONFLICT`) instead of blindly overwriting the other Railway container's data.
   - `syncStateFromRemoteIfStale()` now waits for in-flight writes before refreshing memory so remote reads can never clobber an active local commit.
   - Every mutating `/api` request (`POST`/`PATCH`/`DELETE`) and both Admin escrow holding/force endpoints now force-sync the latest Postgres state before mutating.
   - Non-financial `recordSecurityEvent` logs use `{ critical: false }` so audit-log hiccups never mask a real response.
   - `findEscrowById` now returns a cloned snapshot (`terms`, `auditLogs`, `dispute` copied) so routes can never mutate live in-memory escrow state before atomic helpers validate and commit.
4. **Visible Users App Security Shield Upgrade (`P2PDeskView.tsx`, `UniversalEscrowView.tsx`, `App.tsx`):**
   - Upgraded the P2P home header into a high-contrast emerald **Real-Funds Protected P2P Escrow** banner showing live transparent fees (`0% Deposit`, in-app trade fee, external withdrawal fee + gas / up to 48h), a primary **Deposit** CTA, and the three protection guarantees (`Real Balance Lock`, `One-Time TXID Guard`, `Atomic Settlement`).
   - Added live `claimableBalances` display and underfunded submit blocking inside **Other Deals (`UniversalEscrowView.tsx`)** right beneath the instant-lock checkbox.

> **To deploy:** Redeploy your synced Users and Admin repos on Railway (the new `version` column is added automatically on startup with zero data loss).

---

## Step 36 — Big Bold Balance Hero, <15s Guided Deposit Flow, Theme/Security Settings & Level 2 Onboarding

1. **Big, Bold Wallet Balance Hero with Hide/Unhide (`src/components/BalanceHeroPanel.tsx`, `src/components/P2PDeskView.tsx`, `src/components/TransfersView.tsx`, `src/App.tsx`):**
   - Replaced the old 4-box / 5-box equal balance grids with a spacious, executive **BalanceHeroPanel** showing your primary funded balance in big, bold tabular display numerals.
   - Added a persisted **Hide / Show balance** toggle (saved in `localStorage` under `ethio-escrow-hide-balances-v1` and synced across both Home and Wallet & Transfers).
   - Funded assets (`> 0`) appear prominently as clean full-width rows (with locked totals clearly shown), while `0.00` assets remain quietly accessible in a compact inline row right below — never cluttering the eye.

2. **Under-15-Second Guided Deposit Flow with Low-Gas Recommendations (`src/components/TransfersView.tsx`, `src/lib/depositGuides.ts`):**
   - Keeps the exact same **direct on-chain TXID verification** backbone (zero wrong-credit risk, zero private keys on server, global one-time TXID reuse protection).
   - Added a crisp 3-step tracker (**1. Pick app & network → 2. Copy address & send → 3. Paste TXID & verify**).
   - **Low-fee network recommendations** derived from `src/lib/cryptoFees.ts`: sorts and auto-selects the cheapest live network first (**Base**, **Polygon**, **Arbitrum**, **BSC** highlighted as *Recommended · Low Fee*, vs **TRON TRC-20** *Higher Fee* and **Ethereum** *High Gas Fee*).
   - Added a one-tap **Paste** button right inside the TXID input (auto-extracts raw hashes from full Tronscan / Polygonscan / BscScan / Arbiscan / Basescan / Etherscan URLs), clean **Copy Address** confirmation, and tailored 3-step **"Where to find your TXID"** instructions for Binance, Bybit, OKX, KuCoin, MEXC, Bitget, Gate.io, Trust Wallet, MetaMask, Coinbase, Rabby, Telegram Wallet, and Kraken.
   - Tucked the optional expected-amount check neatly behind a toggle because the server always reads the exact confirmed amount straight from the blockchain.

3. **Whole-App Theme & Optional Security Hardening Settings (`src/components/AuthModal.tsx`, `src/App.tsx`):**
   - Renamed the account modal to **Account, Security & Settings** and added a persisted **Light / Dark / System** theme selector (`localStorage` key `ethio-escrow-theme-v1`) synced across the entire app via `<html class="dark">`.
   - Added a live **Optional Security Hardening** checklist backed strictly by real working controls (6-Digit Release PIN / 2FA, Backup Recovery Code, Telegram 6-Digit Recovery, and Single-Device Lock).

4. **Level 2 Default Onboarding (`src/server/routes.ts`, `src/server/store.ts`, `src/lib/api.ts`, `src/components/AuthModal.tsx`, `src/components/P2PDeskView.tsx`):**
   - New signups (`POST /api/auth/register`) now default to **Level 2 (`kycTier: 2`)** so every incoming user can immediately buy, sell, and post up to 15 active offers without friction.
   - Self-promotion via `POST /api/auth/security` remains blocked so Admin demotions stay authoritative.
   - Refined `isAccountIncompleteAndEmpty` and `idLockedByAdmin` to check `kycTier >= 2 && Boolean(supportProfile?.idNumberRef?.trim())`, keeping verified-ID accounts locked while letting abandoned empty default-Level-2 signups recover or restart cleanly.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users APK.

---

## Step 37 — Easy Direct Withdrawals, Clear Network Fees & Simple Words

1. **Type or Paste Your Wallet Address Directly When Withdrawing (`src/components/TransfersView.tsx`, `src/lib/api.ts`, `src/server/routes.ts`):**
   - When you take money out to another app (like Binance, Bybit, OKX, Trust Wallet, or MetaMask), you can now **type or paste your wallet address right on the Withdraw screen**. You do not have to save it on another tab first.
   - A one-tap **Paste** button reads your clipboard and fills in your address safely. You can still pick a **Saved Address** if you prefer, or tick **"Save this address for next time."**
   - Every safety check still runs behind the scenes: wrong-network mistakes, typos, secret recovery words, private keys, transaction IDs pasted in the wrong box, platform wallet addresses, and addresses owned by another user are all blocked automatically.

2. **No Hidden Fees — Every Fee Shown Clearly (`src/components/TransfersView.tsx`):**
   - The Withdraw screen lists the **cheapest networks first** (like Base, Polygon, Arbitrum, and BSC) so you keep more of your money.
   - Added quick **25%**, **50%**, and **Max** buttons so you do not have to type amounts by hand.
   - Before you press Send, you see the exact simple math:
     - **You send** (the amount leaving your balance)
     - **App fee** (our clear service fee)
     - **Network fee (gas)** (paid to the blockchain network — not a hidden fee)
     - **You will receive** (shown big and bold)
   - Also clearly shows the minimum amount for that network and that outside payouts are checked for safety and may take **up to 48 hours**.

3. **Simple Everyday English — "paste your transaction ID" (`TransfersView.tsx`, `src/lib/depositGuides.ts`, `P2PDeskView.tsx`):**
   - Replaced confusing **"Paste TXID"** / **"TXID"** labels across the Deposit steps, exchange guides, History table, and home safety banner with plain English **"paste your transaction ID"** and **"Transaction ID"** so anyone can understand it right away.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users APK.

---

## Step 38 — Super Simple Deposit Flow & Extra Hidden Fixes

1. **Fixed QR Codes for Exchange Apps (`src/server/routes.ts`):**
   - Deposit QR codes for TRON and EVM networks (Base, Polygon, Arbitrum, BSC, Ethereum) now contain the **plain wallet address** instead of `ethereum:` / `tron:` prefixes, so Binance, Bybit, OKX, KuCoin, MEXC, and Bitget scan them on the first try.

2. **Double-Tap Protection & Forgiving Transaction ID Cleanup (`src/server/routes.ts`):**
   - Tapping **"Show Deposit Address"** twice by accident now reuses your open deposit screen instead of creating duplicates.
   - If you paste a transaction ID without `0x` on EVM networks (or with an extra `0x` on TRON), the server fixes it automatically before checking.
   - Rewrote all deposit error messages in simple everyday English with clear next steps.

3. **Even Easier Deposit Screen for First-Time Users (`src/components/TransfersView.tsx`):**
   - Added one-tap popular app buttons (**Binance, Bybit, OKX, Trust, MetaMask, Other**) above the full app list.
   - Automatically scrolls straight down to your QR code and address on phones once generated or opened.
   - Added a clear **Coin / Network / 0% Fee** box right above the address plus a **Change coin / network** button so you never mix up coins.
   - Added a **live mistake checker** in the **"paste your transaction ID"** box: catches secret recovery words (clears them right away), catches wallet addresses pasted in the wrong box, warns about short order numbers, and gives a green checkmark when your transaction ID looks ready.
   - Cleaned up **Your Recent Deposits** into simple words (**Added**, **Waiting for payment**, **Expired**) and keeps Step 1 synced when opening a saved deposit.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users APK.

---

## Step 39 — Private Real Names, Public Nicknames & Easy Admin Pattern Lock

1. **Your Real Name Stays Private — Everyone Else Sees a Nickname (`src/lib/nickname.ts`, `src/server/store.ts`, `src/server/routes.ts`, `src/components/AuthModal.tsx`):**
   - Your **Real Name** is kept strictly private so the app can still match Telebirr and bank transfer sender names, protect both sides from scams, and help Admin solve disputes.
   - Everywhere other users browse — **P2P offers, counterparty lists, and in-app transfers** — only your **Public Nickname** is shown (for example, `NileTrader48`).
   - Your nickname **cannot match your real name**, and it blocks spaces, phone numbers, emails, and fake staff names like `admin` or `support`.
   - When you sign up, you can pick your own nickname, tap **"Pick one for me"**, or leave it blank (or if you accidentally type your real name, the app **picks a safe nickname for you automatically**).
   - You can change your nickname anytime under **Account, Security & Settings** — and your live P2P offers update right away.
   - Existing users and live P2P offers are **automatically updated on startup** so no existing real names stay exposed in public.

2. **Easy 3×3 Draw Pattern Lock for Admin on Your Phone (`src/components/AdminPatternPad.tsx`, `src/server/routes.ts`, `src/components/AdminDashboardView.tsx`):**
   - Inside **Admin → Safety & Lock**, there is now a new option: **2. Pattern Lock (Phone Easy)**.
   - You draw your own pattern connecting **at least 5 dots** twice to confirm. It works smoothly with your finger inside the Android phone APK, phone browsers, and laptops.
   - Your pattern is stored **scrambled (hashed with `scrypt`)** on the server — never as plain text — and wrong patterns trigger the same security lockout protection as passwords.
   - You always keep a **backup password** and can tap **"Use backup password instead"** on the lock screen so you can never lock yourself out.

3. **Fixed Hidden Admin Phone Lock Bugs + Auto-Lock Timer (`src/server/routes.ts`, `src/components/AdminDashboardView.tsx`):**
   - Fixed a hidden mismatch where **Safety & Lock** allowed a 6-character password while **Recovery Login** required 8 characters — both now accept 6+ characters so backup recovery always works.
   - Added a **Lock Now** button in the top Admin bar so you can lock your phone in 1 tap whenever you hand your phone to someone.
   - Added an **Auto-lock timer** (`Off`, `1 min`, `5 min`, `15 min`, `30 min`) that automatically locks Admin when your phone sits idle or goes to the background.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 40 — Professional Username Display, Custom Usernames & Admin Lock Reset Fix

1. **Username Shown Everywhere in the Users App (`src/App.tsx`, `src/components/AuthModal.tsx`, `src/components/P2PDeskView.tsx`):**
   - The top **account button** and greeting bar now show your **Username** instead of your private legal name.
   - Inside **Account, Security & Settings**, wording now uses clear, professional English (**Username**, **Legal Name**, **Suggest one**, **Save Username**).
   - Inside **Publish P2P Offer**, a confirmation line shows **`Shown on this offer as: <Username>`** so you always know your legal name stays private.

2. **Your Own Chosen Username Is Respected (`src/lib/nickname.ts`, `src/server/routes.ts`):**
   - Fixed overly strict rules that blocked normal usernames containing dots (`.`), hyphens (`-`), leading numbers, or ordinary words (such as `robot` or `both`).
   - Kept full protection against exposing your legal name, phone number, email address, or reserved staff names (`admin`, `support`, `official`, etc.).
   - During sign-up, the server now only generates a username automatically when you leave the field blank — if you type your own username and it needs a change or is taken, it clearly tells you instead of silently replacing your choice.

3. **Fixed Admin Lock Jumping Back to Open Mode (`src/components/AdminDashboardView.tsx`):**
   - **Root cause fixed:** The Admin dashboard auto-refreshes every 5 seconds and was overwriting your selected lock mode (`Pattern Lock`, `Password Lock`, `Face ID + Password`, `Maximum Lock`), device rule, auto-lock timer, fee inputs, freeze reason, and user notes before you finished setting them up.
   - Background refreshes now **never reset your unsaved selections** while you are drawing a pattern or editing settings.
   - Added a clear **Unsaved changes** badge, a **Reset** button, readable active lock labels, and clear save button text (for example, **Save & Turn On Pattern Lock**).
   - Removed a duplicate sign-out request inside **Lock Now** so locking is instant and clean.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 41 — Final Security, Privacy & Consistency Hardening Audit

1. **Old Admin Pattern Disabled After Upgrading Lock Level (`src/server/routes.ts`):**
   - `POST /api/admin/pattern-login` now enforces that the active security level is `PATTERN`. If you upgrade Admin from Pattern Lock to Password Lock, Face ID + Password, or Maximum Lock, any previously saved pattern can no longer unlock the portal.

2. **Live Lock Status Sync on Admin Startup (`src/server/routes.ts`):**
   - `GET /api/admin/status` now refreshes from remote Postgres before reading local state, preventing stale `OPEN` lock status after redeploys or across container restarts.

3. **Full Privacy Backfill & Public Wallet Address Protection (`src/server/store.ts`, `src/server/routes.ts`):**
   - Historical `INTERNAL` transfers created before usernames were added are now automatically backfilled on startup so old legal names are replaced with public usernames.
   - `GET /api/counterparties` no longer returns raw `walletAddress` values in the public counterparty list.

4. **Admin Username Visibility & Search (`src/server/store.ts`, `src/components/AdminDashboardView.tsx`):**
   - Admin user directory entries now include each user's `@username`, display it beside their legal name for quick reference, and support searching users by username.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 42 — Split-Repo Build Fix, On-Chain Escrow Wallets & Recovery Login Parity

1. **Critical Split-Admin Repo Fix (`scripts/split-repos.mjs`):**
   - Fixed 3 missing files that were not copied into the standalone `ethio-escrow-admin` repo (`src/components/AdminPatternPad.tsx`, `src/lib/cryptoFees.ts`, and `src/lib/nickname.ts`), which would have broken the Railway Admin build and startup.
   - Excluded the unused `AdminPatternPad.tsx` from the standalone `ethio-escrow-users` repo.

2. **On-Chain Escrow Wallet Addresses Restored Safely (`src/server/routes.ts`, `src/types/escrow.ts`, `src/components/VaultsView.tsx`):**
   - Kept public `GET /api/counterparties` stripped of raw wallet addresses so outsiders cannot harvest them.
   - Added participant-only `buyerWalletAddress` and `sellerWalletAddress` fields to authenticated escrow responses (`GET /api/escrows`, `POST /api/escrows`, `POST /api/p2p/offers/:id/accept`, and `GET /api/arbitration/cases`) so on-chain lockup and settlement continue working seamlessly.

3. **Admin Emergency Recovery Password Parity (`src/server/routes.ts`):**
   - `POST /api/admin/auth/recovery-login` now accepts either your UI-configured Admin password or the environment password (matching `/api/admin/login`), preventing recovery lockout after rotating your password inside **Admin → Safety & Lock**.

4. **Admin User Details Username Display (`src/components/AdminUserDetailsPanel.tsx`):**
   - The Admin user details slide-over header now shows each user's `@username` beside their legal name to match the main Admin user directory.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 43 — Fully Dynamic Admin-Controlled Fees (Zero Hardcoded Fee Copy)

1. **Both Fees Always Variable in Admin (`src/components/AdminDashboardView.tsx`, `src/server/routes.ts`):**
   - Both the **In-App Service Fee** and **External Crypto Send Fee** can be changed anytime between **0% and 25%** with decimal precision (e.g. `0`, `1`, `1.5`, `2.25`, `6`).
   - Added a **Save Both Fees** button, clear error feedback for invalid numbers, accurate live percentage labels (`1.25%` stays `1.25%` instead of rounding to `1.3%`), and fixed a stale `5.0%` fallback label.
   - Saving either fee now locks `feePolicyVersion` so startup migrations can never overwrite your custom fee choices.

2. **Dynamic Fees Everywhere Users Look (`src/components/LegalSupportModal.tsx`, `src/App.tsx`, `src/components/P2PDeskView.tsx`, `scripts/split-repos.mjs`):**
   - Removed hardcoded `1%` / `6%` from the **Terms & Anti-Scam Rules** modal and connected it directly to live Admin fee settings.
   - Updated the P2P banner to format custom decimal fees cleanly without truncation.
   - Replaced the outdated hardcoded `1.5%` line in the generated Users repo README with accurate dynamic Admin-controlled fee wording.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 44 — International Universal Escrow Hub (Escrow.com & Milestone Model)

1. **Global Universal Escrow Is Now the Default Front Door (`src/features/registry.ts`, `src/App.tsx`, `index.html`, `src/components/UniversalEscrowView.tsx`):**
   - Navigation now leads with **Escrow**, **My Deals**, **Wallet**, **Exchange**, and **Help**.
   - Opening the app lands on the new **International Escrow Hub** with a clean 5-step trust timeline (**Agree → Secure Funds → Deliver → Inspect → Release**), a generated architectural vault hero visual, and instant 1-tap deal templates (**Domain Sale**, **Freelance Build**, **Vehicle Purchase**, **Shipped Goods**).
   - **Exchange** (formerly P2P Crypto) remains 100% intact and one tap away with all existing offers, Telebirr/CBE rails, dynamic fees, and wallet features preserved.

2. **Buyer / Seller / 50-50 Fee Split With Exact Atomic Accounting (`src/types/escrow.ts`, `src/server/types.ts`, `src/server/store.ts`, `src/server/routes.ts`, `src/components/VaultsView.tsx`):**
   - Added real **Who pays the escrow fee?** support: **Buyer 100%**, **Split 50/50**, or **Seller 100%** (defaulting to Seller for 100% backward compatibility with older records).
   - The server locks `lockedAmount = principal + buyerFeeShare` atomically across instant funding, later funding (`MARK_FUNDED`), cancellation/refunds, dispute splits (returning any excess buyer fee share), and releases (`lockedAmount === netRecipientAmount + totalFee`).

3. **Interactive Milestone Schedule & Global Payment Options (`src/components/UniversalEscrowView.tsx`, `src/types/escrow.ts`, `scripts/split-repos.mjs`):**
   - Added a visual **Single Payment / Milestones** builder (`50/50`, `30/40/30`, or custom rows up to 8 milestones) with live amounts and 100% total validation, sealed into the agreement's SHA-256 hash.
   - Added global payment method options (**Bank Wire / SWIFT**, **SEPA**, **ACH**, **Card / Apple Pay / Google Pay**, **Wise / Revolut**, **PayPal**, **Digital Dollar / Smart Vault**, and **Regional Mobile Money**) while keeping all 34 existing regional rails intact for local currency deals.
   - Added an **Invite Partner** copy-message button so you can invite buyers or sellers anywhere in the world.
   - Updated `scripts/split-repos.mjs` to copy `src/assets` into the Users split repo so the new hero visual ships cleanly to Railway.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 45 — Elite Competitive Escrow Polish (Certificates, Live Progress, Global Comparison)

1. **Verifiable Offline Deal Certificate & Copy Summary (`src/components/VaultsView.tsx`):**
   - Added a **Download Certificate** button inside every active deal that generates a clean, printable, offline-safe HTML certificate containing the Deal ID, On-Chain Vault ID, Buyer/Seller, Principal Amount, live Fee Split (`Buyer 100%` / `Split 50/50` / `Seller 100%`), Buyer Total Due, Seller Net Payout, Payment Rail/Method, Custody Verification status, Sealed Agreement Terms, tamper-proof **SHA-256 hash**, and full **Audit Timeline**.
   - Every dynamic field inside the generated certificate is strictly HTML-escaped, and downloads use a safe local Blob URL (zero popups or `window.open`).
   - Added a 1-tap **Copy Summary** button to share clean deal terms instantly with partners.

2. **Action Needed KPI Strip & 5-Stage Progress Stepper (`src/components/VaultsView.tsx`):**
   - Added a clickable 4-column summary strip at the top of **My Deals** (**Active Deals**, **Action Needed**, **Completed**, **In Dispute**) using tabular figures.
   - Added an **Action Needed** filter tab that surfaces only deals waiting on your next move (funding, delivery proof, approval/release, or dispute review).
   - Added a crisp horizontal **Deal Progress** stepper (**Created → Secured → Delivered → Approved**) with icon + label states for **Disputed**, **Refunded**, and **Cancelled** deals.

3. **Indicative Multi-Currency Reference & Protection Comparison Matrix (`src/components/UniversalEscrowView.tsx`):**
   - Added an optional **Reference view** currency selector (`USD`, `EUR`, `GBP`, `AED`, `CAD`, `NGN`, `KES`, `ETB`) inside the live fee calculator for `USDT`/`USDC` deals, clearly labeled as *approx. reference only — settled in selected vault currency*.
   - Added a clean, unboxed **Built to protect both sides equally** comparison matrix directly below the agreement builder comparing **Ethio-Escrow** (displaying your live Admin-configured fee rate) against **Direct Bank Wire** and **Standard Card / Marketplace**.

4. **Global Copy Consistency (`src/components/AuthModal.tsx`, `src/components/SecurityView.tsx`, `src/components/SelfServiceHelpView.tsx`):**
   - Generalized remaining regional-only placeholders and help answers so international buyers and sellers feel at home while preserving full support for Telebirr, CBE, and local bank rails.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 46 — Production Bundle, Transition & UX Gap-Fill Audit

1. **Fixed Production & APK Hero Image Bundling (`src/components/UniversalEscrowView.tsx`):**
   - Replaced the hardcoded `/src/assets/images/...` string path with a proper ES asset import (`import heroImageUrl from '../assets/images/global_escrow_hero_1798807990561.jpg'`) so Vite bundles and serves the hero visual cleanly in production builds, Railway deploys, and Android APKs (no broken 404 image).
   - Guarded the live SHA-256 preview calculation against out-of-order async overwrites while typing, and ensured blank milestone titles fall back cleanly to numbered labels (`Milestone 1`, etc.) so percentages and sealed terms always match.

2. **Exact Fee-Split Funding Error & Wallet Preservation (`src/server/routes.ts`):**
   - Fixed `POST /api/escrows` instant-funding error messages so they report the exact `buyerTotalDue` (`principal + buyerFeeShare`) instead of only the principal amount.
   - Wrapped `POST /api/escrows/:id/transition` responses with `attachParticipantWallets(...)` so participant wallet addresses stay attached for on-chain actions immediately after funding or submitting proof.

3. **Active Deals Filter, Readable Labels & Exact Lock Button (`src/components/VaultsView.tsx`):**
   - Added an **Active** filter tab and wired the **Active Deals** KPI card to show `CREATED`, `FUNDED`, and `PROOF_SUBMITTED` deals so newly created draft agreements are never hidden.
   - Added `formatTermLabel` so **Deal Details & Safety Lock** and the **Download Certificate** export display clean labels (**Deliverable**, **Inspection Window**, **Approval Criteria**, **Payment Method**, **Milestones**, **Escrow Fee Split**) instead of raw camelCase field names.
   - Updated **Lock Deal Now** to display the exact locked amount (for example, `Lock 2,512.5 USDT Now`).
   - Generalized empty protected-chat copy and remaining `My Trades` references in `LegalSupportModal.tsx`, `SelfServiceHelpView.tsx`, and the generated Users split-repo README (`scripts/split-repos.mjs`).

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 47 — Draft Cancellation, Dynamic Inspection Window, Milestone Breakdown & State Reset

1. **Cancel Unfunded Draft Agreements (`src/components/VaultsView.tsx`):**
   - Added a **Cancel Draft Agreement** button for both Buyer and Seller on `CREATED` deals so mistaken draft agreements can be cleanly cancelled right in the app (matching the existing server rule).

2. **Cross-Deal Form Reset (`src/components/VaultsView.tsx`):**
   - Switching from one deal to another inside **My Deals** now clears all draft inputs, open dispute/scam forms, payment references, chat drafts, PIN entry, copied flags, hash check results, and stops the receipt QR camera — preventing accidental cross-deal submissions.

3. **Structured Milestone Schedule Display (`src/components/VaultsView.tsx`):**
   - Universal Escrow deals created with milestones now display a clear **Milestone Payout Schedule** table with exact calculated amounts per stage both inside **My Deals** and inside the downloaded HTML **Escrow Deal Certificate**.

4. **Dynamic Inspection Deadline & Chat Wallet Preservation (`src/server/routes.ts`):**
   - When delivery proof is submitted on a Universal Escrow agreement (`SUBMIT_PROOF`), the server now parses the agreed `inspectionWindow` (`hours`, `days`, `weeks`, clamped safely between `1 hour` and `30 days`, defaulting to `48 hours`) instead of always hardcoding `48 hours`.
   - `POST /api/escrows/:id/messages` now preserves participant wallet addresses (`attachParticipantWallets`) on returned deal objects.

5. **Admin Fee-Split Visibility & App Copy Consistency (`src/components/AdminDashboardView.tsx`, `src/App.tsx`):**
   - Admin deal cards now clearly label fee splits (`Buyer`, `50/50`) and show **Buyer Total Locked** whenever the buyer pays all or part of the escrow fee.
   - Updated the top greeting counter (`deals`) and footer description to match the international Escrow Hub.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 48 — Critical 6-Digit PIN Overwrite & Withdrawal Safeguard

1. **Blocked Unauthorized PIN Overwrites (`src/server/routes.ts`):**
   - `POST /api/auth/security` now requires your **current 6-digit PIN or account password** before replacing an already-enabled 6-digit PIN (matching the existing safeguard for turning off PIN protection).
   - Added request rate limiting (`authRateLimiter`) to `POST /api/auth/security` and blocked conflicting requests that try to change and disable the PIN at the same time.

2. **Automatic Session Revocation & 12-Hour Withdrawal Hold (`src/server/routes.ts`, `src/components/AuthModal.tsx`):**
   - Replacing or turning off an active 6-digit PIN now immediately signs out all other devices (keeping only the verified current session active), pauses withdrawals and external transfers for **12 hours**, records a security event, and sends a Telegram alert when linked.
   - Turning on a 6-digit PIN for the very first time stays instant with zero withdrawal delay.
   - Added a clear safety note inside the **Disable PIN** form explaining the session sign-out and 12-hour hold.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 49 — Signature Freshness, Chat/Evidence Privacy & Dispute Flood Protection

1. **Wallet-Signature Replay Protection & Rate Limiting (`src/server/routes.ts`):**
   - `POST /api/transfers/linked-destinations` now checks embedded challenge timestamps and rejects expired (`> 15 min`) or future-dated (`> 5 min`) wallet-ownership signatures.
   - Added `financialRateLimiter` to `DELETE /api/transfers/linked-destinations/:id` to guard against rapid automated requests.

2. **Username Privacy in Universal Escrow Chat & Dispute Evidence (`src/server/routes.ts`):**
   - In non-P2P Universal Escrow deals, `POST /api/escrows/:id/messages` and `POST /api/escrows/:id/evidence` now display your **Username** instead of your private legal name (while P2P trades continue keeping legal names for official bank-receipt matching).

3. **Dispute Evidence Cap & Complete Wallet Preservation (`src/server/routes.ts`):**
   - Capped dispute evidence uploads at **50 items per dispute** to prevent database and memory flooding.
   - Wrapped `POST /api/escrows/:id/evidence` and `POST /api/escrows/:id/rate` responses with `attachParticipantWallets(...)` so participant wallet addresses remain intact after every action.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs.

---

## Step 50 — 10 USDT Offer Minimum, Universal Escrow Branding & PC Browser Extension

1. **Minimum 10 USDT Rule for Posting Both Buy & Sell Offers (`src/lib/offerRules.ts`, `src/server/routes.ts`, `src/components/P2PDeskView.tsx`):**
   - Added a shared `validateOfferMinimums` check enforced on both the server (`POST /api/p2p/offers`, `PATCH /api/p2p/offers/:id`) and the UI form.
   - **Sell offers:** Must offer at least **10 USDT** (or `10 USDC` / equivalent value for `ETH`/`BTC`) and hold at least **10 USDT** available (or enough to cover the offer). Otherwise, the system clearly reports that the minimum is `10 USDT` or that the balance is insufficient.
   - **Buy offers:** Must also be at least **10 USDT** (or equivalent) and hold at least **10 USDT** available in the wallet as a real-account commitment (the buyer's balance stays free in their wallet while the offer is live).
   - Editing an active offer below the minimum or reactivating a Buy offer without `10 USDT` available is also blocked cleanly.

2. **Global, Multi-Purpose Escrow Positioning (`vite.config.ts`, `metadata.json`, `scripts/split-repos.mjs`, `P2PDeskView.tsx`, `AuthModal.tsx`, `SelfServiceHelpView.tsx`):**
   - Updated the PWA manifest name, description, orientation (`any`), `display_override` (`window-controls-overlay`, `standalone`), and shortcuts (`New Escrow`, `My Deals`, `Privacy Policy`) so the app is presented as a universal global escrow platform for money, goods, services, milestones, domains, vehicles, real estate, and digital assets — not as a crypto-only P2P app.
   - Refined remaining P2P-only labels across the Exchange desk, Account modal, Help FAQs, server error messages, and Users split-repo README.

3. **PC Desktop App & Installable Browser Extension (`extension/`, `src/server/extensionZip.ts`, `src/server/app.ts`, `src/components/DownloadAppGate.tsx`, `src/App.tsx`):**
   - Added a ready-to-load **Manifest V3 PC Browser Extension** (`extension/`) for **Chrome, Edge, Brave, and Opera** on Windows, macOS, and Linux, featuring the Gold Key icon, dedicated PC app window launcher, side-panel support, quick tabs (`New Escrow`, `My Deals`, `Wallet`, `Exchange`), and automatic dark mode.
   - Added **`GET /api/download/pc-extension`** (exempt from the app-runtime gate) which generates a clean standard `.zip` archive dynamically pre-configured with your live server URL.
   - Updated the install screen (**PC / Laptop** tab auto-selected on desktop browsers) with both **Option 1: Install as Desktop App (PWA)** and **Option 2: Download PC Browser Extension (.zip)** plus a 4-step guide, and added a **PC Extension** modal link in the app footer.
   - Added `?tab=` launch-route support in `src/App.tsx` so both PWA shortcuts and extension buttons open straight to the right section.

> **To deploy:** Sync changes to your master folder, redeploy both split repos on Railway, and rebuild/reinstall the Users and Admin APKs. PC users can install immediately as a Desktop App (PWA) or download the Browser Extension `.zip` from the install screen or app footer.

---

*Clean, zero-surprises setup — built to clone once, split cleanly, run without errors, and scale safely.*





