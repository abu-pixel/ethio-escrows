import React, { useState } from 'react';
import { HelpCircle, Lock, ShieldCheck, Trash2, X } from 'lucide-react';
import { escrowApi } from '../lib/api.ts';
import type { UserProfile } from '../types/escrow.ts';

export type LegalSectionTab = 'privacy' | 'terms' | 'support' | 'delete';

interface LegalSupportModalProps {
  isOpen: boolean;
  initialTab: LegalSectionTab;
  onClose: () => void;
  user: UserProfile | null;
  token: string | null;
  onRequireAuth: () => void;
  onAccountDeleted: () => void;
}

export const LegalSupportModal: React.FC<LegalSupportModalProps> = ({
  isOpen,
  initialTab,
  onClose,
  user,
  token,
  onRequireAuth,
  onAccountDeleted,
}) => {
  const [tab, setTab] = useState<LegalSectionTab>(initialTab);
  const [confirmWord, setConfirmWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  React.useEffect(() => {
    setTab(initialTab);
    setError(null);
    setSuccess(null);
    setConfirmWord('');
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || confirmWord.trim().toUpperCase() !== 'DELETE') return;
    setBusy(true);
    setError(null);
    try {
      await escrowApi.deleteAccount(token);
      setSuccess('Your account and personal support data have been permanently deleted.');
      onAccountDeleted();
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="legal-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Trust, Safety &amp; Platform Data Governance
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Transparent escrow rules, privacy disclosures, operator support, and self-service account deletion.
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

        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
          {(
            [
              { id: 'privacy', label: 'Privacy & Data Safety' },
              { id: 'terms', label: 'Anti-Scam & Escrow Terms' },
              { id: 'support', label: 'Support & Disputes' },
              { id: 'delete', label: 'Delete Account' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError(null);
              }}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-emerald-700 text-white'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {tab === 'privacy' && (
            <>
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Privacy Policy &amp; Data Safety Summary
              </div>
              <p>
                <strong>Data Collected:</strong> Ethio-Escrow collects your full name, sign-in identifier (email or
                +251 phone number), encrypted password hash, optional support coordinates (phone, Telegram handle,
                city/sub-city, and government ID reference for Tier 2 merchant verification), receiving payment rails
                (Telebirr/CBE/Abyssinia), and transaction/audit records strictly required to operate escrow contracts and
                prevent fraud.
              </p>
              <p>
                <strong>How Data Is Protected:</strong> Passwords and 6-digit release PINs use salted PBKDF2-SHA512
                hashing. Session tokens remain in volatile memory only and are never written to browser localStorage.
                Personal support details are accessible only to you and the hardware-authenticated platform operator for
                dispute support.
              </p>
              <p>
                <strong>No Third-Party Ad Tracking:</strong> Ethio-Escrow does not sell user data or share personal
                information with third-party advertising networks.
              </p>
            </>
          )}

          {tab === 'terms' && (
            <>
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Anti-Scam Rules &amp; Escrow Governance Terms
              </div>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>
                  <strong>Immutable Terms Hash:</strong> Every escrow locks a canonical SHA-256 hash of title, amount,
                  asset, parties, and terms. Payout release or arbitration automatically rejects any tampered contract.
                </li>
                <li>
                  <strong>Single-Use Bank &amp; On-Chain Proofs:</strong> Duplicate Telebirr/CBE transaction IDs or
                  reused blockchain hashes across multiple escrows are strictly blocked.
                </li>
                <li>
                  <strong>Zero Off-Platform Pressure:</strong> Never release crypto or funds if a counterparty asks you
                  to cancel a trade or send screenshots outside the verified receipt portal. Use{' '}
                  <strong>Report Scam / Freeze</strong> immediately to lock funds.
                </li>
                <li>
                  <strong>Operator Fee Transparency:</strong> In-app escrow &amp; peer transfers carry a{' '}
                  <strong>1%</strong> service charge, sending crypto out to external apps (such as Bybit, Binance, or MEXC)
                  carries a <strong>1.5%</strong> external transfer charge, and incoming deposits carry <strong>0%</strong>{' '}
                  fee—always shown explicitly before confirmation (and adjustable by Admin anytime).
                </li>
              </ul>
            </>
          )}

          {tab === 'support' && (
            <>
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                <HelpCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                User Support &amp; Dispute Resolution Desk
              </div>
              <p>
                If a counterparty delays payment, submits an invalid Telebirr/CBE reference, or pressures you to release
                early:
              </p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>Open your escrow in <strong>My Vaults</strong>.</li>
                <li>Click <strong>Report Scam / Freeze</strong> or <strong>Raise Dispute</strong> to lock funds immediately.</li>
                <li>Attach your bank transfer reference, SMS confirmation, or delivery proof inside the case thread.</li>
                <li>Independent Arbitrators and the Master Operator review immutable audit logs and settle payouts safely.</li>
              </ol>
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-slate-700 dark:bg-slate-800/50">
                Keep your Support Contact Info updated inside <strong>Account &amp; Vault Security</strong> so the operator
                can verify your payout or contact you quickly during dispute resolution.
              </p>
            </>
          )}

          {tab === 'delete' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-semibold text-red-700 dark:text-red-400">
                <Trash2 className="h-4 w-4" />
                Self-Service Account &amp; Data Deletion
              </div>
              <p>
                In compliance with global mobile app store and privacy standards, you can permanently erase your account
                and personal support data. For financial safety, deletion is blocked while you have active/disputed
                escrows or unclaimed vault balances—withdraw or finalize all escrows first.
              </p>
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {success}
                </div>
              )}
              {!user || !token ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="min-h-[42px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Sign In to Delete Account
                </button>
              ) : (
                <form onSubmit={handleDeleteAccount} className="space-y-2.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Signed in as <strong>{user.fullName}</strong> ({user.identifier}). Type{' '}
                    <span className="font-mono font-bold">DELETE</span> to permanently remove your account.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={confirmWord}
                      onChange={(e) => setConfirmWord(e.target.value)}
                      placeholder="Type DELETE to confirm"
                      className="min-h-[40px] flex-1 rounded-lg border border-red-200 bg-white px-3 font-mono text-xs dark:border-red-900/60 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={busy || confirmWord.trim().toUpperCase() !== 'DELETE'}
                      className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {busy ? 'Deleting...' : 'Permanently Delete Account'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
