import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloaded) {
        reloaded = true;
        window.location.reload();
      }
    });
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.update().catch(() => undefined))
      .catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary portalLabel="Ethio-Escrow">
    <App />
  </ErrorBoundary>
);
