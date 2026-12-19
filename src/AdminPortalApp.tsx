import React, { useEffect, useState } from 'react';
import { Fingerprint, Moon, ShieldAlert, Sun, WifiOff } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { DownloadAppGate } from './components/DownloadAppGate.tsx';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall.ts';
import { adminApi } from './lib/adminApi.ts';

export default function AdminPortalApp() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [recognizedDevice, setRecognizedDevice] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleSignOut = async () => {
    if (adminToken) {
      await adminApi.logout(adminToken).catch(() => undefined);
    }
    setAdminToken(null);
    setRecognizedDevice(null);
  };

  if (!isInstalled) {
    return (
      <DownloadAppGate
        appName="Ethio-Escrow Admin"
        shortName="EE Admin"
        subtitle="Your private app to manage P2P orders, payments, fees, and users."
        isInstallable={isInstallable}
        isIOS={isIOS}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onInstall={install}
      />
    );
  }

  return (
    <div className="min-h-dvh overflow-x-clip bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-safe backdrop-blur-md dark:border-emerald-900/50 dark:bg-slate-950/95">
        <div className="px-safe mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white sm:h-9 sm:w-9">
              <Fingerprint className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
                Ethio-Escrow Admin
              </div>
              <div className="truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                Private Admin App · Simple &amp; Free to Start
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {recognizedDevice && (
              <span className="hidden items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 md:inline-flex">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[160px] truncate">Device: {recognizedDevice}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 sm:px-3"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg sm:left-4 sm:right-auto">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>No internet — reconnect to save changes</span>
        </div>
      )}

      <main className="px-safe mx-auto max-w-7xl px-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-5 sm:px-6 sm:py-8">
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
