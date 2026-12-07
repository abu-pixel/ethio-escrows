import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Scale, ShieldCheck } from 'lucide-react';
import { escrowApi } from '../lib/api.ts';
import { getNicheLabel, type EscrowOrder, type UserProfile } from '../types/escrow.ts';

interface ArbitrationViewProps {
  user: UserProfile | null;
  token: string | null;
  cases: EscrowOrder[];
  onRequireAuth: () => void;
  onCaseResolved: (escrow: EscrowOrder) => void;
}

export const ArbitrationView: React.FC<ArbitrationViewProps> = ({
  user,
  token,
  cases,
  onRequireAuth,
  onCaseResolved,
}) => {
  const [splitMap, setSplitMap] = useState<Record<string, number>>({});
  const [summaryMap, setSummaryMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user || !token) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <Scale className="mx-auto h-7 w-7 text-emerald-700 dark:text-emerald-400" />
        <h2 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
          Dispute &amp; Arbitration Center
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Sign in (or switch to the Arbitrator workspace role) to inspect frozen disputes and issue cryptographic BPS
          split rulings.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Sign In / Switch Role
        </button>
      </div>
    );
  }

  const isArbitrator = user.role === 'ARBITRATOR';

  const handleResolve = async (escrow: EscrowOrder) => {
    const buyerPct = splitMap[escrow.id] ?? 50;
    const buyerBps = Math.round(buyerPct * 100);
    const resolutionSummary =
      summaryMap[escrow.id]?.trim() ||
      `Arbitration ruling: ${buyerPct}% refunded to buyer, ${100 - buyerPct}% released to seller.`;

    setBusyId(escrow.id);
    setError(null);
    setNotice(null);
    try {
      const res = await escrowApi.resolveDispute(token, escrow.id, {
        buyerBps,
        resolutionSummary,
      });
      onCaseResolved(res.escrow);
      setNotice(`Resolved ${escrow.id} with ${buyerPct}% buyer / ${100 - buyerPct}% seller payout.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve dispute');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Role-Restricted Dispute Resolution
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Escrow Arbitration Desk
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Arbitrators can only act on escrows in DISPUTED state and can only split principal between buyer and
            seller (0–10,000 BPS). Funds are never transferable to an arbitrator wallet.
          </p>
        </div>

        {!isArbitrator && (
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[44px] shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Switch to Arbitrator Role
          </button>
        )}
      </section>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {cases.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-700 dark:text-emerald-400" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No active disputed escrows
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            All escalated disputes have been settled into pull-payment claimable balances.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => {
            const buyerPct = splitMap[c.id] ?? 50;
            const buyerAmount = Number(((c.amount * buyerPct) / 100).toFixed(4));
            const sellerAmount = Number((c.amount - buyerAmount).toFixed(4));

            return (
              <article
                key={c.id}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
                      <AlertTriangle className="h-4 w-4" />
                      <span>DISPUTED · {c.id}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      {c.title}
                    </h3>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {getNicheLabel(c.nicheCategory)} · Buyer: {c.buyerName} · Seller: {c.sellerName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {c.amount.toLocaleString()} {c.currency}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Frozen Principal</div>
                  </div>
                </div>

                {c.dispute && (
                  <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                    <div>
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Dispute Reason (Opened by {c.dispute.openedByName})
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">{c.dispute.reason}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Submitted Evidence &amp; Reference
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-400">{c.dispute.evidenceNote}</p>
                      {c.proofReference && (
                        <p className="mt-1 font-mono text-slate-700 dark:text-slate-300">
                          Proof Ref: {c.proofReference}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {isArbitrator ? (
                  <div className="mt-5 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Principal Split Ruling (resolveDispute BPS)</span>
                        <span className="font-mono tabular-nums">
                          Buyer {buyerPct}% ({buyerAmount.toLocaleString()} {c.currency}) · Seller {100 - buyerPct}% (
                          {sellerAmount.toLocaleString()} {c.currency})
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={buyerPct}
                        onChange={(e) =>
                          setSplitMap((prev) => ({ ...prev, [c.id]: Number(e.target.value) }))
                        }
                        className="mt-2 w-full accent-emerald-700"
                      />
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        type="text"
                        value={summaryMap[c.id] || ''}
                        onChange={(e) =>
                          setSummaryMap((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Arbitration ruling notes (e.g., 15% quality discount awarded to buyer)..."
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleResolve(c)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        {busyId === c.id ? 'Executing Split...' : 'Execute Ruling'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Awaiting Arbitrator Council ruling. Switch to the Arbitrator role in Account to execute a BPS split.
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
