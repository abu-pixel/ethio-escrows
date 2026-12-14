import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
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

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'ethio-escrow-data')
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'ethio-escrow-db.json');

let writeChain: Promise<void> = Promise.resolve();
const escrowLocks = new Map<string, Promise<void>>();
const userLocks = new Map<string, Promise<void>>();

function buildInitialState(): DatabaseState {
  const now = new Date().toISOString();
  const buyerId = 'usr_client_selam';
  const sellerId = 'usr_dev_dawit';
  const merchantId = 'usr_merchant_addisfx';
  const merchant2Id = 'usr_merchant_sheger';
  const arbId = 'usr_arb_council';

  const users: Record<string, UserRecord> = {
    [buyerId]: {
      id: buyerId,
      identifier: 'selam.tadesse@ethio-trade.et',
      fullName: 'Selam Tadesse',
      role: 'TRADER',
      walletAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      receivingRails: {
        telebirr: '+251 911 240 812',
        cbeAccount: '1000482910421',
      },
      supportProfile: {
        phoneNumber: '+251 911 240 812',
        cityRegion: 'Addis Ababa · Bole',
        telegramHandle: '@selam_ethio',
        idDocumentType: 'FAYDA',
        idNumberRef: 'FIN-8841-902',
        supportConsent: true,
        updatedAt: now,
      },
      kycTier: 2,
      totpEnabled: false,
      passwordHash: '',
      passwordSalt: '',
      ratingAvg: 4.96,
      completedCount: 34,
      createdAt: now,
    },
    [sellerId]: {
      id: sellerId,
      identifier: 'dawit.mekonnen@studio.et',
      fullName: 'Dawit Mekonnen',
      role: 'TRADER',
      walletAddress: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
      receivingRails: {
        telebirr: '+251 912 778 304',
        cbeAccount: '1000319044812',
      },
      supportProfile: {
        phoneNumber: '+251 912 778 304',
        cityRegion: 'Addis Ababa · Kazanchis',
        telegramHandle: '@dawit_dev',
        idDocumentType: 'FAYDA',
        idNumberRef: 'FIN-3310-418',
        supportConsent: true,
        updatedAt: now,
      },
      kycTier: 2,
      totpEnabled: false,
      passwordHash: '',
      passwordSalt: '',
      ratingAvg: 4.98,
      completedCount: 62,
      createdAt: now,
    },
    [merchantId]: {
      id: merchantId,
      identifier: 'desk@addisfx.et',
      fullName: 'AddisVerified FX',
      role: 'MERCHANT',
      walletAddress: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
      receivingRails: {
        telebirr: '+251 911 880 110 (AddisVerified FX)',
        cbeBirr: '+251 911 880 110',
        cbeAccount: '1000592011843',
      },
      supportProfile: {
        phoneNumber: '+251 911 880 110',
        cityRegion: 'Addis Ababa · Piassa',
        telegramHandle: '@addisfx_desk',
        idDocumentType: 'FAYDA',
        idNumberRef: 'FIN-1192-774',
        supportConsent: true,
        updatedAt: now,
      },
      kycTier: 2,
      totpEnabled: false,
      passwordHash: '',
      passwordSalt: '',
      ratingAvg: 4.99,
      completedCount: 1420,
      createdAt: now,
    },
    [merchant2Id]: {
      id: merchant2Id,
      identifier: 'liquidity@shegervault.et',
      fullName: 'Sheger Digital Vault',
      role: 'MERCHANT',
      walletAddress: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65',
      receivingRails: {
        cbeAccount: '1000774209311',
        abyssinia: '88420194 (Sheger Digital PLC)',
      },
      supportProfile: {
        phoneNumber: '+251 913 442 019',
        cityRegion: 'Adama · Center',
        telegramHandle: '@sheger_liquidity',
        idDocumentType: 'PASSPORT',
        idNumberRef: 'EP-552019',
        supportConsent: true,
        updatedAt: now,
      },
      kycTier: 2,
      totpEnabled: false,
      passwordHash: '',
      passwordSalt: '',
      ratingAvg: 4.94,
      completedCount: 890,
      createdAt: now,
    },
    [arbId]: {
      id: arbId,
      identifier: 'arbitration@ethio-escrow.et',
      fullName: 'Ethio-Escrow Arbitration Panel',
      role: 'ARBITRATOR',
      walletAddress: '0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc',
      supportProfile: {
        phoneNumber: '+251 911 000 999',
        cityRegion: 'Addis Ababa',
        telegramHandle: '@ethioescrow_arb',
        supportConsent: true,
        updatedAt: now,
      },
      kycTier: 2,
      totpEnabled: false,
      passwordHash: '',
      passwordSalt: '',
      ratingAvg: 5.0,
      completedCount: 215,
      createdAt: now,
    },
  };

  const p2pOffers: P2POfferRecord[] = [
    {
      id: 'p2p-offer-101',
      merchantId,
      merchantName: 'AddisVerified FX',
      completionRate: 99.6,
      completedTrades: 1420,
      avgReleaseMinutes: 4,
      side: 'SELL_CRYPTO',
      cryptoAsset: 'USDT',
      chain: 'Polygon',
      priceEtbPerUnit: 131.5,
      minEtb: 2500,
      maxEtb: 350000,
      availableCrypto: 6850,
      paymentMethods: ['TELEBIRR', 'CBE_BIRR'],
      isActive: true,
      createdAt: now,
    },
    {
      id: 'p2p-offer-102',
      merchantId: merchant2Id,
      merchantName: 'Sheger Digital Vault',
      completionRate: 99.2,
      completedTrades: 890,
      avgReleaseMinutes: 6,
      side: 'SELL_CRYPTO',
      cryptoAsset: 'USDC',
      chain: 'Arbitrum',
      priceEtbPerUnit: 131.8,
      minEtb: 5000,
      maxEtb: 500000,
      availableCrypto: 11200,
      paymentMethods: ['CBE_TRANSFER', 'ABYSSINIA'],
      isActive: true,
      createdAt: now,
    },
    {
      id: 'p2p-offer-103',
      merchantId,
      merchantName: 'AddisVerified FX',
      completionRate: 99.6,
      completedTrades: 1420,
      avgReleaseMinutes: 5,
      side: 'BUY_CRYPTO',
      cryptoAsset: 'USDT',
      chain: 'Tron TRC-20',
      priceEtbPerUnit: 129.9,
      minEtb: 5000,
      maxEtb: 400000,
      availableCrypto: 9500,
      paymentMethods: ['TELEBIRR', 'CBE_TRANSFER', 'DASHEN_AMOLE'],
      isActive: true,
      createdAt: now,
    },
    {
      id: 'p2p-offer-104',
      merchantId: merchant2Id,
      merchantName: 'Sheger Digital Vault',
      completionRate: 99.2,
      completedTrades: 890,
      avgReleaseMinutes: 7,
      side: 'SELL_CRYPTO',
      cryptoAsset: 'ETH',
      chain: 'Arbitrum',
      priceEtbPerUnit: 412500,
      minEtb: 15000,
      maxEtb: 1200000,
      availableCrypto: 4.75,
      paymentMethods: ['CBE_TRANSFER', 'ABYSSINIA'],
      isActive: true,
      createdAt: now,
    },
    {
      id: 'p2p-offer-105',
      merchantId,
      merchantName: 'AddisVerified FX',
      completionRate: 99.6,
      completedTrades: 1420,
      avgReleaseMinutes: 5,
      side: 'BUY_CRYPTO',
      cryptoAsset: 'USDC',
      chain: 'Polygon',
      priceEtbPerUnit: 130.1,
      minEtb: 3000,
      maxEtb: 300000,
      availableCrypto: 7400,
      paymentMethods: ['TELEBIRR', 'CBE_BIRR'],
      isActive: true,
      createdAt: now,
    },
  ];

  const terms1 = {
    deliverable: 'Full-stack logistics portal milestone 2 with automated invoicing',
    inspectionWindow: '72 hours post-delivery',
    acceptanceCriteria: 'Passing Playwright integration suite & production Docker build',
  };
  const terms2 = {
    asset: '500 USDT on Polygon',
    fiatPaymentRail: 'Telebirr',
    rateEtb: '131.50 ETB / USDT',
    rule: 'Seller locks crypto in EthioEscrowVault before buyer sends ETB',
  };
  const terms3 = {
    commodity: '12 Quintals Washed Yirgacheffe Grade-1 Green Coffee',
    inspectionPoint: 'Modjo Dry Port warehouse weight & moisture check (<= 11.5%)',
    releaseCondition: 'Signed ECX quality certificate uploaded by buyer inspector',
  };

  const esc1Id = 'ESC-2026-8401';
  const esc2Id = 'ESC-2026-8402';
  const esc3Id = 'ESC-2026-8403';

  const escrows: Record<string, EscrowOrderRecord> = {
    [esc1Id]: {
      id: esc1Id,
      onchainEscrowId: 101,
      buyerId,
      buyerName: 'Selam Tadesse',
      sellerId,
      sellerName: 'Dawit Mekonnen',
      nicheCategory: 'FREELANCE_SOFTWARE',
      title: 'Bole Logistics ERP — Milestone 2 Delivery',
      terms: terms1,
      termsHash: computeCanonicalTermsHash({
        title: 'Bole Logistics ERP — Milestone 2 Delivery',
        nicheCategory: 'FREELANCE_SOFTWARE',
        terms: terms1,
        currency: 'ETB',
        amount: 85000,
        buyerId,
        sellerId,
      }),
      currency: 'ETB',
      amount: 85000,
      feeAmount: 1275,
      paymentRail: 'CBE_TRANSFER',
      proofReference: 'https://git.internal/bole-erp/releases/v2.1.0',
      proofNotes: 'Milestone 2 deployed to staging with 48 automated tests green.',
      status: 'PROOF_SUBMITTED',
      fundingDeadline: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
      inspectionDeadline: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      createdAt: now,
      updatedAt: now,
      auditLogs: [
        {
          id: crypto.randomUUID(),
          escrowId: esc1Id,
          actorId: buyerId,
          actorName: 'Selam Tadesse',
          action: 'ESCROW_CREATED_AND_FUNDED',
          ipAddress: '10.0.0.1',
          metadata: { amount: 85000, currency: 'ETB', rail: 'CBE_TRANSFER' },
          createdAt: now,
        },
        {
          id: crypto.randomUUID(),
          escrowId: esc1Id,
          actorId: sellerId,
          actorName: 'Dawit Mekonnen',
          action: 'ESCROW_SUBMIT_PROOF',
          ipAddress: '10.0.0.2',
          metadata: { proofReference: 'releases/v2.1.0' },
          createdAt: now,
        },
      ],
    },
    [esc2Id]: {
      id: esc2Id,
      onchainEscrowId: 102,
      buyerId,
      buyerName: 'Selam Tadesse',
      sellerId: merchantId,
      sellerName: 'AddisVerified FX',
      sellerReceivingRails: {
        telebirr: '+251 911 880 110 (AddisVerified FX)',
        cbeBirr: '+251 911 880 110',
        cbeAccount: '1000592011843',
      },
      nicheCategory: 'P2P_CRYPTO_EXCHANGE',
      title: 'P2P Trade: 500 USDT ↔ 65,750 ETB (Polygon)',
      terms: terms2,
      termsHash: computeCanonicalTermsHash({
        title: 'P2P Trade: 500 USDT ↔ 65,750 ETB (Polygon)',
        nicheCategory: 'P2P_CRYPTO_EXCHANGE',
        terms: terms2,
        currency: 'USDT',
        amount: 500,
        buyerId,
        sellerId: merchantId,
      }),
      currency: 'USDT',
      amount: 500,
      feeAmount: 7.5,
      fiatEquivalentEtb: 65750,
      paymentRail: 'TELEBIRR',
      etbPaymentMemo: 'EE-8402-A7C1',
      onchainTxHash: '0x94d8d2f45c7a1b308e12b9c83a6d48f20e1b5c77a24f9c120d3b66f811c0a319',
      status: 'FUNDED',
      fundingDeadline: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'msg-seed-1',
          escrowId: esc2Id,
          senderId: merchantId,
          senderName: 'AddisVerified FX',
          senderRole: 'MERCHANT',
          body: '500 USDT is locked in EthioEscrowVault. Please send 65,750 ETB via Telebirr (+251 911 880 110) and include order ESC-2026-8402 in the note.',
          createdAt: now,
        },
      ],
      auditLogs: [
        {
          id: crypto.randomUUID(),
          escrowId: esc2Id,
          actorId: merchantId,
          actorName: 'AddisVerified FX',
          action: 'ONCHAIN_VAULT_LOCKED',
          ipAddress: '10.0.0.3',
          metadata: { amount: 500, currency: 'USDT', chain: 'Polygon' },
          createdAt: now,
        },
      ],
    },
    [esc3Id]: {
      id: esc3Id,
      onchainEscrowId: 103,
      buyerId,
      buyerName: 'Selam Tadesse',
      sellerId,
      sellerName: 'Dawit Mekonnen',
      nicheCategory: 'AGRICULTURE_COMMODITIES',
      title: 'Yirgacheffe Grade-1 Coffee Lot #19 (12 Quintals)',
      terms: terms3,
      termsHash: computeCanonicalTermsHash({
        title: 'Yirgacheffe Grade-1 Coffee Lot #19 (12 Quintals)',
        nicheCategory: 'AGRICULTURE_COMMODITIES',
        terms: terms3,
        currency: 'ETB',
        amount: 312000,
        buyerId,
        sellerId,
      }),
      currency: 'ETB',
      amount: 312000,
      feeAmount: 4680,
      paymentRail: 'CBE_TRANSFER',
      proofReference: 'MODJO-GRN-2026-091',
      proofNotes: 'Moisture measured at 12.8% at Modjo port; buyer requested quality adjustment.',
      status: 'DISPUTED',
      fundingDeadline: new Date(Date.now() + 96 * 3600 * 1000).toISOString(),
      inspectionDeadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      createdAt: now,
      updatedAt: now,
      dispute: {
        id: 'dsp-2026-019',
        escrowId: esc3Id,
        openedById: buyerId,
        openedByName: 'Selam Tadesse',
        reason: 'Moisture reading at 12.8% exceeds 11.5% contract spec.',
        evidenceNote: 'Modjo Dry Port hygrometer lab certificate #MOD-441 attached.',
        createdAt: now,
      },
      auditLogs: [
        {
          id: crypto.randomUUID(),
          escrowId: esc3Id,
          actorId: buyerId,
          actorName: 'Selam Tadesse',
          action: 'ESCROW_DISPUTE_OPENED',
          ipAddress: '10.0.0.1',
          metadata: { reason: 'Moisture threshold variance' },
          createdAt: now,
        },
      ],
    },
  };

  return {
    nextOnchainId: 104,
    users,
    p2pOffers,
    escrows,
    claimableBalances: {
      [sellerId]: { ETB: 14500, USDT: 120 },
      [buyerId]: { USDT: 50 },
    },
    withdrawals: [],
    idempotency: {},
    smsBridgeEvents: [],
    feeRevenues: [],
    bannedEntities: [],
    securityEvents: [],
    adminSessions: {},
    adminSettings: {
      defaultSettlementMode: 'DIRECT_P2P',
      allowUserModeSelection: true,
      cryptoSellerFeeRate: 0.1,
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
        {
          id: 'hold_cbe_main',
          label: 'Operator CBE Holding Account',
          rail: 'CBE_TRANSFER',
          accountName: 'Replace with Your CBE Account Name',
          accountNumber: '1000000000000',
          notes: 'Verified CBE holding account — edit in Admin Dashboard anytime.',
          isActive: false,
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

function loadState(): DatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = buildInitialState();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as DatabaseState;
  } catch {
    return buildInitialState();
  }
}

const state: DatabaseState = loadState();

async function persistState(): Promise<void> {
  writeChain = writeChain.then(async () => {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
      await fs.promises.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
      await fs.promises.rename(tmpPath, DB_FILE);
    } catch {
      // Fallback to in-memory state if environment forbids disk writes
    }
  });
  return writeChain;
}

export async function withEscrowLock<T>(escrowId: string, fn: () => Promise<T>): Promise<T> {
  const prev = escrowLocks.get(escrowId) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => {
    release = res;
  });
  escrowLocks.set(escrowId, prev.then(() => gate));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = userLocks.get(userId) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => {
    release = res;
  });
  userLocks.set(userId, prev.then(() => gate));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function getPublicStats() {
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
  return state.users[id];
}

export function findUserByIdentifier(identifier: string): UserRecord | undefined {
  const normalized = identifier.trim().toLowerCase();
  return Object.values(state.users).find((u) => u.identifier.toLowerCase() === normalized);
}

export function listCounterparties(excludeUserId?: string) {
  return Object.values(state.users)
    .filter((u) => u.id !== excludeUserId && u.role !== 'ARBITRATOR')
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      identifier: u.identifier,
      role: u.role,
      walletAddress: u.walletAddress,
      kycTier: u.kycTier,
      ratingAvg: u.ratingAvg,
      completedCount: u.completedCount,
    }));
}

export async function createUser(user: UserRecord): Promise<UserRecord> {
  state.users[user.id] = { tokenVersion: 1, ...user };
  await persistState();
  return state.users[user.id];
}

export async function updateUser(user: UserRecord): Promise<UserRecord> {
  state.users[user.id] = user;
  await persistState();
  return user;
}

export async function deleteUserAccount(userId: string): Promise<void> {
  delete state.users[userId];
  delete state.claimableBalances[userId];
  state.p2pOffers = state.p2pOffers.filter((o) => o.merchantId !== userId);
  await persistState();
}

export function listP2POffers(): P2POfferRecord[] {
  return state.p2pOffers.filter((o) => o.isActive);
}

export function listMerchantP2POffers(merchantId: string): P2POfferRecord[] {
  return state.p2pOffers.filter((o) => o.merchantId === merchantId);
}

export function findP2POfferById(id: string): P2POfferRecord | undefined {
  return state.p2pOffers.find((o) => o.id === id && o.isActive);
}

export function findAnyP2POfferById(id: string): P2POfferRecord | undefined {
  return state.p2pOffers.find((o) => o.id === id);
}

export async function createP2POffer(offer: P2POfferRecord): Promise<P2POfferRecord> {
  state.p2pOffers.unshift(offer);
  await persistState();
  return offer;
}

export async function updateP2POffer(offer: P2POfferRecord): Promise<P2POfferRecord> {
  const idx = state.p2pOffers.findIndex((o) => o.id === offer.id);
  if (idx >= 0) {
    state.p2pOffers[idx] = offer;
    await persistState();
  }
  return offer;
}

export async function deleteP2POffer(offerId: string): Promise<void> {
  state.p2pOffers = state.p2pOffers.filter((o) => o.id !== offerId);
  await persistState();
}

export async function adjustP2POfferLiquidity(offerId: string, delta: number): Promise<void> {
  const offer = state.p2pOffers.find((o) => o.id === offerId);
  if (offer) {
    offer.availableCrypto = Math.max(0, Number((offer.availableCrypto + delta).toFixed(8)));
    await persistState();
  }
}

export async function applyUserRating(targetUserId: string, score: number): Promise<void> {
  const target = state.users[targetUserId];
  if (!target) return;
  const totalWeight = target.completedCount + 1;
  target.ratingAvg = Number(
    (((target.ratingAvg * target.completedCount) + score) / totalWeight).toFixed(2)
  );
  target.completedCount = totalWeight;
  for (const offer of state.p2pOffers) {
    if (offer.merchantId === targetUserId) {
      offer.completedTrades = target.completedCount;
    }
  }
  await persistState();
}

export function listEscrowsForUser(userId: string, includeDisputedForArbitrator = false): EscrowOrderRecord[] {
  return Object.values(state.escrows)
    .filter((e) => {
      if (e.buyerId === userId || e.sellerId === userId) return true;
      if (includeDisputedForArbitrator && e.status === 'DISPUTED') return true;
      return false;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function listDisputedEscrows(): EscrowOrderRecord[] {
  return Object.values(state.escrows)
    .filter((e) => e.status === 'DISPUTED')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function findEscrowById(id: string): EscrowOrderRecord | undefined {
  return state.escrows[id];
}

export function findEscrowByMemoOrId(textOrId: string): EscrowOrderRecord | undefined {
  const upper = textOrId.toUpperCase();
  const sorted = Object.values(state.escrows).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  // 1. Prefer active awaiting-ETB escrows matching the unique etbPaymentMemo first
  const activeMemoMatch = sorted.find(
    (e) =>
      (e.status === 'FUNDED' || e.status === 'CREATED') &&
      e.etbPaymentMemo &&
      upper.includes(e.etbPaymentMemo.toUpperCase())
  );
  if (activeMemoMatch) return activeMemoMatch;

  // 2. Fallback to active escrows matching the escrow ID
  const activeIdMatch = sorted.find(
    (e) =>
      (e.status === 'FUNDED' || e.status === 'CREATED') &&
      (e.id.toUpperCase() === upper || upper.includes(e.id.toUpperCase()))
  );
  if (activeIdMatch) return activeIdMatch;

  // 3. Final fallback across all escrows
  return sorted.find(
    (e) =>
      e.id.toUpperCase() === upper ||
      (e.etbPaymentMemo && upper.includes(e.etbPaymentMemo.toUpperCase())) ||
      upper.includes(e.id.toUpperCase())
  );
}

export function isProofReferenceUsedElsewhere(reference: string, excludeEscrowId: string): boolean {
  const norm = reference.trim().toUpperCase();
  if (!norm) return false;
  return Object.values(state.escrows).some(
    (e) =>
      e.id !== excludeEscrowId &&
      e.status !== 'CANCELLED' &&
      e.status !== 'REFUNDED' &&
      e.proofReference?.trim().toUpperCase() === norm
  );
}

export function isOnchainTxHashUsedElsewhere(txHash: string, excludeEscrowId: string): boolean {
  const norm = txHash.trim().toLowerCase();
  if (!norm) return false;
  return Object.values(state.escrows).some(
    (e) =>
      e.id !== excludeEscrowId &&
      e.status !== 'CANCELLED' &&
      e.status !== 'REFUNDED' &&
      e.onchainTxHash?.trim().toLowerCase() === norm
  );
}

export async function saveEscrow(escrow: EscrowOrderRecord): Promise<EscrowOrderRecord> {
  state.escrows[escrow.id] = escrow;
  await persistState();
  return escrow;
}

export function allocateOnchainId(): number {
  const id = state.nextOnchainId;
  state.nextOnchainId += 1;
  return id;
}

export function getClaimableBalances(userId: string): Partial<Record<CurrencyCode, number>> {
  return { ...(state.claimableBalances[userId] || {}) };
}

export async function creditClaimableBalance(
  userId: string,
  currency: CurrencyCode,
  amount: number
): Promise<void> {
  if (amount <= 0) return;
  await withUserLock(userId, async () => {
    if (!state.claimableBalances[userId]) {
      state.claimableBalances[userId] = {};
    }
    const current = state.claimableBalances[userId][currency] || 0;
    state.claimableBalances[userId][currency] = Number((current + amount).toFixed(8));
    await persistState();
  });
}

export async function withdrawClaimableBalance(
  userId: string,
  currency: CurrencyCode,
  destination: string
): Promise<WithdrawalRecord> {
  return withUserLock(userId, async () => {
    const current = state.claimableBalances[userId]?.[currency] || 0;
    if (current <= 0) {
      throw new Error('NO_BALANCE');
    }
    state.claimableBalances[userId]![currency] = 0;
    const withdrawal: WithdrawalRecord = {
      id: 'WD-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      userId,
      currency,
      amount: current,
      destination,
      txReference: 'LEDGER-WD-' + crypto.randomBytes(6).toString('hex').toUpperCase(),
      createdAt: new Date().toISOString(),
    };
    state.withdrawals.unshift(withdrawal);
    await persistState();
    return withdrawal;
  });
}

export function listWithdrawals(userId: string): WithdrawalRecord[] {
  return state.withdrawals.filter((w) => w.userId === userId);
}

export function getIdempotencyRecord(key: string): IdempotencyRecord | undefined {
  return state.idempotency[key];
}

export async function saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
  state.idempotency[record.key] = record;
  await persistState();
}

export async function recordSmsBridgeEvent(event: SmsBridgeEventRecord): Promise<void> {
  if (!state.smsBridgeEvents) {
    state.smsBridgeEvents = [];
  }
  state.smsBridgeEvents.unshift(event);
  if (state.smsBridgeEvents.length > 100) {
    state.smsBridgeEvents = state.smsBridgeEvents.slice(0, 100);
  }
  await persistState();
}

export function listSmsBridgeEventsForUser(
  userId: string,
  includeAll = false
): SmsBridgeEventRecord[] {
  const events = state.smsBridgeEvents || [];
  if (includeAll) return events.slice(0, 30);
  return events
    .filter((ev) => {
      const esc = state.escrows[ev.escrowId];
      return Boolean(esc && (esc.buyerId === userId || esc.sellerId === userId));
    })
    .slice(0, 30);
}

export function getAdminSettings(): PlatformAdminSettings {
  if (!state.adminSettings) {
    const now = new Date().toISOString();
    state.adminSettings = {
      defaultSettlementMode: 'DIRECT_P2P',
      allowUserModeSelection: true,
      cryptoSellerFeeRate: 0.1,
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
    };
  }
  if (!state.adminSettings.passkeys) {
    state.adminSettings.passkeys = [];
  }
  if (state.adminSettings.allowSandboxDemo === undefined) {
    state.adminSettings.allowSandboxDemo = process.env.ETHIO_ESCROW_ENABLE_DEMO === 'true';
  }
  if ((state.adminSettings.feePolicyVersion || 1) < 2) {
    if (state.adminSettings.cryptoSellerFeeRate === 0.012) {
      state.adminSettings.cryptoSellerFeeRate = 0.1;
    }
    state.adminSettings.feePolicyVersion = 2;
  }
  return state.adminSettings;
}

export function getActiveHoldingAccount(preferredRail?: PaymentRail): OperatorHoldingAccount | null {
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

export async function updateAdminSettings(
  mutator: (current: PlatformAdminSettings) => void
): Promise<PlatformAdminSettings> {
  const settings = getAdminSettings();
  mutator(settings);
  settings.updatedAt = new Date().toISOString();
  await persistState();
  return settings;
}

export function listAllEscrows(): EscrowOrderRecord[] {
  return Object.values(state.escrows).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function listAllUsersForAdmin(): Array<
  Omit<UserRecord, 'passwordHash' | 'passwordSalt' | 'totpPinHash'> & {
    escrowCount: number;
    disputedCount: number;
  }
> {
  const allEscrows = Object.values(state.escrows);
  return Object.values(state.users)
    .map((u) => {
      const userEscrows = allEscrows.filter((e) => e.buyerId === u.id || e.sellerId === u.id);
      return {
        id: u.id,
        identifier: u.identifier,
        fullName: u.fullName,
        role: u.role,
        walletAddress: u.walletAddress,
        walletVerified: Boolean(u.walletVerified),
        receivingRails: u.receivingRails || {},
        supportProfile: u.supportProfile || {},
        kycTier: u.kycTier,
        totpEnabled: u.totpEnabled,
        ratingAvg: u.ratingAvg,
        completedCount: u.completedCount,
        isFrozen: Boolean(u.isFrozen),
        frozenReason: u.frozenReason,
        isBanned: Boolean(u.isBanned),
        bannedReason: u.bannedReason,
        bannedAt: u.bannedAt,
        createdAt: u.createdAt,
        escrowCount: userEscrows.length,
        disputedCount: userEscrows.filter((e) => e.status === 'DISPUTED').length,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function recordFeeRevenue(entry: FeeRevenueRecord): Promise<void> {
  if (!state.feeRevenues) {
    state.feeRevenues = [];
  }
  if (state.feeRevenues.some((r) => r.escrowId === entry.escrowId)) {
    return;
  }
  state.feeRevenues.unshift(entry);
  await persistState();
}

export function listFeeRevenues(): FeeRevenueRecord[] {
  return [...(state.feeRevenues || [])];
}

// --- Intrusion Firewall, Permanent Bans, Security Events & Admin Passkey Sessions ---

const adminAuthStrikes = new Map<string, { count: number; lastAttempt: number }>();

export function getAdminPasskeys(): OperatorPasskeyCredential[] {
  return [...(getAdminSettings().passkeys || [])];
}

export async function upsertAdminPasskey(cred: OperatorPasskeyCredential): Promise<void> {
  await updateAdminSettings((s) => {
    if (!s.passkeys) s.passkeys = [];
    const idx = s.passkeys.findIndex((p) => p.id === cred.id);
    if (idx >= 0) {
      s.passkeys[idx] = cred;
    } else {
      s.passkeys.unshift(cred);
    }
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

export function isEntityBanned(check: {
  ip?: string;
  deviceHash?: string;
  userId?: string;
}): BannedEntityRecord | null {
  const list = state.bannedEntities || [];
  if (check.userId) {
    const u = state.users[check.userId];
    if (u?.isBanned) {
      const existing = list.find((b) => b.type === 'USER' && b.value === check.userId);
      if (existing) return existing;
      return {
        id: 'ban_user_' + u.id,
        type: 'USER',
        value: u.id,
        label: u.fullName,
        reason: u.bannedReason || 'Account permanently banned by Intrusion Firewall.',
        permanent: true,
        createdAt: u.bannedAt || new Date().toISOString(),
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

export async function banEntity(input: {
  type: 'IP' | 'DEVICE' | 'USER';
  value: string;
  label?: string;
  reason: string;
}): Promise<BannedEntityRecord> {
  if (!state.bannedEntities) state.bannedEntities = [];
  const normalizedValue = input.value.trim();
  const existing = state.bannedEntities.find(
    (b) => b.type === input.type && b.value === normalizedValue
  );
  if (existing) {
    existing.reason = input.reason;
    await persistState();
    return existing;
  }
  const now = new Date().toISOString();
  const rec: BannedEntityRecord = {
    id: 'ban_' + crypto.randomUUID().slice(0, 10),
    type: input.type,
    value: normalizedValue,
    label: input.label,
    reason: input.reason,
    permanent: true,
    createdAt: now,
  };
  state.bannedEntities.unshift(rec);
  if (input.type === 'USER' && state.users[normalizedValue]) {
    state.users[normalizedValue].isBanned = true;
    state.users[normalizedValue].bannedReason = input.reason;
    state.users[normalizedValue].bannedAt = now;
    state.users[normalizedValue].tokenVersion = (state.users[normalizedValue].tokenVersion || 1) + 1;
  }
  await persistState();
  return rec;
}

export async function unbanEntity(banId: string): Promise<boolean> {
  if (!state.bannedEntities) return false;
  const target = state.bannedEntities.find((b) => b.id === banId);
  if (!target) return false;
  state.bannedEntities = state.bannedEntities.filter((b) => b.id !== banId);
  if (target.type === 'USER' && state.users[target.value]) {
    state.users[target.value].isBanned = false;
    state.users[target.value].bannedReason = undefined;
    state.users[target.value].bannedAt = undefined;
  }
  if (target.type === 'IP') {
    adminAuthStrikes.delete(`ip:${target.value}`);
  }
  if (target.type === 'DEVICE') {
    adminAuthStrikes.delete(`dev:${target.value}`);
  }
  await persistState();
  return true;
}

export function listBannedEntities(): BannedEntityRecord[] {
  return [...(state.bannedEntities || [])];
}

export async function banUserAccount(userId: string, reason: string): Promise<UserRecord | null> {
  const user = state.users[userId];
  if (!user) return null;
  const now = new Date().toISOString();
  user.isBanned = true;
  user.bannedReason = reason;
  user.bannedAt = now;
  user.tokenVersion = (user.tokenVersion || 1) + 1;
  await banEntity({
    type: 'USER',
    value: userId,
    label: `${user.fullName} (${user.identifier})`,
    reason,
  });
  return user;
}

export async function unbanUserAccount(userId: string): Promise<UserRecord | null> {
  const user = state.users[userId];
  if (!user) return null;
  user.isBanned = false;
  user.bannedReason = undefined;
  user.bannedAt = undefined;
  if (state.bannedEntities) {
    state.bannedEntities = state.bannedEntities.filter(
      (b) => !(b.type === 'USER' && b.value === userId)
    );
  }
  await persistState();
  return user;
}

export async function recordSecurityEvent(
  event: Omit<SecurityThreatEvent, 'id' | 'createdAt'>
): Promise<SecurityThreatEvent> {
  if (!state.securityEvents) state.securityEvents = [];
  const full: SecurityThreatEvent = {
    ...event,
    id: 'sec_' + crypto.randomUUID().slice(0, 10),
    createdAt: new Date().toISOString(),
  };
  state.securityEvents.unshift(full);
  if (state.securityEvents.length > 250) {
    state.securityEvents = state.securityEvents.slice(0, 250);
  }
  await persistState();
  return full;
}

export function listSecurityEvents(): SecurityThreatEvent[] {
  return [...(state.securityEvents || [])];
}

export async function recordAdminAuthStrike(input: {
  ip: string;
  deviceHash?: string;
  userId?: string;
  reason: string;
  path: string;
  immediateBan?: boolean;
}): Promise<{ strikes: number; bannedNow: boolean }> {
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
    await banEntity({
      type: 'IP',
      value: input.ip,
      reason: input.reason,
    });
    if (input.deviceHash) {
      await banEntity({
        type: 'DEVICE',
        value: input.deviceHash,
        reason: input.reason,
      });
    }
    if (input.userId) {
      await banUserAccount(input.userId, input.reason);
    }
    await recordSecurityEvent({
      severity: 'CRITICAL',
      type: 'INTRUSION_PERMANENT_BAN',
      ipAddress: input.ip,
      userId: input.userId,
      deviceFingerprintHash: input.deviceHash,
      path: input.path,
      details: `${input.reason} (Strike #${maxCount})`,
      actionTaken: 'PERMANENT_BAN',
    });
  } else {
    await recordSecurityEvent({
      severity: 'HIGH',
      type: 'FAILED_ADMIN_AUTH',
      ipAddress: input.ip,
      userId: input.userId,
      deviceFingerprintHash: input.deviceHash,
      path: input.path,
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
  if (!state.adminSessions) state.adminSessions = {};
  const nowMs = Date.now();
  for (const [k, s] of Object.entries(state.adminSessions)) {
    if (s.revoked || new Date(s.expiresAt).getTime() <= nowMs) {
      delete state.adminSessions[k];
    }
  }
  state.adminSessions[session.jti] = session;
  await persistState();
}

export function isAdminSessionActive(
  jti?: string,
  deviceHash?: string,
  ipAddress?: string
): { valid: boolean; reason?: string; mismatchType?: 'DEVICE' | 'IP'; session?: AdminSessionRecord } {
  if (!jti || !state.adminSessions) {
    return { valid: false, reason: 'Session missing or revoked.' };
  }
  const session = state.adminSessions[jti];
  if (!session || session.revoked) {
    return { valid: false, reason: 'Admin session has been revoked.' };
  }
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    return { valid: false, reason: 'Admin session expired.' };
  }
  if (!deviceHash) {
    return {
      valid: false,
      mismatchType: 'DEVICE',
      reason: 'Hardware device fingerprint header missing on Admin session.',
    };
  }
  if (session.deviceFingerprintHash && session.deviceFingerprintHash !== deviceHash) {
    return {
      valid: false,
      mismatchType: 'DEVICE',
      reason: 'Device fingerprint mismatch (suspected token theft).',
    };
  }
  if (session.ipAddress && ipAddress && session.ipAddress !== ipAddress) {
    return {
      valid: false,
      mismatchType: 'IP',
      reason: 'Session IP mismatch (suspected hijacked Admin token).',
    };
  }
  return { valid: true, session };
}

export async function revokeAdminSession(jti: string): Promise<void> {
  if (state.adminSessions?.[jti]) {
    state.adminSessions[jti].revoked = true;
    await persistState();
  }
}

export async function revokeAllAdminSessions(): Promise<void> {
  if (state.adminSessions) {
    for (const s of Object.values(state.adminSessions)) {
      s.revoked = true;
    }
    await persistState();
  }
}


