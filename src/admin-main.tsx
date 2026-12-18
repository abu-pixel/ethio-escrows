import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import AdminPortalApp from './AdminPortalApp.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <ErrorBoundary portalLabel="Operator Command">
      <AdminPortalApp />
    </ErrorBoundary>
  </StrictMode>
);
