import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';

interface DownloadAppGateProps {
  appName: string;
  shortName: string;
  subtitle: string;
  isInstallable: boolean;
  isIOS: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onInstall: () => Promise<boolean>;
}

export const DownloadAppGate: React.FC<DownloadAppGateProps> = ({
  appName,
  shortName,
  subtitle,
  isInstallable,
  isIOS,
  darkMode,
  onToggleDarkMode,
  onInstall,
}) => {
  const [platformTab, setPlatformTab] = useState<'android' | 'ios' | 'laptop'>(
    isIOS ? 'ios' : 'android'
  );
  const [installing, setInstalling] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  const handleInstall = async () => {
    setInstallFeedback(null);
    setInstalling(true);
    try {
      const accepted = await onInstall();
      if (accepted) {
        setInstallFeedback(
          `Downloading ${shortName} to your device... Open the ${shortName} app icon from your Phone Home Screen or Laptop Apps menu once installation finishes.`
        );
      } else {
        setInstallFeedback(
          'Installation was dismissed. Follow the device download steps below or click Download & Install App again.'
        );
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {appName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Device Application Only · No Web Version
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            No Web Version · Device App Required
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Download {shortName} for Phone or Laptop
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {subtitle}. This project has <strong>no web version</strong>—to get service, download and
            open the installed app directly on your Android phone, iPhone/iPad, or Windows/macOS/Linux laptop.
          </p>

          {installFeedback && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{installFeedback}</span>
            </div>
          )}

          {isInstallable && (
            <button
              type="button"
              disabled={installing}
              onClick={handleInstall}
              className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {installing ? `Downloading ${shortName}...` : `Download & Install ${shortName} Now`}
            </button>
          )}

          <div className="mt-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select Your Device
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPlatformTab('android')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                  platformTab === 'android'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Android
              </button>
              <button
                type="button"
                onClick={() => setPlatformTab('ios')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                  platformTab === 'ios'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                iPhone / iPad
              </button>
              <button
                type="button"
                onClick={() => setPlatformTab('laptop')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                  platformTab === 'laptop'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                Laptop
              </button>
            </div>

            {platformTab === 'android' && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Android Phone / Tablet Download
                </div>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                  <li>
                    {isInstallable ? (
                      <>
                        Tap <strong>Download &amp; Install {shortName} Now</strong> above.
                      </>
                    ) : (
                      <>
                        Tap <strong>Install app</strong> / <strong>Add to Home screen</strong> from Chrome menu (<strong>⋮</strong>) — or build the native Android APK via Capacitor.
                      </>
                    )}
                  </li>
                  <li>
                    Wait for <strong>{shortName}</strong> to finish installing on your phone.
                  </li>
                  <li>
                    Launch the installed <strong>{shortName}</strong> icon from your Home Screen / App Drawer.
                  </li>
                </ol>
              </div>
            )}

            {platformTab === 'ios' && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  iPhone / iPad Download
                </div>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                  <li>
                    Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Tap <strong>Add to Home Screen</strong> -&gt; <strong>Add</strong> to install{' '}
                    <strong>{shortName}</strong> on your iOS device.
                  </li>
                  <li>
                    Open the <strong>{shortName}</strong> app icon directly from your Home Screen.
                  </li>
                </ol>
              </div>
            )}

            {platformTab === 'laptop' && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Windows / macOS / Linux Desktop App Download
                </div>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                  <li>
                    {isInstallable ? (
                      <>
                        Click <strong>Download &amp; Install {shortName} Now</strong> above, or
                      </>
                    ) : (
                      <>
                        Click the <strong>Install</strong> icon in the address bar (or run <code>npm run desktop:run</code> locally to launch the native Desktop App window).
                      </>
                    )}
                  </li>
                  <li>
                    Launch <strong>{shortName}</strong> from your Desktop, Dock, or Start Menu.
                  </li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <span>{appName} · Standalone Device App Only · No Web Version</span>
        </div>
      </footer>
    </div>
  );
};
