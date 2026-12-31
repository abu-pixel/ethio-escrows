import React, { useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  CreditCard,
  LogOut,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatReceivingRailsEntries,
  type AdminUserDossier,
  type CurrencyCode,
} from '../types/escrow.ts';

interface AdminUserDetailsPanelProps {
  dossier: AdminUserDossier | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onRefresh: (userId: string) => void;
  onResetDeviceLock: (userId: string, fullName: string) => void;
  onLogoutAllDevices: (userId: string, fullName: string) => void;
  onToggleFreeze: (userId: string, fullName: string, currentlyFrozen: boolean) => void;
  onClearStrikes?: (userId: string, fullName: string) => void;
  onToggleBan: () => void;
  noteValue: string;
  onNoteChange: (val: string) => void;
  onSaveNote: () => void;
}

type DetailTab = 'activity' | 'trades' | 'offers' | 'withdrawals' | 'transfers' | 'alerts';

function formatShortDate(iso?: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatActionLabel(action: string): string {
  const map: Record<string, string> = {
    REGISTER: 'Joined app',
    LOGIN: 'Signed in',
    MOVE_DEVICE: 'Moved to new phone (lost phone)',
    SECURITY_UPDATED: 'Updated settings / bank / ID',
    OFFER_CREATED: 'Posted P2P offer',
    P2P_ORDER_CREATED: 'Started Buy/Sell trade',
    WITHDRAWAL: 'Withdrew money',
    TRANSFER_INTERNAL: 'Sent money in-app',
    TRANSFER_EXTERNAL: 'Sent crypto externally',
    ADMIN_DEVICE_RESET: 'Admin reset phone lock',
    ADMIN_LOGOUT_ALL: 'Admin signed out all devices',
    ADMIN_UPDATED: 'Admin updated account',
    ADMIN_BANNED: 'Admin banned account',
    ADMIN_UNBANNED: 'Admin removed ban',
  };
  if (map[action]) return map[action];
  if (action.startsWith('TRADE_')) {
    return `Trade update: ${action.replace('TRADE_', '').replace(/_/g, ' ').toLowerCase()}`;
  }
  return action.replace(/_/g, ' ').toLowerCase();
}

export const AdminUserDetailsPanel: React.FC<AdminUserDetailsPanelProps> = ({
  dossier,
  loading,
  error,
  onClose,
  onRefresh,
  onResetDeviceLock,
  onLogoutAllDevices,
  onToggleFreeze,
  onClearStrikes,
  onToggleBan,
  noteValue,
  onNoteChange,
  onSaveNote,
}) => {
  const [tab, setTab] = useState<DetailTab>('activity');

  const u = dossier?.user;
  const balanceEntries = dossier
    ? (Object.entries(dossier.balances || {}) as [CurrencyCode, number][])
    : [];
  const rails = u ? formatReceivingRailsEntries(u.receivingRails) : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/60 backdrop-blur-xs sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label="User full details"
    >
      <div className="pb-safe pt-safe flex h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:h-full sm:rounded-none">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h3 className="font-display flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              <span>{u ? u.fullName : 'Loading user details...'}</span>
              {u?.nickname && (
                <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  @{u.nickname}
                </span>
              )}
            </h3>
            {u && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {u.identifier} · ID <span className="font-mono">{u.id}</span> · Joined{' '}
                {formatShortDate(u.createdAt)}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {u && (
              <button
                type="button"
                onClick={() => onRefresh(u.id)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close user details"
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading && !dossier && (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading full user history, balances, and activity...
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {u && dossier && (
            <div className="space-y-5">
              {/* Status summary strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-200 pb-4 text-xs dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Status: </span>
                  <strong
                    className={
                      u.isBanned
                        ? 'text-red-600 dark:text-red-400'
                        : u.isFrozen
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {u.isBanned ? 'Banned' : u.isFrozen ? 'Paused' : 'Active'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Type: </span>
                  <strong className="text-slate-900 dark:text-slate-100">{u.role}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Level: </span>
                  <strong className="text-slate-900 dark:text-slate-100">{u.kycTier}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Last seen: </span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatShortDate(u.lastLoginAt)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Sign-ins: </span>
                  <strong className="font-mono text-slate-900 dark:text-slate-100">
                    {u.loginCount || 0}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Phone changes: </span>
                  <strong className="font-mono text-slate-900 dark:text-slate-100">
                    {u.deviceResetCount || 0}
                  </strong>
                </div>
              </div>

              {/* 1-Click Quick Actions (including Lost Phone recovery) */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Quick Actions
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResetDeviceLock(u.id, u.fullName)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Reset Phone Lock (Lost Phone)
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogoutAllDevices(u.id, u.fullName)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out All Devices
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFreeze(u.id, u.fullName, Boolean(u.isFrozen))}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                  >
                    {u.isFrozen ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" /> Unpause Account
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" /> Pause Account
                      </>
                    )}
                  </button>
                  {onClearStrikes &&
                    ((u.spamStrikes24h || 0) > 0 ||
                      (u.strikeCycleHits7d || 0) > 0 ||
                      (u.tradeCooldownUntil && Date.parse(u.tradeCooldownUntil) > Date.now()) ||
                      (u.withdrawCooldownUntil && Date.parse(u.withdrawCooldownUntil) > Date.now())) && (
                      <button
                        type="button"
                        onClick={() => onClearStrikes(u.id, u.fullName)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Clear Strikes &amp; Holds
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={onToggleBan}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {u.isBanned ? 'Remove Ban' : 'Ban Account'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  If this user loses their phone, click <strong>Reset Phone Lock (Lost Phone)</strong>. Their old
                  phone is logged out instantly and their next sign-in locks safely to their new phone. Their money
                  and trade history are untouched.
                </p>
              </div>

              {/* Core Info Grid */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Profile & Contact */}
                <section className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                  <h4 className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    Profile, Contact &amp; Safety Locks
                  </h4>
                  <dl className="space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Login email / phone</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.identifier}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Support phone</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.supportProfile?.phoneNumber || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">City / area</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.supportProfile?.cityRegion || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Telegram</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.supportProfile?.telegramHandle || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">ID reference</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.supportProfile?.idNumberRef
                          ? `${u.supportProfile.idDocumentType || 'ID'}: ${u.supportProfile.idNumberRef}`
                          : 'None added'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Last sign-in IP</dt>
                      <dd className="text-right font-mono text-slate-800 dark:text-slate-200">
                        {u.lastLoginIp || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Safety PIN (2FA)</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {u.totpEnabled ? 'On' : 'Off'}
                      </dd>
                    </div>
                    <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="text-slate-500">One-Person Lock checks:</div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-medium text-slate-800 dark:text-slate-200">
                        <span>Phone key: {u.deviceLocked ? 'Locked' : 'Open'}</span>
                        <span>Hardware ID: {u.deviceDnaLocked ? 'Locked' : 'Open'}</span>
                        <span>Phone hash: {u.identityLockCounts?.phone ? 'Saved' : '—'}</span>
                        <span>ID hash: {u.identityLockCounts?.idDocument ? 'Saved' : '—'}</span>
                        <span>Bank locks: {u.identityLockCounts?.paymentRails ?? 0}</span>
                      </div>
                    </div>
                  </dl>
                </section>

                {/* Balances, Banks & Crypto Wallet */}
                <section className="space-y-4">
                  <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                    <h4 className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                      <Coins className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      Available Balances
                    </h4>
                    {balanceEntries.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">No funds held right now.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {balanceEntries.map(([currency, amount]) => (
                          <div
                            key={currency}
                            className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900"
                          >
                            <div className="text-[11px] text-slate-500">{currency}</div>
                            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {amount.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                    <h4 className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                      <CreditCard className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      Banks, Telebirr &amp; Wallet
                    </h4>
                    <div className="space-y-1.5">
                      <div className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        Wallet: {u.walletAddress}{' '}
                        {u.walletVerified && (
                          <span className="inline-flex items-center gap-0.5 font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </span>
                        )}
                      </div>
                      {rails.length === 0 ? (
                        <p className="text-slate-500">No bank or Telebirr accounts added yet.</p>
                      ) : (
                        <ul className="space-y-1 pt-1">
                          {rails.map((item) => (
                            <li
                              key={item.railKey}
                              className="flex justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 dark:bg-slate-900"
                            >
                              <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                              <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                                {item.value}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {dossier.linkedDestinations.length > 0 && (
                        <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                          <div className="mb-1 flex items-center gap-1 text-slate-500">
                            <Wallet className="h-3.5 w-3.5" /> Saved crypto apps (
                            {dossier.linkedDestinations.length}):
                          </div>
                          <ul className="space-y-1">
                            {dossier.linkedDestinations.map((dest) => (
                              <li
                                key={dest.id}
                                className="flex justify-between gap-2 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                              >
                                <span>
                                  {dest.appName} ({dest.asset} · {dest.network})
                                </span>
                                <span>{dest.maskedAddress}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Admin Note */}
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <label className="mb-1.5 block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Private Admin Note
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={noteValue}
                    onChange={(e) => onNoteChange(e.target.value)}
                    placeholder="Write a helpful reminder about this user..."
                    className="w-full min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={onSaveNote}
                    className="min-h-[38px] rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Save Note
                  </button>
                </div>
              </div>

              {/* Activity & History Tabs */}
              <div>
                <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'activity', label: `Activity (${u.activityLog?.length || 0})` },
                      { id: 'trades', label: `Trades (${dossier.escrows.length})` },
                      { id: 'offers', label: `Offers (${dossier.p2pOffers.length})` },
                      { id: 'withdrawals', label: `Withdrawals (${dossier.withdrawals.length})` },
                      {
                        id: 'transfers',
                        label: `Transfers & Deposits (${
                          dossier.cryptoTransfers.length + dossier.depositIntents.length
                        })`,
                      },
                      { id: 'alerts', label: `Safety Alerts (${dossier.securityEvents.length})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`-mb-px border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                        tab === item.id
                          ? 'border-emerald-700 text-emerald-800 dark:border-emerald-400 dark:text-emerald-300'
                          : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="pt-3 text-xs">
                  {tab === 'activity' && (
                    <div className="space-y-2">
                      {(u.activityLog || []).length === 0 ? (
                        <p className="py-4 text-slate-500">
                          No activity recorded yet. New sign-ins, trades, and updates will appear here automatically.
                        </p>
                      ) : (
                        (u.activityLog || []).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/60"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                                <Activity className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                                <span>{formatActionLabel(entry.action)}</span>
                              </div>
                              <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                                {entry.details}
                              </p>
                            </div>
                            <div className="shrink-0 text-right text-[11px] text-slate-500">
                              <div>{formatShortDate(entry.createdAt)}</div>
                              {entry.ipAddress && <div className="font-mono">{entry.ipAddress}</div>}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === 'trades' && (
                    <div className="space-y-2">
                      {dossier.escrows.length === 0 ? (
                        <p className="py-4 text-slate-500">No trades yet.</p>
                      ) : (
                        dossier.escrows.map((e) => {
                          const roleLabel = e.buyerId === u.id ? 'Buyer' : 'Seller';
                          return (
                            <div
                              key={e.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                            >
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {e.title}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {roleLabel} · {e.paymentRail} · {formatShortDate(e.updatedAt)}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {e.amount} {e.currency}
                                </div>
                                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                  {e.status.replace(/_/g, ' ')}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {tab === 'offers' && (
                    <div className="space-y-2">
                      {dossier.p2pOffers.length === 0 ? (
                        <p className="py-4 text-slate-500">No P2P offers posted.</p>
                      ) : (
                        dossier.p2pOffers.map((o) => (
                          <div
                            key={o.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                          >
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {o.side === 'BUY_CRYPTO' ? 'Buying' : 'Selling'} {o.cryptoAsset} ({o.chain})
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Limits: {o.minEtb.toLocaleString()} – {o.maxEtb.toLocaleString()} ETB ·{' '}
                                {o.isActive ? 'Live' : 'Paused'}
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {o.priceEtbPerUnit.toLocaleString()} ETB
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Left: {o.availableCrypto} {o.cryptoAsset}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === 'withdrawals' && (
                    <div className="space-y-2">
                      {dossier.withdrawals.length === 0 ? (
                        <p className="py-4 text-slate-500">No withdrawals yet.</p>
                      ) : (
                        dossier.withdrawals.map((w) => (
                          <div
                            key={w.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                          >
                            <div>
                              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {w.destination}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Ref: <span className="font-mono">{w.txReference}</span> ·{' '}
                                {formatShortDate(w.createdAt)}
                              </div>
                            </div>
                            <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {w.amount} {w.currency}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === 'transfers' && (
                    <div className="space-y-2">
                      {dossier.cryptoTransfers.length === 0 && dossier.depositIntents.length === 0 ? (
                        <p className="py-4 text-slate-500">No transfers or deposits yet.</p>
                      ) : (
                        <>
                          {dossier.cryptoTransfers.map((t) => (
                            <div
                              key={t.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                            >
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {t.direction === 'INTERNAL'
                                    ? `Sent in-app to ${t.recipientUserName || 'user'}`
                                    : t.direction === 'SEND_EXTERNAL'
                                    ? `Sent externally to ${t.appName || 'wallet'}`
                                    : `Received from ${t.appName || 'external wallet'}`}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Ref: <span className="font-mono">{t.txReference}</span> · Fee:{' '}
                                  {t.feeAmount} {t.currency} · {formatShortDate(t.createdAt)}
                                </div>
                              </div>
                              <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {t.grossAmount} {t.currency}
                              </div>
                            </div>
                          ))}
                          {dossier.depositIntents.map((d) => (
                            <div
                              key={d.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2.5 dark:border-slate-700"
                            >
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  Deposit request ({d.sourceAppName} · {d.network})
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Status: {d.status} · {formatShortDate(d.createdAt)}
                                </div>
                              </div>
                              <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {d.creditedAmount ?? d.expectedAmount ?? '—'} {d.currency}
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {tab === 'alerts' && (
                    <div className="space-y-2">
                      {dossier.securityEvents.length === 0 ? (
                        <p className="py-4 text-slate-500">No safety alerts for this user.</p>
                      ) : (
                        dossier.securityEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                                <ShieldAlert
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    ev.severity === 'CRITICAL'
                                      ? 'text-red-600'
                                      : ev.severity === 'HIGH'
                                      ? 'text-amber-600'
                                      : 'text-emerald-700'
                                  }`}
                                />
                                <span>{ev.type.replace(/_/g, ' ')}</span>
                              </div>
                              <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                                {ev.details}
                              </p>
                            </div>
                            <div className="shrink-0 text-right text-[11px] text-slate-500">
                              <div>{formatShortDate(ev.createdAt)}</div>
                              <div className="font-mono">{ev.ipAddress}</div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
