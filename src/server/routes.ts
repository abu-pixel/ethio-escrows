import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { getAddress, verifyMessage } from 'viem';
import { z } from 'zod';
import {
  authRateLimiter,
  computeCanonicalTermsHash,
  financialRateLimiter,
  generateDemoTxHash,
  generateWalletAddress,
  hashPassword,
  idempotencyGuard,
  requireAuth,
  signAuthToken,
  verifyPassword,
  verifyWebhookHmac,
  verifyWebhookSharedSecret,
  type AuthedRequest,
} from './security.ts';
import {
  buildEtbPaymentMemo,
  buildReceiptVerificationUrl,
  extractReferenceFromEthiopianSms,
  getPublicPaymentCapabilities,
  verifyOnchainEscrowTx,
  verifyOnchainWalletBalance,
} from './payments.ts';
import {
  adjustP2POfferLiquidity,
  allocateOnchainId,
  applyUserRating,
  createP2POffer,
  createUser,
  creditClaimableBalance,
  deleteP2POffer,
  findAnyP2POfferById,
  findEscrowById,
  findEscrowByMemoOrId,
  findP2POfferById,
  findUserById,
  findUserByIdentifier,
  getClaimableBalances,
  getPublicStats,
  isOnchainTxHashUsedElsewhere,
  isProofReferenceUsedElsewhere,
  listCounterparties,
  listDisputedEscrows,
  listEscrowsForUser,
  listMerchantP2POffers,
  listP2POffers,
  listSmsBridgeEventsForUser,
  listWithdrawals,
  recordSmsBridgeEvent,
  saveEscrow,
  updateP2POffer,
  updateUser,
  withdrawClaimableBalance,
  withEscrowLock,
} from './store.ts';
import type { CurrencyCode, EscrowOrderRecord, EvmChainName, NicheCategory, PaymentRail, UserRecord } from './types.ts';

export const apiRouter = Router();

const NICHE_CATEGORIES: [NicheCategory, ...NicheCategory[]] = [
  'P2P_CRYPTO_EXCHANGE',
  'FREELANCE_SOFTWARE',
  'DESIGN_MEDIA',
  'ECOMMERCE_GOODS',
  'REAL_ESTATE_RENTAL',
  'AUTOMOTIVE_MACHINERY',
  'AGRICULTURE_COMMODITIES',
  'DIGITAL_ASSETS_DOMAINS',
  'LOCAL_SERVICES',
  'LOGISTICS_FREIGHT',
  'CUSTOM',
];

const CURRENCIES: [CurrencyCode, ...CurrencyCode[]] = ['ETB', 'USDT', 'USDC', 'ETH', 'BTC'];
const PAYMENT_RAILS: [PaymentRail, ...PaymentRail[]] = [
  'ONCHAIN_VAULT',
  'TELEBIRR',
  'CBE_BIRR',
  'CBE_TRANSFER',
  'ABYSSINIA',
  'DASHEN_AMOLE',
];

function sanitizeUser(u: UserRecord) {
  return {
    id: u.id,
    identifier: u.identifier,
    fullName: u.fullName,
    role: u.role,
    walletAddress: u.walletAddress,
    walletVerified: Boolean(u.walletVerified),
    receivingRails: u.receivingRails || {},
    kycTier: u.kycTier,
    totpEnabled: u.totpEnabled,
    ratingAvg: u.ratingAvg,
    completedCount: u.completedCount,
    createdAt: u.createdAt,
  };
}

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ethio-escrow', stats: getPublicStats() });
});

apiRouter.get('/p2p/offers', (_req, res) => {
  res.json({ offers: listP2POffers() });
});

apiRouter.get('/p2p/my-offers', requireAuth, (req: AuthedRequest, res) => {
  res.json({ offers: listMerchantP2POffers(req.user!.userId) });
});

apiRouter.get('/counterparties', (req: AuthedRequest, res) => {
  res.json({ counterparties: listCounterparties() });
});

const RegisterSchema = z.object({
  identifier: z.string().min(4).max(120),
  fullName: z.string().min(2).max(80),
  password: z.string().min(8).max(128),
  role: z.enum(['TRADER', 'MERCHANT', 'ARBITRATOR']).default('TRADER'),
  kycTier: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(1),
});

apiRouter.post('/auth/register', authRateLimiter, async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
  }

  const { identifier, fullName, password, role, kycTier } = parsed.data;
  if (findUserByIdentifier(identifier)) {
    return res.status(409).json({ error: 'An account with this email or phone already exists.' });
  }

  const { hash, salt } = hashPassword(password);
  const newUser: UserRecord = {
    id: 'usr_' + crypto.randomUUID().slice(0, 12),
    identifier: identifier.trim(),
    fullName: fullName.trim(),
    role,
    walletAddress: generateWalletAddress(),
    kycTier,
    totpEnabled: false,
    passwordHash: hash,
    passwordSalt: salt,
    ratingAvg: 5.0,
    completedCount: 0,
    createdAt: new Date().toISOString(),
  };

  await createUser(newUser);
  const token = signAuthToken(newUser);
  return res.status(201).json({ token, user: sanitizeUser(newUser) });
});

const LoginSchema = z.object({
  identifier: z.string().min(4).max(120),
  password: z.string().min(1).max(128),
});

apiRouter.post('/auth/login', authRateLimiter, (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid credentials format.' });
  }

  const user = findUserByIdentifier(parsed.data.identifier);
  if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid identifier or password.' });
  }

  const token = signAuthToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

const SandboxSchema = z.object({
  persona: z.enum(['CLIENT', 'MERCHANT', 'ARBITRATOR']).default('CLIENT'),
});

/**
 * Issues an authenticated session for an isolated preview workspace persona
 * without hardcoding passwords or static secrets.
 */
apiRouter.post('/auth/sandbox', authRateLimiter, async (req, res) => {
  const parsed = SandboxSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid persona selection.' });
  }

  const personaMap = {
    CLIENT: 'usr_client_selam',
    MERCHANT: 'usr_merchant_addisfx',
    ARBITRATOR: 'usr_arb_council',
  } as const;

  const user = findUserById(personaMap[parsed.data.persona]);
  if (!user) {
    return res.status(404).json({ error: 'Persona profile unavailable.' });
  }

  const token = signAuthToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({
    user: sanitizeUser(user),
    claimableBalances: getClaimableBalances(user.id),
    withdrawals: listWithdrawals(user.id),
  });
});

const KycPinSchema = z.object({
  kycTier: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
  enablePin: z.string().regex(/^\d{6}$/).optional(),
  disablePin: z.boolean().optional(),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),
  receivingRails: z
    .object({
      telebirr: z.string().max(80).optional(),
      cbeBirr: z.string().max(80).optional(),
      cbeAccount: z.string().max(80).optional(),
      abyssinia: z.string().max(80).optional(),
    })
    .optional(),
});

apiRouter.post('/auth/security', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = KycPinSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid security or payment rail parameters.' });
  }

  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (parsed.data.kycTier !== undefined) {
    user.kycTier = parsed.data.kycTier;
  }
  if (parsed.data.walletAddress) {
    user.walletAddress = parsed.data.walletAddress;
  }
  if (parsed.data.receivingRails) {
    user.receivingRails = {
      ...(user.receivingRails || {}),
      ...parsed.data.receivingRails,
    };
  }
  if (parsed.data.enablePin) {
    const { hash, salt } = hashPassword(parsed.data.enablePin, user.id);
    user.totpEnabled = true;
    user.totpPinHash = `${salt}:${hash}`;
  }
  if (parsed.data.disablePin) {
    user.totpEnabled = false;
    user.totpPinHash = undefined;
  }

  await updateUser(user);
  const token = signAuthToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

const CreateOfferSchema = z.object({
  side: z.enum(['BUY_CRYPTO', 'SELL_CRYPTO']),
  cryptoAsset: z.enum(['USDT', 'USDC', 'ETH', 'BTC']),
  chain: z.enum(['Polygon', 'Arbitrum', 'Tron TRC-20', 'Ethereum', 'BSC']),
  priceEtbPerUnit: z.number().positive().max(50_000_000),
  minEtb: z.number().positive().max(50_000_000),
  maxEtb: z.number().positive().max(100_000_000),
  availableCrypto: z.number().positive().max(10_000_000),
  paymentMethods: z.array(z.enum(PAYMENT_RAILS)).min(1).max(4),
});

apiRouter.post(
  '/p2p/offers',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = CreateOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid P2P offer parameters', details: parsed.error.flatten() });
    }
    const user = findUserById(req.user!.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.kycTier < 2) {
      return res.status(403).json({ error: 'KYC Tier 2 verification required to publish P2P liquidity.' });
    }
    if (parsed.data.minEtb > parsed.data.maxEtb) {
      return res.status(400).json({ error: 'Minimum ETB limit cannot exceed maximum ETB limit.' });
    }

    const offer = await createP2POffer({
      id: 'p2p-offer-' + crypto.randomUUID().slice(0, 6),
      merchantId: user.id,
      merchantName: user.fullName,
      completionRate: user.completedCount > 0 ? 99.5 : 100,
      completedTrades: user.completedCount,
      avgReleaseMinutes: 5,
      side: parsed.data.side,
      cryptoAsset: parsed.data.cryptoAsset,
      chain: parsed.data.chain,
      priceEtbPerUnit: parsed.data.priceEtbPerUnit,
      minEtb: parsed.data.minEtb,
      maxEtb: parsed.data.maxEtb,
      availableCrypto: parsed.data.availableCrypto,
      paymentMethods: parsed.data.paymentMethods,
      isActive: true,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({ offer });
  }
);

const UpdateOfferSchema = z.object({
  isActive: z.boolean().optional(),
  priceEtbPerUnit: z.number().positive().max(50_000_000).optional(),
  availableCrypto: z.number().min(0).max(10_000_000).optional(),
});

apiRouter.patch(
  '/p2p/offers/:id',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const parsed = UpdateOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid offer update fields.' });
    }
    const offer = findAnyP2POfferById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found.' });
    if (offer.merchantId !== req.user!.userId) {
      return res.status(403).json({ error: 'Only the offer owner can modify this offer.' });
    }

    if (parsed.data.isActive !== undefined) offer.isActive = parsed.data.isActive;
    if (parsed.data.priceEtbPerUnit !== undefined) offer.priceEtbPerUnit = parsed.data.priceEtbPerUnit;
    if (parsed.data.availableCrypto !== undefined) offer.availableCrypto = parsed.data.availableCrypto;

    const updated = await updateP2POffer(offer);
    return res.json({ offer: updated });
  }
);

apiRouter.delete(
  '/p2p/offers/:id',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const offer = findAnyP2POfferById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found.' });
    if (offer.merchantId !== req.user!.userId) {
      return res.status(403).json({ error: 'Only the offer owner can delete this offer.' });
    }
    await deleteP2POffer(offer.id);
    return res.json({ deleted: true, id: offer.id });
  }
);

const CreateP2POrderSchema = z.object({
  offerId: z.string().min(3),
  cryptoAmount: z.number().positive().max(1_000_000),
  paymentRail: z.enum(PAYMENT_RAILS),
});

apiRouter.post(
  '/p2p/orders',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = CreateP2POrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid P2P order payload' });
    }

    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found' });
    if (actor.kycTier < 1) {
      return res.status(403).json({ error: 'KYC Tier 1+ verification required for P2P crypto trades.' });
    }

    const offer = findP2POfferById(parsed.data.offerId);
    if (!offer) return res.status(404).json({ error: 'P2P offer not found or inactive.' });
    if (offer.merchantId === actor.id) {
      return res.status(400).json({ error: 'Self-trading on your own P2P offer is prohibited.' });
    }
    if (parsed.data.cryptoAmount > offer.availableCrypto) {
      return res.status(409).json({ error: 'Requested amount exceeds available merchant liquidity.' });
    }

    const fiatEtb = Number((parsed.data.cryptoAmount * offer.priceEtbPerUnit).toFixed(2));
    if (fiatEtb < offer.minEtb || fiatEtb > offer.maxEtb) {
      return res.status(400).json({
        error: `Order total (${fiatEtb.toLocaleString()} ETB) must fall between ${offer.minEtb.toLocaleString()} and ${offer.maxEtb.toLocaleString()} ETB.`,
      });
    }

    // If merchant is SELL_CRYPTO, merchant is the crypto seller & actor is crypto buyer.
    // If merchant is BUY_CRYPTO, actor is crypto seller & merchant is crypto buyer.
    const sellerId = offer.side === 'SELL_CRYPTO' ? offer.merchantId : actor.id;
    const sellerName = offer.side === 'SELL_CRYPTO' ? offer.merchantName : actor.fullName;
    const buyerId = offer.side === 'SELL_CRYPTO' ? actor.id : offer.merchantId;
    const buyerName = offer.side === 'SELL_CRYPTO' ? actor.fullName : offer.merchantName;

    const feeAmount = Number((parsed.data.cryptoAmount * 0.015).toFixed(8));
    const title = `P2P ${offer.cryptoAsset} ↔ ${fiatEtb.toLocaleString()} ETB (${offer.chain})`;
    const terms: Record<string, string> = {
      offerId: offer.id,
      asset: `${parsed.data.cryptoAmount} ${offer.cryptoAsset} on ${offer.chain}`,
      rateEtb: `${offer.priceEtbPerUnit} ETB / ${offer.cryptoAsset}`,
      fiatTotalEtb: `${fiatEtb} ETB`,
      paymentRail: parsed.data.paymentRail,
      protection: 'Non-custodial vault lock required before ETB transfer; asymmetric timeout protection.',
    };

    const termsHash = computeCanonicalTermsHash({
      title,
      nicheCategory: 'P2P_CRYPTO_EXCHANGE',
      terms,
      currency: offer.cryptoAsset,
      amount: parsed.data.cryptoAmount,
      buyerId,
      sellerId,
    });

    const now = new Date().toISOString();
    const escrowId = 'ESC-P2P-' + crypto.randomInt(1000, 9999);
    const txHash = generateDemoTxHash();
    const etbPaymentMemo = buildEtbPaymentMemo(escrowId);

    const sellerUser = findUserById(sellerId);
    const order: EscrowOrderRecord = {
      id: escrowId,
      onchainEscrowId: allocateOnchainId(),
      buyerId,
      buyerName,
      sellerId,
      sellerName,
      sellerReceivingRails: sellerUser?.receivingRails,
      nicheCategory: 'P2P_CRYPTO_EXCHANGE',
      title,
      terms,
      termsHash,
      currency: offer.cryptoAsset,
      amount: parsed.data.cryptoAmount,
      feeAmount,
      fiatEquivalentEtb: fiatEtb,
      paymentRail: parsed.data.paymentRail,
      etbPaymentMemo,
      onchainTxHash: txHash,
      status: offer.side === 'SELL_CRYPTO' ? 'FUNDED' : 'CREATED',
      fundingDeadline: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      createdAt: now,
      updatedAt: now,
      auditLogs: [
        {
          id: crypto.randomUUID(),
          escrowId,
          actorId: actor.id,
          actorName: actor.fullName,
          action: offer.side === 'SELL_CRYPTO' ? 'P2P_OFFER_LOCKED_IN_VAULT' : 'P2P_SELL_ORDER_CREATED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: { offerId: offer.id, fiatEtb, txHash, termsHash },
          createdAt: now,
        },
      ],
    };

    await adjustP2POfferLiquidity(offer.id, -parsed.data.cryptoAmount);
    await saveEscrow(order);

    return res.status(201).json({ escrow: order });
  }
);

apiRouter.get('/escrows', requireAuth, (req: AuthedRequest, res) => {
  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const escrows = listEscrowsForUser(user.id, user.role === 'ARBITRATOR');
  return res.json({ escrows, claimableBalances: getClaimableBalances(user.id) });
});

apiRouter.get('/arbitration/cases', requireAuth, (req: AuthedRequest, res) => {
  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.role === 'ARBITRATOR') {
    return res.json({ cases: listDisputedEscrows() });
  }
  const ownDisputes = listEscrowsForUser(user.id).filter((e) => e.status === 'DISPUTED');
  return res.json({ cases: ownDisputes });
});

const CreateEscrowSchema = z.object({
  counterpartyId: z.string().min(3),
  role: z.enum(['BUYER', 'SELLER']),
  nicheCategory: z.enum(NICHE_CATEGORIES),
  title: z.string().min(4).max(120),
  terms: z.record(z.string(), z.string().max(500)),
  currency: z.enum(CURRENCIES),
  amount: z.number().positive().max(100_000_000),
  paymentRail: z.enum(PAYMENT_RAILS).default('TELEBIRR'),
  expiresInHours: z.number().int().min(1).max(2160).default(72),
  fundImmediately: z.boolean().default(false),
});

apiRouter.post(
  '/escrows',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = CreateEscrowSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid escrow parameters', details: parsed.error.flatten() });
    }

    const actor = findUserById(req.user!.userId);
    const counterparty = findUserById(parsed.data.counterpartyId);
    if (!actor || !counterparty) {
      return res.status(404).json({ error: 'Counterparty account not found.' });
    }
    if (actor.id === counterparty.id) {
      return res.status(400).json({ error: 'Self-escrow is prohibited.' });
    }
    if (parsed.data.nicheCategory === 'P2P_CRYPTO_EXCHANGE' && actor.kycTier < 1) {
      return res.status(403).json({ error: 'KYC Tier 1 verification required for P2P crypto escrow.' });
    }

    const buyer = parsed.data.role === 'BUYER' ? actor : counterparty;
    const seller = parsed.data.role === 'SELLER' ? actor : counterparty;

    const feeAmount = Number((parsed.data.amount * 0.015).toFixed(8));
    const termsHash = computeCanonicalTermsHash({
      title: parsed.data.title.trim(),
      nicheCategory: parsed.data.nicheCategory,
      terms: parsed.data.terms,
      currency: parsed.data.currency,
      amount: parsed.data.amount,
      buyerId: buyer.id,
      sellerId: seller.id,
    });

    const now = new Date().toISOString();
    const escrowId = 'ESC-' + new Date().getFullYear() + '-' + crypto.randomInt(1000, 9999);
    const canImmediatelyFund =
      parsed.data.fundImmediately &&
      ((parsed.data.nicheCategory !== 'P2P_CRYPTO_EXCHANGE' && actor.id === buyer.id) ||
        (parsed.data.nicheCategory === 'P2P_CRYPTO_EXCHANGE' && actor.id === seller.id));

    const order: EscrowOrderRecord = {
      id: escrowId,
      onchainEscrowId: allocateOnchainId(),
      buyerId: buyer.id,
      buyerName: buyer.fullName,
      sellerId: seller.id,
      sellerName: seller.fullName,
      sellerReceivingRails: seller.receivingRails,
      nicheCategory: parsed.data.nicheCategory,
      title: parsed.data.title.trim(),
      terms: parsed.data.terms,
      termsHash,
      currency: parsed.data.currency,
      amount: parsed.data.amount,
      feeAmount,
      paymentRail: parsed.data.currency === 'ETB' ? parsed.data.paymentRail : 'ONCHAIN_VAULT',
      etbPaymentMemo: parsed.data.currency === 'ETB' ? buildEtbPaymentMemo(escrowId) : undefined,
      onchainTxHash: parsed.data.currency !== 'ETB' && canImmediatelyFund ? generateDemoTxHash() : undefined,
      status: canImmediatelyFund ? 'FUNDED' : 'CREATED',
      fundingDeadline: new Date(Date.now() + parsed.data.expiresInHours * 3600 * 1000).toISOString(),
      createdAt: now,
      updatedAt: now,
      auditLogs: [
        {
          id: crypto.randomUUID(),
          escrowId,
          actorId: actor.id,
          actorName: actor.fullName,
          action: canImmediatelyFund ? 'ESCROW_CREATED_AND_FUNDED' : 'ESCROW_CREATED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: {
            nicheCategory: parsed.data.nicheCategory,
            currency: parsed.data.currency,
            amount: parsed.data.amount,
            termsHash,
          },
          createdAt: now,
        },
      ],
    };

    await saveEscrow(order);
    return res.status(201).json({ escrow: order });
  }
);

const TransitionSchema = z.object({
  action: z.enum(['MARK_FUNDED', 'SUBMIT_PROOF', 'RELEASE', 'CANCEL_OR_TIMEOUT', 'DISPUTE']),
  proofReference: z.string().max(240).optional(),
  proofNotes: z.string().max(600).optional(),
  disputeReason: z.string().min(8).max(500).optional(),
  evidenceNote: z.string().max(500).optional(),
  securityPin: z.string().regex(/^\d{6}$/).optional(),
});

apiRouter.post(
  '/escrows/:id/transition',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = TransitionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid state transition request', details: parsed.error.flatten() });
    }

    const escrowId = req.params.id;
    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found' });

    try {
      const updated = await withEscrowLock(escrowId, async () => {
        const current = findEscrowById(escrowId);
        if (!current) throw new Error('NOT_FOUND');
        if (current.buyerId !== actor.id && current.sellerId !== actor.id) {
          throw new Error('FORBIDDEN');
        }

        const isP2P = current.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
        const now = new Date().toISOString();
        const { action, proofReference, proofNotes, disputeReason, evidenceNote, securityPin } = parsed.data;

        if (action === 'MARK_FUNDED') {
          if (current.status !== 'CREATED') throw new Error('INVALID_STATE');
          const requiredFunder = isP2P ? current.sellerId : current.buyerId;
          if (actor.id !== requiredFunder) {
            throw new Error(isP2P ? 'ONLY_SELLER_FUNDS_P2P' : 'ONLY_BUYER_FUNDS_UNIVERSAL');
          }
          current.status = 'FUNDED';
          current.onchainTxHash = current.onchainTxHash || generateDemoTxHash();
        } else if (action === 'SUBMIT_PROOF') {
          if (current.status !== 'FUNDED') throw new Error('INVALID_STATE');
          const requiredProver = isP2P ? current.buyerId : current.sellerId;
          if (actor.id !== requiredProver) {
            throw new Error(isP2P ? 'ONLY_BUYER_MARKS_FIAT_PAID' : 'ONLY_SELLER_SUBMITS_WORK_PROOF');
          }
          if (!proofReference || proofReference.trim().length < 3) {
            throw new Error('PROOF_REF_REQUIRED');
          }
          const parsedSms = extractReferenceFromEthiopianSms(proofReference);
          const cleanRef = parsedSms.reference || proofReference.trim();
          current.status = 'PROOF_SUBMITTED';
          current.proofReference = cleanRef;
          current.receiptVerificationUrl = isP2P
            ? buildReceiptVerificationUrl(
                current.paymentRail,
                cleanRef,
                current.sellerReceivingRails?.cbeAccount
              )
            : undefined;
          current.proofNotes = proofNotes?.trim();
          current.inspectionDeadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        } else if (action === 'RELEASE') {
          if (current.status !== 'FUNDED' && current.status !== 'PROOF_SUBMITTED') {
            throw new Error('INVALID_STATE');
          }
          const requiredReleaser = isP2P ? current.sellerId : current.buyerId;
          if (actor.id !== requiredReleaser) {
            throw new Error(isP2P ? 'ONLY_SELLER_RELEASES_CRYPTO' : 'ONLY_BUYER_RELEASES_UNIVERSAL');
          }
          if (actor.totpEnabled && actor.totpPinHash) {
            const [salt, expected] = actor.totpPinHash.split(':');
            if (!securityPin || !verifyPassword(securityPin, salt, expected)) {
              throw new Error('PIN_REQUIRED');
            }
          }

          const recipientId = isP2P ? current.buyerId : current.sellerId;
          current.status = 'COMPLETED';
          await creditClaimableBalance(recipientId, current.currency, current.amount);
        } else if (action === 'CANCEL_OR_TIMEOUT') {
          if (current.status === 'FUNDED') {
            const funderId = isP2P ? current.sellerId : current.buyerId;
            const counterpartyId = isP2P ? current.buyerId : current.sellerId;
            const deadlinePassed = Date.now() > new Date(current.fundingDeadline).getTime();

            if (actor.id !== counterpartyId && !(actor.id === funderId && deadlinePassed)) {
              throw new Error('TIMEOUT_NOT_REACHED');
            }
            current.status = 'REFUNDED';
            await creditClaimableBalance(funderId, current.currency, current.amount + current.feeAmount);
          } else if (current.status === 'PROOF_SUBMITTED') {
            if (isP2P) {
              // Asymmetric P2P safety rule: never auto-release crypto on timeout
              throw new Error('P2P_REQUIRES_ARBITRATION');
            }
            const inspectionPassed =
              current.inspectionDeadline && Date.now() > new Date(current.inspectionDeadline).getTime();
            if (actor.id !== current.sellerId || !inspectionPassed) {
              throw new Error('TIMEOUT_NOT_REACHED');
            }
            current.status = 'COMPLETED';
            await creditClaimableBalance(current.sellerId, current.currency, current.amount);
          } else {
            throw new Error('INVALID_STATE');
          }
        } else if (action === 'DISPUTE') {
          if (current.status !== 'FUNDED' && current.status !== 'PROOF_SUBMITTED') {
            throw new Error('INVALID_STATE');
          }
          if (!disputeReason) throw new Error('MISSING_REASON');
          current.status = 'DISPUTED';
          current.dispute = {
            id: 'dsp-' + crypto.randomUUID().slice(0, 8),
            escrowId: current.id,
            openedById: actor.id,
            openedByName: actor.fullName,
            reason: disputeReason.trim(),
            evidenceNote: evidenceNote?.trim() || 'Submitted via Ethio-Escrow Vault.',
            createdAt: now,
          };
        }

        current.updatedAt = now;
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: actor.id,
          actorName: actor.fullName,
          action: `ESCROW_${action}`,
          ipAddress: req.ip || '127.0.0.1',
          metadata: {
            newStatus: current.status,
            proofReference: current.proofReference,
          },
          createdAt: now,
        });

        await saveEscrow(current);
        return current;
      });

      return res.json({ escrow: updated, claimableBalances: getClaimableBalances(actor.id) });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      const errorMap: Record<string, [number, string]> = {
        NOT_FOUND: [404, 'Escrow not found.'],
        FORBIDDEN: [403, 'You are not a party to this escrow.'],
        INVALID_STATE: [409, 'Action is not permitted in the current escrow state.'],
        ONLY_SELLER_FUNDS_P2P: [403, 'In P2P Crypto, only the crypto seller locks funds in escrow.'],
        ONLY_BUYER_FUNDS_UNIVERSAL: [403, 'In Universal Escrow, the buyer funds the contract.'],
        ONLY_BUYER_MARKS_FIAT_PAID: [403, 'Only the ETB buyer can submit fiat payment proof.'],
        ONLY_SELLER_SUBMITS_WORK_PROOF: [403, 'Only the seller/provider can submit delivery proof.'],
        PROOF_REF_REQUIRED: [400, 'Provide a payment reference or delivery link/notes.'],
        ONLY_SELLER_RELEASES_CRYPTO: [403, 'Only the crypto seller can confirm ETB receipt and release crypto.'],
        ONLY_BUYER_RELEASES_UNIVERSAL: [403, 'Only the buyer can authorize release of universal escrow funds.'],
        PIN_REQUIRED: [403, 'Valid 6-digit security PIN required to release funds.'],
        TIMEOUT_NOT_REACHED: [409, 'Deadline has not expired yet for timeout reclaim.'],
        P2P_REQUIRES_ARBITRATION: [409, 'P2P crypto never auto-releases on timeout. Raise a dispute for arbitration.'],
        MISSING_REASON: [400, 'A dispute reason (min 8 chars) is required.'],
      };
      const [status, message] = errorMap[code] || [500, 'Unexpected state transition error.'];
      return res.status(status).json({ error: message });
    }
  }
);

const ResolveDisputeSchema = z.object({
  buyerBps: z.number().int().min(0).max(10000),
  resolutionSummary: z.string().min(8).max(500),
});

apiRouter.post(
  '/escrows/:id/resolve',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = ResolveDisputeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid arbitration split parameters.' });
    }

    const arbitrator = findUserById(req.user!.userId);
    if (!arbitrator || arbitrator.role !== 'ARBITRATOR') {
      return res.status(403).json({ error: 'ARBITRATOR_ROLE required to resolve disputed escrows.' });
    }

    try {
      const resolved = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        if (current.status !== 'DISPUTED') throw new Error('INVALID_STATE');

        const buyerShare = Number(((current.amount * parsed.data.buyerBps) / 10000).toFixed(8));
        const sellerShare = Number((current.amount - buyerShare).toFixed(8));

        if (buyerShare > 0) {
          await creditClaimableBalance(current.buyerId, current.currency, buyerShare);
        }
        if (sellerShare > 0) {
          await creditClaimableBalance(current.sellerId, current.currency, sellerShare);
        }

        const now = new Date().toISOString();
        current.status = parsed.data.buyerBps === 10000 ? 'REFUNDED' : 'COMPLETED';
        current.updatedAt = now;
        if (current.dispute) {
          current.dispute.buyerBps = parsed.data.buyerBps;
          current.dispute.resolution = parsed.data.resolutionSummary.trim();
          current.dispute.resolvedById = arbitrator.id;
          current.dispute.resolvedAt = now;
        }
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: arbitrator.id,
          actorName: arbitrator.fullName,
          action: 'ARBITRATION_RESOLVED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: {
            buyerBps: parsed.data.buyerBps,
            buyerShare,
            sellerShare,
            resolutionSummary: parsed.data.resolutionSummary.trim(),
          },
          createdAt: now,
        });

        await saveEscrow(current);
        return current;
      });

      return res.json({ escrow: resolved });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Disputed escrow not found.' });
      if (code === 'INVALID_STATE') return res.status(409).json({ error: 'Escrow is not in DISPUTED state.' });
      return res.status(500).json({ error: 'Arbitration execution failed.' });
    }
  }
);

const WithdrawSchema = z.object({
  currency: z.enum(CURRENCIES),
  destination: z.string().min(4).max(160),
});

apiRouter.post(
  '/balances/withdraw',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = WithdrawSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide currency and valid withdrawal destination.' });
    }

    try {
      const withdrawal = await withdrawClaimableBalance(
        req.user!.userId,
        parsed.data.currency,
        parsed.data.destination.trim()
      );
      return res.json({
        withdrawal,
        claimableBalances: getClaimableBalances(req.user!.userId),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'NO_BALANCE') {
        return res.status(400).json({ error: 'No claimable balance available in that currency.' });
      }
      return res.status(500).json({ error: 'Withdrawal failed.' });
    }
  }
);

apiRouter.post('/webhooks/fiat-callback', (req, res) => {
  const sig = req.headers['x-ethio-signature'];
  if (typeof sig !== 'string' || !sig) {
    return res.status(401).json({ error: 'Missing X-Ethio-Signature header.' });
  }
  const rawBody = JSON.stringify(req.body || {});
  if (!verifyWebhookHmac(rawBody, sig)) {
    return res.status(401).json({ error: 'Invalid webhook HMAC signature.' });
  }
  return res.json({ verified: true });
});

const MessageSchema = z.object({
  body: z.string().min(1).max(600),
});

apiRouter.post(
  '/escrows/:id/messages',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const parsed = MessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Message must be 1 to 600 characters.' });
    }
    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found' });

    try {
      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        const isParty = current.buyerId === actor.id || current.sellerId === actor.id;
        const isArbOnDispute = actor.role === 'ARBITRATOR' && current.status === 'DISPUTED';
        if (!isParty && !isArbOnDispute) throw new Error('FORBIDDEN');

        const msg = {
          id: 'msg-' + crypto.randomUUID().slice(0, 8),
          escrowId: current.id,
          senderId: actor.id,
          senderName: actor.fullName,
          senderRole: actor.role,
          body: parsed.data.body.trim(),
          createdAt: new Date().toISOString(),
        };
        current.messages = [...(current.messages || []), msg];
        current.updatedAt = msg.createdAt;
        await saveEscrow(current);
        return current;
      });
      return res.status(201).json({ escrow: updated });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Escrow not found.' });
      if (code === 'FORBIDDEN') return res.status(403).json({ error: 'Not authorized to message in this escrow.' });
      return res.status(500).json({ error: 'Unable to send message.' });
    }
  }
);

const EvidenceSchema = z.object({
  reference: z.string().min(3).max(160),
  statement: z.string().min(8).max(600),
});

apiRouter.post(
  '/escrows/:id/evidence',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = EvidenceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide a valid evidence reference and statement (min 8 chars).' });
    }
    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found' });

    try {
      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        if (current.buyerId !== actor.id && current.sellerId !== actor.id) throw new Error('FORBIDDEN');
        if (current.status !== 'DISPUTED' || !current.dispute) throw new Error('INVALID_STATE');

        const now = new Date().toISOString();
        const item = {
          id: 'evd-' + crypto.randomUUID().slice(0, 8),
          submittedById: actor.id,
          submittedByName: actor.fullName,
          reference: parsed.data.reference.trim(),
          statement: parsed.data.statement.trim(),
          createdAt: now,
        };
        current.dispute.evidenceItems = [...(current.dispute.evidenceItems || []), item];
        current.updatedAt = now;
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: actor.id,
          actorName: actor.fullName,
          action: 'DISPUTE_EVIDENCE_SUBMITTED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: { reference: item.reference },
          createdAt: now,
        });
        await saveEscrow(current);
        return current;
      });
      return res.status(201).json({ escrow: updated });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Escrow not found.' });
      if (code === 'FORBIDDEN') return res.status(403).json({ error: 'Only parties can submit evidence.' });
      if (code === 'INVALID_STATE') return res.status(409).json({ error: 'Evidence can only be added while DISPUTED.' });
      return res.status(500).json({ error: 'Failed to attach dispute evidence.' });
    }
  }
);

const RateSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().max(240).optional(),
});

apiRouter.post(
  '/escrows/:id/rate',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const parsed = RateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found' });

    try {
      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        if (current.buyerId !== actor.id && current.sellerId !== actor.id) throw new Error('FORBIDDEN');
        if (current.status !== 'COMPLETED') throw new Error('INVALID_STATE');
        if ((current.ratings || []).some((r) => r.fromUserId === actor.id)) {
          throw new Error('ALREADY_RATED');
        }

        const targetUserId = actor.id === current.buyerId ? current.sellerId : current.buyerId;
        const now = new Date().toISOString();
        current.ratings = [
          ...(current.ratings || []),
          {
            fromUserId: actor.id,
            toUserId: targetUserId,
            score: parsed.data.score,
            comment: parsed.data.comment?.trim(),
            createdAt: now,
          },
        ];
        current.updatedAt = now;
        await applyUserRating(targetUserId, parsed.data.score);
        await saveEscrow(current);
        return current;
      });
      return res.status(201).json({ escrow: updated });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Escrow not found.' });
      if (code === 'FORBIDDEN') return res.status(403).json({ error: 'Not a party to this escrow.' });
      if (code === 'INVALID_STATE') return res.status(409).json({ error: 'Ratings are enabled only after COMPLETED.' });
      if (code === 'ALREADY_RATED') return res.status(409).json({ error: 'You have already rated this trade.' });
      return res.status(500).json({ error: 'Unable to submit rating.' });
    }
  }
);

// ---------------- Direct Ethiopian Receipt & SMS Auto-Verifier + EVM Verification ----------------

apiRouter.get('/payments/config', (_req, res) => {
  res.json(getPublicPaymentCapabilities());
});

const VerifyWalletSchema = z.object({
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  message: z.string().min(20).max(500),
  signature: z.string().regex(/^0x[a-fA-F0-9]+$/),
});

apiRouter.post(
  '/auth/verify-wallet',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const parsed = VerifyWalletSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid wallet signature payload.' });
    }
    const user = findUserById(req.user!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const checksummed = getAddress(parsed.data.walletAddress);
    if (!parsed.data.message.includes(user.id) || !parsed.data.message.toLowerCase().includes(checksummed.toLowerCase())) {
      return res.status(400).json({ error: 'Wallet challenge message does not match your account.' });
    }

    try {
      const valid = await verifyMessage({
        address: checksummed,
        message: parsed.data.message,
        signature: parsed.data.signature as `0x${string}`,
      });
      if (!valid) {
        return res.status(401).json({ error: 'Wallet cryptographic signature check failed.' });
      }
      user.walletAddress = checksummed;
      user.walletVerified = true;
      await updateUser(user);
      return res.json({ user: sanitizeUser(user) });
    } catch {
      return res.status(400).json({ error: 'Malformed wallet signature.' });
    }
  }
);

const SubmitSmsReceiptSchema = z.object({
  smsOrReference: z.string().min(6).max(1200),
  notes: z.string().max(400).optional(),
});

apiRouter.post(
  '/escrows/:id/submit-sms-receipt',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = SubmitSmsReceiptSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Paste your Telebirr/CBE SMS confirmation or transaction reference (min 6 chars).' });
    }

    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found.' });

    const extracted = extractReferenceFromEthiopianSms(parsed.data.smsOrReference);
    if (!extracted.reference) {
      return res.status(400).json({
        error: 'Could not extract a valid Telebirr or CBE transaction ID. Paste the full bank SMS or FT/TX reference code.',
      });
    }

    try {
      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        if (current.buyerId !== actor.id) throw new Error('ONLY_BUYER');

        if (isProofReferenceUsedElsewhere(extracted.reference!, current.id)) {
          throw new Error('DUPLICATE_REFERENCE');
        }

        const isP2P = current.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
        const expectedEtb = isP2P
          ? Number((current.fiatEquivalentEtb || 0).toFixed(2))
          : Number((current.amount + current.feeAmount).toFixed(2));

        if (extracted.amountEtb !== null && extracted.amountEtb + 0.01 < expectedEtb) {
          throw new Error('AMOUNT_TOO_LOW');
        }

        const railUsed = extracted.detectedRail || current.paymentRail;
        const verificationUrl = buildReceiptVerificationUrl(
          railUsed,
          extracted.reference!,
          current.sellerReceivingRails?.cbeAccount
        );
        const now = new Date().toISOString();

        if (isP2P) {
          if (current.status !== 'FUNDED') throw new Error('INVALID_STATE');
          current.status = 'PROOF_SUBMITTED';
          current.proofReference = extracted.reference!;
          current.receiptVerificationUrl = verificationUrl;
          current.proofNotes =
            parsed.data.notes?.trim() ||
            `Direct ${railUsed} receipt attached (${extracted.amountEtb ? `${extracted.amountEtb.toLocaleString()} ETB` : 'reference verified'}).`;
          current.inspectionDeadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        } else {
          if (current.currency !== 'ETB' || current.status !== 'CREATED') {
            throw new Error('INVALID_STATE');
          }
          current.status = 'FUNDED';
          current.proofReference = extracted.reference!;
          current.receiptVerificationUrl = verificationUrl;
          current.proofNotes = parsed.data.notes?.trim() || `Direct ${railUsed} transfer reference attached.`;
        }

        current.updatedAt = now;
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: actor.id,
          actorName: actor.fullName,
          action: 'ETB_RECEIPT_SUBMITTED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: {
            reference: extracted.reference,
            detectedAmountEtb: extracted.amountEtb,
            verificationUrl,
          },
          createdAt: now,
        });
        await saveEscrow(current);
        return current;
      });

      return res.json({ escrow: updated });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Escrow not found.' });
      if (code === 'ONLY_BUYER') return res.status(403).json({ error: 'Only the ETB payer can submit bank receipts.' });
      if (code === 'DUPLICATE_REFERENCE') {
        return res.status(409).json({ error: 'This Telebirr/CBE transaction reference has already been claimed on another escrow.' });
      }
      if (code === 'AMOUNT_TOO_LOW') {
        return res.status(400).json({ error: 'Detected SMS ETB amount is less than the required escrow total.' });
      }
      if (code === 'INVALID_STATE') {
        return res.status(409).json({ error: 'Escrow is not in the expected state for ETB receipt submission.' });
      }
      return res.status(500).json({ error: 'Unable to attach ETB receipt.' });
    }
  }
);

const EtbSmsWebhookSchema = z
  .object({
    smsText: z.string().max(1200).optional(),
    text: z.string().max(1200).optional(),
    message: z.string().max(1200).optional(),
    msg: z.string().max(1200).optional(),
    content: z.string().max(1200).optional(),
    body: z.string().max(1200).optional(),
    sender: z.string().max(80).optional(),
    from: z.string().max(80).optional(),
    escrowId: z.string().max(60).optional(),
  })
  .refine(
    (d) =>
      [d.smsText, d.text, d.message, d.msg, d.content, d.body].some(
        (v) => typeof v === 'string' && v.trim().length >= 8
      ),
    { message: 'Provide smsText (or text/message/msg/content/body) with at least 8 characters.' }
  );

async function processIncomingEtbSms(input: {
  smsText: string;
  sender?: string;
  escrowId?: string;
  source: 'ANDROID_WEBHOOK' | 'SIMULATOR';
  ipAddress: string;
}): Promise<
  | { ok: true; escrow: EscrowOrderRecord; reference: string; amountEtb: number }
  | { ok: false; statusCode: number; error: string }
> {
  const escrow = input.escrowId
    ? findEscrowById(input.escrowId)
    : findEscrowByMemoOrId(input.smsText);

  const extracted = extractReferenceFromEthiopianSms(input.smsText);
  const now = new Date().toISOString();

  if (!escrow) {
    await recordSmsBridgeEvent({
      id: crypto.randomUUID(),
      escrowId: input.escrowId || 'UNMATCHED',
      sender: input.sender,
      detectedRail: extracted.detectedRail || undefined,
      reference: extracted.reference || undefined,
      amountEtb: extracted.amountEtb,
      status: 'REJECTED',
      reason: 'No matching active escrow found by memo code (EE-XXXX-XXXX) or escrow ID.',
      source: input.source,
      createdAt: now,
    });
    return {
      ok: false,
      statusCode: 404,
      error: 'No matching escrow found by ID or ETB payment memo.',
    };
  }

  if (!extracted.reference) {
    await recordSmsBridgeEvent({
      id: crypto.randomUUID(),
      escrowId: escrow.id,
      etbPaymentMemo: escrow.etbPaymentMemo,
      sender: input.sender,
      amountEtb: extracted.amountEtb,
      status: 'REJECTED',
      reason: 'Could not extract Telebirr/CBE transaction reference from SMS.',
      source: input.source,
      createdAt: now,
    });
    return {
      ok: false,
      statusCode: 400,
      error: 'Could not extract Telebirr/CBE transaction reference from SMS.',
    };
  }

  if (isProofReferenceUsedElsewhere(extracted.reference, escrow.id)) {
    await recordSmsBridgeEvent({
      id: crypto.randomUUID(),
      escrowId: escrow.id,
      etbPaymentMemo: escrow.etbPaymentMemo,
      sender: input.sender,
      detectedRail: extracted.detectedRail || escrow.paymentRail,
      reference: extracted.reference,
      amountEtb: extracted.amountEtb,
      status: 'REJECTED',
      reason: 'Duplicate Telebirr/CBE transaction reference already claimed on another escrow.',
      source: input.source,
      createdAt: now,
    });
    return {
      ok: false,
      statusCode: 409,
      error: 'This Telebirr/CBE transaction reference was already used on another escrow.',
    };
  }

  const isP2P = escrow.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
  const expectedEtb = isP2P
    ? Number((escrow.fiatEquivalentEtb || 0).toFixed(2))
    : Number((escrow.amount + escrow.feeAmount).toFixed(2));

  if (extracted.amountEtb === null || extracted.amountEtb + 0.01 < expectedEtb) {
    await recordSmsBridgeEvent({
      id: crypto.randomUUID(),
      escrowId: escrow.id,
      etbPaymentMemo: escrow.etbPaymentMemo,
      sender: input.sender,
      detectedRail: extracted.detectedRail || escrow.paymentRail,
      reference: extracted.reference,
      amountEtb: extracted.amountEtb,
      status: 'REJECTED',
      reason: `Detected ETB (${extracted.amountEtb ?? 'missing'}) is below expected total (${expectedEtb} ETB).`,
      source: input.source,
      createdAt: now,
    });
    return {
      ok: false,
      statusCode: 409,
      error: 'SMS ETB amount missing or below expected escrow total.',
    };
  }

  try {
    const updated = await withEscrowLock(escrow.id, async () => {
      const current = findEscrowById(escrow.id);
      if (!current) throw new Error('NOT_FOUND');

      const railUsed = extracted.detectedRail || current.paymentRail;
      const verificationUrl = buildReceiptVerificationUrl(
        railUsed,
        extracted.reference!,
        current.sellerReceivingRails?.cbeAccount
      );

      // Idempotent repeat delivery of same verified TX
      if (
        current.smsVerified &&
        current.proofReference?.toUpperCase() === extracted.reference!.toUpperCase()
      ) {
        return current;
      }

      if (isP2P) {
        if (current.status !== 'FUNDED') throw new Error('INVALID_STATE');
        current.status = 'PROOF_SUBMITTED';
        current.inspectionDeadline = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      } else {
        if (current.currency !== 'ETB' || current.status !== 'CREATED') {
          throw new Error('INVALID_STATE');
        }
        current.status = 'FUNDED';
      }

      current.smsVerified = true;
      current.proofReference = extracted.reference!;
      current.receiptVerificationUrl = verificationUrl;
      current.proofNotes = `Auto-verified via ${input.source === 'SIMULATOR' ? 'SMS Bridge Simulator' : 'Android SMS Bridge'}${input.sender ? ` [${input.sender}]` : ''} (${extracted.amountEtb!.toLocaleString()} ETB)`;
      current.updatedAt = now;
      current.auditLogs.unshift({
        id: crypto.randomUUID(),
        escrowId: current.id,
        actorId: current.sellerId,
        actorName:
          input.source === 'SIMULATOR' ? 'Solo SMS Bridge (Simulator)' : 'Android ETB SMS Bridge',
        action: 'ETB_SMS_AUTO_VERIFIED',
        ipAddress: input.ipAddress,
        metadata: {
          reference: extracted.reference,
          amountEtb: extracted.amountEtb,
          sender: input.sender,
          memo: current.etbPaymentMemo,
          verificationUrl,
        },
        createdAt: now,
      });

      await saveEscrow(current);
      await recordSmsBridgeEvent({
        id: crypto.randomUUID(),
        escrowId: current.id,
        etbPaymentMemo: current.etbPaymentMemo,
        sender: input.sender,
        detectedRail: railUsed,
        reference: extracted.reference!,
        amountEtb: extracted.amountEtb!,
        verificationUrl,
        status: 'VERIFIED',
        reason: `Auto-verified ${extracted.amountEtb!.toLocaleString()} ETB via ${railUsed}`,
        source: input.source,
        createdAt: now,
      });
      return current;
    });

    return {
      ok: true,
      escrow: updated,
      reference: extracted.reference!,
      amountEtb: extracted.amountEtb!,
    };
  } catch (err) {
    const code = err instanceof Error ? err.message : 'UNKNOWN';
    if (code === 'INVALID_STATE') {
      return {
        ok: false,
        statusCode: 409,
        error: 'Escrow is no longer awaiting ETB payment confirmation.',
      };
    }
    return {
      ok: false,
      statusCode: 500,
      error: 'Failed to process ETB SMS verification.',
    };
  }
}

/**
 * Zero-license Solo Operator Webhook:
 * Receives forwarded Telebirr/CBE SMS alerts from Android SMS-Forwarder apps
 * authenticated with either:
 *   1. X-Ethio-Signature (HMAC-SHA256 hex digest of raw body)
 *   2. X-Ethio-Secret / Authorization: Bearer (constant-time match against ETHIO_ESCROW_WEBHOOK_SECRET)
 */
apiRouter.post('/webhooks/etb-sms', financialRateLimiter, async (req: Request, res: Response) => {
  const sig =
    typeof req.headers['x-ethio-signature'] === 'string' ? req.headers['x-ethio-signature'] : '';
  const sharedHeader =
    typeof req.headers['x-ethio-secret'] === 'string'
      ? req.headers['x-ethio-secret']
      : typeof req.headers['x-ethio-webhook-secret'] === 'string'
      ? req.headers['x-ethio-webhook-secret']
      : typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : '';

  const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body || {});
  const hmacOk = Boolean(sig && verifyWebhookHmac(rawBody, sig));
  const secretOk = Boolean(sharedHeader && verifyWebhookSharedSecret(sharedHeader));

  if (!hmacOk && !secretOk) {
    return res.status(401).json({
      error: 'Unauthorized webhook. Provide a valid X-Ethio-Signature HMAC or X-Ethio-Secret header.',
    });
  }

  const parsed = EtbSmsWebhookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Provide smsText (or text/message/msg/content) in webhook payload.' });
  }

  const smsText = (
    parsed.data.smsText ||
    parsed.data.text ||
    parsed.data.message ||
    parsed.data.msg ||
    parsed.data.content ||
    parsed.data.body ||
    ''
  ).trim();
  const sender = (parsed.data.sender || parsed.data.from || '').trim() || undefined;

  const result = await processIncomingEtbSms({
    smsText,
    sender,
    escrowId: parsed.data.escrowId,
    source: 'ANDROID_WEBHOOK',
    ipAddress: req.ip || '127.0.0.1',
  });

  if (!result.ok) {
    return res.status(result.statusCode).json({ error: result.error });
  }

  return res.json({
    verified: true,
    escrowId: result.escrow.id,
    etbPaymentMemo: result.escrow.etbPaymentMemo,
    reference: result.reference,
    amountEtb: result.amountEtb,
    status: result.escrow.status,
    receiptVerificationUrl: result.escrow.receiptVerificationUrl,
  });
});

apiRouter.get('/webhooks/etb-sms/events', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const events = listSmsBridgeEventsForUser(
    user.id,
    user.role === 'ARBITRATOR' || user.role === 'MERCHANT'
  );
  return res.json({ events });
});

apiRouter.post(
  '/webhooks/etb-sms/test',
  requireAuth,
  financialRateLimiter,
  async (req: AuthedRequest, res: Response) => {
    const user = findUserById(req.user!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const parsed = EtbSmsWebhookSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide smsText (min 8 chars) to test the SMS bridge.' });
    }

    const smsText = (
      parsed.data.smsText ||
      parsed.data.text ||
      parsed.data.message ||
      parsed.data.msg ||
      parsed.data.content ||
      parsed.data.body ||
      ''
    ).trim();
    const sender = (parsed.data.sender || parsed.data.from || 'Telebirr (127)').trim();

    const targetEscrow = parsed.data.escrowId
      ? findEscrowById(parsed.data.escrowId)
      : findEscrowByMemoOrId(smsText);

    if (!targetEscrow) {
      return res.status(404).json({
        error: 'No active escrow matched that memo code (EE-XXXX-XXXX) or escrow ID.',
      });
    }

    if (targetEscrow.sellerId !== user.id && user.role !== 'ARBITRATOR') {
      return res.status(403).json({
        error: 'Only the receiving seller (or arbitrator) can simulate incoming SMS verification on this escrow.',
      });
    }

    const result = await processIncomingEtbSms({
      smsText,
      sender,
      escrowId: targetEscrow.id,
      source: 'SIMULATOR',
      ipAddress: req.ip || '127.0.0.1',
    });

    if (!result.ok) {
      return res.status(result.statusCode).json({ error: result.error });
    }

    return res.json({
      verified: true,
      escrow: result.escrow,
      reference: result.reference,
      amountEtb: result.amountEtb,
    });
  }
);

const VerifyOnchainSchema = z.object({
  chain: z.enum(['Polygon', 'Arbitrum', 'Base', 'Polygon Amoy']),
  txHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  customVaultAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),
  purpose: z.enum(['FUND', 'SETTLE_PAYOUT']).default('FUND'),
});

apiRouter.post(
  '/escrows/:id/verify-onchain',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = VerifyOnchainSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Provide a valid chain and 0x transaction hash.' });
    }

    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found.' });

    try {
      const escrowSnapshot = findEscrowById(req.params.id);
      if (!escrowSnapshot) {
        return res.status(404).json({ error: 'Escrow not found.' });
      }
      if (isOnchainTxHashUsedElsewhere(parsed.data.txHash, escrowSnapshot.id)) {
        return res.status(409).json({ error: 'This on-chain transaction hash has already been claimed on another escrow.' });
      }

      const recipientUser =
        parsed.data.purpose === 'SETTLE_PAYOUT'
          ? findUserById(escrowSnapshot.buyerId)
          : findUserById(escrowSnapshot.sellerId);

      const receiptInfo = await verifyOnchainEscrowTx({
        chain: parsed.data.chain as EvmChainName,
        txHash: parsed.data.txHash as `0x${string}`,
        expectedCurrency: escrowSnapshot.currency,
        expectedRecipient: recipientUser?.walletAddress,
        customVaultAddress: parsed.data.customVaultAddress,
      });

      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        if (current.buyerId !== actor.id && current.sellerId !== actor.id) {
          throw new Error('FORBIDDEN');
        }

        const isP2P = current.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
        const now = new Date().toISOString();

        if (parsed.data.purpose === 'SETTLE_PAYOUT') {
          if (!isP2P || actor.id !== current.sellerId) {
            throw new Error('ONLY_FUNDER_CAN_LOCK');
          }
          if (current.status !== 'FUNDED' && current.status !== 'PROOF_SUBMITTED') {
            throw new Error('INVALID_STATE');
          }
          current.status = 'COMPLETED';
          current.onchainTxHash = receiptInfo.txHash;
          current.onchainChain = receiptInfo.chain;
          current.onchainContractAddress = receiptInfo.to;
          current.updatedAt = now;
          current.auditLogs.unshift({
            id: crypto.randomUUID(),
            escrowId: current.id,
            actorId: actor.id,
            actorName: actor.fullName,
            action: 'ONCHAIN_PAYOUT_SETTLED',
            ipAddress: req.ip || '127.0.0.1',
            metadata: receiptInfo,
            createdAt: now,
          });
          await saveEscrow(current);
          return current;
        }

        const expectedFunder = isP2P ? current.sellerId : current.buyerId;
        if (actor.id !== expectedFunder) {
          throw new Error('ONLY_FUNDER_CAN_LOCK');
        }
        if (current.status !== 'CREATED' && current.status !== 'FUNDED') {
          throw new Error('INVALID_STATE');
        }

        current.status = 'FUNDED';
        current.onchainTxHash = receiptInfo.txHash;
        current.onchainChain = receiptInfo.chain;
        current.onchainContractAddress = receiptInfo.to;
        current.updatedAt = now;
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: actor.id,
          actorName: actor.fullName,
          action: 'ONCHAIN_RECEIPT_VERIFIED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: receiptInfo,
          createdAt: now,
        });
        await saveEscrow(current);
        return current;
      });

      return res.json({ escrow: updated, receipt: receiptInfo });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'NOT_FOUND') return res.status(404).json({ error: 'Escrow not found.' });
      if (code === 'FORBIDDEN' || code === 'ONLY_FUNDER_CAN_LOCK') {
        return res.status(403).json({ error: 'Only the authorized party can attach this on-chain receipt.' });
      }
      if (code === 'INVALID_STATE') return res.status(409).json({ error: 'Escrow state is not valid for this on-chain step.' });
      if (code === 'TX_NOT_FOUND') {
        return res.status(404).json({ error: 'Transaction hash was not found on the selected network yet.' });
      }
      if (code === 'TX_REVERTED') {
        return res.status(400).json({ error: 'On-chain transaction reverted and did not transfer funds.' });
      }
      if (code === 'CONTRACT_MISMATCH') {
        return res.status(400).json({ error: 'Transaction target does not match the specified EthioEscrowVault contract.' });
      }
      if (code === 'RECIPIENT_MISMATCH') {
        return res.status(400).json({ error: 'On-chain transfer logs did not match the counterparty wallet address.' });
      }
      return res.status(502).json({ error: 'Unable to verify transaction on the selected RPC network.' });
    }
  }
);

const VerifyOnchainBalanceLockSchema = z.object({
  chain: z.enum(['Polygon', 'Arbitrum', 'Base', 'Polygon Amoy']),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  message: z.string().min(20).max(600),
  signature: z.string().regex(/^0x[a-fA-F0-9]+$/),
});

apiRouter.post(
  '/escrows/:id/verify-onchain-lock',
  requireAuth,
  financialRateLimiter,
  idempotencyGuard,
  async (req: AuthedRequest, res: Response) => {
    const parsed = VerifyOnchainBalanceLockSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid wallet balance lock signature payload.' });
    }

    const actor = findUserById(req.user!.userId);
    if (!actor) return res.status(404).json({ error: 'User not found.' });

    const checksummed = getAddress(parsed.data.walletAddress);
    const snapshot = findEscrowById(req.params.id);
    if (!snapshot) return res.status(404).json({ error: 'Escrow not found.' });

    if (
      !parsed.data.message.includes(snapshot.id) ||
      !parsed.data.message.toLowerCase().includes(checksummed.toLowerCase())
    ) {
      return res.status(400).json({ error: 'Lock challenge message does not match this escrow and wallet.' });
    }

    try {
      const valid = await verifyMessage({
        address: checksummed,
        message: parsed.data.message,
        signature: parsed.data.signature as `0x${string}`,
      });
      if (!valid) {
        return res.status(401).json({ error: 'Wallet cryptographic signature verification failed.' });
      }

      const balCheck = await verifyOnchainWalletBalance({
        chain: parsed.data.chain as EvmChainName,
        walletAddress: checksummed,
        currency: snapshot.currency,
        minAmount: snapshot.amount,
      });
      if (!balCheck.sufficient) {
        return res.status(400).json({
          error: `Insufficient ${snapshot.currency} on ${parsed.data.chain}. Wallet holds ${balCheck.balanceFormatted} ${snapshot.currency}, needs ${snapshot.amount}.`,
        });
      }

      const updated = await withEscrowLock(req.params.id, async () => {
        const current = findEscrowById(req.params.id);
        if (!current) throw new Error('NOT_FOUND');
        const isP2P = current.nicheCategory === 'P2P_CRYPTO_EXCHANGE';
        const expectedFunder = isP2P ? current.sellerId : current.buyerId;
        if (actor.id !== expectedFunder) throw new Error('ONLY_FUNDER');
        if (current.status !== 'CREATED' && current.status !== 'FUNDED') {
          throw new Error('INVALID_STATE');
        }

        const now = new Date().toISOString();
        current.status = 'FUNDED';
        current.onchainChain = parsed.data.chain as EvmChainName;
        current.onchainContractAddress = checksummed;
        current.updatedAt = now;
        current.auditLogs.unshift({
          id: crypto.randomUUID(),
          escrowId: current.id,
          actorId: actor.id,
          actorName: actor.fullName,
          action: 'ONCHAIN_BALANCE_PROOF_LOCKED',
          ipAddress: req.ip || '127.0.0.1',
          metadata: {
            chain: parsed.data.chain,
            walletAddress: checksummed,
            verifiedBalance: balCheck.balanceFormatted,
            currency: current.currency,
          },
          createdAt: now,
        });
        await saveEscrow(current);
        return current;
      });

      return res.json({
        escrow: updated,
        balanceVerified: balCheck.balanceFormatted,
        chain: parsed.data.chain,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'ONLY_FUNDER') {
        return res.status(403).json({ error: 'Only the crypto funder can sign this balance lock.' });
      }
      if (code === 'INVALID_STATE') {
        return res.status(409).json({ error: 'Escrow is already past the funding state.' });
      }
      return res.status(502).json({ error: 'Unable to verify live wallet balance on RPC network.' });
    }
  }
);


