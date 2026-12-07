import type {
  CounterpartySummary,
  CurrencyCode,
  EscrowOrder,
  NicheCategory,
  P2POffer,
  PaymentRail,
  UserProfile,
  UserRole,
  WithdrawalItem,
} from '../types/escrow.ts';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    idempotent?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.idempotent) {
    headers['Idempotency-Key'] = createIdempotencyKey();
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function computeTermsSha256(input: {
  title: string;
  nicheCategory: string;
  terms: Record<string, string>;
  currency: string;
  amount: number;
  buyerId: string;
  sellerId: string;
}): Promise<string> {
  const sortedTerms = Object.keys(input.terms)
    .sort()
    .reduce<Record<string, string>>((acc, k) => {
      acc[k] = input.terms[k];
      return acc;
    }, {});

  const canonical = JSON.stringify({
    amount: input.amount.toFixed(8),
    buyerId: input.buyerId,
    currency: input.currency,
    nicheCategory: input.nicheCategory,
    sellerId: input.sellerId,
    terms: sortedTerms,
    title: input.title,
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(canonical);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return (
      '0x' +
      Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    );
  }
  return '0xsha256-unavailable-in-insecure-context';
}

export const escrowApi = {
  getP2POffers: () => requestJson<{ offers: P2POffer[] }>('/api/p2p/offers'),

  getCounterparties: () =>
    requestJson<{ counterparties: CounterpartySummary[] }>('/api/counterparties'),

  register: (payload: {
    identifier: string;
    fullName: string;
    password: string;
    role: UserRole;
    kycTier: 0 | 1 | 2;
  }) =>
    requestJson<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    }),

  login: (payload: { identifier: string; password: string }) =>
    requestJson<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: payload,
    }),

  sandboxSignIn: (persona: 'CLIENT' | 'MERCHANT' | 'ARBITRATOR') =>
    requestJson<{ token: string; user: UserProfile }>('/api/auth/sandbox', {
      method: 'POST',
      body: { persona },
    }),

  getProfile: (token: string) =>
    requestJson<{
      user: UserProfile;
      claimableBalances: Partial<Record<CurrencyCode, number>>;
      withdrawals: WithdrawalItem[];
    }>('/api/auth/me', { token }),

  updateSecurity: (
    token: string,
    payload: { kycTier?: 0 | 1 | 2; enablePin?: string; disablePin?: boolean }
  ) =>
    requestJson<{ token: string; user: UserProfile }>('/api/auth/security', {
      method: 'POST',
      token,
      body: payload,
    }),

  createP2POffer: (
    token: string,
    payload: {
      side: 'BUY_CRYPTO' | 'SELL_CRYPTO';
      cryptoAsset: 'USDT' | 'USDC' | 'ETH' | 'BTC';
      chain: 'Polygon' | 'Arbitrum' | 'Tron TRC-20' | 'Ethereum' | 'BSC';
      priceEtbPerUnit: number;
      minEtb: number;
      maxEtb: number;
      availableCrypto: number;
      paymentMethods: PaymentRail[];
    }
  ) =>
    requestJson<{ offer: P2POffer }>('/api/p2p/offers', {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),

  createP2POrder: (
    token: string,
    payload: { offerId: string; cryptoAmount: number; paymentRail: PaymentRail }
  ) =>
    requestJson<{ escrow: EscrowOrder }>('/api/p2p/orders', {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),

  getEscrows: (token: string) =>
    requestJson<{
      escrows: EscrowOrder[];
      claimableBalances: Partial<Record<CurrencyCode, number>>;
    }>('/api/escrows', { token }),

  getArbitrationCases: (token: string) =>
    requestJson<{ cases: EscrowOrder[] }>('/api/arbitration/cases', { token }),

  createEscrow: (
    token: string,
    payload: {
      counterpartyId: string;
      role: 'BUYER' | 'SELLER';
      nicheCategory: NicheCategory;
      title: string;
      terms: Record<string, string>;
      currency: CurrencyCode;
      amount: number;
      paymentRail: PaymentRail;
      expiresInHours: number;
      fundImmediately: boolean;
    }
  ) =>
    requestJson<{ escrow: EscrowOrder }>('/api/escrows', {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),

  transitionEscrow: (
    token: string,
    escrowId: string,
    payload: {
      action: 'MARK_FUNDED' | 'SUBMIT_PROOF' | 'RELEASE' | 'CANCEL_OR_TIMEOUT' | 'DISPUTE';
      proofReference?: string;
      proofNotes?: string;
      disputeReason?: string;
      evidenceNote?: string;
      securityPin?: string;
    }
  ) =>
    requestJson<{
      escrow: EscrowOrder;
      claimableBalances: Partial<Record<CurrencyCode, number>>;
    }>(`/api/escrows/${escrowId}/transition`, {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),

  resolveDispute: (
    token: string,
    escrowId: string,
    payload: { buyerBps: number; resolutionSummary: string }
  ) =>
    requestJson<{ escrow: EscrowOrder }>(`/api/escrows/${escrowId}/resolve`, {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),

  withdrawBalance: (
    token: string,
    payload: { currency: CurrencyCode; destination: string }
  ) =>
    requestJson<{
      withdrawal: WithdrawalItem;
      claimableBalances: Partial<Record<CurrencyCode, number>>;
    }>('/api/balances/withdraw', {
      method: 'POST',
      token,
      body: payload,
      idempotent: true,
    }),
};
