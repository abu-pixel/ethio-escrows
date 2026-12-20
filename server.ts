import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';
import { getDeviceFingerprintHash, getRequestIp } from './src/server/security.ts';
import { isEntityBanned } from './src/server/store.ts';

async function startServer() {
  const disableAdminPortal = process.env.DISABLE_PUBLIC_ADMIN_PORTAL === 'true';
  const app = createExpressApp({ disableAdminPortal });
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  function sanitizeAdminHtml(html: string): string {
    const withoutUsersSw = html.replace(
      /<script\b[^>]*id=["']vite-plugin-pwa:register-dev-sw["'][^>]*>[\s\S]*?<\/script>\s*/gi,
      ''
    );
    let keptAdminManifest = false;
    return withoutUsersSw.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/gi, (tag) => {
      if (/admin-manifest\.webmanifest/i.test(tag) && !keptAdminManifest) {
        keptAdminManifest = true;
        return tag;
      }
      return '';
    });
  }

  if (disableAdminPortal) {
    app.use(
      ['/admin', '/admin.html', '/admin/*', '/admin-manifest.webmanifest', '/admin-sw.js'],
      (_req, res) => {
        return res.status(404).send('Not found');
      }
    );
  } else {
    app.get(['/admin-sw.js', '/admin/sw.js'], (_req, res) => {
      const publicSwPath = path.resolve(process.cwd(), 'public', 'admin-sw.js');
      const distSwPath = path.resolve(process.cwd(), 'dist', 'admin-sw.js');
      const swPath = fs.existsSync(publicSwPath) ? publicSwPath : distSwPath;
      if (!fs.existsSync(swPath)) {
        return res.status(404).send('Admin service worker not found');
      }
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/admin');
      res.setHeader('Cache-Control', 'no-cache');
      res.removeHeader('Pragma');
      return res.sendFile(swPath);
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server: httpServer } },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    if (!disableAdminPortal) {
      app.get(['/admin', '/admin.html', '/admin/*'], async (req, res, next) => {
        try {
          const ban = isEntityBanned({
            ip: getRequestIp(req),
            deviceHash: getDeviceFingerprintHash(req),
          });
          if (ban) {
            return res.status(403).send('Access permanently banned by Intrusion Firewall.');
          }
          const adminHtmlPath = path.resolve(process.cwd(), 'admin.html');
          const raw = await fs.promises.readFile(adminHtmlPath, 'utf8');
          const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
          const html = sanitizeAdminHtml(transformed);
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
    }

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

    if (!disableAdminPortal) {
      app.get(['/admin', '/admin.html', '/admin/*'], async (req, res, next) => {
        try {
          const ban = isEntityBanned({
            ip: getRequestIp(req),
            deviceHash: getDeviceFingerprintHash(req),
          });
          if (ban) {
            return res.status(403).send('Access permanently banned by Intrusion Firewall.');
          }
          const adminIndex = path.join(distDir, 'admin.html');
          if (!fs.existsSync(adminIndex)) {
            return res.status(503).send('Production build missing. Run "npm run build" first.');
          }
          const raw = await fs.promises.readFile(adminIndex, 'utf8');
          const html = sanitizeAdminHtml(raw);
          res
            .status(200)
            .set({
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store, no-cache, must-revalidate, private',
              'X-Robots-Tag': 'noindex, nofollow',
            })
            .end(html);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(distIndex)) {
        return res.status(503).send('Production build missing. Run "npm run build" first (or use "npm run dev").');
      }
      return res.sendFile(distIndex);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ethio-Escrow Users App listening on http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const addrs of Object.values(nets)) {
      for (const addr of addrs || []) {
        if (addr.family === 'IPv4' && !addr.internal) {
          console.log(`  Phone Wi-Fi URL : http://${addr.address}:${PORT}`);
        }
      }
    }
    console.log(`  Android USB App : adb reverse tcp:${PORT} tcp:${PORT} -> open http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ethio-Escrow server:', err);
  process.exit(1);
});
