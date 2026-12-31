import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { detectClientRuntime, getApiBaseUrl, resolveApiUrl } from './appRuntime.ts';
import { getDeviceFingerprint } from './deviceId.ts';
import type {
  AdminDepositIntentItem,
  AdminLiveActivityItem,
  AdminSecurityLevel,
  AdminSessionItem,
  AdminUserDirectoryEntry,
  AdminUserDossier,
  AdminWithdrawalItem,
  BannedEntityItem,
  CryptoTransferNetwork,
  CryptoTransferRecord,
  CurrencyCode,
  DepositNetworkStatus,
  EscrowOrder,
  FeeCollectionWalletItem,
  FeeRevenueItem,
  OperatorHoldingAccount,
  OperatorPasskeyInfo,
  P2POffer,
  PaymentRail,
  SecurityThreatItem,
  SettlementMode,
  SmsBridgeEvent,
  UserSupportProfile,
} from '../types/escrow.ts';

export type AdminExportDataset =
  | 'all'
  | 'users'
  | 'support'
  | 'escrows'
  | 'incidents'
  | 'withdrawals'
  | 'security';

export interface AdminDatabaseDiagnostics {
  engine: 'SQLite WAL (node:sqlite)' | 'Atomic JSON Fallback' | 'Neon Serverless Postgres';
  sqliteActive: boolean;
  dbFilePath: string;
  dbFileSizeBytes: number;
  lastSyncedAt: string | null;
  counts: {
    users: number;
    supportProfiles: number;
    escrows: number;
    incidents: number;
    activeOffers: number;
    withdrawals: number;
    feeRevenues: number;
    cryptoTransfers?: number;
    securityEvents: number;
    bannedEntities: number;
  };
}

export interface AdminStatusResponse {
  securityLevel: AdminSecurityLevel;
  allowAnyAdminDevice?: boolean;
  hasRecoveryKey?: boolean;
  hasPasscodeConfigured: boolean;
  hasPatternConfigured?: boolean;
  adminPatternLength?: number;
  adminAutoLockMinutes?: number;
  envPasscodeConfigured: boolean;
  envEmailConfigured: boolean;
  envOwnerSealConfigured: boolean;
  bootstrapClaimed: boolean;
  masterEnrollmentLocked: boolean;
  hasHardwarePasskeys: boolean;
}

export interface AdminSettingsDTO {
  defaultSettlementMode: SettlementMode;
  allowUserModeSelection: boolean;
  cryptoSellerFeeRate: number;
  externalTransferFeeRate?: number;
  adminSecurityLevel: AdminSecurityLevel;
  allowAnyAdminDevice?: boolean;
  hasRecoveryKey?: boolean;
  hasPasscodeConfigured: boolean;
  hasPatternConfigured?: boolean;
  adminPatternLength?: number;
  adminAutoLockMinutes?: number;
  platformFrozen?: boolean;
  platformFreezeReason?: string;
  allowSandboxDemo?: boolean;
  activeHoldingAccountId?: string;
  holdingAccounts: OperatorHoldingAccount[];
  feeCollectionWallets?: FeeCollectionWalletItem[];
  masterEmailHint?: string | null;
  masterEnrollmentLocked?: boolean;
  envOwnerSealConfigured?: boolean;
  updatedAt: string;
}

async function adminRequestJson<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isRetryableGet = method === 'GET';
  const maxAttempts = isRetryableGet ? 3 : 1;
  const timeoutMs = options.timeoutMs ?? 30000;

  const runtime = detectClientRuntime();
  const apiBase = getApiBaseUrl();

  if (runtime === 'native-mobile' && !apiBase && path.startsWith('/api/')) {
    throw new Error(
      'This Admin app has no server address set (VITE_API_BASE_URL is blank). Add VITE_API_BASE_URL=https://YOUR-ADMIN-SERVER-URL to .env, rebuild, run npx @capacitor/cli sync android, and reinstall the APK (see README).'
    );
  }

  let lastError: Error = new Error('Admin request failed.');

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const deviceId = await getDeviceFingerprint();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Device-Fingerprint': deviceId,
        'X-App-Runtime': runtime,
      };
      if (options.token) {
        headers['Authorization'] = `Bearer ${options.token}`;
      }

      const res = await fetch(resolveApiUrl(path), {
        method,
        headers,
        cache: 'no-store',
        signal: controller.signal,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      let parsed: (T & { error?: string; banned?: boolean }) | null = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText) as T & { error?: string; banned?: boolean };
        } catch {
          parsed = null;
        }
      }

      if (!res.ok) {
        const fallback =
          res.status === 429
            ? 'Too many requests in a short time. Please wait a few seconds and try again.'
            : res.status === 401
            ? 'Your Admin sign-in ended. Please sign in again.'
            : res.status >= 500
            ? 'The server is busy right now. Please try again in a moment.'
            : `Could not complete that request (${res.status}).`;
        const err = new Error(parsed?.error || fallback);
        if (isRetryableGet && res.status >= 500 && attempt < maxAttempts) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 400 * attempt));
          continue;
        }
        (err as Error & { noRetry?: boolean }).noRetry = true;
        throw err;
      }
      if (!parsed || typeof parsed !== 'object' || !contentType.includes('application/json')) {
        const looksLikeHtml = contentType.includes('text/html') || /^\s*<!doctype\s+html/i.test(rawText);
        const nonJsonErr = new Error(
          looksLikeHtml && runtime === 'native-mobile' && !apiBase
            ? 'This Admin app has no server address set (VITE_API_BASE_URL is blank). Add VITE_API_BASE_URL=https://YOUR-ADMIN-SERVER-URL to .env, rebuild, sync Capacitor, and reinstall the APK (see README).'
            : looksLikeHtml
            ? `The server address${apiBase ? ` (${apiBase})` : ''} replied with a web page instead of Admin data. Make sure VITE_API_BASE_URL points to your running Ethio-Escrow Admin server (not a frontend-only page or /admin path).`
            : 'Could not read the server reply. Please check your connection and try again.'
        );
        (nonJsonErr as Error & { noRetry?: boolean }).noRetry = true;
        throw nonJsonErr;
      }
      return parsed;
    } catch (err) {
      if ((err as { noRetry?: boolean } | null)?.noRetry) {
        throw err instanceof Error ? err : new Error('Could not complete that request.');
      }
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const rawMsg = err instanceof Error ? err.message : '';
      const msg = offline
        ? 'You are offline. Reconnect to the internet and try again.'
        : err instanceof Error && err.name === 'AbortError'
        ? 'That took too long because the connection is slow. Please try again.'
        : /failed to fetch|networkerror|load failed/i.test(rawMsg)
        ? apiBase
          ? `Could not reach the Admin server (${apiBase}). Confirm the server is online and reachable from your phone.`
          : 'Could not reach the server. Check your internet connection and try again.'
        : rawMsg || 'Could not complete that request. Please try again.';
      lastError = new Error(msg);
      if (isRetryableGet && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

export async function checkBiometricHardwareSupport(): Promise<{
  webAuthnSupported: boolean;
  platformBiometricsAvailable: boolean;
}> {
  const webAuthnSupported = browserSupportsWebAuthn();
  const platformBiometricsAvailable = webAuthnSupported
    ? await platformAuthenticatorIsAvailable().catch(() => false)
    : false;
  return { webAuthnSupported, platformBiometricsAvailable };
}

export const adminApi = {
  getStatus: () => adminRequestJson<AdminStatusResponse>('/api/admin/status'),

  quickEnter: () =>
    adminRequestJson<{ token: string; securityLevel: AdminSecurityLevel }>(
      '/api/admin/quick-enter',
      { method: 'POST', body: {} }
    ),

  enrollMasterPasskey: async (input: {
    email?: string;
    recoveryPasscode: string;
    ownerSeal?: string;
    deviceLabel: string;
  }) => {
    const { challengeId, options } = await adminRequestJson<{
      challengeId: string;
      options: PublicKeyCredentialCreationOptionsJSON;
    }>('/api/admin/passkey/bootstrap-options', {
      method: 'POST',
      body: input,
    });

    const response = await startRegistration({ optionsJSON: options });

    return adminRequestJson<{
      token: string;
      recoveryKey: string;
      passkey: {
        id: string;
        deviceLabel: string;
        credentialDeviceType: string;
        createdAt: string;
      };
    }>('/api/admin/passkey/bootstrap-verify', {
      method: 'POST',
      body: {
        challengeId,
        response,
        deviceLabel: input.deviceLabel,
      },
    });
  },

  authenticateWithBiometrics: async () => {
    const { challengeId, options } = await adminRequestJson<{
      challengeId: string;
      options: PublicKeyCredentialRequestOptionsJSON;
    }>('/api/admin/passkey/auth-options', {
      method: 'POST',
      body: {},
    });

    const response = await startAuthentication({ optionsJSON: options });

    return adminRequestJson<{
      token: string;
      recognizedDevice: string;
    }>('/api/admin/passkey/auth-verify', {
      method: 'POST',
      body: { challengeId, response },
    });
  },

  recoveryLogin: (payload: {
    passcode: string;
    recoveryKey?: string;
    email?: string;
    ownerSeal?: string;
  }) =>
    adminRequestJson<{ token: string }>('/api/admin/auth/recovery-login', {
      method: 'POST',
      body: payload,
    }),

  legacyBootstrap: (passcode: string, ownerSeal?: string) =>
    adminRequestJson<{ token: string }>('/api/admin/bootstrap', {
      method: 'POST',
      body: { passcode, ownerSeal },
    }),

  patternLogin: (pattern: number[]) =>
    adminRequestJson<{ token: string }>('/api/admin/pattern-login', {
      method: 'POST',
      body: { pattern },
    }),

  legacyLogin: (passcode: string, ownerSeal?: string, email?: string) =>
    adminRequestJson<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: { passcode, ownerSeal, email },
    }),

  updateSecurityLevel: (
    adminToken: string,
    payload: {
      securityLevel: AdminSecurityLevel;
      allowAnyAdminDevice?: boolean;
      newPasscode?: string;
      newPattern?: number[];
      autoLockMinutes?: number;
      ownerEmail?: string;
    }
  ) =>
    adminRequestJson<{
      settings: AdminSettingsDTO;
      token?: string;
      revokedOthers?: number;
      adminSessions?: AdminSessionItem[];
    }>('/api/admin/security-level', {
      method: 'POST',
      token: adminToken,
      body: payload,
    }),

  rotateRecoveryKey: (adminToken: string) =>
    adminRequestJson<{ recoveryKey: string; settings: AdminSettingsDTO }>(
      '/api/admin/recovery-key/rotate',
      {
        method: 'POST',
        token: adminToken,
      }
    ),

  revokeSessionByJti: (adminToken: string, jti: string) =>
    adminRequestJson<{ revoked: string; adminSessions: AdminSessionItem[] }>(
      `/api/admin/sessions/${encodeURIComponent(jti)}`,
      {
        method: 'DELETE',
        token: adminToken,
      }
    ),

  logout: (adminToken: string) =>
    adminRequestJson<{ locked: boolean }>('/api/admin/logout', {
      method: 'POST',
      token: adminToken,
    }),

  getDashboard: (adminToken: string) =>
    adminRequestJson<{
      settings: AdminSettingsDTO;
      users: AdminUserDirectoryEntry[];
      escrows: EscrowOrder[];
      feeRevenues: FeeRevenueItem[];
      passkeys: OperatorPasskeyInfo[];
      bannedEntities: BannedEntityItem[];
      securityEvents: SecurityThreatItem[];
      p2pOffers?: P2POffer[];
      withdrawals?: AdminWithdrawalItem[];
      smsEvents?: SmsBridgeEvent[];
      adminSessions?: AdminSessionItem[];
      liveActivity?: AdminLiveActivityItem[];
      dbDiagnostics?: AdminDatabaseDiagnostics;
      cryptoTransfers?: CryptoTransferRecord[];
      depositIntents?: AdminDepositIntentItem[];
      depositNetworks?: DepositNetworkStatus[];
    }>('/api/admin/dashboard', { token: adminToken }),

  settleWithdrawal: (
    adminToken: string,
    withdrawalId: string,
    payload: { action: 'MARK_PAID' | 'REFUND'; payoutTxRef?: string; reason?: string }
  ) =>
    adminRequestJson<{
      withdrawal: AdminWithdrawalItem;
      withdrawals: AdminWithdrawalItem[];
      cryptoTransfers: CryptoTransferRecord[];
      feeRevenues: FeeRevenueItem[];
    }>(`/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}/settle`, {
      method: 'POST',
      token: adminToken,
      body: payload,
    }),

  manualCreditDeposit: (
    adminToken: string,
    intentId: string,
    payload: {
      txHash: string;
      creditedAmount: number;
      actualNetwork?: CryptoTransferNetwork;
      reason?: string;
    }
  ) =>
    adminRequestJson<{
      intent: AdminDepositIntentItem;
      depositIntents: AdminDepositIntentItem[];
      cryptoTransfers: CryptoTransferRecord[];
    }>(`/api/admin/deposits/${encodeURIComponent(intentId)}/credit`, {
      method: 'POST',
      token: adminToken,
      body: payload,
    }),

  getLiveActivity: (adminToken: string, limit = 150) =>
    adminRequestJson<{
      activity: AdminLiveActivityItem[];
      syncedAt: string;
    }>(`/api/admin/activity?limit=${Math.max(10, Math.min(limit, 300))}`, {
      token: adminToken,
    }),

  getUsers: (adminToken: string) =>
    adminRequestJson<{ users: AdminUserDirectoryEntry[] }>('/api/admin/users', {
      token: adminToken,
    }),

  resetUserDeviceLock: (adminToken: string, userId: string, reason?: string) =>
    adminRequestJson<{
      reset: boolean;
      userId: string;
      wasDeviceLocked: boolean;
      wasDeviceDnaLocked: boolean;
      clearedFields: string[];
      user: AdminUserDirectoryEntry;
    }>(`/api/admin/users/${userId}/reset-device-lock`, {
      method: 'POST',
      token: adminToken,
      body: reason ? { reason } : {},
    }),

  downloadDatabaseExport: async (
    adminToken: string,
    dataset: AdminExportDataset,
    format: 'csv' | 'json'
  ): Promise<string> => {
    const deviceId = await getDeviceFingerprint();
    const res = await fetch(
      resolveApiUrl(
        `/api/admin/database/export?dataset=${encodeURIComponent(dataset)}&format=${encodeURIComponent(format)}`
      ),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'X-Device-Fingerprint': deviceId,
          'X-App-Runtime': detectClientRuntime(),
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) {
      let msg = `Database export failed (${res.status})`;
      try {
        const j = (await res.json()) as { error?: string };
        if (j?.error) msg = j.error;
      } catch {
        // ignore non-json error
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disp = res.headers.get('content-disposition') || '';
    const match = disp.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || `ethio-escrow-${dataset}.${format}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return filename;
  },

  controlP2POffer: (
    adminToken: string,
    offerId: string,
    action: 'PAUSE' | 'RESUME' | 'DELETE'
  ) =>
    adminRequestJson<{ p2pOffers: P2POffer[] }>(
      `/api/admin/p2p-offers/${encodeURIComponent(offerId)}`,
      {
        method: 'PATCH',
        token: adminToken,
        body: { action },
      }
    ),

  revokeOtherSessions: (adminToken: string) =>
    adminRequestJson<{ revokedCount: number; adminSessions: AdminSessionItem[] }>(
      '/api/admin/sessions/revoke-others',
      {
        method: 'POST',
        token: adminToken,
        body: {},
      }
    ),

  addTrustedDevicePasskey: async (adminToken: string, deviceLabel: string) => {
    const { challengeId, options } = await adminRequestJson<{
      challengeId: string;
      options: PublicKeyCredentialCreationOptionsJSON;
    }>('/api/admin/passkeys/add-options', {
      method: 'POST',
      token: adminToken,
      body: { deviceLabel },
    });

    const response = await startRegistration({ optionsJSON: options });

    return adminRequestJson<{ passkeys: OperatorPasskeyInfo[] }>(
      '/api/admin/passkeys/add-verify',
      {
        method: 'POST',
        token: adminToken,
        body: { challengeId, response, deviceLabel },
      }
    );
  },

  removePasskey: (adminToken: string, id: string) =>
    adminRequestJson<{ passkeys: OperatorPasskeyInfo[] }>(
      `/api/admin/passkeys/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        token: adminToken,
      }
    ),

  banEntity: (
    adminToken: string,
    payload: { type: 'USER' | 'IP' | 'DEVICE'; value: string; label?: string; reason: string }
  ) =>
    adminRequestJson<{
      bannedEntities: BannedEntityItem[];
      users: AdminUserDirectoryEntry[];
      securityEvents: SecurityThreatItem[];
    }>('/api/admin/bans', {
      method: 'POST',
      token: adminToken,
      body: payload,
    }),

  unbanEntity: (adminToken: string, banId: string) =>
    adminRequestJson<{
      bannedEntities: BannedEntityItem[];
      users: AdminUserDirectoryEntry[];
    }>(`/api/admin/bans/${encodeURIComponent(banId)}`, {
      method: 'DELETE',
      token: adminToken,
    }),

  updateSettings: (
    adminToken: string,
    payload: {
      defaultSettlementMode?: SettlementMode;
      allowUserModeSelection?: boolean;
      cryptoSellerFeeRate?: number;
      externalTransferFeeRate?: number;
      platformFrozen?: boolean;
      platformFreezeReason?: string;
      allowSandboxDemo?: boolean;
      activeHoldingAccountId?: string;
    }
  ) =>
    adminRequestJson<{ settings: AdminSettingsDTO }>('/api/admin/settings', {
      method: 'PATCH',
      token: adminToken,
      body: payload,
    }),

  createHoldingAccount: (
    adminToken: string,
    payload: {
      label: string;
      rail: PaymentRail;
      accountName: string;
      accountNumber: string;
      notes?: string;
      makeActive?: boolean;
    }
  ) =>
    adminRequestJson<{ account: OperatorHoldingAccount; settings: AdminSettingsDTO }>(
      '/api/admin/holding-accounts',
      {
        method: 'POST',
        token: adminToken,
        body: payload,
      }
    ),

  updateHoldingAccount: (
    adminToken: string,
    accountId: string,
    payload: {
      label?: string;
      rail?: PaymentRail;
      accountName?: string;
      accountNumber?: string;
      notes?: string;
      isActive?: boolean;
    }
  ) =>
    adminRequestJson<{ settings: AdminSettingsDTO }>(
      `/api/admin/holding-accounts/${accountId}`,
      {
        method: 'PATCH',
        token: adminToken,
        body: payload,
      }
    ),

  deleteHoldingAccount: (adminToken: string, accountId: string) =>
    adminRequestJson<{ settings: AdminSettingsDTO }>(
      `/api/admin/holding-accounts/${accountId}`,
      {
        method: 'DELETE',
        token: adminToken,
      }
    ),

  createFeeWallet: (
    adminToken: string,
    payload: {
      label: string;
      currency: Exclude<CurrencyCode, 'ETB'>;
      network: CryptoTransferNetwork;
      address: string;
      notes?: string;
      isActive?: boolean;
    }
  ) =>
    adminRequestJson<{ settings: AdminSettingsDTO; feeWallet: FeeCollectionWalletItem }>(
      '/api/admin/fee-wallets',
      {
        method: 'POST',
        token: adminToken,
        body: payload,
      }
    ),

  updateFeeWallet: (
    adminToken: string,
    walletId: string,
    payload: {
      label?: string;
      address?: string;
      notes?: string;
      isActive?: boolean;
    }
  ) =>
    adminRequestJson<{ settings: AdminSettingsDTO }>(
      `/api/admin/fee-wallets/${encodeURIComponent(walletId)}`,
      {
        method: 'PATCH',
        token: adminToken,
        body: payload,
      }
    ),

  deleteFeeWallet: (adminToken: string, walletId: string) =>
    adminRequestJson<{ settings: AdminSettingsDTO }>(
      `/api/admin/fee-wallets/${encodeURIComponent(walletId)}`,
      {
        method: 'DELETE',
        token: adminToken,
      }
    ),

  updateUserSupport: (
    adminToken: string,
    userId: string,
    payload: {
      kycTier?: 0 | 1 | 2;
      supportNotes?: string;
      supportProfile?: UserSupportProfile;
    }
  ) =>
    adminRequestJson<{ user: AdminUserDirectoryEntry }>(
      `/api/admin/users/${userId}/support`,
      {
        method: 'PATCH',
        token: adminToken,
        body: payload,
      }
    ),

  getUserDetails: (adminToken: string, userId: string) =>
    adminRequestJson<AdminUserDossier>(`/api/admin/users/${userId}/details`, {
      token: adminToken,
    }),

  updateUserControl: (
    adminToken: string,
    userId: string,
    payload: {
      role?: 'TRADER' | 'MERCHANT' | 'ARBITRATOR';
      kycTier?: 0 | 1 | 2;
      isFrozen?: boolean;
      frozenReason?: string;
      revokeSessions?: boolean;
      resetDeviceLock?: boolean;
      clearStrikesAndCooldown?: boolean;
      supportNotes?: string;
    }
  ) =>
    adminRequestJson<{ user: AdminUserDirectoryEntry }>(
      `/api/admin/users/${userId}/control`,
      {
        method: 'PATCH',
        token: adminToken,
        body: payload,
      }
    ),

  switchEscrowMode: (adminToken: string, escrowId: string, settlementMode: SettlementMode) =>
    adminRequestJson<{ escrow: EscrowOrder }>(
      `/api/admin/escrows/${escrowId}/settlement-mode`,
      {
        method: 'PATCH',
        token: adminToken,
        body: { settlementMode },
      }
    ),

  holdingAction: (
    adminToken: string,
    escrowId: string,
    payload: {
      action: 'CONFIRM_HELD' | 'DISPATCH_PAYOUT';
      payoutReference?: string;
      notes?: string;
    }
  ) =>
    adminRequestJson<{ escrow: EscrowOrder; feeRevenues: FeeRevenueItem[] }>(
      `/api/admin/escrows/${escrowId}/holding-action`,
      {
        method: 'POST',
        token: adminToken,
        body: payload,
      }
    ),

  verifyEscrowReceipt: (adminToken: string, escrowId: string) =>
    adminRequestJson<{ escrow: EscrowOrder; receiptVerification: NonNullable<EscrowOrder['receiptVerification']> }>(
      `/api/admin/escrows/${encodeURIComponent(escrowId)}/verify-receipt`,
      {
        method: 'POST',
        token: adminToken,
        body: {},
      }
    ),

  forceEscrowAction: (
    adminToken: string,
    escrowId: string,
    payload: {
      action:
        | 'FREEZE_TO_DISPUTE'
        | 'APPROVE_PROOF'
        | 'FORCE_REFUND_BUYER'
        | 'FORCE_RELEASE_PAYOUT';
      notes?: string;
    }
  ) =>
    adminRequestJson<{ escrow: EscrowOrder; feeRevenues: FeeRevenueItem[] }>(
      `/api/admin/escrows/${escrowId}/force-action`,
      {
        method: 'POST',
        token: adminToken,
        body: payload,
      }
    ),
};