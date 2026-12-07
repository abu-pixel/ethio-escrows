import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { computeTermsSha256, escrowApi } from '../lib/api.ts';
import {
  getNicheLabel,
  PAYMENT_RAIL_LABELS,
  type CurrencyCode,
  type EscrowOrder,
  type EscrowStatus,
  type UserProfile,
  type WithdrawalItem,
} from '../types/escrow.ts';

interface VaultsViewProps {
  user: UserProfile | null;
  token: string | null;
  escrows: EscrowOrder[];
  claimableBalances: Partial<Record<CurrencyCode, number>>;
  withdrawals: WithdrawalItem[];
  onRequireAuth: () => void;
  onEscrowUpdated: (escrow: EscrowOrder, balances?: Partial<Record<CurrencyCode, number>>) => void;
  onBalanceWithdrawn: (
    withdrawal: WithdrawalItem,
    balances: Partial<Record<CurrencyCode, number>>
  ) => void;
}

function StatusDisplay({ status }: { status: EscrowStatus }) {
  const map: Record<EscrowStatus, { label: string; colorClass: string; Icon: React.ElementType }> = {
    CREATED: {
      label: 'Created · Awaiting Lock',
      colorClass: 'text-slate-600 dark:text-slate-300',
      Icon: Clock,
    },
    FUNDED: {
      label: 'Funded · Locked in Vault',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
      Icon: Lock,
    },
    PROOF_SUBMITTED: {
      label: 'Proof Submitted · Review',
      colorClass: 'text-amber-700 dark:text-amber-400',
      Icon: FileCheck2,
    },
    DISPUTED: {
      label: 'Disputed · Frozen for Arbitration',
      colorClass: 'text-red-700 dark:text-red-400',
      Icon: AlertTriangle,
    },
    COMPLETED: {
      label: 'Completed · Released',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
      Icon: CheckCircle2,
    },
    REFUNDED: {
      label: 'Refunded · Returned',
      colorClass: 'text-slate-600 dark:text-slate-400',
      Icon: ArrowDownToLine,
    },
    CANCELLED: {
      label: 'Cancelled',
      colorClass: 'text-slate-500 dark:text-slate-400',
      Icon: ShieldAlert,
    },
  };
  const cfg = map[status];
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export const VaultsView: React.FC<VaultsViewProps> = ({
  user,
  token,
  escrows,
  claimableBalances,
  withdrawals,
  onRequireAuth,
  onEscrowUpdated,
  onBalanceWithdrawn,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EscrowStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [proofRef, setProofRef] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [securityPin, setSecurityPin] = useState('');
  const [showDisputeBox, setShowDisputeBox] = useState(false);

  const [withdrawCurrency, setWithdrawCurrency] = useState<CurrencyCode>('ETB');
  const [withdrawDest, setWithdrawDest] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [hashCheckResult, setHashCheckResult] = useState<string | null>(null);

  const filteredEscrows = useMemo(() => {
    return escrows.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.id.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.buyerName.toLowerCase().includes(q) ||
          e.sellerName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [escrows, statusFilter, search]);

  const activeEscrow = useMemo(() => {
    if (selectedId) {
      const found = escrows.find((e) => e.id === selectedId);
      if (found) return found;
    }
    return filteredEscrows[0] || null;
  }, [escrows, filteredEscrows, selectedId]);

  const nonZeroBalances = useMemo(() => {
    return (Object.entries(claimableBalances) as [CurrencyCode, number][]).filter(
      ([, val]) => val > 0
    );
  }, [claimableBalances]);

  if (!user || !token) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <Lock className="mx-auto h-7 w-7 text-emerald-700 dark:text-emerald-400" />
        <h2 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
          Sign in to inspect your escrow vaults and claimable balances
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          All active P2P crypto trades, universal niche contracts, and pull-payment withdrawals are protected behind
          verified session authentication.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Sign In or Switch Workspace Role
        </button>
      </div>
    );
  }

  const runTransition = async (
    action: 'MARK_FUNDED' | 'SUBMIT_PROOF' | 'RELEASE' | 'CANCEL_OR_TIMEOUT' | 'DISPUTE'
  ) => {
    if (!activeEscrow) return;
    setBusyAction(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await escrowApi.transitionEscrow(token, activeEscrow.id, {
        action,
        proofReference: proofRef || undefined,
        proofNotes: proofNotes || undefined,
        disputeReason: disputeReason || undefined,
        evidenceNote: evidenceNote || undefined,
        securityPin: securityPin || undefined,
      });
      onEscrowUpdated(res.escrow, res.claimableBalances);
      setProofRef('');
      setProofNotes('');
      setDisputeReason('');
      setEvidenceNote('');
      setSecurityPin('');
      setShowDisputeBox(false);
      setActionSuccess(`Escrow ${res.escrow.id} transitioned to ${res.escrow.status}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Transition failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await escrowApi.withdrawBalance(token, {
        currency: withdrawCurrency,
        destination: withdrawDest,
      });
      onBalanceWithdrawn(res.withdrawal, res.claimableBalances);
      setWithdrawDest('');
      setActionSuccess(
        `Withdrew ${res.withdrawal.amount.toLocaleString()} ${res.withdrawal.currency} via pull-payment.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Withdrawal failed');
    } finally {
      setBusyAction(false);
    }
  };

  const verifySelectedTermsHash = async () => {
    if (!activeEscrow) return;
    const recomputed = await computeTermsSha256({
      title: activeEscrow.title,
      nicheCategory: activeEscrow.nicheCategory,
      terms: activeEscrow.terms,
      currency: activeEscrow.currency,
      amount: activeEscrow.amount,
      buyerId: activeEscrow.buyerId,
      sellerId: activeEscrow.sellerId,
    });
    if (recomputed === activeEscrow.termsHash) {
      setHashCheckResult('Verified: Browser SHA-256 digest matches stored vault termsHash.');
    } else {
      setHashCheckResult('Mismatch: Local recomputed hash differs from stored termsHash.');
    }
  };

  const isP2P = activeEscrow?.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
  const isBuyer = activeEscrow?.buyerId === user.id;
  const isSeller = activeEscrow?.sellerId === user.id;

  const canFund =
    activeEscrow?.status === 'CREATED' && ((isP2P && isSeller) || (!isP2P && isBuyer));
  const canSubmitProof =
    activeEscrow?.status === 'FUNDED' && ((isP2P && isBuyer) || (!isP2P && isSeller));
  const canRelease =
    (activeEscrow?.status === 'FUNDED' || activeEscrow?.status === 'PROOF_SUBMITTED') &&
    ((isP2P && isSeller) || (!isP2P && isBuyer));
  const canDispute =
    (activeEscrow?.status === 'FUNDED' || activeEscrow?.status === 'PROOF_SUBMITTED') &&
    (isBuyer || isSeller);
  const canVoluntaryCancel =
    activeEscrow?.status === 'FUNDED' && ((isP2P && isBuyer) || (!isP2P && isSeller));

  return (
    <div className="space-y-6">
      {/* Pull-Payment Claimable Balances Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Pull-Payment Claimable Balances
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Released or refunded escrow funds accumulate here and are withdrawn safely on demand.
            </p>
            <div className="mt-3 flex flex-wrap gap-5">
              {nonZeroBalances.length === 0 ? (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  No unclaimed balance available yet.
                </span>
              ) : (
                nonZeroBalances.map(([curr, amt]) => (
                  <div key={curr}>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{curr}</div>
                    <div className="font-mono text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {amt.toLocaleString()} {curr}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {nonZeroBalances.length > 0 && (
            <form onSubmit={handleWithdraw} className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Asset
                </label>
                <select
                  value={withdrawCurrency}
                  onChange={(e) => setWithdrawCurrency(e.target.value as CurrencyCode)}
                  className="mt-1 min-h-[42px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {nonZeroBalances.map(([curr]) => (
                    <option key={curr} value={curr}>
                      {curr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Destination (Wallet / Telebirr / CBE)
                </label>
                <input
                  type="text"
                  required
                  value={withdrawDest}
                  onChange={(e) => setWithdrawDest(e.target.value)}
                  placeholder="0x... or +2519..."
                  className="mt-1 min-h-[42px] w-56 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction}
                className="min-h-[42px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                Withdraw Now
              </button>
            </form>
          )}
        </div>

        {withdrawals.length > 0 && (
          <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Latest withdrawal: <span className="font-mono">{withdrawals[0].amount} {withdrawals[0].currency}</span> to{' '}
            <span className="font-mono">{withdrawals[0].destination}</span> · Ref{' '}
            <span className="font-mono">{withdrawals[0].id}</span>
          </div>
        )}
      </section>

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {actionSuccess}
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search escrow ID, title, or party..."
            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(['ALL', 'FUNDED', 'PROOF_SUBMITTED', 'DISPUTED', 'COMPLETED', 'REFUNDED'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {st === 'ALL' ? 'All' : st.replace('_', ' ')}
              </button>
            )
          )}
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left List */}
        <div className="space-y-2.5 lg:col-span-5">
          {filteredEscrows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              No escrow vaults match your current filter.
            </div>
          ) : (
            filteredEscrows.map((esc) => {
              const selected = activeEscrow?.id === esc.id;
              return (
                <button
                  key={esc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(esc.id);
                    setHashCheckResult(null);
                    setActionError(null);
                    setActionSuccess(null);
                  }}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? 'border-emerald-700 bg-emerald-50/50 dark:border-emerald-500 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{esc.id}</span>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {esc.amount.toLocaleString()} {esc.currency}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {esc.title}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {getNicheLabel(esc.nicheCategory)} · {PAYMENT_RAIL_LABELS[esc.paymentRail]}
                  </div>
                  <div className="mt-2.5">
                    <StatusDisplay status={esc.status} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Inspector */}
        <div className="lg:col-span-7">
          {activeEscrow ? (
            <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {activeEscrow.id} · On-Chain Vault #{activeEscrow.onchainEscrowId}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {activeEscrow.title}
                  </h3>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Buyer: {activeEscrow.buyerName} · Seller: {activeEscrow.sellerName}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {activeEscrow.amount.toLocaleString()} {activeEscrow.currency}
                  </div>
                  {activeEscrow.fiatEquivalentEtb && (
                    <div className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      ≈ {activeEscrow.fiatEquivalentEtb.toLocaleString()} ETB
                    </div>
                  )}
                  <div className="mt-1">
                    <StatusDisplay status={activeEscrow.status} />
                  </div>
                </div>
              </div>

              {/* Terms & Cryptographic Hash Verification */}
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Contract Terms &amp; Cryptographic Digest
                </div>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(activeEscrow.terms).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      SHA-256: {activeEscrow.termsHash}
                    </span>
                    <button
                      type="button"
                      onClick={verifySelectedTermsHash}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      Verify Hash
                    </button>
                  </div>
                  {hashCheckResult && (
                    <div className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {hashCheckResult}
                    </div>
                  )}
                </div>
              </div>

              {activeEscrow.proofReference && (
                <div className="border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    Submitted Proof / Payment Reference
                  </div>
                  <div className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                    {activeEscrow.proofReference}
                  </div>
                  {activeEscrow.proofNotes && (
                    <p className="mt-1 text-slate-600 dark:text-slate-400">{activeEscrow.proofNotes}</p>
                  )}
                </div>
              )}

              {/* State-Machine Action Controls */}
              <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Available State Transitions ({isBuyer ? 'Acting as Buyer' : isSeller ? 'Acting as Seller' : 'Observer'})
                </div>

                {canFund && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => runTransition('MARK_FUNDED')}
                    className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    Lock &amp; Mark Funded in Vault
                  </button>
                )}

                {canSubmitProof && (
                  <div className="space-y-2 rounded-lg bg-slate-50 p-3.5 dark:bg-slate-800/60">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {isP2P
                        ? 'Submit Telebirr / CBE Payment Reference'
                        : 'Submit Deliverable / Completion Proof'}
                    </div>
                    <input
                      type="text"
                      value={proofRef}
                      onChange={(e) => setProofRef(e.target.value)}
                      placeholder={
                        isP2P
                          ? 'e.g., TELEBIRR-TXN-894210 or CBE FT26340...'
                          : 'e.g., Release tag URL, waybill #, or signed receipt ID'
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={proofNotes}
                      onChange={(e) => setProofNotes(e.target.value)}
                      placeholder="Optional verification notes for counterparty..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={busyAction || proofRef.trim().length < 3}
                      onClick={() => runTransition('SUBMIT_PROOF')}
                      className="min-h-[42px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {isP2P ? 'Mark ETB Paid & Notify Seller' : 'Submit Delivery Proof'}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {canRelease && (
                    <div className="flex flex-wrap items-center gap-2">
                      {user.totpEnabled && (
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={securityPin}
                          onChange={(e) => setSecurityPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit 2FA PIN"
                          className="min-h-[42px] w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      )}
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => runTransition('RELEASE')}
                        className="min-h-[44px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {isP2P ? 'Confirm ETB Received & Release Crypto' : 'Approve & Release Funds'}
                      </button>
                    </div>
                  )}

                  {canVoluntaryCancel && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => runTransition('CANCEL_OR_TIMEOUT')}
                      className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel &amp; Refund Funder
                    </button>
                  )}

                  {canDispute && (
                    <button
                      type="button"
                      onClick={() => setShowDisputeBox((v) => !v)}
                      className="min-h-[44px] rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                    >
                      Raise Dispute
                    </button>
                  )}
                </div>

                {showDisputeBox && canDispute && (
                  <div className="space-y-2 rounded-lg border border-red-200 bg-red-50/60 p-3.5 dark:border-red-900/50 dark:bg-red-950/20">
                    <div className="text-xs font-semibold text-red-800 dark:text-red-300">
                      Freeze Vault Funds &amp; Open Arbitration Case
                    </div>
                    <input
                      type="text"
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Clear reason for dispute (min 8 chars)..."
                      className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs dark:border-red-900/60 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={evidenceNote}
                      onChange={(e) => setEvidenceNote(e.target.value)}
                      placeholder="Supporting evidence links, bank reference, or inspection notes..."
                      className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs dark:border-red-900/60 dark:bg-slate-950 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={busyAction || disputeReason.trim().length < 8}
                      onClick={() => runTransition('DISPUTE')}
                      className="min-h-[40px] rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      Freeze Funds &amp; Escalate
                    </button>
                  </div>
                )}
              </div>

              {/* Audit Trail */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Immutable Escrow Audit Trail
                </div>
                <div className="mt-2 space-y-2">
                  {activeEscrow.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 text-xs last:border-b-0 dark:border-slate-800/70"
                    >
                      <div>
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                          {log.action}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400"> · by {log.actorName}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Select an escrow from the left to inspect its terms hash, actions, and audit history.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
