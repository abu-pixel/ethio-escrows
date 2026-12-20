import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  Laptop,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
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
  const [openWorkspaceDirectly, setOpenWorkspaceDirectly] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [installMessageTone, setInstallMessageTone] = useState<'ok' | 'warn'>('ok');
  const [swReady, setSwReady] = useState(false);
  const [swChecking, setSwChecking] = useState(false);
  const [manifestOk, setManifestOk] = useState<boolean | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [deviceTab, setDeviceTab] = useState<'android' | 'ios' | 'laptop'>('android');

  const isOnline = useOnlineStatus();
  const { isInstalled, isIOS } = usePWAInstall();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (isIOS) setDeviceTab('ios');
  }, [isIOS]);

  const checkAdminInstallReadiness = async () => {
    if (typeof window === 'undefined') return;
    setSwChecking(true);
    try {
      if (window.__eeAdminInstallPrompt) {
        setCapturedPrompt(window.__eeAdminInstallPrompt);
      }

      // Check manifest JSON reachable and valid
      try {
        const res = await fetch('/admin-manifest.webmanifest', { cache: 'no-cache' });
        if (res.ok) {
          const data = await res.json();
          setManifestOk(Boolean(data && data.name && Array.isArray(data.icons) && data.icons.length >= 2));
        } else {
          setManifestOk(false);
        }
      } catch {
        setManifestOk(false);
      }

      // Check if Admin service worker is registered/active
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
        const hasActive = regs.some((r) => Boolean(r.active || r.waiting || r.installing));
        setSwReady(hasActive);
      } else {
        setSwReady(false);
      }
    } finally {
      setSwChecking(false);
    }
  };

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
      setInstallMessage(
        'EE Command is installed! Close Chrome and open the EE Command icon from your home screen.'
      );
    };

    syncPrompt();
    checkAdminInstallReadiness();
    const timer = window.setTimeout(checkAdminInstallReadiness, 2500);

    window.addEventListener('ee-admin-install-ready', syncPrompt);
    window.addEventListener('ee-admin-installed', onInstalled);
    window.addEventListener('beforeinstallprompt', onNativePrompt);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.clearTimeout(timer);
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
          setInstallMessage(
            'Installing EE Command now! Close Chrome and open the EE Command icon from your home screen.'
          );
          return;
        }
        setInstallMessageTone('warn');
        setInstallMessage(
          'Install box was closed. Tap Chrome menu (⋮) in the top-right corner → Install app → Install.'
        );
        return;
      }

      // Re-check live readiness so the message tells the exact reason right away
      await checkAdminInstallReadiness();
      if (window.__eeAdminInstallPrompt) {
        const readyPrompt = window.__eeAdminInstallPrompt;
        setCapturedPrompt(readyPrompt);
        await readyPrompt.prompt();
        const { outcome } = await readyPrompt.userChoice;
        if (outcome === 'accepted') {
          window.__eeAdminInstallPrompt = null;
          setCapturedPrompt(null);
          setAppJustInstalled(true);
          setInstallMessageTone('ok');
          setInstallMessage(
            'Installing EE Command now! Close Chrome and open the EE Command icon from your home screen.'
          );
        }
        return;
      }

      setInstallMessageTone('warn');
      if (isIOS) {
        setInstallMessage(
          'On iPhone/iPad: tap the Share button in Safari, then tap "Add to Home Screen" → "Add".'
        );
      } else if (!isSecureInstallOrigin) {
        setInstallMessage(
          `Chrome blocks installing on plain HTTP (${protocol}//${hostname}). Run "adb reverse tcp:3001 tcp:3001" and open http://localhost:3001 in Chrome — or use your separate https:// Admin link.`
        );
      } else if (isOnNestedAdminPath) {
        setInstallMessage(
          'Chrome cannot install a second app inside /admin when your Users app is already installed on this same link. Open the standalone Admin server at http://localhost:3001 (no /admin) or deploy ethio-escrow-admin to its own https:// link.'
        );
      } else {
        setInstallMessage(
          'Chrome did not show the automatic popup yet (normal after a refresh or cooldown). Tap Chrome menu (⋮) in the top-right corner right now → tap "Install app" (or "Add to Home screen") → Install.'
        );
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setInstallMessageTone('warn');
      setInstallMessage(`Copy this address into normal Chrome: ${currentUrl}`);
    }
  };

  const handleOpenInChrome = () => {
    if (typeof window === 'undefined') return;
    const scheme = window.location.protocol === 'http:' ? 'http' : 'https';
    const target = `${window.location.host}${window.location.pathname}${window.location.search}`;
    const intentUrl = `intent://${target}#Intent;scheme=${scheme};package=com.android.chrome;end`;
    window.location.href = intentUrl;
  };

  if (!isInstalled && !appJustInstalled && !openWorkspaceDirectly) {
    const blockerText = isIOS
      ? null
      : !isSecureInstallOrigin
      ? 'Plain Wi-Fi HTTP detected — Chrome requires http://localhost:3001 (USB) or an https:// link.'
      : isOnNestedAdminPath
      ? 'Shared /admin path detected — open standalone http://localhost:3001 (no /admin) or a separate https:// Admin link.'
      : null;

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
              Install EE Admin on your phone or laptop
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Your private app to manage P2P orders, payments, fees, and users. Your working Users app stays completely untouched.
            </p>

            {/* Always-Visible Primary Install Button */}
            <button
              type="button"
              disabled={installing}
              onClick={handleInstallClick}
              className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4 shrink-0" />
              {installing
                ? 'Opening Install Prompt...'
                : capturedPrompt
                ? 'Install EE Admin Now (1-Tap)'
                : 'Install EE Admin Now'}
            </button>

            {/* Direct Instant Access — Never Stuck Waiting on Chrome */}
            <button
              type="button"
              onClick={() => setOpenWorkspaceDirectly(true)}
              className="mt-2.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-700/40 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-950"
            >
              <span>Open Admin Now (Start Working)</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>

            {/* Escape In-App Viewers Where Chrome 3-Dot Menu Does Not Exist */}
            {!isIOS && (
              <button
                type="button"
                onClick={handleOpenInChrome}
                className="mt-2 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>No 3-Dots Menu? Open in Google Chrome</span>
              </button>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={checkAdminInstallReadiness}
                disabled={swChecking}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${swChecking ? 'animate-spin' : ''}`} />
                {swChecking ? 'Checking...' : 'Check Install Ready'}
              </button>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedLink ? 'Link Copied' : 'Copy Admin Link'}
              </button>
            </div>

            {installMessage && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed ${
                  installMessageTone === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                {installMessageTone === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                )}
                <span>{installMessage}</span>
              </div>
            )}

            {blockerText && !installMessage && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>{blockerText}</span>
              </div>
            )}

            {/* Simple Live Install Checklist */}
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Live Phone Install Check
              </div>
              <ul className="mt-2 space-y-1.5 text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2">
                  <span className={isSecureInstallOrigin ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {isSecureInstallOrigin ? '●' : '○'}
                  </span>
                  <span>
                    Safe address:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {isSecureInstallOrigin ? 'Ready (localhost / HTTPS)' : 'Blocked (plain HTTP IP)'}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className={!isOnNestedAdminPath ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {!isOnNestedAdminPath ? '●' : '○'}
                  </span>
                  <span>
                    Separate from Users app:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {!isOnNestedAdminPath ? 'Yes (root /)' : 'No (on /admin — use port 3001)'}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className={manifestOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {manifestOk ? '●' : '○'}
                  </span>
                  <span>
                    App info &amp; icons:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {manifestOk === null ? 'Checking...' : manifestOk ? 'Ready' : 'Not found'}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className={swReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {swReady ? '●' : '○'}
                  </span>
                  <span>
                    Offline helper:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {swReady ? 'Active' : 'Starting (wait 3s & refresh)'}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className={capturedPrompt ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {capturedPrompt ? '●' : '○'}
                  </span>
                  <span>
                    Chrome popup:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {capturedPrompt ? 'Ready — tap button above' : 'Use Chrome menu (⋮) → Install app'}
                    </strong>
                  </span>
                </li>
              </ul>
            </div>

            {/* Easy Device Steps */}
            <div className="mt-5">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setDeviceTab('android')}
                  className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                    deviceTab === 'android'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                  <span className="truncate">Android</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceTab('ios')}
                  className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                    deviceTab === 'ios'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Smartphone className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                  <span className="truncate">iPhone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceTab('laptop')}
                  className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                    deviceTab === 'laptop'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Laptop className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                  <span className="truncate">Laptop</span>
                </button>
              </div>

              {deviceTab === 'android' && (
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                  <li>Tap <strong>Install EE Admin Now</strong> above.</li>
                  <li>
                    If Chrome does not open the box automatically, tap Chrome menu (<strong>⋮</strong>) →{' '}
                    <strong>Install app</strong> (or <strong>Add to Home screen</strong>) → <strong>Install</strong>.
                  </li>
                  <li>Close Chrome and open <strong>EE Command</strong> from your home screen.</li>
                </ol>
              )}

              {deviceTab === 'ios' && (
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                  <li>Open your separate <strong>https://</strong> Admin link in <strong>Safari</strong>.</li>
                  <li>Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
                  <li>Open <strong>EE Command</strong> from your home screen.</li>
                </ol>
              )}

              {deviceTab === 'laptop' && (
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                  <li>Tap <strong>Install EE Admin Now</strong> above, or click the install icon in your address bar.</li>
                  <li>Or open the desktop app window with <code className="font-mono">npm run desktop:admin</code>.</li>
                </ol>
              )}
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white/80 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <span>Ethio-Escrow Admin · Phone &amp; Laptop App Only · Separate From Users App</span>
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
