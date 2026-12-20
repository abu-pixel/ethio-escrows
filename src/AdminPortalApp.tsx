import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall.ts';
import { adminApi } from './lib/adminApi.ts';

interface AdminDeferredPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __eeAdminInstallPrompt?: AdminDeferredPrompt | null;
  }
}

export default function AdminPortalApp() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [recognizedDevice, setRecognizedDevice] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [capturedPrompt, setCapturedPrompt] = useState<AdminDeferredPrompt | null>(() =>
    typeof window !== 'undefined' ? window.__eeAdminInstallPrompt ?? null : null
  );
  const [appJustInstalled, setAppJustInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [installMessageTone, setInstallMessageTone] = useState<'ok' | 'warn'>('ok');
  const [copiedLink, setCopiedLink] = useState(false);

  const isOnline = useOnlineStatus();
  const { isInstalled, isIOS } = usePWAInstall();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncPrompt = () => {
      if (window.__eeAdminInstallPrompt) {
        setCapturedPrompt(window.__eeAdminInstallPrompt);
      }
    };
    const onNativePrompt = (e: Event) => {
      e.preventDefault();
      const promptEv = e as AdminDeferredPrompt;
      window.__eeAdminInstallPrompt = promptEv;
      setCapturedPrompt(promptEv);
    };
    const onInstalled = () => {
      window.__eeAdminInstallPrompt = null;
      setCapturedPrompt(null);
      setAppJustInstalled(true);
      setInstallMessageTone('ok');
      setInstallMessage('EE Command is installed. Open the icon from your home screen.');
    };

    syncPrompt();
    window.addEventListener('ee-admin-install-ready', syncPrompt);
    window.addEventListener('ee-admin-installed', onInstalled);
    window.addEventListener('beforeinstallprompt', onNativePrompt);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('ee-admin-install-ready', syncPrompt);
      window.removeEventListener('ee-admin-installed', onInstalled);
      window.removeEventListener('beforeinstallprompt', onNativePrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleSignOut = async () => {
    if (adminToken) {
      await adminApi.logout(adminToken).catch(() => undefined);
    }
    setAdminToken(null);
    setRecognizedDevice(null);
  };

  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  const isSecureInstallOrigin = protocol === 'https:' || isLocalhost;
  const isOnNestedAdminPath = /^\/admin(\/|$|\.html)/i.test(pathname);
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const isInIframe = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const blockerText = isIOS
    ? 'On iPhone/iPad: open the separate https:// Admin link in Safari → Share → Add to Home Screen.'
    : isInIframe
    ? 'This page is running inside an embedded preview frame where Chrome disables installing. Tap Open in Chrome (or copy the link into a normal Chrome tab) and tap Install EE Admin Now.'
    : !isSecureInstallOrigin
    ? `Plain HTTP (${protocol}//${hostname}) disables installing. Open http://localhost:3001 via USB (adb reverse tcp:3001 tcp:3001) or your separate https:// Admin link.`
    : null;

  const handleInstallClick = async () => {
    setInstallMessage(null);
    setInstalling(true);
    try {
      const promptEvent = capturedPrompt || window.__eeAdminInstallPrompt || null;
      if (promptEvent) {
        await promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        if (outcome === 'accepted') {
          window.__eeAdminInstallPrompt = null;
          setCapturedPrompt(null);
          setAppJustInstalled(true);
          setInstallMessageTone('ok');
          setInstallMessage('Installing EE Command. Open the icon from your home screen when done.');
          return;
        }
      }

      // Ask Chrome to re-check the active Admin service worker right away
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration?.().then((reg) => reg?.update?.()).catch(() => undefined);
      }

      setInstallMessageTone('warn');
      if (blockerText) {
        setInstallMessage(blockerText);
      } else if (isOnNestedAdminPath) {
        setInstallMessage(
          'Chrome did not fire the popup for /admin here. Tap Chrome ⋮ → Install app. If ⋮ says "Open in EthioEscrow" (or hides Install), open the standalone Admin link (port 3001 via USB or a separate https:// URL) — or install the direct Android APK from ethio-escrow-admin.'
        );
      } else {
        setInstallMessage(
          'Chrome did not show the automatic popup on this visit (this happens after a prior dismiss or before the first refresh). Refresh once or tap Chrome ⋮ → Install app / Add to Home screen now — or install the direct Android APK from ethio-escrow-admin (see README).'
        );
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleOpenInChrome = () => {
    if (typeof window === 'undefined') return;
    const scheme = window.location.protocol === 'http:' ? 'http' : 'https';
    const target = `${window.location.host}${window.location.pathname}${window.location.search}`;
    window.location.href = `intent://${target}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setInstallMessageTone('warn');
      setInstallMessage(`Copy into real Google Chrome: ${currentUrl}`);
    }
  };

  if (!isInstalled && !appJustInstalled) {
    return (
      <div className="flex min-h-dvh flex-col overflow-x-clip bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="border-b border-slate-200 bg-white/95 pt-safe backdrop-blur-md dark:border-emerald-900/50 dark:bg-slate-950/95">
          <div className="px-safe mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <Fingerprint className="h-4 w-4" />
              </div>
              <span className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
                Ethio-Escrow Admin
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 sm:px-3"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </header>

        <main className="px-safe flex flex-1 items-center justify-center px-3 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] pt-6 sm:px-6 sm:py-10">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Private Admin App · Separate From Users App</span>
            </div>

            <h1 className="mt-3 font-display text-xl font-bold tracking-tight [text-wrap:balance] sm:text-2xl">
              Install EE Command on your phone
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              To install side by side with your working Users app, open the standalone Admin app on its own link (port <strong>3001</strong> via USB or its own <strong>https://</strong> URL) — never on <strong>/admin</strong>.
            </p>

            <button
              type="button"
              disabled={installing}
              onClick={handleInstallClick}
              className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4 shrink-0" />
              {installing ? 'Installing...' : 'Install EE Admin Now'}
            </button>

            {(installMessage || blockerText) && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed ${
                  installMessage && installMessageTone === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                {installMessage && installMessageTone === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                )}
                <span>{installMessage || blockerText}</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {!isIOS && (
                <button
                  type="button"
                  onClick={handleOpenInChrome}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span>Open in Chrome</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Two Guaranteed Ways to Install on Android
              </div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                <li>
                  <strong>Separate Link (Fastest):</strong> Deploy <strong>ethio-escrow-admin</strong> to its own{' '}
                  <strong>https://</strong> link (or USB <code className="font-mono">http://localhost:3001</code>) and open it in real Chrome — installs just as fast as the Users app.
                </li>
                <li>
                  <strong>Direct Android APK (Zero Chrome):</strong> Build the APK from <strong>ethio-escrow-admin</strong> with Capacitor + Android Studio and install it straight onto your phone.
                </li>
              </ol>
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white/80 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <span>Ethio-Escrow Admin · Phone &amp; Laptop App Only · Users App Untouched</span>
          </div>
        </footer>
      </div>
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
