import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { escrowApi } from '../lib/api.ts';
import type { UserProfile, UserRole } from '../types/escrow.ts';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  token: string | null;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onSignOut: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  token,
  onAuthenticated,
  onSignOut,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('TRADER');
  const [kycTier, setKycTier] = useState<0 | 1 | 2>(1);
  const [pinInput, setPinInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await escrowApi.login({ identifier, password });
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await escrowApi.register({ identifier, fullName, password, role, kycTier });
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSandbox = async (persona: 'CLIENT' | 'MERCHANT' | 'ARBITRATOR') => {
    setError(null);
    setLoading(true);
    try {
      const res = await escrowApi.sandboxSignIn(persona);
      onAuthenticated(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch persona');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSecurity = async (payload: {
    kycTier?: 0 | 1 | 2;
    enablePin?: string;
    disablePin?: boolean;
  }) => {
    if (!token) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await escrowApi.updateSecurity(token, payload);
      onAuthenticated(res.token, res.user);
      setPinInput('');
      setNotice('Security settings updated and signed into session.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update security settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 id="auth-modal-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {currentUser ? 'Account & Vault Security' : 'Sign In to Ethio-Escrow'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Bearer session tokens remain in volatile memory only and never touch browser storage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            {notice}
          </div>
        )}

        {currentUser ? (
          <div className="mt-5 space-y-5">
            <div className="space-y-1 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {currentUser.fullName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser.identifier} · Role: {currentUser.role} · KYC Tier {currentUser.kycTier}
              </div>
              <div className="font-mono text-xs text-slate-600 dark:text-slate-300">
                Vault Address: {currentUser.walletAddress}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Verification Level (KYC Tier)
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {([0, 1, 2] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    disabled={loading}
                    onClick={() => handleUpdateSecurity({ kycTier: tier })}
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      currentUser.kycTier === tier
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Tier {tier}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Tier 1 unlocks P2P Crypto trading. Tier 2 (Fayda / National ID) unlocks merchant liquidity posting.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    6-Digit Release Security PIN (2FA Step-Up)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {currentUser.totpEnabled
                      ? 'Enabled: required before releasing funds.'
                      : 'Optional extra gate before releasing locked escrow funds.'}
                  </div>
                </div>
                {currentUser.totpEnabled && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleUpdateSecurity({ disablePin: true })}
                    className="min-h-[40px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Disable PIN
                  </button>
                )}
              </div>
              {!currentUser.totpEnabled && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit PIN"
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={loading || pinInput.length !== 6}
                    onClick={() => handleUpdateSecurity({ enablePin: pinInput })}
                    className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Enable 2FA PIN
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Switch Workspace Role
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('CLIENT')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Client / Buyer
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('MERCHANT')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  P2P Merchant
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('ARBITRATOR')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Arbitrator
                </button>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="min-h-[44px] rounded-lg border border-red-200 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'login'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setError(null);
                }}
                className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === 'register'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Create Account
              </button>
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email or Ethiopian Phone (+251...)
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@company.et or +251911..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  {loading ? 'Verifying...' : 'Sign In Securely'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Full Name or Business Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Abebe Bikila"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email or Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="abebe@ethio-trade.et"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Account Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="TRADER">Trader / Client</option>
                      <option value="MERCHANT">P2P Merchant</option>
                      <option value="ARBITRATOR">Arbitrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      KYC Tier
                    </label>
                    <select
                      value={kycTier}
                      onChange={(e) => setKycTier(Number(e.target.value) as 0 | 1 | 2)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value={1}>Tier 1 (P2P Enabled)</option>
                      <option value={2}>Tier 2 (Merchant KYC)</option>
                      <option value={0}>Tier 0 (Basic)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password (min 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  {loading ? 'Creating Vault Account...' : 'Create Account & Generate Vault'}
                </button>
              </form>
            )}

            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Instant Preview Roles (Full API & Escrow Workflow)
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('CLIENT')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Trader / Buyer
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('MERCHANT')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  P2P Merchant
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSandbox('ARBITRATOR')}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Arbitrator
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
