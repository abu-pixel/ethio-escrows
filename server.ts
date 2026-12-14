import fs from 'fs';
import path from 'path';
import express from 'express';
import { createExpressApp } from './src/server/app.ts';
import { getDeviceFingerprintHash, getRequestIp } from './src/server/security.ts';
import { isEntityBanned } from './src/server/store.ts';

async function startServer() {
  const app = createExpressApp();
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    app.use(vite.middlewares);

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

    app.get(['/admin', '/admin.html', '/admin/*'], (req, res) => {
      const ban = isEntityBanned({
        ip: getRequestIp(req),
        deviceHash: getDeviceFingerprintHash(req),
      });
      if (ban) {
        return res.status(403).send('Access permanently banned by Intrusion Firewall.');
      }
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'X-Robots-Tag': 'noindex, nofollow',
      });
      return res.sendFile(path.join(distDir, 'admin.html'));
    });

    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ethio-Escrow server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ethio-Escrow server:', err);
  process.exit(1);
});
