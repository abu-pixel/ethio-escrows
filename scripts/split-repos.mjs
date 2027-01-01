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

  // Contracts, PC browser extension & Users public assets (exclude admin-manifest)
  copyDirFiltered('contracts', USERS_DIR);
  copyDirFiltered('extension', USERS_DIR);
  copyDirFiltered('public', USERS_DIR, [
    'admin-manifest.webmanifest',
    'admin-sw.js',
    'icon.svg',
    'apple-touch-icon.png',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
  ]);

  // Users frontend + shared backend
  copyFileRel('src/main.tsx', USERS_DIR);
  copyFileRel('src/App.tsx', USERS_DIR);
  copyFileRel('src/index.css', USERS_DIR);
  copyDirFiltered('src/hooks', USERS_DIR);
  copyDirFiltered('src/features', USERS_DIR);
  copyDirFiltered('src/types', USERS_DIR);
  copyDirFiltered('src/lib', USERS_DIR, ['adminApi.ts']);
  copyDirFiltered('src/components', USERS_DIR, [
    'AdminDashboardView.tsx',
    'AdminPatternPad.tsx',
    'AdminUserDetailsPanel.tsx',
  ]);
  copyDirFiltered('src/assets', USERS_DIR);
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
      '@types/pg',
      '@vitejs/plugin-react',
      'dotenv',
      'express',
      'express-rate-limit',
      'helmet',
      'jsqr',
      'lucide-react',
      'motion',
      'pg',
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
          'users-icon.svg',
          'users-apple-touch-icon.png',
          'users-pwa-192x192.png',
          'users-pwa-512x512.png',
          'users-pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Ethio-Escrow — Global Escrow Protection',
          short_name: 'EthioEscrow',
          description:
            'International escrow protection for money transfers, goods, freelance milestones, domains, vehicles, real estate, and digital assets.',
          theme_color: '#047857',
          background_color: '#f8fafc',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['finance', 'business', 'productivity'],
          prefer_related_applications: false,
          shortcuts: [
            { name: 'New Escrow', short_name: 'Escrow', url: '/' },
            { name: 'My Deals', short_name: 'Deals', url: '/?tab=vaults' },
            { name: 'Privacy Policy', short_name: 'Privacy', url: '/privacy' },
          ],
          icons: [
            { src: '/users-pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/users-pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/users-pwa-maskable-512x512.png',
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
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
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
          main: path.resolve(import.meta.dirname, 'index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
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
import http from 'http';
import os from 'os';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';

async function startUsersServer() {
  const app = createExpressApp({ disableAdminPortal: true });
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(['/admin', '/admin.html', '/admin/*', '/admin-manifest.webmanifest', '/admin-sw.js'], (_req, res) => {
    return res.status(404).send('Not found');
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server: httpServer } },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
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

# ETHIO_ESCROW_IDENTITY_PEPPER: Secret key for one-person lock hashes (phone, bank/Telebirr, ID).
# Defaults to ETHIO_ESCROW_JWT_SECRET if blank; keep IDENTICAL across Users and Admin repos.
ETHIO_ESCROW_IDENTITY_PEPPER=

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
    `# Ethio-Escrow — Users App (Phone & Laptop Only · No Web Version)

This folder is the **Users App**. It is built for **Escrow** (international deals, milestones & fee splitting), **My Deals**, **Wallet**, **Exchange** (optional digital asset desk with 10 USDT offer minimum), and **Help**. It runs on mobile (Android/iOS), PC desktop app (PWA/Electron), and as an installable PC browser extension (\`extension/\`).

There is **no website version**. If someone opens your link in a normal browser (Chrome or Safari), they only see a **Download the App** screen and cannot sign up or use the service. The server also blocks normal web browsers (\`HTTP 403\`).

The Admin app is kept completely separate in the \`ethio-escrow-admin\` repo (\`/admin\` and \`/api/admin/*\` return \`404\` here).

> **Lost your phone?** Users never lose their money or account. Sign in on a new phone, open **My Account & Banks**, tap **Lost your old phone? Move your account to this device**, enter your password, and the old phone is signed out right away. Admin can also click **Reset Phone Lock (Lost Phone)** in 1 tap.

---

## 1. Fastest Way to Test on Your Phone (No Errors)

**Android Phone with USB cable (Best & Easiest):**
1. Start the app on your laptop:
   \`\`\`bash
   npm install
   npm run dev
   \`\`\`
2. Plug in your Android phone (with USB Debugging turned on) and run:
   \`\`\`bash
   adb reverse tcp:3000 tcp:3000
   \`\`\`
3. Open **Chrome** on your phone and go to \`http://localhost:3000\`.
4. Tap **Install App** and open **EthioEscrow** from your home screen.

**iPhone / iPad:**
1. Open your HTTPS app link in **Safari**.
2. Tap **Share** -> **Add to Home Screen**.
3. Open **EthioEscrow** from your home screen.

**Laptop Desktop Window (No Browser):**
\`\`\`bash
npm run dev
# In a second terminal:
npm run desktop:run
\`\`\`

---

## 2. How to Push This Repo to GitHub (Separate From Admin)

Run these commands **inside this folder only**:
\`\`\`bash
git init
git add .
git commit -m "Ethio-Escrow Users App"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ethio-escrow-users.git
git push -u origin main
\`\`\`

---

## 3. How to Connect This App With Your Admin App

Put the **exact same two values** in both \`ethio-escrow-users\` and \`ethio-escrow-admin\` (\`.env\` file or hosting settings):
1. \`ETHIO_ESCROW_JWT_SECRET\` (same long random secret, at least 32 characters)
2. **Either** \`DATABASE_URL\` (same Postgres database URL) **or** \`ETHIO_ESCROW_DATA_DIR\` (same shared folder path).

---

## 4. Built-In One-Person Lock &amp; Scam Protection

- **One Person = One Account Only:** Blocks fake/temp emails, email dot/plus tricks (\`a.b+1@gmail.com\`), phone format tricks (\`0911...\` vs \`+251911...\`), duplicate phones/laptops (Device Key + Hardware Device DNA), duplicate Telebirr/bank numbers, duplicate crypto wallets, and duplicate ID documents.
- **Anti-Scam Shield:** Crypto locks first, sellers must tick a bank-app confirmation box before releasing (checked on the server too), receipt numbers are stripped and checked for reuse, chat warns against Telegram/WhatsApp/"release first" scams, same-person trades are blocked, and crypto addresses are scan/paste only.
- **Flexible, transparent fees:** Both the in-app trade/transfer fee and the external withdrawal fee (+ network gas) are **configurable anytime inside Admin** (0%–25%) and shown clearly before confirming. Incoming deposits are **0%**.
- **Built-in Self-Service Help:** Open **Help -> Quick Fix & Help** for a live health check, lost-phone recovery steps, searchable plain-English answers, and a 10-second safe trade checklist.

---

## 5. How to Add a New Feature in 5 Minutes

- **New Screen / Tab:** Create \`src/components/MyFeatureView.tsx\`, add **1 entry** to \`src/features/registry.ts\`, and render it in \`src/App.tsx\`.
- **New Backend API:** Create \`src/server/features/myFeature.ts\` and add **1 line** to \`src/server/features/index.ts\`.

---

## 6. Build for App Stores (Play Store, iPhone, Amazon, Samsung, Huawei)

\`\`\`bash
npm run mobile:sync
npx @capacitor/cli add android
npx @capacitor/cli sync android
npx @capacitor/cli open android
\`\`\`
Before building for stores, set \`VITE_API_BASE_URL=https://your-api-domain.com\` so the phone app knows where your server lives.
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
  copyFileRel('src/lib/cryptoFees.ts', ADMIN_DIR);
  copyFileRel('src/lib/deviceId.ts', ADMIN_DIR);
  copyFileRel('src/lib/nickname.ts', ADMIN_DIR);
  copyFileRel('src/components/AdminDashboardView.tsx', ADMIN_DIR);
  copyFileRel('src/components/AdminPatternPad.tsx', ADMIN_DIR);
  copyFileRel('src/components/AdminUserDetailsPanel.tsx', ADMIN_DIR);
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
      '@types/pg',
      '@vitejs/plugin-react',
      'dotenv',
      'express',
      'express-rate-limit',
      'helmet',
      'lucide-react',
      'pg',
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
import http from 'http';
import os from 'os';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';
import { getDeviceFingerprintHash, getRequestIp } from './src/server/security.ts';
import { isEntityBanned, syncStateFromRemoteIfStale, syncStoreFromDisk } from './src/server/store.ts';

async function startStandaloneAdminServer() {
  const app = createExpressApp({ adminOnly: true });
  const httpServer = http.createServer(app);
  const ADMIN_PORT = Number(process.env.ADMIN_PORT || process.env.PORT) || 3001;

  // Guarantee Android Chrome accepts the standalone Admin service worker across the whole root scope
  app.use(['/sw.js', '/dev-sw.js', '/admin-sw.js'], (_req, res, next) => {
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache');
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server: httpServer } },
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

  httpServer.listen(ADMIN_PORT, '0.0.0.0', () => {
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
        headers: [
          {
            source: '/admin-manifest.webmanifest',
            headers: [
              { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
              { key: 'Cache-Control', value: 'no-cache' },
            ],
          },
          {
            source: '/sw.js',
            headers: [
              { key: 'Service-Worker-Allowed', value: '/' },
              { key: 'Cache-Control', value: 'no-cache' },
            ],
          },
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
RUN npm run lint && npm run build && npm run admin:build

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

# ETHIO_ESCROW_IDENTITY_PEPPER: Secret key for one-person lock hashes (phone, bank/Telebirr, ID).
# Defaults to ETHIO_ESCROW_JWT_SECRET if blank; keep IDENTICAL across Admin and Users repos.
ETHIO_ESCROW_IDENTITY_PEPPER=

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
    `# Ethio-Escrow — Admin App (Phone & Laptop Only · No Web Version)

This folder is your private **Admin App** (\`EE Admin\`). It lets you switch how users pay, manage your bank accounts, watch live P2P orders, help users, block scammers, and track your fee earnings.

There is **no website version**. Normal web browsers only see a **Download the App** screen and get blocked (\`HTTP 403\`) by the server.

> **Full User Details & Lost-Phone Help:** Open the **Users** tab and tap **View Full Details** on any user to see their safe profile, balances, bank/Telebirr accounts, crypto apps, trades, offers, withdrawals, transfers, safety alerts, and activity history (never passwords or PINs). If a user loses their phone, tap **Reset Phone Lock (Lost Phone)** to log out the old phone and let them sign in safely on their new phone.
>
> **Unlimited Transfers & Multiple Crypto Fee Wallets:** There are no artificial maximum caps on transfers, P2P orders, offers, escrows, or deposits. Open the **Earnings** tab (**Your Fee Earnings & Crypto Fee Wallets**) to save separate fee collection wallet addresses for each coin and network (\`USDT\`, \`USDC\`, \`ETH\`, \`BTC\`), switch active/backup wallets in 1 tap, see live totals collected per coin and per wallet, and inspect the exact destination wallet on every fee history row.
>
> *(Generated from your single master repo via \`npm run split:repos\`. See the master repo's \`README.md\` for the full push -> clone -> split guide.)*

---

## 1. Free & Easy Entry Right Now From Any Device (Lock Later)

- Right now, Admin starts in **1. Open Mode (Free Now)** with **Any of My Devices** turned on so you can enter immediately from **any** phone, tablet, or laptop you own—no password, email, or setup headache.
- Whenever you are ready to lock it down, open **Safety & Lock** inside Admin:
  1. **Open Mode (Free Now)** — 1-tap entry from any device
  2. **Password Lock** — strong Admin password (old sessions are signed out automatically)
  3. **Face ID + Password** — Fingerprint/Face ID + backup password + backup recovery key
  4. **Maximum Lock** — email + secret key + password + Face ID + optional **Approved Devices Only** mode
- From **Signed-In Admin Devices**, you can see every phone/laptop currently logged in and sign out any single device in 1 tap.

---

## 2. Fastest Way to Test on Your Phone or Laptop

**Android Phone with USB cable:**
\`\`\`bash
npm install
npm run dev
# In another terminal:
adb reverse tcp:3001 tcp:3001
\`\`\`
Open \`http://localhost:3001\` in Android Chrome -> tap **Install App** -> open **EE Admin** from your home screen.

**Laptop Desktop Window (No Browser):**
\`\`\`bash
npm run dev
# In a second terminal:
npm run desktop:run
\`\`\`

**iPhone / iPad:** Open your HTTPS Admin link in Safari -> **Share** -> **Add to Home Screen**.

---

## 3. How to Push This Repo to GitHub (Separate From Users)

Run these commands **inside this folder only**:
\`\`\`bash
git init
git add .
git commit -m "Ethio-Escrow Admin App"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ethio-escrow-admin.git
git push -u origin main
\`\`\`

---

## 4. Connect Live Data With \`ethio-escrow-users\`

Use the **exact same two values** in both \`ethio-escrow-admin\` and \`ethio-escrow-users\`:
1. \`ETHIO_ESCROW_JWT_SECRET\` (same long secret, at least 32 characters)
2. **Either** \`DATABASE_URL\` (same Postgres database URL) **or** \`ETHIO_ESCROW_DATA_DIR\` (same shared folder path).

---

## 5. Build for Your Phone (APK / Store)

\`\`\`bash
npm run mobile:sync
npx @capacitor/cli add android
npx @capacitor/cli sync android
npx @capacitor/cli open android
\`\`\`
`
  );
}

buildUsersRepo();
buildAdminRepo();

console.log('Successfully generated separated repositories:');
console.log(` - Users Repo: ${USERS_DIR}`);
console.log(` - Admin Repo: ${ADMIN_DIR}`);
