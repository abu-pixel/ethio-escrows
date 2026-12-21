import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import AdminPortalApp from './AdminPortalApp.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { detectClientRuntime } from './lib/appRuntime.ts';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && detectClientRuntime() !== 'native-mobile') {
  if (/^\/admin(\/|$|\.html)/i.test(window.location.pathname)) {
    navigator.serviceWorker
      .register('/admin-sw.js', { scope: '/admin' })
      .then((reg) => reg.update().catch(() => undefined))
      .catch(() => undefined);
  } else {
    registerSW({ immediate: true });
  }
}

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <ErrorBoundary portalLabel="Operator Command">
      <AdminPortalApp />
    </ErrorBoundary>
  </StrictMode>
);
