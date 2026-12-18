import fs from 'fs';
import path from 'path';

const ROOT_DIR = path.resolve(process.cwd());
const REPOS_DIR = path.join(ROOT_DIR, 'repos');
const USERS_DIR = path.join(REPOS_DIR, 'ethio-escrow-users');
const ADMIN_DIR = path.join(REPOS_DIR, 'ethio-escrow-admin');

const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));

function resetDir(dirPath) {
  fs.rmSync(dirPath, { recursive: true, force: true });
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyFileRel(relPath, targetBaseDir, targetRelPath = relPath) {
  const src = path.join(ROOT_DIR, relPath);
  const dest = path.join(targetBaseDir, targetRelPath);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source file for repo split: ${relPath}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function copyDirFiltered(relDir, targetBaseDir, excludeNames = []) {
  const srcDir = path.join(ROOT_DIR, relDir);
  const destDir = path.join(targetBaseDir, relDir);
  if (!fs.existsSync(srcDir)) return;
  fs.cpSync(srcDir, destDir, {
    recursive: true,
    force: true,
    filter: (srcPath) => {
      const base = path.basename(srcPath);
      return !excludeNames.includes(base);
    },
  });
}

function writeFileRel(targetBaseDir, relPath, content) {
  const dest = path.join(targetBaseDir, relPath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content, 'utf8');
}

function pickDeps(sourceDeps, keys) {
  const out = {};
  for (const key of keys) {
    if (sourceDeps[key]) {
      out[key] = sourceDeps[key];
    }
  }
  return out;
}

function buildUsersRepo() {
  resetDir(USERS_DIR);

  for (const file of [
    '.dockerignore',
    '.gitignore',
    '.npmrc',
    'capacitor.config.json',
    'electron/main.cjs',
    'index.html',
    'metadata.json',
  ]) {
    copyFileRel(file, USERS_DIR);
  }

  // TypeScript config (standalone dist/ only)
  const tsConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'tsconfig.json'), 'utf8'));
  tsConfig.exclude = ['dist'];
  writeFileRel(USERS_DIR, 'tsconfig.json', JSON.stringify(tsConfig, null, 2) + '\n');

  // Contracts & Users public assets (exclude admin-manifest)
  copyDirFiltered('contracts', USERS_DIR);
  copyDirFiltered('public', USERS_DIR, ['admin-manifest.webmanifest']);

  // Users frontend + shared backend
  copyFileRel('src/main.tsx', USERS_DIR);
  copyFileRel('src/App.tsx', USERS_DIR);
  copyFileRel('src/index.css', USERS_DIR);
  copyDirFiltered('src/hooks', USERS_DIR);
  copyDirFiltered('src/types', USERS_DIR);
  copyDirFiltered('src/lib', USERS_DIR, ['adminApi.ts']);
  copyDirFiltered('src/components', USERS_DIR, ['AdminDashboardView.tsx']);
  copyDirFiltered('src/server', USERS_DIR);

  // Users-only package.json
  const usersPkg = {
    name: 'ethio-escrow-users',
    private: true,
    version: '1.0.0',
    type: 'module',
    scripts: {
      dev: 'tsx server.ts',
      build: 'vite build',
      start: 'node server.ts',
      preview: 'vite preview',
      'desktop:run': 'npx electron electron/main.cjs',
      'mobile:sync': 'npm run build && npx @capacitor/cli sync',
      clean: 'rm -rf dist server.js',
      lint: 'tsc --noEmit',
    },
    dependencies: pickDeps(rootPkg.dependencies, [
      '@neondatabase/serverless',
      '@simplewebauthn/server',
      '@tailwindcss/vite',
      '@types/qrcode',
      '@vitejs/plugin-react',
      'dotenv',
      'express',
      'express-rate-limit',
      'helmet',
      'jsqr',
      'lucide-react',
      'motion',
      'qrcode',
      'react',
      'react-dom',
      'viem',
      'vite',
      'zod',
    ]),
    devDependencies: { ...rootPkg.devDependencies },
  };
  writeFileRel(USERS_DIR, 'package.json', JSON.stringify(usersPkg, null, 2) + '\n');

  // Users-only vite.config.ts (index.html + VitePWA)
  writeFileRel(
    USERS_DIR,
    'vite.config.ts',
    `import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Ethio-Escrow — Universal & P2P Crypto Escrow',
          short_name: 'EthioEscrow',
          description:
            'Installed Phone & Laptop App for non-custodial P2P crypto exchange and universal multi-niche escrow.',
          theme_color: '#047857',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          categories: ['finance', 'business'],
          prefer_related_applications: false,
          shortcuts: [
            { name: 'P2P Desk', short_name: 'P2P', url: '/' },
            { name: 'Privacy Policy', short_name: 'Privacy', url: '/privacy' },
          ],
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/^\\/api\\//, /^\\/\\.well-known\\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\\/\\/fonts\\.googleapis\\.com\\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\\/\\/fonts\\.gstatic\\.com\\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
`
  );

  // Users-only server.ts (always blocks /admin and /api/admin/*)
  writeFileRel(
    USERS_DIR,
    'server.ts',
    `import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';

async function startUsersServer() {
  const app = createExpressApp({ disableAdminPortal: true });
  const PORT = Number(process.env.PORT) || 3000;

  app.use(['/admin', '/admin.html', '/admin/*', '/admin-manifest.webmanifest'], (_req, res) => {
    return res.status(404).send('Not found');
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      try {
        const indexHtmlPath = path.resolve(process.cwd(), 'index.html');
        const raw = await fs.promises.readFile(indexHtmlPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, raw);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndex = path.join(distDir, 'index.html');

    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(distIndex)) {
        return res
          .status(503)
          .send('Production build missing. Run "npm run build" first (or use "npm run dev").');
      }
      return res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(\`Ethio-Escrow Users App listening on http://localhost:\${PORT}\`);
    const nets = os.networkInterfaces();
    for (const addrs of Object.values(nets)) {
      for (const addr of addrs || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          console.log(\`  Phone Wi-Fi URL : http://\${addr.address}:\${PORT}\`);
        }
      }
    }
    console.log(\`  Android USB App : adb reverse tcp:\${PORT} tcp:\${PORT} -> open http://localhost:\${PORT}\`);
  });
}

startUsersServer().catch((err) => {
  console.error('Failed to start Ethio-Escrow Users server:', err);
  process.exit(1);
});
`
  );

  // Users-only Vercel serverless handler
  writeFileRel(
    USERS_DIR,
    'api/[...path].ts',
    `import { createExpressApp } from '../src/server/app.ts';

const app = createExpressApp({ disableAdminPortal: true });

export default app;
`
  );

  // Users-only Vercel config
  writeFileRel(
    USERS_DIR,
    'vercel.json',
    JSON.stringify(
      {
        $schema: 'https://openapi.vercel.sh/vercel.json',
        buildCommand: 'npm run build',
        outputDirectory: 'dist',
        rewrites: [
          { source: '/api/(.*)', destination: '/api/[...path]' },
          { source: '/((?!api/|assets/|.*\\..*).*)', destination: '/index.html' },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // Users-only Dockerfile
  writeFileRel(
    USERS_DIR,
    'Dockerfile',
    `FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run lint && npm run build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV ETHIO_ESCROW_DATA_DIR=/app/data

COPY package*.json .npmrc ./
RUN npm ci --omit=dev && mkdir -p /app/data

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/public ./public

VOLUME ["/app/data"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:\${PORT}/api/health >/dev/null || exit 1

CMD ["npm", "start"]
`
  );

  // Users-only .env.example
  writeFileRel(
    USERS_DIR,
    '.env.example',
    `# ETHIO_ESCROW_JWT_SECRET: Server-side HMAC signing secret (>= 32 chars).
# Keep IDENTICAL across both ethio-escrow-users and ethio-escrow-admin deployments.
ETHIO_ESCROW_JWT_SECRET=

# App-Only Security Policy (no web version exists; strictly installed Phone & Laptop apps):
# ALLOWED_APP_ORIGINS=https://yourdomain.com,capacitor://localhost
# VITE_API_BASE_URL=

# ETHIO_ESCROW_WEBHOOK_SECRET: Shared secret for Android Telebirr/CBE SMS-to-Webhook auto-verification.
ETHIO_ESCROW_WEBHOOK_SECRET=

# ETHIO_ESCROW_ENABLE_DEMO: Set "true" only in sandbox previews; keep "false" in production.
ETHIO_ESCROW_ENABLE_DEMO=false

# Shared Database Configuration (use ONE of the following when pairing with ethio-escrow-admin):
# Option A (Local / VPS / Docker): Shared directory path holding ethio-escrow.db & ethio-escrow-db.json
# ETHIO_ESCROW_DATA_DIR=./data
# Option B (Serverless / Multi-Host Sync): Neon Serverless Postgres connection string (must match Admin repo)
# DATABASE_URL=

# Server port (default 3000)
PORT=3000

# Google Play Store Trusted Web Activity (TWA) Digital Asset Links:
ANDROID_TWA_PACKAGE_NAME=et.ethioescrow.twa
ANDROID_TWA_SHA256_FINGERPRINT=

# Optional Platform Crypto Deposit Addresses per Network (Crypto Apps -> Receive):
# If omitted, deterministic checksum-valid custody addresses are derived automatically.
# ETHIO_ESCROW_DEPOSIT_POLYGON=
# ETHIO_ESCROW_DEPOSIT_ARBITRUM=
# ETHIO_ESCROW_DEPOSIT_BASE=
# ETHIO_ESCROW_DEPOSIT_ETHEREUM=
# ETHIO_ESCROW_DEPOSIT_BSC=
# ETHIO_ESCROW_DEPOSIT_TRON_TRC20=
# ETHIO_ESCROW_DEPOSIT_BITCOIN=
# ETHIO_ESCROW_DEPOSIT_TON=
# ETHIO_ESCROW_DEPOSIT_SOLANA=
`
  );

  // Users-only README.md
  writeFileRel(
    USERS_DIR,
    'README.md',
    `# Ethio-Escrow — Users App (Phone & Laptop App Only · No Web Version)

Standalone **Users Application** repository for **Ethio-Escrow**. This project has **no web version**—it functions strictly as a **downloaded / installed app on your phone or laptop** (if anyone wants service, they must download and open the app on their phone or laptop).

The Admin Operator dashboard lives in its own separate **\`ethio-escrow-admin\`** repository (\`/admin\` and \`/api/admin/*\` return \`404\` here).

## Zero-Web-Version Policy (Strict Device App Lock)

* **Zero Browser Service (\`DownloadAppGate\` + \`HTTP 403\`):** Visiting the host in a standard Chrome/Safari tab renders **only** the **Download & Install App** screen—zero P2P orderbooks, escrows, registration forms, or services exist on the web, and all \`/api/*\` service endpoints unconditionally return \`HTTP 403\` to regular browser tabs.
* **Unlocked Inside the Downloaded Device App:** Once installed onto a phone Home Screen (\`display-mode: standalone\`), packaged as a native Android/iOS Capacitor app (\`capacitor.config.json\`), or launched as a Laptop Desktop App (\`electron/main.cjs\` / installed desktop shell), Account Creation, Sign-In, P2P Trading, Universal Escrows, and the External Crypto App Bridge unlock immediately.

## Easy, Error-Free Ways to Run on Your Phone & Laptop

1. **Android Phone (USB — Best Local Testing, Zero SSL Errors):**
   \`\`\`bash
   npm install && npm run dev
   adb reverse tcp:3000 tcp:3000
   \`\`\`
   Open \`http://localhost:3000\` on your Android phone -> tap **Install App** -> launch **EthioEscrow** from your home screen. (\`localhost\` via USB unlocks full Camera QR, WebCrypto, Biometrics, and 1-tap Chrome install!)
2. **Laptop Desktop App (Electron Window — \`electron/main.cjs\`):**
   \`\`\`bash
   npm run dev
   # In a second terminal:
   npm run desktop:run
   \`\`\`
   Opens **Ethio-Escrow** directly as a dedicated native desktop window with zero browser tabs.
3. **Android Phone / iPhone / Laptop over HTTPS:**
   * **Android Chrome:** Tap **Install Now** (or Menu \`⋮\` -> **Install app**) -> launch **EthioEscrow**.
   * **iPhone / iPad Safari:** Tap **Share** -> **Add to Home Screen** -> launch **EthioEscrow**.
   * **Windows / macOS / Linux Laptop:** Click **Install App** in your installer bar -> run from your Desktop / Applications folder.
4. **Native Android APK / iOS App (\`capacitor.config.json\` Included):**
   \`\`\`bash
   npm run mobile:sync
   npx @capacitor/cli add android
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   \`\`\`
   Set \`VITE_API_BASE_URL=https://your-api-domain.com\` when building native binaries.

## Connecting Live Data with \`ethio-escrow-admin\`

Set **identical** values in both **\`ethio-escrow-users\`** and **\`ethio-escrow-admin\`**:

1. \`ETHIO_ESCROW_JWT_SECRET\` (same \`>= 32\` char secret)
2. **Either** \`DATABASE_URL\` (same Neon Postgres string) **or** \`ETHIO_ESCROW_DATA_DIR\` (same persistent volume/folder).

## Key Features Included

* **34 Ethiopian Payment Methods:** Telebirr, CBE Birr, CBE Transfer, Bank of Abyssinia, Dashen / Amole, Awash / AwashBirr, Coopbank, Oromia Bank, Tsehay Bank, M-PESA Ethiopia, Wegagen, Hibret, NIB, Zemen, Bunna, Berhan, Abay, Enat, Lion, Addis, Global, ZamZam, Hijra, Shabelle, Siinqee, Ahadu, Amhara, Tsedey, Goh Betoch, Gadaa, Rammis, HelloCash, Kacha, and Chapa.
* **Dual Fee Policy:** **5%** in-app fee (P2P, Multi-Niche Escrows, Peer Transfers) and **10%** fee on external sends to apps like Bybit, MEXC, or Binance (\`0%\` on receiving deposits).
* **Zero-Typing Address Safeguards:** QR Scan, Clipboard URI/Checksum Paste, or Web3 \`personal_sign\` only—no manual typing mistakes.
`
  );
}

function buildAdminRepo() {
  resetDir(ADMIN_DIR);

  // Common dotfiles & metadata
  for (const file of [
    '.dockerignore',
    '.gitignore',
    '.npmrc',
    'admin.html',
    'electron/main.cjs',
    'vite.admin.config.ts',
  ]) {
    copyFileRel(file, ADMIN_DIR);
  }

  // Admin-specific Capacitor native packaging config
  writeFileRel(
    ADMIN_DIR,
    'capacitor.config.json',
    JSON.stringify(
      {
        appId: 'et.ethioescrow.admin',
        appName: 'EE Command',
        webDir: 'dist-admin',
        bundledWebRuntime: false,
        server: {
          androidScheme: 'https',
          iosScheme: 'capacitor',
        },
        android: {
          allowMixedContent: false,
          captureInput: true,
          webContentsDebuggingEnabled: false,
        },
        ios: {
          contentInset: 'automatic',
        },
      },
      null,
      2
    ) + '\n'
  );

  // Admin-specific TypeScript config
  const tsConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'tsconfig.json'), 'utf8'));
  tsConfig.exclude = ['dist', 'dist-admin'];
  writeFileRel(ADMIN_DIR, 'tsconfig.json', JSON.stringify(tsConfig, null, 2) + '\n');

  // Admin-only public icons (admin-manifest.webmanifest is generated cleanly by VitePWA)
  for (const pubFile of [
    'public/apple-touch-icon.png',
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
  ]) {
    copyFileRel(pubFile, ADMIN_DIR);
  }

  // Admin frontend + minimal shared hooks/types/libs + shared backend
  copyFileRel('src/admin-main.tsx', ADMIN_DIR);
  copyFileRel('src/AdminPortalApp.tsx', ADMIN_DIR);
  copyFileRel('src/index.css', ADMIN_DIR);
  copyDirFiltered('src/hooks', ADMIN_DIR);
  copyDirFiltered('src/types', ADMIN_DIR);
  copyFileRel('src/lib/adminApi.ts', ADMIN_DIR);
  copyFileRel('src/lib/appRuntime.ts', ADMIN_DIR);
  copyFileRel('src/lib/cryptoAddress.ts', ADMIN_DIR);
  copyFileRel('src/lib/deviceId.ts', ADMIN_DIR);
  copyFileRel('src/components/AdminDashboardView.tsx', ADMIN_DIR);
  copyFileRel('src/components/DownloadAppGate.tsx', ADMIN_DIR);
  copyFileRel('src/components/ErrorBoundary.tsx', ADMIN_DIR);
  copyDirFiltered('src/server', ADMIN_DIR);

  // Admin-only package.json
  const adminPkg = {
    name: 'ethio-escrow-admin',
    private: true,
    version: '1.0.0',
    type: 'module',
    scripts: {
      dev: 'tsx admin-server.ts',
      build: 'vite build --config vite.admin.config.ts',
      start: 'node admin-server.ts',
      preview: 'vite preview --config vite.admin.config.ts',
      'desktop:run': 'ETHIO_ESCROW_DESKTOP_APP=admin npx electron electron/main.cjs',
      'mobile:sync': 'npm run build && npx @capacitor/cli sync',
      'admin:dev': 'tsx admin-server.ts',
      'admin:build': 'vite build --config vite.admin.config.ts',
      'admin:start': 'node admin-server.ts',
      clean: 'rm -rf dist dist-admin server.js',
      lint: 'tsc --noEmit',
    },
    dependencies: pickDeps(rootPkg.dependencies, [
      '@neondatabase/serverless',
      '@simplewebauthn/browser',
      '@simplewebauthn/server',
      '@tailwindcss/vite',
      '@vitejs/plugin-react',
      'dotenv',
      'express',
      'express-rate-limit',
      'helmet',
      'lucide-react',
      'react',
      'react-dom',
      'viem',
      'vite',
      'zod',
    ]),
    devDependencies: { ...rootPkg.devDependencies },
  };
  writeFileRel(ADMIN_DIR, 'package.json', JSON.stringify(adminPkg, null, 2) + '\n');

  // Standalone admin-server.ts
  writeFileRel(
    ADMIN_DIR,
    'admin-server.ts',
    `import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';
import { getDeviceFingerprintHash, getRequestIp } from './src/server/security.ts';
import { isEntityBanned, syncStateFromRemoteIfStale, syncStoreFromDisk } from './src/server/store.ts';

async function startStandaloneAdminServer() {
  const app = createExpressApp({ adminOnly: true });
  const ADMIN_PORT = Number(process.env.ADMIN_PORT || process.env.PORT) || 3001;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
      configFile: path.resolve(process.cwd(), 'vite.admin.config.ts'),
    });

    app.get(['/', '/index.html'], (_req, _res, next) => {
      next();
    });

    app.use((req, res, next) => {
      if (req.path === '/' || req.path === '/index.html') {
        return next('route');
      }
      return vite.middlewares(req, res, next);
    });

    app.get('*', async (req, res, next) => {
      try {
        syncStoreFromDisk();
        await syncStateFromRemoteIfStale();
        const ban = isEntityBanned({
          ip: getRequestIp(req),
          deviceHash: getDeviceFingerprintHash(req),
        });
        if (ban) {
          return res.status(403).send('Access permanently banned by Intrusion Firewall.');
        }
        const adminHtmlPath = path.resolve(process.cwd(), 'admin.html');
        const raw = await fs.promises.readFile(adminHtmlPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, raw);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html',
            'Cache-Control': 'no-store, no-cache, must-revalidate, private',
            'X-Robots-Tag': 'noindex, nofollow',
          })
          .end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distAdminDir = path.resolve(process.cwd(), 'dist-admin');
    const fallbackDistDir = path.resolve(process.cwd(), 'dist');
    const resolvedDir = fs.existsSync(path.join(distAdminDir, 'admin.html'))
      ? distAdminDir
      : fallbackDistDir;

    app.use(express.static(resolvedDir, { index: false }));
    app.get('*', async (req, res) => {
      syncStoreFromDisk();
      await syncStateFromRemoteIfStale();
      const ban = isEntityBanned({
        ip: getRequestIp(req),
        deviceHash: getDeviceFingerprintHash(req),
      });
      if (ban) {
        return res.status(403).send('Access permanently banned by Intrusion Firewall.');
      }
      const adminHtml = path.join(resolvedDir, 'admin.html');
      if (!fs.existsSync(adminHtml)) {
        return res
          .status(503)
          .send('Admin production build missing. Run "npm run build" first (or use "npm run dev").');
      }
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'X-Robots-Tag': 'noindex, nofollow',
      });
      return res.sendFile(adminHtml);
    });
  }

  app.listen(ADMIN_PORT, '0.0.0.0', () => {
    console.log(\`Ethio-Escrow Standalone Admin App listening on http://localhost:\${ADMIN_PORT}\`);
    const nets = os.networkInterfaces();
    for (const addrs of Object.values(nets)) {
      for (const addr of addrs || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          console.log(\`  Phone Wi-Fi URL : http://\${addr.address}:\${ADMIN_PORT}\`);
        }
      }
    }
    console.log(\`  Android USB App : adb reverse tcp:\${ADMIN_PORT} tcp:\${ADMIN_PORT} -> open http://localhost:\${ADMIN_PORT}\`);
  });
}

startStandaloneAdminServer().catch((err) => {
  console.error('Failed to start Ethio-Escrow Standalone Admin App:', err);
  process.exit(1);
});
`
  );

  // Admin-only Vercel serverless bridge
  writeFileRel(
    ADMIN_DIR,
    'api/[...path].ts',
    `import { createExpressApp } from '../src/server/app.ts';

const app = createExpressApp({ adminOnly: true });

export default app;
`
  );

  // Admin-only Vercel config
  writeFileRel(
    ADMIN_DIR,
    'vercel.json',
    JSON.stringify(
      {
        $schema: 'https://openapi.vercel.sh/vercel.json',
        buildCommand: 'npm run build',
        outputDirectory: 'dist-admin',
        rewrites: [
          { source: '/api/(.*)', destination: '/api/[...path]' },
          { source: '/((?!api/|assets/|.*\\..*).*)', destination: '/admin.html' },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // Admin-only Dockerfile
  writeFileRel(
    ADMIN_DIR,
    'Dockerfile',
    `FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run lint && npm run build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV ADMIN_PORT=3001
ENV ETHIO_ESCROW_DATA_DIR=/app/data

COPY package*.json .npmrc ./
RUN npm ci --omit=dev && mkdir -p /app/data

COPY --from=builder /app/dist-admin ./dist-admin
COPY --from=builder /app/admin-server.ts ./admin-server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/public ./public

VOLUME ["/app/data"]

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:\${ADMIN_PORT}/api/health >/dev/null || exit 1

CMD ["npm", "start"]
`
  );

  // Admin-only .env.example
  writeFileRel(
    ADMIN_DIR,
    '.env.example',
    `# ETHIO_ESCROW_JWT_SECRET: Server-side HMAC signing secret (>= 32 chars).
# Keep IDENTICAL across both ethio-escrow-admin and ethio-escrow-users deployments.
ETHIO_ESCROW_JWT_SECRET=

# Shared Database Configuration (use ONE of the following to share live state with ethio-escrow-users):
# Option A (Local / VPS / Docker): Shared directory path holding ethio-escrow.db & ethio-escrow-db.json
# ETHIO_ESCROW_DATA_DIR=./data
# Option B (Serverless / Multi-Host Sync): Neon Serverless Postgres connection string (must match Users repo)
# DATABASE_URL=

# Optional Native Mobile / Desktop App API Origins & Client Override:
# ALLOWED_APP_ORIGINS=https://admin.yourdomain.com,capacitor://localhost
# VITE_API_BASE_URL=

# Optional Admin Hardening Credentials (defaults to instant OPEN entry until raised inside Admin -> Security):
# ETHIO_ESCROW_ADMIN_PASSCODE=
# ETHIO_ESCROW_ADMIN_EMAIL=
# ETHIO_ESCROW_OWNER_SEAL=

# Server port (defaults to 3001, or uses platform PORT if ADMIN_PORT is unset)
ADMIN_PORT=3001
`
  );

  // Admin-only README.md
  writeFileRel(
    ADMIN_DIR,
    'README.md',
    `# Ethio-Escrow — Standalone Admin App (\`EE Command\` · No Web Version)

Isolated **Operator Command & Live Monitoring** app repository for **Ethio-Escrow**. This app has **no web version**—it can only be accessed after downloading and installing it onto your **phone Home Screen** or **laptop Desktop** (web browser visits show only the download screen, and all \`/api/admin/*\` endpoints unconditionally return \`HTTP 403\` to regular browser tabs).

The public **Users App** lives in its own separate **\`ethio-escrow-users\`** repository.

## Running as a Downloaded Phone or Laptop App

1. **Android Phone (USB — Zero Errors):**
   \`\`\`bash
   npm install && npm run dev
   adb reverse tcp:3001 tcp:3001
   \`\`\`
   Open \`http://localhost:3001\` in Android Chrome -> tap **Install Admin App** -> open **EE Command** from your Home Screen.
2. **Laptop Desktop App (Electron Window — \`electron/main.cjs\`):**
   \`\`\`bash
   npm run dev
   # In a second terminal:
   npm run desktop:run
   \`\`\`
   Launches **EE Command** inside its own dedicated desktop window with zero browser chrome.
3. **iPhone / iPad (Safari):** Open your HTTPS Admin host -> tap **Share** -> **Add to Home Screen** -> launch **EE Command**.
4. **Windows / macOS / Linux Laptop (Standalone Shell):** Click **Install Admin App** -> open directly from your Desktop / Applications folder.
5. **Native Android APK (\`capacitor.config.json\` Included):**
   \`\`\`bash
   npm run mobile:sync
   npx @capacitor/cli add android
   npx @capacitor/cli sync android
   npx @capacitor/cli open android
   \`\`\`

## Instant Open Access & Progressive Security Hardening

* **Default \`OPEN\` Mode:** Out of the box, opening **EE Command** logs you straight into the operator console with zero password or email required.
* **Tighten Security Anytime:** Inside **Security & Firewall -> Admin Access Security**, raise protection anytime from \`OPEN\` -> \`PASSCODE\` -> \`BIOMETRIC\` (Face ID / Touch ID / Fingerprint) -> \`FORTRESS\`.

## Connecting Live Data with \`ethio-escrow-users\`

Set **identical** values in both **\`ethio-escrow-admin\`** and **\`ethio-escrow-users\`**:

1. \`ETHIO_ESCROW_JWT_SECRET\` (same \`>= 32\` char secret)
2. **Either** \`DATABASE_URL\` (same Neon Postgres connection string) **or** \`ETHIO_ESCROW_DATA_DIR\` (same persistent volume/folder).
`
  );
}

buildUsersRepo();
buildAdminRepo();

console.log('Successfully generated separated repositories:');
console.log(` - Users Repo: ${USERS_DIR}`);
console.log(` - Admin Repo: ${ADMIN_DIR}`);
