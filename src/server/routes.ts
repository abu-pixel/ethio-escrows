import crypto from 'crypto';
import { Router, type Response } from 'express';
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
  type AuthedRequest,
} from './security.ts';
import {
  adjustP2POfferLiquidity,
  allocateOnchainId,
  createP2POffer,
  createUser,
  creditClaimableBalance,
  findEscrowById,
  findP2POfferById,
  findUserById,
  findUserByIdentifier,
  getClaimableBalances,
  getPublicStats,
  listCounterparties,
  listDisputedEscrows,
  listEscrowsForUser,
  listP2POffers,
  listWithdrawals,
  saveEscrow,
  updateUser,
  withdrawClaimableBalance,
  withEscrowLock,
} from './store.ts';
import type { CurrencyCode, EscrowOrderRecord, NicheCategory, PaymentRail, UserRecord } from './types.ts';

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
});

apiRouter.post('/auth/security', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = KycPinSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Security settings require a 6-digit PIN when enabling 2FA.' });
  }

  const user = findUserById(req.user!.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (parsed.data.kycTier !== undefined) {
    user.kycTier = parsed.data.kycTier;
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

    const order: EscrowOrderRecord = {
      id: escrowId,
      onchainEscrowId: allocateOnchainId(),
      buyerId,
      buyerName,
      sellerId,
      sellerName,
      nicheCategory: 'P2P_CRYPTO_EXCHANGE',
      title,
      terms,
      termsHash,
      currency: offer.cryptoAsset,
      amount: parsed.data.cryptoAmount,
      feeAmount,
      fiatEquivalentEtb: fiatEtb,
      paymentRail: parsed.data.paymentRail,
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
      nicheCategory: parsed.data.nicheCategory,
      title: parsed.data.title.trim(),
      terms: parsed.data.terms,
      termsHash,
      currency: parsed.data.currency,
      amount: parsed.data.amount,
      feeAmount,
      paymentRail: parsed.data.currency === 'ETB' ? parsed.data.paymentRail : 'ONCHAIN_VAULT',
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
          current.status = 'PROOF_SUBMITTED';
          current.proofReference = proofReference.trim();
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
