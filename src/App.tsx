import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpRight,
  Download,
  Handshake,
  Lock,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  WifiOff,
} from 'lucide-react';
import { P2PDeskView } from './components/P2PDeskView.tsx';
import type { LegalSectionTab } from './components/LegalSupportModal.tsx';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall.ts';
import { escrowApi } from './lib/api.ts';
import type {
  CounterpartySummary,
  CurrencyCode,
  EscrowOrder,
  P2POffer,
  PaymentCapabilities,
  UserProfile,
  WithdrawalItem,
} from './types/escrow.ts';

const UniversalEscrowView = lazy(() =>
  import('./components/UniversalEscrowView.tsx').then((m) => ({ default: m.UniversalEscrowView }))
);
const TransfersView = lazy(() =>
  import('./components/TransfersView.tsx').then((m) => ({ default: m.TransfersView }))
);
const VaultsView = lazy(() =>
  import('./components/VaultsView.tsx').then((m) => ({ default: m.VaultsView }))
);
const ArbitrationView = lazy(() =>
  import('./components/ArbitrationView.tsx').then((m) => ({ default: m.ArbitrationView }))
);
const SecurityView = lazy(() =>
  import('./components/SecurityView.tsx').then((m) => ({ default: m.SecurityView }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal.tsx').then((m) => ({ default: m.AuthModal }))
);
const LegalSupportModal = lazy(() =>
  import('./components/LegalSupportModal.tsx').then((m) => ({ default: m.LegalSupportModal }))
);

type AppTab = 'p2p' | 'universal' | 'transfers' | 'vaults' | 'arbitration' | 'security';
const PUBLIC_CACHE_KEY = 'ethio-escrow-public-cache-v1';

function readCachedPublicSnapshot(): {
  offers?: P2POffer[];
  paymentConfig?: PaymentCapabilities | null;
} {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      offers?: unknown;
      paymentConfig?: unknown;
    };
    if (!parsed || typeof parsed !== 'object') return {};
    const safeOffers = Array.isArray(parsed.offers)
      ? parsed.offers
          .filter((o): o is P2POffer => Boolean(o && typeof o === 'object' && 'id' in o))
          .map((o) => ({
            ...o,
            paymentMethods: (Array.isArray(o.paymentMethods)
              ? o.paymentMethods
              : ['TELEBIRR']) as P2POffer['paymentMethods'],
          }))
      : undefined;
    const safePaymentConfig =
      parsed.paymentConfig && typeof parsed.paymentConfig === 'object'
        ? (parsed.paymentConfig as PaymentCapabilities)
        : null;
    return {
      offers: safeOffers,
      paymentConfig: safePaymentConfig,
    };
  } catch {
    return {};
  }
}

export default function App() {
  const cached = React.useMemo(() => readCachedPublicSnapshot(), []);

  const [activeTab, setActiveTab] = useState<AppTab>('p2p');
  const [darkMode, setDarkMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalInitialTab, setLegalInitialTab] = useState<LegalSectionTab>('privacy');
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Session Bearer token kept strictly in volatile React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [offers, setOffers] = useState<P2POffer[]>(
    Array.isArray(cached.offers) ? cached.offers : []
  );
  const [counterparties, setCounterparties] = useState<CounterpartySummary[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentCapabilities | null>(
    cached.paymentConfig ?? null
  );
  const [escrows, setEscrows] = useState<EscrowOrder[]>([]);
  const [arbitrationCases, setArbitrationCases] = useState<EscrowOrder[]>([]);
  const [claimableBalances, setClaimableBalances] = useState<Partial<Record<CurrencyCode, number>>>({});
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(!cached.offers?.length);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = window.location.pathname.toLowerCase();
    if (p === '/privacy') {
      setLegalInitialTab('privacy');
      setLegalModalOpen(true);
    } else if (p === '/terms') {
      setLegalInitialTab('terms');
      setLegalModalOpen(true);
    }
  }, []);

  const loadPublicData = useCallback(async () => {
    setLoadingPublic((prev) => prev && offers.length === 0);
    try {
      const [offersRes, cpRes, payCfg] = await Promise.all([
        escrowApi.getP2POffers(),
        escrowApi.getCounterparties(),
        escrowApi.getPaymentConfig().catch(() => null),
      ]);
      const nextOffers = Array.isArray(offersRes?.offers) ? offersRes.offers : [];
      setOffers(nextOffers);
      setCounterparties(Array.isArray(cpRes?.counterparties) ? cpRes.counterparties : []);
      if (payCfg && typeof payCfg === 'object') setPaymentConfig(payCfg);
      try {
        localStorage.setItem(
          PUBLIC_CACHE_KEY,
          JSON.stringify({
            offers: nextOffers,
            paymentConfig: payCfg || paymentConfig,
          })
        );
      } catch {
        // Ignore quota errors on low-storage devices
      }
    } catch {
      // Handled gracefully with cached snapshot or empty arrays
    } finally {
      setLoadingPublic(false);
    }
  }, [offers.length, paymentConfig]);

  const loadAuthenticatedData = useCallback(async (authToken: string) => {
    try {
      const [profileRes, escrowsRes, arbRes] = await Promise.all([
        escrowApi.getProfile(authToken),
        escrowApi.getEscrows(authToken),
        escrowApi.getArbitrationCases(authToken),
      ]);
      setUser(profileRes.user);
      setClaimableBalances(escrowsRes?.claimableBalances || {});
      setWithdrawals(Array.isArray(profileRes?.withdrawals) ? profileRes.withdrawals : []);
      setEscrows(Array.isArray(escrowsRes?.escrows) ? escrowsRes.escrows : []);
      setArbitrationCases(Array.isArray(arbRes?.cases) ? arbRes.cases : []);
    } catch {
      setToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  const handleAuthenticated = (newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
    loadAuthenticatedData(newToken);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setEscrows([]);
    setArbitrationCases([]);
    setClaimableBalances({});
    setWithdrawals([]);
  };

  const handleOrderCreated = (order: EscrowOrder) => {
    setEscrows((prev) => [order, ...(Array.isArray(prev) ? prev : [])]);
    loadPublicData();
    setActiveTab('vaults');
  };

  const handleEscrowUpdated = (
    updated: EscrowOrder,
    balances?: Partial<Record<CurrencyCode, number>>
  ) => {
    setEscrows((prev) => (Array.isArray(prev) ? prev.map((e) => (e.id === updated.id ? updated : e)) : [updated]));
    if (balances) setClaimableBalances(balances);
    loadPublicData();
    if (token) {
      escrowApi
        .getArbitrationCases(token)
        .then((res) => setArbitrationCases(Array.isArray(res?.cases) ? res.cases : []))
        .catch(() => undefined);
    }
  };

  const handleCaseResolved = (resolved: EscrowOrder) => {
    setEscrows((prev) => prev.map((e) => (e.id === resolved.id ? resolved : e)));
    setArbitrationCases((prev) =>
      prev.map((c) => (c.id === resolved.id ? resolved : c)).filter((c) => c.status === 'DISPUTED')
    );
    loadPublicData();
    if (token) loadAuthenticatedData(token);
  };

  const openLegal = (section: LegalSectionTab) => {
    setLegalInitialTab(section);
    setLegalModalOpen(true);
  };

  const navItems: { id: AppTab; label: string; shortLabel: string; Icon: React.ElementType }[] = [
    { id: 'p2p', label: 'P2P Desk', shortLabel: 'P2P', Icon: ArrowRightLeft },
    { id: 'universal', label: 'Universal Escrow', shortLabel: 'Niches', Icon: Handshake },
    { id: 'transfers', label: 'Crypto Apps', shortLabel: 'Transfer', Icon: ArrowUpRight },
    { id: 'vaults', label: 'My Vaults', shortLabel: 'Vaults', Icon: Lock },
    { id: 'arbitration', label: 'Arbitration', shortLabel: 'Disputes', Icon: Scale },
    { id: 'security', label: 'Security', shortLabel: 'Security', Icon: ShieldCheck },
  ];

  const lazyFallback = (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
      <div className="h-48 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('p2p')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Ethio-Escrow
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[40px] border-b-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-emerald-700 text-emerald-800 dark:border-emerald-400 dark:text-emerald-300'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              {user ? user.fullName : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace utility strip below header */}
      <div className="border-b border-slate-200/80 bg-white/60 dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400 sm:px-6">
          <div className="truncate">
            {user ? (
              <span>
                Signed in as{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-200">
                  {user.fullName}
                </strong>{' '}
                · {user.role} · KYC Tier {user.kycTier} · {escrows.length} active vaults
                {arbitrationCases.length > 0 ? ` · ${arbitrationCases.length} disputed` : ''}
              </span>
            ) : (
              <span>
                Public P2P Orderbook &amp; Universal Multi-Niche Escrow · Android 8+, iOS 12+, and Web
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => install()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Install on iOS
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Emergency Platform Freeze / User Account Freeze Banners */}
      {paymentConfig?.platformFrozen && (
        <div className="border-b border-red-300 bg-red-50 px-4 py-2.5 text-center text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200">
          <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" />
          <strong>Platform Protection Hold:</strong>{' '}
          {paymentConfig.platformFreezeReason ||
            'New escrows and payouts are temporarily paused by the Operator.'}
        </div>
      )}
      {user?.isFrozen && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <strong>Account Temporarily Frozen:</strong>{' '}
          {user.frozenReason || 'Contact Ethio-Escrow Operator Support to review your account.'}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 md:pb-12">
        {loadingPublic && offers.length === 0 ? (
          lazyFallback
        ) : (
          <Suspense fallback={lazyFallback}>
            {activeTab === 'p2p' && (
              <P2PDeskView
                offers={offers}
                user={user}
                token={token}
                paymentConfig={paymentConfig}
                onRequireAuth={() => setAuthModalOpen(true)}
                onOrderCreated={handleOrderCreated}
                onOfferCreated={(offer) => setOffers((prev) => [offer, ...prev])}
                onOffersRefresh={loadPublicData}
              />
            )}
            {activeTab === 'universal' && (
              <UniversalEscrowView
                counterparties={counterparties}
                user={user}
                token={token}
                paymentConfig={paymentConfig}
                onRequireAuth={() => setAuthModalOpen(true)}
                onEscrowCreated={handleOrderCreated}
              />
            )}
            {activeTab === 'transfers' && (
              <TransfersView
                user={user}
                token={token}
                counterparties={counterparties}
                claimableBalances={claimableBalances}
                paymentConfig={paymentConfig}
                onRequireAuth={() => setAuthModalOpen(true)}
                onBalancesUpdated={(balances, wd) => {
                  setClaimableBalances(balances);
                  if (wd) setWithdrawals((prev) => [wd, ...prev]);
                }}
              />
            )}
            {activeTab === 'vaults' && (
              <VaultsView
                user={user}
                token={token}
                escrows={escrows}
                counterparties={counterparties}
                claimableBalances={claimableBalances}
                withdrawals={withdrawals}
                paymentConfig={paymentConfig}
                onRequireAuth={() => setAuthModalOpen(true)}
                onEscrowUpdated={handleEscrowUpdated}
                onBalanceWithdrawn={(wd, balances) => {
                  setWithdrawals((prev) => [wd, ...prev]);
                  setClaimableBalances(balances);
                }}
              />
            )}
            {activeTab === 'arbitration' && (
              <ArbitrationView
                user={user}
                token={token}
                cases={arbitrationCases}
                onRequireAuth={() => setAuthModalOpen(true)}
                onCaseResolved={handleCaseResolved}
              />
            )}
            {activeTab === 'security' && (
              <SecurityView
                user={user}
                token={token}
                escrows={escrows}
                paymentConfig={paymentConfig}
                onRequireAuth={() => setAuthModalOpen(true)}
                onEscrowUpdated={handleEscrowUpdated}
              />
            )}
          </Suspense>
        )}

        {/* Play Store Legal, Anti-Scam Policy & Account Deletion Footer */}
        <footer className="mt-12 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Ethio-Escrow · Cryptographic Multi-Rail &amp; P2P Escrow Protection</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openLegal('privacy')}
                className="hover:text-slate-900 hover:underline dark:hover:text-slate-200"
              >
                Privacy &amp; Data Safety
              </button>
              <button
                type="button"
                onClick={() => openLegal('terms')}
                className="hover:text-slate-900 hover:underline dark:hover:text-slate-200"
              >
                Anti-Scam Terms
              </button>
              <button
                type="button"
                onClick={() => openLegal('support')}
                className="hover:text-slate-900 hover:underline dark:hover:text-slate-200"
              >
                Support &amp; Disputes
              </button>
              <button
                type="button"
                onClick={() => openLegal('delete')}
                className="hover:text-red-700 hover:underline dark:hover:text-red-400"
              >
                Delete Account
              </button>
            </div>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-6 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg md:bottom-4">
          <WifiOff className="h-4 w-4" />
          <span>Offline — Reconnect to submit escrow transactions</span>
        </div>
      )}

      {/* iOS Safari Install Guide */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Install Ethio-Escrow on iPhone / iPad
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              1. Tap the <strong>Share</strong> icon in your Safari toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 min-h-[44px] w-full rounded-lg bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {authModalOpen && (
          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            currentUser={user}
            token={token}
            allowSandboxDemo={Boolean(paymentConfig?.allowSandboxDemo)}
            onAuthenticated={handleAuthenticated}
            onSignOut={handleSignOut}
            onOpenAccountDeletion={() => openLegal('delete')}
          />
        )}
        {legalModalOpen && (
          <LegalSupportModal
            isOpen={legalModalOpen}
            initialTab={legalInitialTab}
            onClose={() => setLegalModalOpen(false)}
            user={user}
            token={token}
            onRequireAuth={() => setAuthModalOpen(true)}
            onAccountDeleted={handleSignOut}
          />
        )}
      </Suspense>
    </div>
  );
}
