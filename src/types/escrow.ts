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

export type EvmChainName = 'Polygon' | 'Arbitrum' | 'Base' | 'Polygon Amoy';

export interface ChainCapability {
  name: EvmChainName;
  chainId: number;
  nativeSymbol: string;
  explorerUrl: string;
  vaultAddress: string | null;
  tokens: {
    USDT?: string;
    USDC?: string;
  };
}

export type SettlementMode = 'DIRECT_P2P' | 'OPERATOR_HOLDING';

export type HoldingEscrowStage =
  | 'NONE'
  | 'AWAITING_PAYMENT_TO_OPERATOR'
  | 'HELD_BY_OPERATOR'
  | 'DISPATCHED_TO_RECIPIENT';

export interface OperatorHoldingAccount {
  id: string;
  label: string;
  rail: PaymentRail;
  accountName: string;
  accountNumber: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
}

export interface PaymentCapabilities {
  smsWebhookConfigured: boolean;
  defaultChain: EvmChainName;
  chains: ChainCapability[];
  defaultSettlementMode: SettlementMode;
  allowUserModeSelection: boolean;
  cryptoSellerFeeRate: number;
  platformFrozen?: boolean;
  platformFreezeReason?: string;
  allowSandboxDemo?: boolean;
  activeHoldingAccount: OperatorHoldingAccount | null;
}

export type UserRole = 'TRADER' | 'MERCHANT' | 'ARBITRATOR';

export interface ReceivingRails {
  telebirr?: string;
  cbeBirr?: string;
  cbeAccount?: string;
  abyssinia?: string;
}

export interface UserSupportProfile {
  phoneNumber?: string;
  cityRegion?: string;
  telegramHandle?: string;
  idDocumentType?: 'FAYDA' | 'PASSPORT' | 'DRIVING_LICENSE' | 'KEBELE_ID' | 'OTHER';
  idNumberRef?: string;
  supportNotes?: string;
  supportConsent?: boolean;
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  identifier: string;
  fullName: string;
  role: UserRole;
  walletAddress: string;
  walletVerified?: boolean;
  receivingRails?: ReceivingRails;
  supportProfile?: UserSupportProfile;
  kycTier: 0 | 1 | 2;
  totpEnabled: boolean;
  ratingAvg: number;
  completedCount: number;
  isFrozen?: boolean;
  frozenReason?: string;
  isBanned?: boolean;
  bannedReason?: string;
  bannedAt?: string;
  createdAt: string;
}

export interface CounterpartySummary {
  id: string;
  fullName: string;
  identifier: string;
  role: UserRole;
  walletAddress: string;
  kycTier: 0 | 1 | 2;
  ratingAvg: number;
  completedCount: number;
}

export interface P2POffer {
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

export interface AuditLogItem {
  id: string;
  escrowId: string;
  actorId: string;
  actorName: string;
  action: string;
  ipAddress: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface EscrowMessage {
  id: string;
  escrowId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface DisputeEvidenceItem {
  id: string;
  submittedById: string;
  submittedByName: string;
  reference: string;
  statement: string;
  createdAt: string;
}

export interface DisputeDetails {
  id: string;
  escrowId: string;
  openedById: string;
  openedByName: string;
  reason: string;
  evidenceNote: string;
  evidenceItems?: DisputeEvidenceItem[];
  resolution?: string;
  buyerBps?: number;
  resolvedById?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface EscrowRating {
  fromUserId: string;
  toUserId: string;
  score: number;
  comment?: string;
  createdAt: string;
}

export type CustodyVerificationType =
  | 'NONE'
  | 'LEDGER_RESERVED'
  | 'ONCHAIN_TX'
  | 'ONCHAIN_BALANCE_LOCK'
  | 'ETB_SMS_VERIFIED'
  | 'OPERATOR_BANK_HELD';

export interface EscrowOrder {
  id: string;
  onchainEscrowId: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  sellerReceivingRails?: ReceivingRails;
  nicheCategory: NicheCategory;
  title: string;
  terms: Record<string, string>;
  termsHash: string;
  currency: CurrencyCode;
  amount: number;
  feeAmount: number;
  sellerServiceFeeRate?: number;
  sellerServiceFeeAmount?: number;
  netRecipientAmount?: number;
  fiatEquivalentEtb?: number;
  paymentRail: PaymentRail;
  settlementMode?: SettlementMode;
  operatorHoldingAccountId?: string;
  operatorHoldingAccountSnapshot?: {
    label: string;
    rail: PaymentRail;
    accountName: string;
    accountNumber: string;
    notes?: string;
  };
  operatorHoldingStage?: HoldingEscrowStage;
  operatorPayoutReference?: string;
  operatorDispatchedAt?: string;
  proofReference?: string;
  proofNotes?: string;
  etbPaymentMemo?: string;
  receiptVerificationUrl?: string;
  smsVerified?: boolean;
  custodyVerification?: CustodyVerificationType;
  onchainTxHash?: string;
  onchainChain?: EvmChainName;
  onchainContractAddress?: string;
  status: EscrowStatus;
  fundingDeadline: string;
  inspectionDeadline?: string;
  createdAt: string;
  updatedAt: string;
  dispute?: DisputeDetails;
  messages?: EscrowMessage[];
  ratings?: EscrowRating[];
  auditLogs: AuditLogItem[];
}

export interface FeeRevenueItem {
  id: string;
  escrowId: string;
  currency: CurrencyCode;
  grossAmount: number;
  feeRate: number;
  feeAmount: number;
  netAmount: number;
  sellerId: string;
  sellerName: string;
  createdAt: string;
}

export interface AdminUserDirectoryEntry extends UserProfile {
  escrowCount: number;
  disputedCount: number;
}

export interface OperatorPasskeyInfo {
  id: string;
  deviceLabel: string;
  credentialDeviceType: 'singleDevice' | 'multiDevice';
  credentialBackedUp: boolean;
  userVerified: boolean;
  counter: number;
  createdAt: string;
  lastUsedAt: string;
}

export interface BannedEntityItem {
  id: string;
  type: 'IP' | 'DEVICE' | 'USER';
  value: string;
  label?: string;
  reason: string;
  permanent: boolean;
  createdAt: string;
}

export interface SecurityThreatItem {
  id: string;
  severity: 'LOW' | 'HIGH' | 'CRITICAL';
  type: string;
  ipAddress: string;
  userId?: string;
  deviceFingerprintHash?: string;
  path: string;
  details: string;
  actionTaken: 'LOGGED' | 'BLOCKED' | 'PERMANENT_BAN';
  createdAt: string;
}

export interface WithdrawalItem {
  id: string;
  userId: string;
  currency: CurrencyCode;
  amount: number;
  destination: string;
  txReference: string;
  createdAt: string;
}

export interface SmsBridgeEvent {
  id: string;
  escrowId: string;
  etbPaymentMemo?: string;
  sender?: string;
  detectedRail?: PaymentRail;
  reference?: string;
  amountEtb?: number | null;
  verificationUrl?: string;
  status: 'VERIFIED' | 'REJECTED';
  reason: string;
  source: 'ANDROID_WEBHOOK' | 'SIMULATOR';
  createdAt: string;
}

export interface NicheCatalogEntry {
  id: NicheCategory;
  label: string;
  shortDesc: string;
  defaultTerms: {
    deliverable: string;
    inspectionWindow: string;
    acceptanceCriteria: string;
  };
}

export const NICHE_CATALOG: NicheCatalogEntry[] = [
  {
    id: 'FREELANCE_SOFTWARE',
    label: 'Software & IT Engineering',
    shortDesc: 'Milestone code delivery, SaaS builds, audits, and deployments.',
    defaultTerms: {
      deliverable: 'Source repository commit & staging deployment for agreed milestone',
      inspectionWindow: '72 hours post-delivery',
      acceptanceCriteria: 'All automated tests passing and feature checklist verified',
    },
  },
  {
    id: 'DESIGN_MEDIA',
    label: 'Design, Branding & Media',
    shortDesc: 'UI/UX systems, commercial video production, and creative rights.',
    defaultTerms: {
      deliverable: 'Final layered design files, vector exports, and commercial license',
      inspectionWindow: '48 hours post-delivery',
      acceptanceCriteria: 'Matches approved storyboard and resolution specifications',
    },
  },
  {
    id: 'ECOMMERCE_GOODS',
    label: 'E-Commerce & Physical Goods',
    shortDesc: 'Electronics, retail inventory, and verified courier handoff.',
    defaultTerms: {
      deliverable: 'Factory-sealed goods delivered with courier waybill signature',
      inspectionWindow: '24 hours after physical handoff',
      acceptanceCriteria: 'Serial numbers, seal integrity, and quantity match invoice',
    },
  },
  {
    id: 'REAL_ESTATE_RENTAL',
    label: 'Real Estate & Lease Deposits',
    shortDesc: 'Security deposits, title transfer milestones, and brokerage.',
    defaultTerms: {
      deliverable: 'Notarized lease or title verification document & key handoff',
      inspectionWindow: '72 hours post-document verification',
      acceptanceCriteria: 'Property condition checklist signed by both parties',
    },
  },
  {
    id: 'AUTOMOTIVE_MACHINERY',
    label: 'Vehicles & Heavy Machinery',
    shortDesc: 'Cars, excavators, generators, and mechanical inspection holds.',
    defaultTerms: {
      deliverable: 'Vehicle/equipment with verified VIN/chassis and ownership book',
      inspectionWindow: '48 hours for independent mechanic inspection',
      acceptanceCriteria: 'Compression, diagnostics, and customs clearance verified',
    },
  },
  {
    id: 'AGRICULTURE_COMMODITIES',
    label: 'Agriculture & Commodities',
    shortDesc: 'Coffee, sesame, pulses, and dry-port weight/moisture checks.',
    defaultTerms: {
      deliverable: 'Lot delivered at designated warehouse with weighbridge ticket',
      inspectionWindow: '48 hours for lab moisture and grade test',
      acceptanceCriteria: 'Moisture <= 11.5% and ECX grade certificate confirmed',
    },
  },
  {
    id: 'DIGITAL_ASSETS_DOMAINS',
    label: 'Digital Assets & Domains',
    shortDesc: 'Domains, SaaS properties, accounts, and IP assignment.',
    defaultTerms: {
      deliverable: 'EPP transfer code, registrar push, and IP assignment PDF',
      inspectionWindow: '24 hours post-registrar confirmation',
      acceptanceCriteria: 'Full DNS & admin ownership transferred to buyer account',
    },
  },
  {
    id: 'LOCAL_SERVICES',
    label: 'Local Trades & Construction',
    shortDesc: 'Solar installations, interior finishing, and contracting.',
    defaultTerms: {
      deliverable: 'On-site installation completed per bill of quantities',
      inspectionWindow: '48 hours post-commissioning',
      acceptanceCriteria: 'Site inspection passed with operational load test',
    },
  },
  {
    id: 'LOGISTICS_FREIGHT',
    label: 'Logistics, Import & Freight',
    shortDesc: 'Djibouti corridor freight, customs clearing, and bond holds.',
    defaultTerms: {
      deliverable: 'Cleared cargo released at Modjo/Kality with customs receipt',
      inspectionWindow: '24 hours at destination gate',
      acceptanceCriteria: 'Bill of lading and container seal verified intact',
    },
  },
  {
    id: 'CUSTOM',
    label: 'Custom Bilateral Agreement',
    shortDesc: 'Any bespoke commercial or cross-border service contract.',
    defaultTerms: {
      deliverable: 'Custom milestone deliverables defined by both parties',
      inspectionWindow: '48 hours post-submission',
      acceptanceCriteria: 'Written acceptance or signed proof of completion',
    },
  },
];

export const PAYMENT_RAIL_LABELS: Record<PaymentRail, string> = {
  ONCHAIN_VAULT: 'On-Chain Smart Vault',
  TELEBIRR: 'Telebirr',
  CBE_BIRR: 'CBE Birr',
  CBE_TRANSFER: 'CBE Bank Transfer',
  ABYSSINIA: 'Bank of Abyssinia',
  DASHEN_AMOLE: 'Dashen / Amole',
};

export function getNicheLabel(niche: NicheCategory): string {
  if (niche === 'P2P_CRYPTO_EXCHANGE') return 'P2P Crypto <-> ETB';
  return NICHE_CATALOG.find((n) => n.id === niche)?.label || niche;
}
