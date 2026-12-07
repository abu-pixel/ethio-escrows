export type NicheCategory =
  | 'P2P_CRYPTO_EXCHANGE'
  | 'FREELANCE_SOFTWARE'
  | 'DESIGN_MEDIA'
  | 'ECOMMERCE_GOODS'
  | 'REAL_ESTATE_RENTAL'
  | 'AUTOMOTIVE_MACHINERY'
  | 'AGRICULTURE_COMMODITIES'
  | 'DIGITAL_ASSETS_DOMAINS'
  | 'LOCAL_SERVICES'
  | 'LOGISTICS_FREIGHT'
  | 'CUSTOM';

export type EscrowStatus =
  | 'CREATED'
  | 'FUNDED'
  | 'PROOF_SUBMITTED'
  | 'DISPUTED'
  | 'COMPLETED'
  | 'REFUNDED'
  | 'CANCELLED';

export type CurrencyCode = 'ETB' | 'USDT' | 'USDC' | 'ETH' | 'BTC';

export type PaymentRail =
  | 'ONCHAIN_VAULT'
  | 'TELEBIRR'
  | 'CBE_BIRR'
  | 'CBE_TRANSFER'
  | 'ABYSSINIA'
  | 'DASHEN_AMOLE';

export type UserRole = 'TRADER' | 'MERCHANT' | 'ARBITRATOR';

export interface UserRecord {
  id: string;
  identifier: string; // email or +251 phone
  fullName: string;
  role: UserRole;
  walletAddress: string;
  kycTier: 0 | 1 | 2;
  totpEnabled: boolean;
  totpPinHash?: string;
  passwordHash: string;
  passwordSalt: string;
  ratingAvg: number;
  completedCount: number;
  createdAt: string;
}

export interface P2POfferRecord {
  id: string;
  merchantId: string;
  merchantName: string;
  completionRate: number;
  completedTrades: number;
  avgReleaseMinutes: number;
  side: 'BUY_CRYPTO' | 'SELL_CRYPTO';
  cryptoAsset: 'USDT' | 'USDC' | 'ETH' | 'BTC';
  chain: 'Polygon' | 'Arbitrum' | 'Tron TRC-20' | 'Ethereum' | 'BSC';
  priceEtbPerUnit: number;
  minEtb: number;
  maxEtb: number;
  availableCrypto: number;
  paymentMethods: PaymentRail[];
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  escrowId: string;
  actorId: string;
  actorName: string;
  action: string;
  ipAddress: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DisputeRecord {
  id: string;
  escrowId: string;
  openedById: string;
  openedByName: string;
  reason: string;
  evidenceNote: string;
  resolution?: string;
  buyerBps?: number;
  resolvedById?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface EscrowOrderRecord {
  id: string;
  onchainEscrowId: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  nicheCategory: NicheCategory;
  title: string;
  terms: Record<string, string>;
  termsHash: string;
  currency: CurrencyCode;
  amount: number;
  feeAmount: number;
  fiatEquivalentEtb?: number;
  paymentRail: PaymentRail;
  proofReference?: string;
  proofNotes?: string;
  onchainTxHash?: string;
  status: EscrowStatus;
  fundingDeadline: string;
  inspectionDeadline?: string;
  createdAt: string;
  updatedAt: string;
  dispute?: DisputeRecord;
  auditLogs: AuditLogEntry[];
}

export interface IdempotencyRecord {
  key: string;
  userId: string;
  endpoint: string;
  responseCode: number;
  responseBody: unknown;
  createdAt: string;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  currency: CurrencyCode;
  amount: number;
  destination: string;
  txReference: string;
  createdAt: string;
}

export interface DatabaseState {
  nextOnchainId: number;
  users: Record<string, UserRecord>;
  p2pOffers: P2POfferRecord[];
  escrows: Record<string, EscrowOrderRecord>;
  claimableBalances: Record<string, Partial<Record<CurrencyCode, number>>>;
  withdrawals: WithdrawalRecord[];
  idempotency: Record<string, IdempotencyRecord>;
}
