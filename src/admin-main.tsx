import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AdminPortalApp from './AdminPortalApp.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <ErrorBoundary portalLabel="Operator Command">
      <AdminPortalApp />
    </ErrorBoundary>
  </StrictMode>
);
