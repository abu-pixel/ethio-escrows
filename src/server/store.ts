import crypto from 'crypto';
import { neon } from '@neondatabase/serverless';
import type {
  AdminSessionRecord,
  BannedEntityRecord,
  CurrencyCode,
  DatabaseState,
  EscrowOrderRecord,
  FeeRevenueRecord,
  IdempotencyRecord,
  OperatorHoldingAccount,
  OperatorPasskeyCredential,
  P2POfferRecord,
  PaymentRail,
  PlatformAdminSettings,
  SecurityThreatEvent,
  SmsBridgeEventRecord,
  UserRecord,
  WithdrawalRecord,
} from './types.ts';
import { computeCanonicalTermsHash } from './security.ts';

const sql = neon(process.env.DATABASE_URL!);

let writeChain: Promise<void> = Promise.resolve();
const escrowLocks = new Map<string, Promise<void>>();
const userLocks = new Map<string, Promise<void>>();

function buildInitialState(): DatabaseState {
  const now = new Date().toISOString();
  return {
    nextOnchainId: 1,
    users: {},
    p2pOffers: [],
    escrows: {},
    claimableBalances: {},
    withdrawals: [],
    idempotency: {},
    smsBridgeEvents: [],
    feeRevenues: [],
    bannedEntities: [],
    securityEvents: [],
    adminSessions: {},
    linkedDestinations: {},
    cryptoTransfers: [],
    depositIntents: {},
    adminSettings: {
      defaultSettlementMode: 'DIRECT_P2P',
      allowUserModeSelection: true,
      cryptoSellerFeeRate: 0.05,
      platformFrozen: false,
      platformFreezeReason: '',
      allowSandboxDemo: process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true',
      activeHoldingAccountId: 'hold_telebirr_main',
      holdingAccounts: [
        {
          id: 'hold_telebirr_main',
          label: 'Operator Telebirr Holding Desk',
          rail: 'TELEBIRR',
          accountName: 'Replace with Your Telebirr Name',
          accountNumber: '+251 900 000 000',
          notes: 'Include the EE-XXXX-XXXX memo code when sending to operator holding.',
          isActive: true,
          createdAt: now,
        },
      ],
      passkeys: [],
      masterEnrollmentLocked: false,
      feePolicyVersion: 2,
      updatedAt: now,
    },
  };
}

async function neonQueryWithTimeout<T>(
  queryFn: (signal: AbortSignal) => Promise<T>,
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timed out'), timeoutMs);
  try {
    return await queryFn(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function loadState(): Promise<DatabaseState> {
  const run = async () => {
    return neonQueryWithTimeout(
      (signal) =>
        sql.query(
          'SELECT data FROM ethio_escrow_state WHERE id = $1',
          ['main'],
          { fetchOptions: { signal } }
        ),
      15000
    );
  };

  try {
    let rows: any[];
    try {
      rows = await run();
    } catch {
      // First failure may be Neon cold start — retry once after a short delay
      await new Promise((r) => setTimeout(r, 1500));
      rows = await run();
    }
    if (rows.length > 0 && rows[0].data) {
      return rows[0].data as DatabaseState;
    }
    const initial = buildInitialState();
    await neonQueryWithTimeout(
      (signal) =>
        sql.query(
          `INSERT INTO ethio_escrow_state (id, data, updated_at)
           VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO NOTHING`,
          [JSON.stringify(initial)],
          { fetchOptions: { signal } }
        ),
      15000
    );
    return initial;
  } catch {
    return buildInitialState();
  }
}

let state: DatabaseState | undefined;
let initPromise: Promise<void> | null = null;

function ensureInit(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      state = await loadState();
    })();
  }
  return initPromise;
}

async function persistState(): Promise<void> {
  writeChain = writeChain.then(async () => {
    try {
      const payload = JSON.stringify(state);
      const write = () =>
        neonQueryWithTimeout(
          (signal) =>
            sql.query(
              `INSERT INTO ethio_escrow_state (id, data, updated_at)
               VALUES ('main', $1::jsonb, NOW())
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
              [payload],
              { fetchOptions: { signal } }
            ),
          15000
        );
      try {
        await write();
      } catch {
        await new Promise((r) => setTimeout(r, 1500));
        await write();
      }
    } catch {
      // keep in-memory state if DB write fails
    }
  });
  return writeChain;
}

export async function withEscrowLock<T>(escrowId: string, fn: () => Promise<T>): Promise<T> {
  await ensureInit();
  const prev = escrowLocks.get(escrowId) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => { release = res; });
  escrowLocks.set(escrowId, prev.then(() => gate));
  await prev;
  try { return await fn(); } finally { release(); }
}

export async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  await ensureInit();
  const prev = userLocks.get(userId) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => { release = res; });
  userLocks.set(userId, prev.then(() => gate));
  await prev;
  try { return await fn(); } finally { release(); }
}

export function getPublicStats() {
  if (!state) return { totalEscrows: 0, disputedCount: 0, activeP2POffers: 0, supportedNiches: 11 };
  const allEscrows = Object.values(state.escrows);
  const activeOffers = state.p2pOffers.filter((o) => o.isActive);
  return {
    totalEscrows: allEscrows.length,
    disputedCount: allEscrows.filter((e) => e.status === 'DISPUTED').length,
    activeP2POffers: activeOffers.length,
    supportedNiches: 11,
  };
}

export function findUserById(id: string): UserRecord | undefined {
  return state?.users[id];
}

export function findUserByIdentifier(identifier: string): UserRecord | undefined {
  if (!state) return undefined;
  const normalized = identifier.trim().toLowerCase();
  return Object.values(state.users).find((u) => u.identifier.toLowerCase() === normalized);
}

export function listCounterparties(excludeUserId?: string) {
  if (!state) return [];
  return Object.values(state.users)
    .filter((u) => u.id !== excludeUserId && u.role !== 'ARBITRATOR')
    .map((u) => ({
      id: u.id, fullName: u.fullName, identifier: u.identifier, role: u.role,
      walletAddress: u.walletAddress, kycTier: u.kycTier,
      ratingAvg: u.ratingAvg, completedCount: u.completedCount,
    }));
}

export async function createUser(user: UserRecord): Promise<UserRecord> {
  await ensureInit();
  state!.users[user.id] = { tokenVersion: 1, ...user };
  await persistState();
  return state!.users[user.id];
}

export async function updateUser(user: UserRecord): Promise<UserRecord> {
  await ensureInit();
  state!.users[user.id] = user;
  await persistState();
  return user;
}

export async function deleteUserAccount(userId: string): Promise<void> {
  await ensureInit();
  delete state!.users[userId];
  delete state!.claimableBalances[userId];
  state!.p2pOffers = state!.p2pOffers.filter((o) => o.merchantId !== userId);
  await persistState();
}

export function listP2POffers(): P2POfferRecord[] {
  return state ? state.p2pOffers.filter((o) => o.isActive) : [];
}

export function listMerchantP2POffers(merchantId: string): P2POfferRecord[] {
  return state ? state.p2pOffers.filter((o) => o.merchantId === merchantId) : [];
}

export function findP2POfferById(id: string): P2POfferRecord | undefined {
  return state?.p2pOffers.find((o) => o.id === id && o.isActive);
}

export function findAnyP2POfferById(id: string): P2POfferRecord | undefined {
  return state?.p2pOffers.find((o) => o.id === id);
}

export async function createP2POffer(offer: P2POfferRecord): Promise<P2POfferRecord> {
  await ensureInit();
  state!.p2pOffers.unshift(offer);
  await persistState();
  return offer;
}

export async function updateP2POffer(offer: P2POfferRecord): Promise<P2POfferRecord> {
  await ensureInit();
  const idx = state!.p2pOffers.findIndex((o) => o.id === offer.id);
  if (idx >= 0) { state!.p2pOffers[idx] = offer; await persistState(); }
  return offer;
}

export async function deleteP2POffer(offerId: string): Promise<void> {
  await ensureInit();
  state!.p2pOffers = state!.p2pOffers.filter((o) => o.id !== offerId);
  await persistState();
}

export async function adjustP2POfferLiquidity(offerId: string, delta: number): Promise<void> {
  await ensureInit();
  const offer = state!.p2pOffers.find((o) => o.id === offerId);
  if (offer) {
    offer.availableCrypto = Math.max(0, Number((offer.availableCrypto + delta).toFixed(8)));
    await persistState();
  }
}

export async function applyUserRating(targetUserId: string, score: number): Promise<void> {
  await ensureInit();
  const target = state!.users[targetUserId];
  if (!target) return;
  const totalWeight = target.completedCount + 1;
  target.ratingAvg = Number((((target.ratingAvg * target.completedCount) + score) / totalWeight).toFixed(2));
  target.completedCount = totalWeight;
  for (const offer of state!.p2pOffers) {
    if (offer.merchantId === targetUserId) offer.completedTrades = target.completedCount;
  }
  await persistState();
}

export function listEscrowsForUser(userId: string, includeDisputedForArbitrator = false): EscrowOrderRecord[] {
  if (!state) return [];
  return Object.values(state.escrows)
    .filter((e) => {
      if (e.buyerId === userId || e.sellerId === userId) return true;
      if (includeDisputedForArbitrator && e.status === 'DISPUTED') return true;
      return false;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function listDisputedEscrows(): EscrowOrderRecord[] {
  if (!state) return [];
  return Object.values(state.escrows)
    .filter((e) => e.status === 'DISPUTED')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function findEscrowById(id: string): EscrowOrderRecord | undefined {
  return state?.escrows[id];
}

export function findEscrowByMemoOrId(textOrId: string): EscrowOrderRecord | undefined {
  if (!state) return undefined;
  const upper = textOrId.toUpperCase();
  const sorted = Object.values(state.escrows).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const activeMemoMatch = sorted.find(
    (e) => (e.status === 'FUNDED' || e.status === 'CREATED') &&
      e.etbPaymentMemo && upper.includes(e.etbPaymentMemo.toUpperCase())
  );
  if (activeMemoMatch) return activeMemoMatch;
  const activeIdMatch = sorted.find(
    (e) => (e.status === 'FUNDED' || e.status === 'CREATED') &&
      (e.id.toUpperCase() === upper || upper.includes(e.id.toUpperCase()))
  );
  if (activeIdMatch) return activeIdMatch;
  return sorted.find(
    (e) => e.id.toUpperCase() === upper ||
      (e.etbPaymentMemo && upper.includes(e.etbPaymentMemo.toUpperCase())) ||
      upper.includes(e.id.toUpperCase())
  );
}

export function isProofReferenceUsedElsewhere(reference: string, excludeEscrowId: string): boolean {
  if (!state) return false;
  const norm = reference.trim().toUpperCase();
  if (!norm) return false;
  return Object.values(state.escrows).some(
    (e) => e.id !== excludeEscrowId && e.status !== 'CANCELLED' && e.status !== 'REFUNDED' &&
      e.proofReference?.trim().toUpperCase() === norm
  );
}

export function isOnchainTxHashUsedElsewhere(txHash: string, excludeEscrowId: string): boolean {
  if (!state) return false;
  const norm = txHash.trim().toLowerCase();
  if (!norm) return false;
  return Object.values(state.escrows).some(
    (e) => e.id !== excludeEscrowId && e.status !== 'CANCELLED' && e.status !== 'REFUNDED' &&
      e.onchainTxHash?.trim().toLowerCase() === norm
  );
}

export async function saveEscrow(escrow: EscrowOrderRecord): Promise<EscrowOrderRecord> {
  await ensureInit();
  state!.escrows[escrow.id] = escrow;
  await persistState();
  return escrow;
}

export function allocateOnchainId(): number {
  if (!state) return 0;
  const id = state.nextOnchainId;
  state.nextOnchainId += 1;
  return id;
}

export function getClaimableBalances(userId: string): Partial<Record<CurrencyCode, number>> {
  return state ? { ...(state.claimableBalances[userId] || {}) } : {};
}

export async function creditClaimableBalance(userId: string, currency: CurrencyCode, amount: number): Promise<void> {
  if (amount <= 0) return;
  await withUserLock(userId, async () => {
    if (!state!.claimableBalances[userId]) state!.claimableBalances[userId] = {};
    const current = state!.claimableBalances[userId][currency] || 0;
    state!.claimableBalances[userId][currency] = Number((current + amount).toFixed(8));
    await persistState();
  });
}

export async function withdrawClaimableBalance(userId: string, currency: CurrencyCode, destination: string): Promise<WithdrawalRecord> {
  return withUserLock(userId, async () => {
    const current = state!.claimableBalances[userId]?.[currency] || 0;
    if (current <= 0) throw new Error('NO_BALANCE');
    state!.claimableBalances[userId]![currency] = 0;
    const withdrawal: WithdrawalRecord = {
      id: 'WD-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      userId, currency, amount: current, destination,
      txReference: 'LEDGER-WD-' + crypto.randomBytes(6).toString('hex').toUpperCase(),
      createdAt: new Date().toISOString(),
    };
    state!.withdrawals.unshift(withdrawal);
    await persistState();
    return withdrawal;
  });
}

export function listWithdrawals(userId: string): WithdrawalRecord[] {
  return state ? state.withdrawals.filter((w) => w.userId === userId) : [];
}

export function getIdempotencyRecord(key: string): IdempotencyRecord | undefined {
  return state?.idempotency[key];
}

export async function saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
  await ensureInit();
  state!.idempotency[record.key] = record;
  await persistState();
}

export async function recordSmsBridgeEvent(event: SmsBridgeEventRecord): Promise<void> {
  await ensureInit();
  if (!state!.smsBridgeEvents) state!.smsBridgeEvents = [];
  state!.smsBridgeEvents.unshift(event);
  if (state!.smsBridgeEvents.length > 100) state!.smsBridgeEvents = state!.smsBridgeEvents.slice(0, 100);
  await persistState();
}

export function listSmsBridgeEventsForUser(userId: string, includeAll = false): SmsBridgeEventRecord[] {
  if (!state) return [];
  const events = state.smsBridgeEvents || [];
  if (includeAll) return events.slice(0, 30);
  return events.filter((ev) => {
    const esc = state!.escrows[ev.escrowId];
    return Boolean(esc && (esc.buyerId === userId || esc.sellerId === userId));
  }).slice(0, 30);
}

export function getAdminSettings(): PlatformAdminSettings {
  if (!state) {
    const now = new Date().toISOString();
    return {
      defaultSettlementMode: 'DIRECT_P2P',
      allowUserModeSelection: true,
      cryptoSellerFeeRate: 0.05,
      platformFrozen: false,
      platformFreezeReason: '',
      allowSandboxDemo: process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true',
      activeHoldingAccountId: 'hold_telebirr_main',
      holdingAccounts: [{
        id: 'hold_telebirr_main', label: 'Operator Telebirr Holding Desk',
        rail: 'TELEBIRR', accountName: 'Replace with Your Telebirr Name',
        accountNumber: '+251 900 000 000',
        notes: 'Include the EE-XXXX-XXXX memo code when sending to operator holding.',
        isActive: true, createdAt: now,
      }],
      passkeys: [], masterEnrollmentLocked: false, feePolicyVersion: 2, updatedAt: now,
    };
  }
  if (!state.adminSettings) {
    const now = new Date().toISOString();
    state.adminSettings = {
      defaultSettlementMode: 'DIRECT_P2P',
      allowUserModeSelection: true,
      cryptoSellerFeeRate: 0.05,
      platformFrozen: false,
      platformFreezeReason: '',
      allowSandboxDemo: process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true',
      activeHoldingAccountId: 'hold_telebirr_main',
      holdingAccounts: [{
        id: 'hold_telebirr_main', label: 'Operator Telebirr Holding Desk',
        rail: 'TELEBIRR', accountName: 'Replace with Your Telebirr Name',
        accountNumber: '+251 900 000 000',
        notes: 'Include the EE-XXXX-XXXX memo code when sending to operator holding.',
        isActive: true, createdAt: now,
      }],
      passkeys: [], masterEnrollmentLocked: false, feePolicyVersion: 2, updatedAt: now,
    };
  }
  if (!state.adminSettings.passkeys) state.adminSettings.passkeys = [];
  if (state.adminSettings.allowSandboxDemo === undefined) {
    state.adminSettings.allowSandboxDemo = process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true';
  }
  if ((state.adminSettings.feePolicyVersion || 1) < 2) {
    if (state.adminSettings.cryptoSellerFeeRate === 0.012) state.adminSettings.cryptoSellerFeeRate = 0.05;
    state.adminSettings.feePolicyVersion = 2;
  }
  return state.adminSettings;
}

export function getActiveHoldingAccount(preferredRail?: PaymentRail): OperatorHoldingAccount | null {
  if (!state) return null;
  const cfg = getAdminSettings();
  if (preferredRail) {
    const byRail = cfg.holdingAccounts.find((a) => a.rail === preferredRail && a.isActive);
    if (byRail) return byRail;
  }
  if (cfg.activeHoldingAccountId) {
    const explicit = cfg.holdingAccounts.find((a) => a.id === cfg.activeHoldingAccountId);
    if (explicit) return explicit;
  }
  return cfg.holdingAccounts.find((a) => a.isActive) || cfg.holdingAccounts[0] || null;
}

export async function updateAdminSettings(mutator: (current: PlatformAdminSettings) => void): Promise<PlatformAdminSettings> {
  await ensureInit();
  const settings = getAdminSettings();
  mutator(settings);
  settings.updatedAt = new Date().toISOString();
  await persistState();
  return settings;
}

export function listAllEscrows(): EscrowOrderRecord[] {
  if (!state) return [];
  return Object.values(state.escrows).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function listAllUsersForAdmin(): Array<
  Omit<UserRecord, 'passwordHash' | 'passwordSalt' | 'totpPinHash'> & { escrowCount: number; disputedCount: number }
> {
  if (!state) return [];
  const allEscrows = Object.values(state.escrows);
  return Object.values(state.users).map((u) => {
    const userEscrows = allEscrows.filter((e) => e.buyerId === u.id || e.sellerId === u.id);
    return {
      id: u.id, identifier: u.identifier, fullName: u.fullName, role: u.role,
      walletAddress: u.walletAddress, walletVerified: Boolean(u.walletVerified),
      receivingRails: u.receivingRails || {}, supportProfile: u.supportProfile || {},
      kycTier: u.kycTier, totpEnabled: u.totpEnabled, ratingAvg: u.ratingAvg,
      completedCount: u.completedCount, isFrozen: Boolean(u.isFrozen), frozenReason: u.frozenReason,
      isBanned: Boolean(u.isBanned), bannedReason: u.bannedReason, bannedAt: u.bannedAt,
      createdAt: u.createdAt, escrowCount: userEscrows.length,
      disputedCount: userEscrows.filter((e) => e.status === 'DISPUTED').length,
    };
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function recordFeeRevenue(entry: FeeRevenueRecord): Promise<void> {
  await ensureInit();
  if (!state!.feeRevenues) state!.feeRevenues = [];
  if (state!.feeRevenues.some((r) => r.escrowId === entry.escrowId)) return;
  state!.feeRevenues.unshift(entry);
  await persistState();
}

export function listFeeRevenues(): FeeRevenueRecord[] {
  return state ? [...(state.feeRevenues || [])] : [];
}

const adminAuthStrikes = new Map<string, { count: number; lastAttempt: number }>();

export function getAdminPasskeys(): OperatorPasskeyCredential[] {
  return [...(getAdminSettings().passkeys || [])];
}

export async function upsertAdminPasskey(cred: OperatorPasskeyCredential): Promise<void> {
  await updateAdminSettings((s) => {
    if (!s.passkeys) s.passkeys = [];
    const idx = s.passkeys.findIndex((p) => p.id === cred.id);
    if (idx >= 0) s.passkeys[idx] = cred; else s.passkeys.unshift(cred);
  });
}

export async function removeAdminPasskey(id: string): Promise<boolean> {
  let removed = false;
  await updateAdminSettings((s) => {
    const before = (s.passkeys || []).length;
    s.passkeys = (s.passkeys || []).filter((p) => p.id !== id);
    removed = s.passkeys.length < before;
  });
  return removed;
}

export function isEntityBanned(check: { ip?: string; deviceHash?: string; userId?: string }): BannedEntityRecord | null {
  if (!state) return null;
  const list = state.bannedEntities || [];
  if (check.userId) {
    const u = state.users[check.userId];
    if (u?.isBanned) {
      const existing = list.find((b) => b.type === 'USER' && b.value === check.userId);
      if (existing) return existing;
      return {
        id: 'ban_user_' + u.id, type: 'USER', value: u.id, label: u.fullName,
        reason: u.bannedReason || 'Account permanently banned by Intrusion Firewall.',
        permanent: true, createdAt: u.bannedAt || new Date().toISOString(),
      };
    }
  }
  for (const b of list) {
    if (b.type === 'IP' && check.ip && b.value === check.ip) return b;
    if (b.type === 'DEVICE' && check.deviceHash && b.value === check.deviceHash) return b;
    if (b.type === 'USER' && check.userId && b.value === check.userId) return b;
  }
  return null;
}

export async function banEntity(input: { type: 'IP' | 'DEVICE' | 'USER'; value: string; label?: string; reason: string }): Promise<BannedEntityRecord> {
  await ensureInit();
  if (!state!.bannedEntities) state!.bannedEntities = [];
  const normalizedValue = input.value.trim();
  const existing = state!.bannedEntities.find((b) => b.type === input.type && b.value === normalizedValue);
  if (existing) { existing.reason = input.reason; await persistState(); return existing; }
  const now = new Date().toISOString();
  const rec: BannedEntityRecord = {
    id: 'ban_' + crypto.randomUUID().slice(0, 10), type: input.type, value: normalizedValue,
    label: input.label, reason: input.reason, permanent: true, createdAt: now,
  };
  state!.bannedEntities.unshift(rec);
  if (input.type === 'USER' && state!.users[normalizedValue]) {
    state!.users[normalizedValue].isBanned = true;
    state!.users[normalizedValue].bannedReason = input.reason;
    state!.users[normalizedValue].bannedAt = now;
    state!.users[normalizedValue].tokenVersion = (state!.users[normalizedValue].tokenVersion || 1) + 1;
  }
  await persistState();
  return rec;
}

export async function unbanEntity(banId: string): Promise<boolean> {
  await ensureInit();
  if (!state!.bannedEntities) return false;
  const target = state!.bannedEntities.find((b) => b.id === banId);
  if (!target) return false;
  state!.bannedEntities = state!.bannedEntities.filter((b) => b.id !== banId);
  if (target.type === 'USER' && state!.users[target.value]) {
    state!.users[target.value].isBanned = false;
    state!.users[target.value].bannedReason = undefined;
    state!.users[target.value].bannedAt = undefined;
  }
  if (target.type === 'IP') adminAuthStrikes.delete(`ip:${target.value}`);
  if (target.type === 'DEVICE') adminAuthStrikes.delete(`dev:${target.value}`);
  await persistState();
  return true;
}

export function listBannedEntities(): BannedEntityRecord[] {
  return state ? [...(state.bannedEntities || [])] : [];
}

export async function banUserAccount(userId: string, reason: string): Promise<UserRecord | null> {
  await ensureInit();
  const user = state!.users[userId];
  if (!user) return null;
  const now = new Date().toISOString();
  user.isBanned = true; user.bannedReason = reason; user.bannedAt = now;
  user.tokenVersion = (user.tokenVersion || 1) + 1;
  await banEntity({ type: 'USER', value: userId, label: `${user.fullName} (${user.identifier})`, reason });
  return user;
}

export async function unbanUserAccount(userId: string): Promise<UserRecord | null> {
  await ensureInit();
  const user = state!.users[userId];
  if (!user) return null;
  user.isBanned = false; user.bannedReason = undefined; user.bannedAt = undefined;
  if (state!.bannedEntities) {
    state!.bannedEntities = state!.bannedEntities.filter((b) => !(b.type === 'USER' && b.value === userId));
  }
  await persistState();
  return user;
}

export async function recordSecurityEvent(event: Omit<SecurityThreatEvent, 'id' | 'createdAt'>): Promise<SecurityThreatEvent> {
  await ensureInit();
  if (!state!.securityEvents) state!.securityEvents = [];
  const full: SecurityThreatEvent = { ...event, id: 'sec_' + crypto.randomUUID().slice(0, 10), createdAt: new Date().toISOString() };
  state!.securityEvents.unshift(full);
  if (state!.securityEvents.length > 250) state!.securityEvents = state!.securityEvents.slice(0, 250);
  await persistState();
  return full;
}

export function listSecurityEvents(): SecurityThreatEvent[] {
  return state ? [...(state.securityEvents || [])] : [];
}

export async function recordAdminAuthStrike(input: {
  ip: string; deviceHash?: string; userId?: string; reason: string; path: string; immediateBan?: boolean;
}): Promise<{ strikes: number; bannedNow: boolean }> {
  await ensureInit();
  const now = Date.now();
  const keys = [`ip:${input.ip}`];
  if (input.deviceHash) keys.push(`dev:${input.deviceHash}`);
  let maxCount = 0;
  for (const k of keys) {
    const prev = adminAuthStrikes.get(k);
    const nextCount = prev && now - prev.lastAttempt < 30 * 60 * 1000 ? prev.count + 1 : 1;
    adminAuthStrikes.set(k, { count: nextCount, lastAttempt: now });
    if (nextCount > maxCount) maxCount = nextCount;
  }
  const shouldBan = Boolean(input.immediateBan) || maxCount >= 2;
  if (shouldBan) {
    await banEntity({ type: 'IP', value: input.ip, reason: input.reason });
    if (input.deviceHash) await banEntity({ type: 'DEVICE', value: input.deviceHash, reason: input.reason });
    if (input.userId) await banUserAccount(input.userId, input.reason);
    await recordSecurityEvent({
      severity: 'CRITICAL', type: 'INTRUSION_PERMANENT_BAN', ipAddress: input.ip,
      userId: input.userId, deviceFingerprintHash: input.deviceHash, path: input.path,
      details: `${input.reason} (Strike #${maxCount})`, actionTaken: 'PERMANENT_BAN',
    });
  } else {
    await recordSecurityEvent({
      severity: 'HIGH', type: 'FAILED_ADMIN_AUTH', ipAddress: input.ip,
      userId: input.userId, deviceFingerprintHash: input.deviceHash, path: input.path,
      details: `${input.reason} (Strike ${maxCount}/2 — next violation triggers permanent ban)`,
      actionTaken: 'BLOCKED',
    });
  }
  return { strikes: maxCount, bannedNow: shouldBan };
}

export function clearAdminAuthStrikes(ip: string, deviceHash?: string): void {
  adminAuthStrikes.delete(`ip:${ip}`);
  if (deviceHash) adminAuthStrikes.delete(`dev:${deviceHash}`);
}

export async function issueAdminSession(session: AdminSessionRecord): Promise<void> {
  await ensureInit();
  if (!state!.adminSessions) state!.adminSessions = {};
  const nowMs = Date.now();
  for (const [k, s] of Object.entries(state!.adminSessions)) {
    if (s.revoked || new Date(s.expiresAt).getTime() <= nowMs) delete state!.adminSessions[k];
  }
  state!.adminSessions[session.jti] = session;
  await persistState();
}

export function isAdminSessionActive(jti?: string, deviceHash?: string, ipAddress?: string): {
  valid: boolean; reason?: string; mismatchType?: 'DEVICE' | 'IP'; session?: AdminSessionRecord;
} {
  if (!state?.adminSessions) return { valid: false, reason: 'Session missing or revoked.' };
  if (!jti) return { valid: false, reason: 'Session missing or revoked.' };
  const session = state.adminSessions[jti];
  if (!session || session.revoked) return { valid: false, reason: 'Admin session has been revoked.' };
  if (new Date(session.expiresAt).getTime() <= Date.now()) return { valid: false, reason: 'Admin session expired.' };
  if (!deviceHash) return { valid: false, mismatchType: 'DEVICE', reason: 'Hardware device fingerprint header missing on Admin session.' };
  if (session.deviceFingerprintHash && session.deviceFingerprintHash !== deviceHash) {
    return { valid: false, mismatchType: 'DEVICE', reason: 'Device fingerprint mismatch (suspected token theft).' };
  }
  if (session.ipAddress && ipAddress && session.ipAddress !== ipAddress) {
    return { valid: false, mismatchType: 'IP', reason: 'Session IP mismatch (suspected hijacked Admin token).' };
  }
  return { valid: true, session };
}

export async function revokeAdminSession(jti: string): Promise<void> {
  await ensureInit();
  if (state!.adminSessions?.[jti]) { state!.adminSessions[jti].revoked = true; await persistState(); }
}

export async function revokeAllAdminSessions(): Promise<void> {
  await ensureInit();
  if (state!.adminSessions) {
    for (const s of Object.values(state!.adminSessions)) s.revoked = true;
    await persistState();
  }
}

// Warm up state on module load (non-blocking)
ensureInit().catch(() => {});