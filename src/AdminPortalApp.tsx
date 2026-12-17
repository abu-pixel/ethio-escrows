import React, { useEffect, useState } from 'react';
import { Download, Fingerprint, Moon, ShieldAlert, Sun } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { adminApi } from './lib/adminApi.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function AdminPortalApp() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [recognizedDevice, setRecognizedDevice] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallAdminApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleSignOut = async () => {
    if (adminToken) {
      await adminApi.logout(adminToken).catch(() => undefined);
    }
    setAdminToken(null);
    setRecognizedDevice(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-emerald-900/50 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Fingerprint className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Ethio-Escrow Operator Command
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Standalone Admin App · Hardware Biometric &amp; Live Monitor
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {recognizedDevice && (
              <span className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 sm:inline-flex">
                <ShieldAlert className="h-3.5 w-3.5" />
                Verified: {recognizedDevice}
              </span>
            )}
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallAdminApp}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install Admin App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <AdminDashboardView
          adminToken={adminToken}
          onAdminAuthenticated={(tok, deviceLabel) => {
            setAdminToken(tok);
            if (deviceLabel) setRecognizedDevice(deviceLabel);
          }}
          onAdminSignOut={handleSignOut}
          onPlatformDataChanged={() => undefined}
        />
      </main>
    </div>
  );
}
