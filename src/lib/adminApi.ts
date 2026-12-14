import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { getDeviceFingerprint } from './deviceId.ts';
import type {
  AdminUserDirectoryEntry,
  BannedEntityItem,
  EscrowOrder,
  FeeRevenueItem,
  OperatorHoldingAccount,
  OperatorPasskeyInfo,
  PaymentRail,
  SecurityThreatItem,
  SettlementMode,
  UserSupportProfile,
} from '../types/escrow.ts';

export interface AdminStatusResponse {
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
  platformFrozen?: boolean;
  platformFreezeReason?: string;
  allowSandboxDemo?: boolean;
  activeHoldingAccountId?: string;
  holdingAccounts: OperatorHoldingAccount[];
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
  const timeoutMs = options.timeoutMs ?? 15000;

  let lastError: Error = new Error('Admin request failed.');

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const deviceId = await getDeviceFingerprint();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Device-Fingerprint': deviceId,
      };
      if (options.token) {
        headers['Authorization'] = `Bearer ${options.token}`;
      }

      const res = await fetch(path, {
        method,
        headers,
        cache: 'no-store',
        signal: controller.signal,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });

      const contentType = res.headers.get('content-type') || '';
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
        const err = new Error(parsed?.error || `Admin request failed (${res.status})`);
        if (isRetryableGet && res.status >= 500 && attempt < maxAttempts) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 400 * attempt));
          continue;
        }
        throw err;
      }
      if (!parsed || typeof parsed !== 'object' || !contentType.toLowerCase().includes('application/json')) {
        throw new Error('Unexpected non-JSON response received from Admin API.');
      }
      return parsed;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Admin request timed out. Please retry.'
          : err instanceof Error
          ? err.message
          : 'Network error';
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

  legacyLogin: (passcode: string, ownerSeal?: string) =>
    adminRequestJson<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: { passcode, ownerSeal },
    }),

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
    }>('/api/admin/dashboard', { token: adminToken }),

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

  updateUserControl: (
    adminToken: string,
    userId: string,
    payload: {
      role?: 'TRADER' | 'MERCHANT' | 'ARBITRATOR';
      kycTier?: 0 | 1 | 2;
      isFrozen?: boolean;
      frozenReason?: string;
      revokeSessions?: boolean;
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
