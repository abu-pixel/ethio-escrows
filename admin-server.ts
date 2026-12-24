import 'dotenv/config';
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
  const ADMIN_PORT = Number(process.env.ADMIN_PORT) || 3001;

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
          .send('Admin production build missing. Run "npm run admin:build" first (or use "npm run admin:dev").');
      }
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'X-Robots-Tag': 'noindex, nofollow',
      });
      return res.sendFile(adminHtml);
    });
  }

  httpServer.listen(ADMIN_PORT, '0.0.0.0', () => {
    console.log(`Ethio-Escrow Standalone Admin App listening on http://localhost:${ADMIN_PORT}`);
    const nets = os.networkInterfaces();
    for (const addrs of Object.values(nets)) {
      for (const addr of addrs || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          console.log(`  Phone Wi-Fi URL : http://${addr.address}:${ADMIN_PORT}`);
        }
      }
    }
    console.log(`  Android USB App : adb reverse tcp:${ADMIN_PORT} tcp:${ADMIN_PORT} -> open http://localhost:${ADMIN_PORT}`);
  });
}

startStandaloneAdminServer().catch((err) => {
  console.error('Failed to start Ethio-Escrow Standalone Admin App:', err);
  process.exit(1);
});
