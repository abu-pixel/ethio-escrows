import express from 'express';
import helmet from 'helmet';
import { apiRouter } from './routes.ts';
import { globalApiLimiter, securityFirewallMiddleware } from './security.ts';

export function createExpressApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Enable WebAuthn Face ID / Touch ID / Fingerprint credentials across iframe & standalone origins
  app.use((_req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'publickey-credentials-get=(self), publickey-credentials-create=(self)'
    );
    next();
  });

  // Strict no-cache & noindex headers on Admin Portal & Admin APIs
  app.use(['/admin', '/api/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Google Play Store Trusted Web Activity (TWA) Digital Asset Links verification
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const candidatePkg = process.env.ANDROID_TWA_PACKAGE_NAME?.trim() || '';
    const packageName = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(candidatePkg)
      ? candidatePkg
      : 'et.ethioescrow.twa';

    const rawFingerprints =
      process.env.ANDROID_TWA_SHA256_FINGERPRINT?.trim() || '';
    const sha256CertFingerprints = rawFingerprints
      ? rawFingerprints
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter((fp) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fp))
      : [];

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: sha256CertFingerprints,
        },
      },
    ]);
  });

  app.use('/api', securityFirewallMiddleware, globalApiLimiter, apiRouter);

  return app;
}
