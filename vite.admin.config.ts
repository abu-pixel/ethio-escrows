import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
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
        manifestFilename: 'admin-manifest.webmanifest',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/?app=ee-admin',
          name: 'Ethio-Escrow Operator Command',
          short_name: 'EE Command',
          description: 'Standalone Installed Admin App for Ethio-Escrow Operator Command.',
          theme_color: '#022c22',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          prefer_related_applications: false,
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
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
          navigateFallback: '/admin.html',
          navigateFallbackDenylist: [/^\/api\//],
          skipWaiting: true,
          clientsClaim: true,
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: '/admin.html',
        },
      }),
      {
        name: 'dedupe-admin-manifest-link',
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            let seenManifest = false;
            return html.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/gi, (tag) => {
              if (seenManifest) return '';
              seenManifest = true;
              return tag;
            });
          },
        },
        async closeBundle(error?: Error) {
          if (error) return;
          const fs = await import('fs');
          const builtHtmlPath = path.resolve(import.meta.dirname, 'dist-admin', 'admin.html');
          if (!fs.existsSync(builtHtmlPath)) return;
          const raw = fs.readFileSync(builtHtmlPath, 'utf8');
          let seenManifest = false;
          const deduped = raw.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/gi, (tag) => {
            if (seenManifest) return '';
            seenManifest = true;
            return tag;
          });
          if (deduped !== raw) {
            fs.writeFileSync(builtHtmlPath, deduped, 'utf8');
          }
        },
      },
    ],
    build: {
      outDir: 'dist-admin',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          admin: path.resolve(import.meta.dirname, 'admin.html'),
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
