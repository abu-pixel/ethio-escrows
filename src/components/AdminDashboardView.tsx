import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  Ban,
  Building2,
  CheckCircle2,
  Coins,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  Fingerprint,
  KeyRound,
  Landmark,
  Laptop,
  Lock,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  adminApi,
  checkBiometricHardwareSupport,
  type AdminDatabaseDiagnostics,
  type AdminExportDataset,
  type AdminSettingsDTO,
  type AdminStatusResponse,
} from '../lib/adminApi.ts';
import { getTxExplorerUrl } from '../lib/cryptoAddress.ts';
import { AdminPatternPad } from './AdminPatternPad.tsx';
import { AdminUserDetailsPanel } from './AdminUserDetailsPanel.tsx';
import {
  CRYPTO_NETWORK_CATALOG,
  ETHIOPIAN_PAYMENT_RAILS,
  formatReceivingRailsEntries,
  PAYMENT_RAIL_LABELS,
  type AdminDepositIntentItem,
  type AdminSecurityLevel,
  type AdminSessionItem,
  type AdminLiveActivityItem,
  type AdminUserDirectoryEntry,
  type AdminUserDossier,
  type AdminWithdrawalItem,
  type BannedEntityItem,
  type CryptoTransferNetwork,
  type CryptoTransferRecord,
  type CurrencyCode,
  type DepositNetworkStatus,
  type EscrowOrder,
  type FeeCollectionWalletItem,
  type FeeRevenueItem,
  type OperatorPasskeyInfo,
  type P2POffer,
  type PaymentRail,
  type SecurityThreatItem,
  type SettlementMode,
  type SmsBridgeEvent,
} from '../types/escrow.ts';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onAdminAuthenticated: (token: string, recognizedDevice?: string) => void;
  onAdminSignOut: () => void;
  onPlatformDataChanged: () => void;
}

type AdminSection = 'queue' | 'monitor' | 'accounts' | 'users' | 'revenue' | 'security';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  adminToken,
  onAdminAuthenticated,
  onAdminSignOut,
  onPlatformDataChanged,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [bioSupport, setBioSupport] = useState<{
    webAuthnSupported: boolean;
    platformBiometricsAvailable: boolean;
  }>({ webAuthnSupported: true, platformBiometricsAvailable: true });

  // Biometric enrollment & auth inputs
  const [enrollEmail, setEnrollEmail] = useState('');
  const [enrollDeviceLabel, setEnrollDeviceLabel] = useState('Primary Operator Device');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [ownerSealInput, setOwnerSealInput] = useState('');
  const [showRecoveryForm, setShowRecoveryForm] = useState(false);
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [recoveryEmailInput, setRecoveryEmailInput] = useState('');
  const [freezeReasonDraft, setFreezeReasonDraft] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [issuedRecoveryKey, setIssuedRecoveryKey] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const autoScanAttemptedRef = useRef(false);

  const [section, setSection] = useState<AdminSection>('queue');
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [dashNotice, setDashNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<AdminSettingsDTO | null>(null);
  const [users, setUsers] = useState<AdminUserDirectoryEntry[]>([]);
  const [escrows, setEscrows] = useState<EscrowOrder[]>([]);
  const [feeRevenues, setFeeRevenues] = useState<FeeRevenueItem[]>([]);
  const [passkeys, setPasskeys] = useState<OperatorPasskeyInfo[]>([]);
  const [bannedEntities, setBannedEntities] = useState<BannedEntityItem[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityThreatItem[]>([]);
  const [p2pOffers, setP2pOffers] = useState<P2POffer[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalItem[]>([]);
  const [cryptoTransfers, setCryptoTransfers] = useState<CryptoTransferRecord[]>([]);
  const [smsEvents, setSmsEvents] = useState<SmsBridgeEvent[]>([]);
  const [adminSessions, setAdminSessions] = useState<AdminSessionItem[]>([]);
  const [liveActivity, setLiveActivity] = useState<AdminLiveActivityItem[]>([]);
  const [activityFilter, setActivityFilter] = useState<'ALL' | 'USER_ACTION' | 'SECURITY_EVENT'>('ALL');
  const [activitySearch, setActivitySearch] = useState('');
  const [dbDiagnostics, setDbDiagnostics] = useState<AdminDatabaseDiagnostics | null>(null);
  const [depositNetworks, setDepositNetworks] = useState<DepositNetworkStatus[]>([]);
  const [depositIntents, setDepositIntents] = useState<AdminDepositIntentItem[]>([]);
  const [wdPayoutRefs, setWdPayoutRefs] = useState<Record<string, string>>({});
  const [wdRefundReasons, setWdRefundReasons] = useState<Record<string, string>>({});
  const [wdFilter, setWdFilter] = useState<'ALL' | 'PENDING'>('ALL');
  const [wdBusyId, setWdBusyId] = useState<string | null>(null);
  const [wdCopiedId, setWdCopiedId] = useState<string | null>(null);
  const [depCreditOpenId, setDepCreditOpenId] = useState<string | null>(null);
  const [depCreditTx, setDepCreditTx] = useState('');
  const [depCreditAmt, setDepCreditAmt] = useState('');
  const [depCreditNet, setDepCreditNet] = useState<CryptoTransferNetwork>('TRON_TRC20');
  const [depCreditNote, setDepCreditNote] = useState('');
  const [depBusyId, setDepBusyId] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [liveAutoSync, setLiveAutoSync] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Holding Queue filter & dispatch state
  const [queueFilter, setQueueFilter] = useState<'HOLDING_ONLY' | 'ALL'>('HOLDING_ONLY');
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});

  // Settings & Holding Account creation/edit form
  const [feePercentInput, setFeePercentInput] = useState('1.0');
  const [extFeePercentInput, setExtFeePercentInput] = useState('6.0');
  const [newLabel, setNewLabel] = useState('');
  const [newRail, setNewRail] = useState<PaymentRail>('TELEBIRR');
  const [newAccName, setNewAccName] = useState('');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newAccNotes, setNewAccNotes] = useState('');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccNumber, setEditAccNumber] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Fee Collection Crypto Wallets state
  const [fwLabel, setFwLabel] = useState('');
  const [fwCurrency, setFwCurrency] = useState<Exclude<CurrencyCode, 'ETB'>>('USDT');
  const [fwNetwork, setFwNetwork] = useState<CryptoTransferNetwork>('TRON_TRC20');
  const [fwAddress, setFwAddress] = useState('');
  const [fwNotes, setFwNotes] = useState('');
  const [fwBusy, setFwBusy] = useState(false);
  const [copiedFeeWalletId, setCopiedFeeWalletId] = useState<string | null>(null);

  // Support Directory filter & notes
  const [userSearch, setUserSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [selectedUserDossier, setSelectedUserDossier] = useState<AdminUserDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const [dossierOpen, setDossierOpen] = useState(false);

  // Security, Passkeys & Ban controls
  const [manualLock, setManualLock] = useState(false);
  const [securityDraftLevel, setSecurityDraftLevel] = useState<AdminSecurityLevel>('OPEN');
  const [allowAnyDeviceDraft, setAllowAnyDeviceDraft] = useState(true);
  const [autoLockDraftMinutes, setAutoLockDraftMinutes] = useState(5);
  const [newAdminPasscode, setNewAdminPasscode] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [savingSecurityLevel, setSavingSecurityLevel] = useState(false);
  const [showBackupPassOnPattern, setShowBackupPassOnPattern] = useState(false);
  const [patternLoginError, setPatternLoginError] = useState<string | null>(null);
  const [setupPatternStep, setSetupPatternStep] = useState<'FIRST' | 'CONFIRM' | 'DONE'>('FIRST');
  const [draftPatternFirst, setDraftPatternFirst] = useState<number[] | null>(null);
  const [draftPatternConfirmed, setDraftPatternConfirmed] = useState<number[] | null>(null);
  const [patternSetupError, setPatternSetupError] = useState<string | null>(null);
  const [securityDraftDirty, setSecurityDraftDirty] = useState(false);
  const hasLoadedInitialSettingsRef = useRef(false);
  const securityDraftDirtyRef = useRef(false);
  const settingsDraftDirtyRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [copiedGenRecovery, setCopiedGenRecovery] = useState(false);
  const [rotatingRecovery, setRotatingRecovery] = useState(false);
  const [revokingSessionJti, setRevokingSessionJti] = useState<string | null>(null);
  const [extraDeviceLabel, setExtraDeviceLabel] = useState('');
  const [banType, setBanType] = useState<'IP' | 'DEVICE' | 'USER'>('IP');
  const [banTarget, setBanTarget] = useState('');
  const [banReason, setBanReason] = useState('');

  const checkAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const [st, hw] = await Promise.all([
        adminApi.getStatus(),
        checkBiometricHardwareSupport(),
      ]);
      setAdminStatus(st);
      setBioSupport(hw);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach Operator Command');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(
    async (tok: string, options?: { syncDrafts?: boolean }) => {
      setLoadingDash(true);
      setDashError(null);
      try {
        const res = await adminApi.getDashboard(tok);
        setSettings(res.settings);
        const shouldSyncSecurity =
          !hasLoadedInitialSettingsRef.current ||
          options?.syncDrafts === true ||
          !securityDraftDirtyRef.current;
        if (shouldSyncSecurity) {
          setSecurityDraftLevel(res.settings?.adminSecurityLevel || 'OPEN');
          setAllowAnyDeviceDraft(res.settings?.allowAnyAdminDevice !== false);
          setAutoLockDraftMinutes(res.settings?.adminAutoLockMinutes ?? 5);
        }
        const shouldSyncSettings =
          !hasLoadedInitialSettingsRef.current ||
          options?.syncDrafts === true ||
          !settingsDraftDirtyRef.current;
        if (shouldSyncSettings) {
          setFeePercentInput(
            String(Number(((res.settings?.cryptoSellerFeeRate ?? 0.01) * 100).toFixed(2)))
          );
          setExtFeePercentInput(
            String(Number(((res.settings?.externalTransferFeeRate ?? 0.06) * 100).toFixed(2)))
          );
          setFreezeReasonDraft(res.settings?.platformFreezeReason || '');
        }
        hasLoadedInitialSettingsRef.current = true;
        const safeUsers = Array.isArray(res.users) ? res.users : [];
        setUsers(safeUsers);
        setEscrows(Array.isArray(res.escrows) ? res.escrows : []);
        setFeeRevenues(Array.isArray(res.feeRevenues) ? res.feeRevenues : []);
        setPasskeys(Array.isArray(res.passkeys) ? res.passkeys : []);
        setBannedEntities(Array.isArray(res.bannedEntities) ? res.bannedEntities : []);
        setSecurityEvents(Array.isArray(res.securityEvents) ? res.securityEvents : []);
        setP2pOffers(Array.isArray(res.p2pOffers) ? res.p2pOffers : []);
        setWithdrawals(Array.isArray(res.withdrawals) ? res.withdrawals : []);
        setCryptoTransfers(Array.isArray(res.cryptoTransfers) ? res.cryptoTransfers : []);
        setSmsEvents(Array.isArray(res.smsEvents) ? res.smsEvents : []);
        setAdminSessions(Array.isArray(res.adminSessions) ? res.adminSessions : []);
        setLiveActivity(Array.isArray(res.liveActivity) ? res.liveActivity : []);
        setDbDiagnostics(res.dbDiagnostics || null);
        setDepositNetworks(Array.isArray(res.depositNetworks) ? res.depositNetworks : []);
        setDepositIntents(Array.isArray(res.depositIntents) ? res.depositIntents : []);
        setLastSyncedAt(new Date().toLocaleTimeString());
        const notesMap: Record<string, string> = {};
        safeUsers.forEach((u) => {
          notesMap[u.id] = u.supportProfile?.supportNotes || '';
        });
        setNoteDrafts((prev) => (options?.syncDrafts ? notesMap : { ...notesMap, ...prev }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load Admin console';
        setDashError(msg);
        if (
          msg.toLowerCase().includes('unauthorized') ||
          msg.toLowerCase().includes('expired') ||
          msg.toLowerCase().includes('revoked')
        ) {
          onAdminSignOut();
        }
      } finally {
        setLoadingDash(false);
      }
    },
    [onAdminSignOut]
  );

  useEffect(() => {
    checkAdminStatus();
  }, [checkAdminStatus]);

  useEffect(() => {
    if (adminToken) {
      loadDashboard(adminToken);
    } else {
      hasLoadedInitialSettingsRef.current = false;
      securityDraftDirtyRef.current = false;
      settingsDraftDirtyRef.current = false;
      setSecurityDraftDirty(false);
    }
  }, [adminToken, loadDashboard]);

  useEffect(() => {
    if (!adminToken || !liveAutoSync) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDashboard(adminToken);
      }
    }, 5_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(adminToken);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [adminToken, liveAutoSync, loadDashboard]);

  const handleLockNow = useCallback(() => {
    setPatternLoginError(null);
    setShowBackupPassOnPattern(false);
    setManualLock(true);
    onAdminSignOut();
  }, [onAdminSignOut]);

  // Auto-lock Admin when phone stays idle or goes to background past adminAutoLockMinutes
  useEffect(() => {
    const activeLevel = settings?.adminSecurityLevel || adminStatus?.securityLevel || 'OPEN';
    const mins = settings?.adminAutoLockMinutes ?? adminStatus?.adminAutoLockMinutes ?? 5;
    if (!adminToken || activeLevel === 'OPEN' || mins <= 0) return;

    const maxIdleMs = mins * 60_000;
    lastActivityRef.current = Date.now();

    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    const checkIdle = () => {
      if (Date.now() - lastActivityRef.current >= maxIdleMs) {
        handleLockNow();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdle();
      }
    };

    window.addEventListener('pointerdown', bump, { passive: true });
    window.addEventListener('keydown', bump);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(checkIdle, 15_000);
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [adminToken, settings?.adminSecurityLevel, settings?.adminAutoLockMinutes, adminStatus?.securityLevel, adminStatus?.adminAutoLockMinutes, handleLockNow]);

  const handleBiometricVerify = useCallback(
    async (silentIfGestureBlocked = false) => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        const res = await adminApi.authenticateWithBiometrics();
        onAdminAuthenticated(res.token, res.recognizedDevice);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Biometric recognition failed';
        // Many browsers block automatic WebAuthn prompts without a button tap; keep UI calm if auto-triggered
        if (silentIfGestureBlocked && /gesture|allowed|notallowed|abort/i.test(msg)) {
          setAuthError(null);
        } else {
          setAuthError(msg);
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [onAdminAuthenticated]
  );

  const handleQuickEnter = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await adminApi.quickEnter();
      setManualLock(false);
      onAdminAuthenticated(res.token, 'Open Access Session');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to enter Admin console');
    } finally {
      setAuthBusy(false);
    }
  }, [onAdminAuthenticated]);

  // Automatic Owner Entry on load:
  // - In OPEN mode (default right now): instant frictionless entry unless manually locked
  // - In BIOMETRIC/FORTRESS mode: trigger Face ID / Fingerprint recognition if enrolled
  useEffect(() => {
    if (adminToken || statusLoading || autoScanAttemptedRef.current) return;
    const level = adminStatus?.securityLevel || 'OPEN';
    if (level === 'OPEN' && !manualLock) {
      autoScanAttemptedRef.current = true;
      handleQuickEnter();
      return;
    }
    if (
      (level === 'BIOMETRIC' || level === 'FORTRESS') &&
      adminStatus?.hasHardwarePasskeys &&
      bioSupport.webAuthnSupported
    ) {
      autoScanAttemptedRef.current = true;
      handleBiometricVerify(true);
    }
  }, [
    adminToken,
    statusLoading,
    manualLock,
    adminStatus?.securityLevel,
    adminStatus?.hasHardwarePasskeys,
    bioSupport.webAuthnSupported,
    handleBiometricVerify,
    handleQuickEnter,
  ]);

  const handleEnrollBiometrics = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await adminApi.enrollMasterPasskey({
        email: enrollEmail.trim() || undefined,
        recoveryPasscode: passcodeInput,
        ownerSeal: ownerSealInput.trim() || undefined,
        deviceLabel: enrollDeviceLabel.trim() || 'Primary Operator Device',
      });
      setPasscodeInput('');
      setOwnerSealInput('');
      setIssuedRecoveryKey(res.recoveryKey);
      await checkAdminStatus();
      onAdminAuthenticated(res.token, res.passkey.deviceLabel);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to register hardware biometric passkey'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLegacyBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await adminApi.legacyBootstrap(
        passcodeInput,
        ownerSealInput.trim() || undefined
      );
      setPasscodeInput('');
      setOwnerSealInput('');
      await checkAdminStatus();
      onAdminAuthenticated(res.token, 'Operator Console');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to set admin password');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasscodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await adminApi.legacyLogin(
        passcodeInput,
        ownerSealInput.trim() || undefined,
        recoveryEmailInput.trim() || undefined
      );
      setPasscodeInput('');
      setOwnerSealInput('');
      onAdminAuthenticated(res.token, 'Owner Passcode Session');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify Admin passcode');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePatternUnlock = async (pattern: number[]) => {
    setAuthError(null);
    setPatternLoginError(null);
    setAuthBusy(true);
    try {
      const res = await adminApi.patternLogin(pattern);
      setPatternLoginError(null);
      setShowBackupPassOnPattern(false);
      onAdminAuthenticated(res.token, 'Pattern Lock Session');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wrong pattern. Try again.';
      setPatternLoginError(msg);
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRecoveryLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = adminStatus?.hasHardwarePasskeys
        ? await adminApi.recoveryLogin({
            passcode: passcodeInput,
            recoveryKey: recoveryKeyInput.trim() || undefined,
            email: recoveryEmailInput.trim() || undefined,
            ownerSeal: ownerSealInput.trim() || undefined,
          })
        : await adminApi.legacyLogin(
            passcodeInput,
            ownerSealInput.trim() || undefined,
            recoveryEmailInput.trim() || undefined
          );
      setPasscodeInput('');
      setRecoveryKeyInput('');
      setOwnerSealInput('');
      onAdminAuthenticated(res.token, 'Recovery Session');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Recovery verification failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleExportDataset = async (dataset: AdminExportDataset, format: 'csv' | 'json') => {
    if (!adminToken) return;
    const key = `${dataset}-${format}`;
    setExportBusy(key);
    setDashError(null);
    setDashNotice(null);
    try {
      const filename = await adminApi.downloadDatabaseExport(adminToken, dataset, format);
      setDashNotice(`Exported ${filename} cleanly from SQLite store.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Database export failed');
    } finally {
      setExportBusy(null);
    }
  };

  const queueEscrows = useMemo(() => {
    if (queueFilter === 'HOLDING_ONLY') {
      return escrows.filter((e) => e.settlementMode === 'OPERATOR_HOLDING');
    }
    return escrows;
  }, [escrows, queueFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const railsText = formatReceivingRailsEntries(u.receivingRails)
        .map((r) => `${r.label} ${r.value}`)
        .join(' ')
        .toLowerCase();
      return (
        u.fullName.toLowerCase().includes(q) ||
        (u.nickname || '').toLowerCase().includes(q) ||
        u.identifier.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.walletAddress.toLowerCase().includes(q) ||
        railsText.includes(q) ||
        (u.supportProfile?.phoneNumber || '').toLowerCase().includes(q) ||
        (u.supportProfile?.cityRegion || '').toLowerCase().includes(q) ||
        (u.supportProfile?.telegramHandle || '').toLowerCase().includes(q) ||
        (u.supportProfile?.idNumberRef || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch]);

  const revenueTotals = useMemo(() => {
    const totals: Partial<Record<CurrencyCode, number>> = {};
    feeRevenues.forEach((r) => {
      totals[r.currency] = Number(((totals[r.currency] || 0) + r.feeAmount).toFixed(8));
    });
    return Object.entries(totals) as [CurrencyCode, number][];
  }, [feeRevenues]);

  const holdingWaitingCount = useMemo(
    () =>
      escrows.filter(
        (e) =>
          e.settlementMode === 'OPERATOR_HOLDING' &&
          e.status !== 'COMPLETED' &&
          e.status !== 'REFUNDED' &&
          e.status !== 'CANCELLED'
      ).length,
    [escrows]
  );

  const feePercentLabel = settings
    ? String(Number((settings.cryptoSellerFeeRate * 100).toFixed(2)))
    : '1';
  const extFeePercentLabel = settings
    ? String(Number(((settings.externalTransferFeeRate ?? 0.06) * 100).toFixed(2)))
    : '6';

  const handleUpdateModeSettings = async (patch: {
    defaultSettlementMode?: SettlementMode;
    allowUserModeSelection?: boolean;
    cryptoSellerFeeRate?: number;
    externalTransferFeeRate?: number;
    platformFrozen?: boolean;
    platformFreezeReason?: string;
    allowSandboxDemo?: boolean;
    activeHoldingAccountId?: string;
  }) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateSettings(adminToken, patch);
      setSettings(res.settings);
      if (patch.cryptoSellerFeeRate !== undefined) {
        setFeePercentInput(String(Number((res.settings.cryptoSellerFeeRate * 100).toFixed(2))));
      }
      if (patch.externalTransferFeeRate !== undefined) {
        setExtFeePercentInput(
          String(Number(((res.settings.externalTransferFeeRate ?? 0.06) * 100).toFixed(2)))
        );
      }
      settingsDraftDirtyRef.current = false;
      onPlatformDataChanged();
      setDashNotice('Operator platform governance settings updated.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update settings');
    }
  };

  const handleAddHoldingAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.createHoldingAccount(adminToken, {
        label: newLabel,
        rail: newRail,
        accountName: newAccName,
        accountNumber: newAccNumber,
        notes: newAccNotes || undefined,
        makeActive: true,
      });
      setSettings(res.settings);
      setNewLabel('');
      setNewAccName('');
      setNewAccNumber('');
      setNewAccNotes('');
      onPlatformDataChanged();
      setDashNotice(`Added and activated holding account "${res.account.label}".`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to create holding account');
    }
  };

  const handleSaveHoldingEdit = async (accId: string) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateHoldingAccount(adminToken, accId, {
        label: editLabel,
        accountName: editAccName,
        accountNumber: editAccNumber,
        notes: editNotes,
      });
      setSettings(res.settings);
      setEditingAccId(null);
      onPlatformDataChanged();
      setDashNotice('Holding account details updated.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to update account');
    }
  };

  const handleDeleteHoldingAccount = async (accId: string) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.deleteHoldingAccount(adminToken, accId);
      setSettings(res.settings);
      onPlatformDataChanged();
      setDashNotice('Holding account removed.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Cannot delete holding account');
    }
  };

  const handleHoldingAction = async (
    escrowId: string,
    action: 'CONFIRM_HELD' | 'DISPATCH_PAYOUT'
  ) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.holdingAction(adminToken, escrowId, {
        action,
        payoutReference: action === 'DISPATCH_PAYOUT' ? payoutRefs[escrowId] || '' : undefined,
      });
      setEscrows((prev) => prev.map((e) => (e.id === res.escrow.id ? res.escrow : e)));
      setFeeRevenues(res.feeRevenues);
      onPlatformDataChanged();
      setDashNotice(
        action === 'CONFIRM_HELD'
          ? `Confirmed funds held in your account for ${escrowId}.`
          : `Dispatched payout for ${escrowId} and completed escrow.`
      );
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleSwitchEscrowMode = async (escrowId: string, mode: SettlementMode) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.switchEscrowMode(adminToken, escrowId, mode);
      setEscrows((prev) => prev.map((e) => (e.id === res.escrow.id ? res.escrow : e)));
      onPlatformDataChanged();
      setDashNotice(
        `Switched ${escrowId} to ${mode === 'OPERATOR_HOLDING' ? 'Operator Holding' : 'Direct P2P'}.`
      );
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Could not switch escrow mode');
    }
  };

  const handleVerifyEscrowReceipt = async (escrowId: string) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.verifyEscrowReceipt(adminToken, escrowId);
      setEscrows((prev) => prev.map((e) => (e.id === res.escrow.id ? res.escrow : e)));
      setDashNotice(`Receipt check (${res.receiptVerification.status}): ${res.receiptVerification.summary}`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to verify bank receipt right now');
    }
  };

  const handleForceEscrowAction = async (
    escrowId: string,
    action: 'FREEZE_TO_DISPUTE' | 'APPROVE_PROOF' | 'FORCE_REFUND_BUYER' | 'FORCE_RELEASE_PAYOUT'
  ) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.forceEscrowAction(adminToken, escrowId, { action });
      setEscrows((prev) => prev.map((e) => (e.id === res.escrow.id ? res.escrow : e)));
      setFeeRevenues(res.feeRevenues);
      onPlatformDataChanged();
      setDashNotice(`Executed ${action.replace(/_/g, ' ')} on ${escrowId}.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Force action failed');
    }
  };

  const handleSaveUserSupport = async (userId: string, kycTier?: 0 | 1 | 2) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateUserSupport(adminToken, userId, {
        kycTier,
        supportNotes: noteDrafts[userId] || '',
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      setDashNotice(`Updated support record for ${res.user.fullName}.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to save user support record');
    }
  };

  const openUserDossier = async (userId: string) => {
    if (!adminToken) return;
    setDossierOpen(true);
    setDossierLoading(true);
    setDossierError(null);
    try {
      const data = await adminApi.getUserDetails(adminToken, userId);
      setSelectedUserDossier(data);
      setNoteDrafts((prev) => ({
        ...prev,
        [userId]: prev[userId] ?? data.user.supportProfile?.supportNotes ?? '',
      }));
    } catch (err) {
      setDossierError(err instanceof Error ? err.message : 'Could not load user details.');
    } finally {
      setDossierLoading(false);
    }
  };

  const handleUserGovernanceControl = async (
    userId: string,
    patch: {
      role?: 'TRADER' | 'MERCHANT' | 'ARBITRATOR';
      kycTier?: 0 | 1 | 2;
      isFrozen?: boolean;
      frozenReason?: string;
      revokeSessions?: boolean;
      resetDeviceLock?: boolean;
      clearStrikesAndCooldown?: boolean;
    },
    noticeLabel: string
  ) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      if (patch.resetDeviceLock) {
        const resetRes = await adminApi.resetUserDeviceLock(adminToken, userId, 'Admin Lost Phone Reset');
        setUsers((prev) => prev.map((u) => (u.id === userId ? resetRes.user : u)));
        if (dossierOpen && selectedUserDossier?.user.id === userId) {
          void openUserDossier(userId);
        }
        const clearedNote =
          resetRes.clearedFields.length > 0
            ? `Cleared ${resetRes.clearedFields.join(' & ')}.`
            : 'No device lock was active; old sessions rotated.';
        setDashNotice(`${noticeLabel} (${clearedNote})`);
        void loadDashboard(adminToken);
        return;
      }
      const res = await adminApi.updateUserControl(adminToken, userId, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      if (dossierOpen && selectedUserDossier?.user.id === userId) {
        void openUserDossier(userId);
      }
      setDashNotice(noticeLabel);
      void loadDashboard(adminToken);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to apply action');
    }
  };

  const handleBanEntitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.banEntity(adminToken, {
        type: banType,
        value: banTarget.trim(),
        reason: banReason.trim(),
      });
      setBannedEntities(res.bannedEntities);
      setUsers(res.users);
      setSecurityEvents(res.securityEvents);
      setBanTarget('');
      setBanReason('');
      setDashNotice(`Permanently banned ${banType} target.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to apply permanent ban');
    }
  };

  const handleQuickBanUser = async (u: AdminUserDirectoryEntry) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      if (u.isBanned) {
        const banEntry = bannedEntities.find((b) => b.type === 'USER' && b.value === u.id);
        if (!banEntry) return;
        const res = await adminApi.unbanEntity(adminToken, banEntry.id);
        setBannedEntities(res.bannedEntities);
        setUsers(res.users);
        setDashNotice(`Restored access for ${u.fullName}.`);
      } else {
        const res = await adminApi.banEntity(adminToken, {
          type: 'USER',
          value: u.id,
          label: `${u.fullName} (${u.identifier})`,
          reason: 'Permanently banned by Master Operator Admin.',
        });
        setBannedEntities(res.bannedEntities);
        setUsers(res.users);
        setSecurityEvents(res.securityEvents);
        setDashNotice(`Permanently banned account ${u.fullName}.`);
      }
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update user ban status');
    }
  };

  const handleUnbanEntity = async (banId: string) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.unbanEntity(adminToken, banId);
      setBannedEntities(res.bannedEntities);
      setUsers(res.users);
      setDashNotice('Ban entry removed.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to remove ban');
    }
  };

  const handleAddTrustedDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !extraDeviceLabel.trim()) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.addTrustedDevicePasskey(adminToken, extraDeviceLabel.trim());
      setPasskeys(res.passkeys);
      setExtraDeviceLabel('');
      setDashNotice('New trusted biometric device bound to Master Operator Portal.');
    } catch (err) {
      setDashError(
        err instanceof Error ? err.message : 'Unable to register secondary biometric device'
      );
    }
  };

  const handleRemovePasskey = async (id: string) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.removePasskey(adminToken, id);
      setPasskeys(res.passkeys);
      setDashNotice('Removed biometric passkey device.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to remove passkey');
    }
  };

  const handleControlP2POffer = async (
    offerId: string,
    action: 'PAUSE' | 'RESUME' | 'DELETE'
  ) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.controlP2POffer(adminToken, offerId, action);
      setP2pOffers(res.p2pOffers);
      setDashNotice(`Executed ${action} on P2P offer ${offerId}.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update P2P offer');
    }
  };

  const handleRevokeOtherSessions = async () => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.revokeOtherSessions(adminToken);
      setAdminSessions(res.adminSessions);
      setDashNotice(`Revoked ${res.revokedCount} other Admin session(s).`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to revoke other Admin sessions');
    }
  };

  const handleRotateRecoveryKey = async () => {
    if (!adminToken) return;
    setRotatingRecovery(true);
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.rotateRecoveryKey(adminToken);
      setSettings(res.settings);
      setGeneratedRecoveryKey(res.recoveryKey);
      setCopiedGenRecovery(false);
      await checkAdminStatus();
      setDashNotice('New backup recovery key created. Save it somewhere safe right now.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to create recovery key');
    } finally {
      setRotatingRecovery(false);
    }
  };

  const handleRevokeSingleSession = async (jti: string) => {
    if (!adminToken) return;
    setRevokingSessionJti(jti);
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.revokeSessionByJti(adminToken, jti);
      setAdminSessions(res.adminSessions);
      setDashNotice(`Signed out device session ${jti}.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to sign out that device');
    } finally {
      setRevokingSessionJti(null);
    }
  };

  const handleUpdateSecurityLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (
      securityDraftLevel === 'PATTERN' &&
      !settings?.hasPatternConfigured &&
      !draftPatternConfirmed
    ) {
      setDashError('Draw and confirm your pattern (at least 5 dots) before turning on Pattern Lock.');
      return;
    }
    setSavingSecurityLevel(true);
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateSecurityLevel(adminToken, {
        securityLevel: securityDraftLevel,
        allowAnyAdminDevice: allowAnyDeviceDraft,
        newPasscode: newAdminPasscode.trim() || undefined,
        newPattern: draftPatternConfirmed || undefined,
        autoLockMinutes: autoLockDraftMinutes,
        ownerEmail: newOwnerEmail.trim() || undefined,
      });
      setSettings(res.settings);
      securityDraftDirtyRef.current = false;
      setSecurityDraftDirty(false);
      setSecurityDraftLevel(res.settings?.adminSecurityLevel || securityDraftLevel);
      setAllowAnyDeviceDraft(res.settings?.allowAnyAdminDevice !== false);
      setAutoLockDraftMinutes(res.settings?.adminAutoLockMinutes ?? autoLockDraftMinutes);
      if (res.token) {
        onAdminAuthenticated(res.token);
      }
      if (Array.isArray(res.adminSessions)) {
        setAdminSessions(res.adminSessions);
      }
      setNewAdminPasscode('');
      setDraftPatternFirst(null);
      setDraftPatternConfirmed(null);
      setSetupPatternStep('FIRST');
      setPatternSetupError(null);
      await checkAdminStatus();
      const labels: Record<AdminSecurityLevel, string> = {
        OPEN: 'Open Mode (Free Instant Entry)',
        PATTERN: 'Pattern Lock (Phone Easy)',
        PASSCODE: 'Password Lock',
        BIOMETRIC: 'Face ID + Password',
        FORTRESS: 'Maximum Lock',
      };
      const extra =
        res.revokedOthers && res.revokedOthers > 0
          ? ` Signed out ${res.revokedOthers} older session(s) automatically.`
          : '';
      setDashNotice(`Admin security updated to: ${labels[securityDraftLevel]}.${extra}`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update Admin security level');
    } finally {
      setSavingSecurityLevel(false);
    }
  };

  const handleCreateFeeWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !fwLabel.trim() || !fwAddress.trim()) return;
    setFwBusy(true);
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.createFeeWallet(adminToken, {
        label: fwLabel.trim(),
        currency: fwCurrency,
        network: fwNetwork,
        address: fwAddress.trim(),
        notes: fwNotes.trim() || undefined,
        isActive: true,
      });
      setSettings(res.settings);
      setFwLabel('');
      setFwAddress('');
      setFwNotes('');
      setDashNotice(
        `Saved ${fwCurrency} (${fwNetwork}) fee wallet "${res.feeWallet.label}" and set it active.`
      );
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to save fee wallet address');
    } finally {
      setFwBusy(false);
    }
  };

  const handleSetFeeWalletActive = async (w: FeeCollectionWalletItem) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateFeeWallet(adminToken, w.id, { isActive: !w.isActive });
      setSettings(res.settings);
      setDashNotice(
        !w.isActive
          ? `Now routing ${w.currency} (${w.network}) fees to "${w.label}".`
          : `Paused fee wallet "${w.label}".`
      );
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update fee wallet');
    }
  };

  const handleDeleteFeeWallet = async (w: FeeCollectionWalletItem) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.deleteFeeWallet(adminToken, w.id);
      setSettings(res.settings);
      setDashNotice(`Removed fee wallet "${w.label}".`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to delete fee wallet');
    }
  };

  // ---------------- AUTHENTICATION GATE ----------------
  if (!adminToken) {
    const securityLevel: AdminSecurityLevel = adminStatus?.securityLevel || 'OPEN';
    const hasPasskeys = Boolean(adminStatus?.hasHardwarePasskeys);
    const enrollmentLocked = Boolean(adminStatus?.masterEnrollmentLocked);
    const needsFirstRunEnrollment =
      !statusLoading &&
      (securityLevel === 'BIOMETRIC' || securityLevel === 'FORTRESS') &&
      !hasPasskeys &&
      !enrollmentLocked &&
      !adminStatus?.bootstrapClaimed;

    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-emerald-900/50 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
          <Fingerprint className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            {securityLevel === 'OPEN'
              ? 'Operator Command · Open Access'
              : securityLevel === 'PATTERN'
              ? 'Operator Command · Pattern Lock'
              : securityLevel === 'PASSCODE'
              ? 'Operator Command · Passcode Lock'
              : securityLevel === 'FORTRESS'
              ? 'Operator Command · Fortress Lock'
              : 'Master Operator Biometric Gate'}
          </span>
        </div>

        <h1 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          {securityLevel === 'OPEN'
            ? 'Enter Admin Command'
            : securityLevel === 'PATTERN'
            ? showBackupPassOnPattern
              ? 'Use Backup Password'
              : 'Draw Your Pattern'
            : securityLevel === 'PASSCODE'
            ? 'Enter Admin Password'
            : needsFirstRunEnrollment
            ? 'Enroll Your Exclusive Biometric Identity'
            : hasPasskeys
            ? 'Verify Master Operator Identity'
            : 'Operator Sign In'}
        </h1>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {securityLevel === 'OPEN'
            ? 'Free mode is on so you can enter right away and manage P2P orders, payments, and users. You can add a pattern, password, or Face ID anytime later.'
            : securityLevel === 'PATTERN'
            ? showBackupPassOnPattern
              ? 'Enter your backup Admin password if you forgot your pattern.'
              : 'Swipe across the dots you saved to open Admin on your phone.'
            : securityLevel === 'PASSCODE'
            ? 'Enter your Admin password to open the app.'
            : needsFirstRunEnrollment
            ? 'Set up Face ID or Fingerprint once on this device. After that, only your device can enter.'
            : hasPasskeys
            ? 'Unlock with your Face ID, Fingerprint, or Admin password.'
            : 'Enter your Admin login details to open the app.'}
        </p>

        {authError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {authError}
          </div>
        )}

        {statusLoading ? (
          <div className="mt-6 h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : securityLevel === 'OPEN' ? (
          <div className="mt-5 space-y-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleQuickEnter}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-50"
            >
              <ShieldCheck className="h-5 w-5" />
              {authBusy ? 'Opening Admin...' : 'Open Admin Now'}
            </button>
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Free entry mode is on · Works from any of your phones or laptops · Add a pattern, password, or Face ID anytime inside Safety &amp; Lock.
            </p>
          </div>
        ) : securityLevel === 'PATTERN' && adminStatus?.hasPatternConfigured !== false && !showBackupPassOnPattern ? (
          <div className="mt-5 space-y-4">
            <AdminPatternPad
              mode="unlock"
              minDots={5}
              disabled={authBusy}
              errorText={patternLoginError}
              onComplete={(pattern) => {
                void handlePatternUnlock(pattern);
              }}
            />
            <button
              type="button"
              onClick={() => {
                setShowBackupPassOnPattern(true);
                setAuthError(null);
                setPatternLoginError(null);
              }}
              className="w-full text-center text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Use backup password instead
            </button>
          </div>
        ) : securityLevel === 'PATTERN' || securityLevel === 'PASSCODE' ? (
          <form onSubmit={handlePasscodeLogin} className="mt-5 space-y-3">
            <input
              type="password"
              required
              autoFocus
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder={securityLevel === 'PATTERN' ? 'Enter backup Admin password...' : 'Enter Admin password...'}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {authBusy ? 'Unlocking...' : 'Unlock Admin Command'}
            </button>
            {securityLevel === 'PATTERN' && adminStatus?.hasPatternConfigured !== false && (
              <button
                type="button"
                onClick={() => {
                  setShowBackupPassOnPattern(false);
                  setAuthError(null);
                }}
                className="w-full text-center text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Back to Pattern Lock
              </button>
            )}
          </form>
        ) : needsFirstRunEnrollment ? (
          bioSupport.webAuthnSupported ? (
            <form onSubmit={handleEnrollBiometrics} className="mt-5 space-y-3">
              {adminStatus?.envEmailConfigured && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Authorized Operator Email (ETHIO_ESCROW_ADMIN_EMAIL)
                  </label>
                  <input
                    type="email"
                    required
                    value={enrollEmail}
                    onChange={(e) => setEnrollEmail(e.target.value)}
                    placeholder="owner@domain.com"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              {adminStatus?.envOwnerSealConfigured && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Hardware Owner Seal Key (ETHIO_ESCROW_OWNER_SEAL)
                  </label>
                  <input
                    type="password"
                    required
                    value={ownerSealInput}
                    onChange={(e) => setOwnerSealInput(e.target.value)}
                    placeholder="Enter secret Owner Seal..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  This Device Label
                </label>
                <input
                  type="text"
                  required
                  value={enrollDeviceLabel}
                  onChange={(e) => setEnrollDeviceLabel(e.target.value)}
                  placeholder="e.g., Owner Pixel Fingerprint / MacBook Touch ID"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {adminStatus?.envPasscodeConfigured
                    ? 'Server Admin Passcode (ETHIO_ESCROW_ADMIN_PASSCODE)'
                    : 'Backup Emergency Recovery Password (min 12 chars)'}
                </label>
                <input
                  type="password"
                  required
                  minLength={adminStatus?.envPasscodeConfigured ? 8 : 12}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={
                    adminStatus?.envPasscodeConfigured
                      ? 'Enter configured server Admin passcode...'
                      : 'Minimum 12 characters...'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
              >
                <Fingerprint className="h-5 w-5" />
                {authBusy
                  ? 'Waiting for Face ID / Fingerprint...'
                  : 'Bind Face ID / Fingerprint & Lock Master Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLegacyBootstrap} className="mt-5 space-y-3">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                This browser does not expose WebAuthn biometrics. Set a 12+ character operator password or open /admin on a biometric-capable phone/laptop.
              </div>
              <input
                type="password"
                required
                minLength={12}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="New Operator Password (min 12 chars)..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                {authBusy ? 'Initializing...' : 'Claim Operator Access'}
              </button>
            </form>
          )
        ) : hasPasskeys ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              Hardware Biometric Lock Active · Exclusive Owner Access Only
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={() => handleBiometricVerify(false)}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-50"
            >
              <Fingerprint className="h-5 w-5" />
              {authBusy
                ? 'Verifying Biometrics...'
                : 'Unlock with Face ID / Fingerprint'}
            </button>

            <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Or Unlock With Owner Passcode (Any Device / Browser)
              </div>
              <form onSubmit={handlePasscodeLogin} className="space-y-2.5">
                {adminStatus?.envEmailConfigured && (
                  <input
                    type="email"
                    required
                    value={recoveryEmailInput}
                    onChange={(e) => setRecoveryEmailInput(e.target.value)}
                    placeholder="Authorized Operator Email"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                )}
                {adminStatus?.envOwnerSealConfigured && (
                  <input
                    type="password"
                    required
                    value={ownerSealInput}
                    onChange={(e) => setOwnerSealInput(e.target.value)}
                    placeholder="Hardware Owner Seal Key"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                )}
                <input
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Operator Passcode"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {authBusy ? 'Verifying...' : 'Unlock with Owner Passcode'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => setShowRecoveryForm((v) => !v)}
                className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
              >
                {showRecoveryForm
                  ? 'Hide Emergency Master Key Form'
                  : 'Use Master Recovery Key (EE-OP-...)'}
              </button>

              {showRecoveryForm && (
                <form onSubmit={handleRecoveryLogin} className="mt-2 space-y-2.5">
                  <input
                    type="password"
                    required
                    value={recoveryKeyInput}
                    onChange={(e) => setRecoveryKeyInput(e.target.value)}
                    placeholder="Master Recovery Key (EE-OP-...)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Verify With Master Recovery Key
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleRecoveryLogin} className="mt-4 space-y-3">
            {adminStatus?.envEmailConfigured && (
              <input
                type="email"
                required
                value={recoveryEmailInput}
                onChange={(e) => setRecoveryEmailInput(e.target.value)}
                placeholder="Authorized Operator Email..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            )}
            {adminStatus?.envOwnerSealConfigured && (
              <input
                type="password"
                required
                value={ownerSealInput}
                onChange={(e) => setOwnerSealInput(e.target.value)}
                placeholder="Hardware Owner Seal Key..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            )}
            <input
              type="password"
              required
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter operator passcode..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {authBusy ? 'Verifying...' : 'Unlock Operator Console'}
            </button>
          </form>
        )}
      </div>
    );
  }

  // ---------------- AUTHENTICATED MASTER OPERATOR DASHBOARD ----------------
  return (
    <div className="space-y-6">
      {/* One-time Recovery Key Display right after Master Biometric Enrollment */}
      {issuedRecoveryKey && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-700 dark:bg-amber-950/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-display text-sm font-bold text-amber-900 dark:text-amber-300">
                Save Your One-Time Master Emergency Recovery Key
              </div>
              <p className="mt-1 text-amber-800 dark:text-amber-200">
                Store this offline in a safe place. It is shown only once and lets you regain access if you ever lose all biometric devices.
              </p>
              <div className="mt-2 inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-mono text-xs font-bold text-slate-900 dark:border-amber-700 dark:bg-slate-950 dark:text-amber-200">
                <span className="break-all">{issuedRecoveryKey}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(issuedRecoveryKey).catch(() => undefined);
                    setCopiedRecovery(true);
                    setTimeout(() => setCopiedRecovery(false), 1800);
                  }}
                  className="text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              {copiedRecovery && (
                <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-400">
                  Copied!
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIssuedRecoveryKey(null)}
              className="rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40"
            >
              I Saved It Safely
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Ethio-Escrow Admin
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Payments, Live Orders &amp; Safety
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Choose how users pay, manage your bank accounts, help users, block scammers, and track your{' '}
            {feePercentLabel}% fee earnings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastSyncedAt && (
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Updated {lastSyncedAt}
            </span>
          )}
          <button
            type="button"
            onClick={() => setLiveAutoSync((prev) => !prev)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              liveAutoSync
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${liveAutoSync ? 'text-emerald-600 dark:text-emerald-400' : ''}`} />
            {liveAutoSync ? 'Auto Refresh: ON' : 'Auto Refresh: OFF'}
          </button>
          <button
            type="button"
            disabled={loadingDash}
            onClick={() => loadDashboard(adminToken)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {(settings?.adminSecurityLevel || adminStatus?.securityLevel || 'OPEN') !== 'OPEN' && (
            <button
              type="button"
              onClick={handleLockNow}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Now
            </button>
          )}
          <button
            type="button"
            onClick={handleLockNow}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>

      {settings && (
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <span>Admin Lock Level:</span>
                <span
                  className={
                    (settings.adminSecurityLevel || 'OPEN') === 'OPEN'
                      ? 'text-amber-700 dark:text-amber-400'
                      : (settings.adminSecurityLevel || 'OPEN') === 'PASSCODE'
                      ? 'text-sky-700 dark:text-sky-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {settings.adminSecurityLevel === 'FORTRESS'
                    ? '5 · Maximum Lock'
                    : settings.adminSecurityLevel === 'BIOMETRIC'
                    ? '4 · Face ID / Fingerprint + Password'
                    : settings.adminSecurityLevel === 'PASSCODE'
                    ? '3 · Password Lock'
                    : settings.adminSecurityLevel === 'PATTERN'
                    ? '2 · Pattern Lock (Phone Easy)'
                    : '1 · Open Mode (Free Now)'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {settings.adminSecurityLevel === 'OPEN' || !settings.adminSecurityLevel
                  ? 'Free to enter right now. Whenever you are ready, add a password, Face ID, or full lock.'
                  : 'Admin lock is turned on. You can change it anytime.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSection('security')}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-800"
          >
            <Lock className="h-3.5 w-3.5" />
            {(settings.adminSecurityLevel || 'OPEN') === 'OPEN'
              ? 'Add Password / Lock Later'
              : 'Change Lock Level'}
          </button>
        </section>
      )}

      {settings?.platformFrozen && (
        <div className="rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200">
          <strong>GLOBAL EMERGENCY FREEZE ACTIVE:</strong> All new escrows, transitions, and withdrawals are currently paused.{' '}
          {settings.platformFreezeReason ? `Reason: ${settings.platformFreezeReason}` : ''}
        </div>
      )}

      {dashError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {dashError}
        </div>
      )}
      {dashNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {dashNotice}
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Default Settlement Route</div>
          <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {settings?.defaultSettlementMode === 'OPERATOR_HOLDING'
              ? 'Operator Holding'
              : 'Direct P2P'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {settings?.allowUserModeSelection ? 'Users can also switch' : 'Locked by operator'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Holding Escrows</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
            {holdingWaitingCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {escrows.length} total escrows
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {feePercentLabel}% Crypto Seller Fees
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {revenueTotals.length === 0
              ? '0.00 collected'
              : revenueTotals.map(([c, amt]) => `${amt} ${c}`).join(' · ')}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {feeRevenues.length} settled trades
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Firewall &amp; SQLite Store</div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {passkeys.length} Key{passkeys.length === 1 ? '' : 's'} · {bannedEntities.length} Banned
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {dbDiagnostics
              ? `${dbDiagnostics.engine} · ${(dbDiagnostics.dbFileSizeBytes / 1024).toFixed(0)} KB`
              : `${securityEvents.length} security events logged`}
          </div>
        </div>
      </div>

      {/* Prominent 1-Click Global Settlement Mode Switcher */}
      {settings && (
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <ArrowRightLeft className="h-4 w-4" />
              How Users Pay (1-Click Switch)
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Switch anytime between users paying each other directly or paying into your bank account first.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleUpdateModeSettings({ defaultSettlementMode: 'DIRECT_P2P' })}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                settings.defaultSettlementMode === 'DIRECT_P2P'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              1. Users Pay Each Other
            </button>
            <button
              type="button"
              onClick={() => handleUpdateModeSettings({ defaultSettlementMode: 'OPERATOR_HOLDING' })}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                settings.defaultSettlementMode === 'OPERATOR_HOLDING'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              2. Users Pay My Bank Account
            </button>
            <button
              type="button"
              onClick={() =>
                handleUpdateModeSettings({ allowUserModeSelection: !settings.allowUserModeSelection })
              }
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {settings.allowUserModeSelection ? 'Users Can Switch' : 'Locked by Me'}
            </button>
          </div>
        </section>
      )}

      {/* Admin Sub-Navigation */}
      <div className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex sm:flex-wrap">
        {(
          [
            { id: 'queue', label: 'Payments', Icon: ArrowRightLeft },
            { id: 'monitor', label: 'Live Orders', Icon: Activity },
            { id: 'accounts', label: 'Bank & Fees', Icon: Landmark },
            { id: 'users', label: 'Users', Icon: Users },
            { id: 'revenue', label: `Earnings (${feePercentLabel}%)`, Icon: Coins },
            { id: 'security', label: 'Safety & Lock', Icon: Shield },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              section === id
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* SECTION 1: Payments Queue */}
      {section === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Payments &amp; Payouts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                See who paid, confirm money arrived in your bank, and send payouts to the right person.
              </p>
            </div>
            <div className="flex gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setQueueFilter('HOLDING_ONLY')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium ${
                  queueFilter === 'HOLDING_ONLY'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Operator Holding Only
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('ALL')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium ${
                  queueFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Escrows ({escrows.length})
              </button>
            </div>
          </div>

          {queueEscrows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              No escrows match this view yet. Switch to &ldquo;All Escrows&rdquo; or enable Operator Holding Mode
              under &ldquo;Mode &amp; Holding Accounts&rdquo;.
            </div>
          ) : (
            <div className="space-y-4">
              {queueEscrows.map((esc) => {
                const isFinal =
                  esc.status === 'COMPLETED' || esc.status === 'REFUNDED' || esc.status === 'CANCELLED';
                const buyerUser = users.find((u) => u.id === esc.buyerId);
                const sellerUser = users.find((u) => u.id === esc.sellerId);
                const escFeePct = ((esc.sellerServiceFeeRate ?? 0.01) * 100).toFixed(1);

                return (
                  <div
                    key={esc.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                          <span>{esc.id}</span>
                          <span>·</span>
                          <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                            {esc.settlementMode === 'OPERATOR_HOLDING' ? 'OPERATOR HOLDING' : 'DIRECT P2P'}
                          </span>
                          <span>·</span>
                          <span>{esc.status}</span>
                          {esc.operatorHoldingStage && esc.operatorHoldingStage !== 'NONE' && (
                            <>
                              <span>·</span>
                              <span className="text-amber-700 dark:text-amber-400">
                                {esc.operatorHoldingStage.replace(/_/g, ' ')}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                          {esc.title}
                        </h3>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {esc.amount.toLocaleString()} {esc.currency}
                          {esc.fiatEquivalentEtb ? ` (≈ ${esc.fiatEquivalentEtb.toLocaleString()} ETB)` : ''}
                        </div>
                        {(esc.sellerServiceFeeAmount || 0) > 0 && (
                          <div className="space-y-0.5 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                            <div>
                              {escFeePct}% Fee
                              {esc.feeSplitPayer === 'BUYER'
                                ? ' (Buyer)'
                                : esc.feeSplitPayer === 'SPLIT_50_50'
                                ? ' (50/50)'
                                : ''}
                              : {esc.sellerServiceFeeAmount} {esc.currency} · Net Payout:{' '}
                              <strong className="text-emerald-700 dark:text-emerald-400">
                                {esc.netRecipientAmount} {esc.currency}
                              </strong>
                            </div>
                            {esc.buyerTotalDue !== undefined && esc.buyerTotalDue > esc.amount && (
                              <div>
                                Buyer Total Locked:{' '}
                                <strong className="text-slate-900 dark:text-slate-100">
                                  {esc.buyerTotalDue.toLocaleString()} {esc.currency}
                                </strong>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                      <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          1. Payer (Sender)
                        </div>
                        <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                          {esc.buyerName}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {buyerUser?.supportProfile?.phoneNumber || buyerUser?.identifier || esc.buyerId}
                        </div>
                        {esc.etbPaymentMemo && (
                          <div className="mt-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                            Memo: {esc.etbPaymentMemo}
                          </div>
                        )}
                        {esc.proofReference && (
                          <div className="mt-1 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                            Proof Ref: {esc.proofReference}
                          </div>
                        )}
                        {esc.receiptVerificationUrl && (
                          <a
                            href={esc.receiptVerificationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            Verify Bank Receipt <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {esc.proofReference && (
                          <div className="mt-1.5 space-y-1">
                            {esc.receiptVerification && (
                              <div
                                className={`text-[11px] font-semibold ${
                                  esc.receiptVerification.status === 'VERIFIED'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : esc.receiptVerification.status === 'MISMATCH' ||
                                      esc.receiptVerification.status === 'BLOCKED_DOMAIN'
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                Portal: {esc.receiptVerification.status}
                                {esc.smsSenderVerified && esc.smsSender ? ` · SMS [${esc.smsSender}]` : ''}
                              </div>
                            )}
                            {esc.receiptVerification?.mismatchReasons?.length ? (
                              <div className="text-[10px] text-red-700 dark:text-red-400">
                                {esc.receiptVerification.mismatchReasons.join(' ')}
                              </div>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => handleVerifyEscrowReceipt(esc.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Re-Verify Bank Receipt
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          2. Operator Holding Account
                        </div>
                        {esc.operatorHoldingAccountSnapshot ? (
                          <>
                            <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                              {esc.operatorHoldingAccountSnapshot.label}
                            </div>
                            <div className="text-slate-600 dark:text-slate-400">
                              {PAYMENT_RAIL_LABELS[esc.operatorHoldingAccountSnapshot.rail]}
                            </div>
                            <div className="mt-1 font-mono text-slate-800 dark:text-slate-200">
                              {esc.operatorHoldingAccountSnapshot.accountName} ·{' '}
                              {esc.operatorHoldingAccountSnapshot.accountNumber}
                            </div>
                          </>
                        ) : (
                          <div className="mt-1 text-slate-500 dark:text-slate-400">
                            Direct P2P (not routed to holding bank). Switch mode to route to your account.
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                          3. Going To (Verified Recipient)
                        </div>
                        <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                          {esc.sellerName} (ETB / Payout Recipient)
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {sellerUser?.supportProfile?.phoneNumber || sellerUser?.identifier}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                          {formatReceivingRailsEntries(esc.sellerReceivingRails)
                            .map((item) => `${item.label}: ${item.value}`)
                            .join(' | ') || `Wallet: ${sellerUser?.walletAddress || 'On file'}`}
                        </div>
                        {esc.nicheCategory === 'P2P_CRYPTO_EXCHANGE' && (
                          <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                            Net Crypto ({esc.netRecipientAmount ?? esc.amount} {esc.currency}) →{' '}
                            <strong>{esc.buyerName}</strong>
                          </div>
                        )}
                        {esc.operatorPayoutReference && (
                          <div className="mt-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Sent Ref: {esc.operatorPayoutReference}
                          </div>
                        )}
                      </div>
                    </div>

                    {!isFinal && (
                      <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleSwitchEscrowMode(
                                  esc.id,
                                  esc.settlementMode === 'OPERATOR_HOLDING'
                                    ? 'DIRECT_P2P'
                                    : 'OPERATOR_HOLDING'
                                )
                              }
                              className="min-h-[38px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              Switch to{' '}
                              {esc.settlementMode === 'OPERATOR_HOLDING'
                                ? 'Direct P2P'
                                : 'Operator Holding'}
                            </button>

                            {esc.operatorHoldingStage !== 'HELD_BY_OPERATOR' && (
                              <button
                                type="button"
                                onClick={() => handleHoldingAction(esc.id, 'CONFIRM_HELD')}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                              >
                                <Building2 className="h-3.5 w-3.5" />
                                Confirm Held in My Bank
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={payoutRefs[esc.id] || ''}
                              onChange={(e) =>
                                setPayoutRefs((prev) => ({ ...prev, [esc.id]: e.target.value }))
                              }
                              placeholder="Outbound TX / Bank Ref (min 4 chars)"
                              className="min-h-[38px] w-60 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <button
                              type="button"
                              disabled={(payoutRefs[esc.id] || '').trim().length < 4}
                              onClick={() => handleHoldingAction(esc.id, 'DISPATCH_PAYOUT')}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Dispatch to Recipient &amp; Complete
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/70">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Operator Override:
                          </span>
                          {esc.status !== 'DISPUTED' && (
                            <button
                              type="button"
                              onClick={() => handleForceEscrowAction(esc.id, 'FREEZE_TO_DISPUTE')}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                            >
                              Freeze to Dispute
                            </button>
                          )}
                          {(esc.status === 'CREATED' || esc.status === 'FUNDED') && (
                            <button
                              type="button"
                              onClick={() => handleForceEscrowAction(esc.id, 'APPROVE_PROOF')}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              Approve Proof
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleForceEscrowAction(esc.id, 'FORCE_REFUND_BUYER')}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                          >
                            Force Refund Funder
                          </button>
                          <button
                            type="button"
                            onClick={() => handleForceEscrowAction(esc.id, 'FORCE_RELEASE_PAYOUT')}
                            className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                          >
                            Force Release Payout
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: Global Settlement Mode Switcher & Holding Accounts CRUD */}
      {section === 'accounts' && settings && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Settlement Mode Switcher
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Switch effortlessly between Direct P2P and Operator Bank Holding, or let users choose per trade.
              </p>

              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateModeSettings({ defaultSettlementMode: 'DIRECT_P2P' })}
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      settings.defaultSettlementMode === 'DIRECT_P2P'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Direct P2P Default
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateModeSettings({ defaultSettlementMode: 'OPERATOR_HOLDING' })
                    }
                    className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      settings.defaultSettlementMode === 'OPERATOR_HOLDING'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Operator Holding Default
                  </button>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={settings.allowUserModeSelection}
                    onChange={(e) =>
                      handleUpdateModeSettings({ allowUserModeSelection: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Allow buyers/sellers to switch mode per escrow (uncheck to force default globally)</span>
                </label>

                <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Quick Fair Fee Presets (1 Tap)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Pick a balanced rate that keeps everyday traders happy while growing your earnings steadily.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {[
                        { label: 'Growth (0.5% / 3%)', inApp: 0.5, ext: 3.0 },
                        { label: 'Recommended · Gas-Safe (1% / 6%)', inApp: 1.0, ext: 6.0 },
                        { label: 'Higher Margin (2% / 8%)', inApp: 2.0, ext: 8.0 },
                      ].map((preset) => {
                        const isActive =
                          Math.abs((settings?.cryptoSellerFeeRate ?? 0.01) * 100 - preset.inApp) < 0.001 &&
                          Math.abs((settings?.externalTransferFeeRate ?? 0.06) * 100 - preset.ext) < 0.001;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setFeePercentInput(preset.inApp.toFixed(1));
                              setExtFeePercentInput(preset.ext.toFixed(1));
                              handleUpdateModeSettings({
                                cryptoSellerFeeRate: preset.inApp / 100,
                                externalTransferFeeRate: preset.ext / 100,
                              });
                            }}
                            className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              isActive
                                ? 'border-emerald-600 bg-emerald-700 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      In-App Service Fee (%) — P2P, Escrows &amp; Peer Sends (0%–25%, live: {feePercentLabel}%)
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="25"
                        value={feePercentInput}
                        onChange={(e) => {
                          settingsDraftDirtyRef.current = true;
                          setFeePercentInput(e.target.value);
                        }}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const pct = Number(feePercentInput);
                          if (!Number.isFinite(pct) || pct < 0 || pct > 25) {
                            setDashError('Enter an in-app fee between 0% and 25%.');
                            return;
                          }
                          handleUpdateModeSettings({ cryptoSellerFeeRate: pct / 100 });
                        }}
                        className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                      >
                        Save In-App Fee %
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      External Crypto Send Fee (%) — Bybit, MEXC, Binance &amp; Wallets (0%–25% + Gas, live: {extFeePercentLabel}%)
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="25"
                        value={extFeePercentInput}
                        onChange={(e) => {
                          settingsDraftDirtyRef.current = true;
                          setExtFeePercentInput(e.target.value);
                        }}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const pct = Number(extFeePercentInput);
                          if (!Number.isFinite(pct) || pct < 0 || pct > 25) {
                            setDashError('Enter an external fee between 0% and 25%.');
                            return;
                          }
                          handleUpdateModeSettings({ externalTransferFeeRate: pct / 100 });
                        }}
                        className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                      >
                        Save External Fee %
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const inApp = Number(feePercentInput);
                          const ext = Number(extFeePercentInput);
                          if (!Number.isFinite(inApp) || inApp < 0 || inApp > 25) {
                            setDashError('Enter an in-app fee between 0% and 25%.');
                            return;
                          }
                          if (!Number.isFinite(ext) || ext < 0 || ext > 25) {
                            setDashError('Enter an external fee between 0% and 25%.');
                            return;
                          }
                          handleUpdateModeSettings({
                            cryptoSellerFeeRate: inApp / 100,
                            externalTransferFeeRate: ext / 100,
                          });
                        }}
                        className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Save Both Fees
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Change either fee anytime (decimals allowed, e.g. 0, 1, 1.5, 2.25). Updates immediately across the Users app, P2P desk, withdrawals, and Terms.
                    </p>
                  </div>

                  <div className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <strong>Live Example (per 1,000 USDT):</strong> You earn{' '}
                    <strong className="font-mono">
                      {((Number(feePercentInput) || 0) * 10).toFixed(2).replace(/\.00$/, '')} USDT
                    </strong>{' '}
                    on an in-app trade/send,{' '}
                    <strong className="font-mono">
                      {((Number(extFeePercentInput) || 0) * 10).toFixed(2).replace(/\.00$/, '')} USDT
                    </strong>{' '}
                    + per-network gas buffer (<strong>0.10</strong> Base/Polygon, <strong>2.50</strong> TRC-20, <strong>3.50</strong> Ethereum) on an external send-out, and <strong>0 USDT</strong> on incoming deposits.
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                    Global Emergency Freeze &amp; Preview Sandbox Control
                  </div>
                  <input
                    type="text"
                    value={freezeReasonDraft}
                    onChange={(e) => {
                      settingsDraftDirtyRef.current = true;
                      setFreezeReasonDraft(e.target.value);
                    }}
                    placeholder="Reason shown to users if platform is frozen..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateModeSettings({
                          platformFrozen: !settings.platformFrozen,
                          platformFreezeReason: freezeReasonDraft.trim(),
                        })
                      }
                      className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white ${
                        settings.platformFrozen
                          ? 'bg-emerald-700 hover:bg-emerald-800'
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {settings.platformFrozen
                        ? 'Lift Global Emergency Freeze'
                        : 'Enable Global Emergency Freeze'}
                    </button>

                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.allowSandboxDemo)}
                        onChange={(e) =>
                          handleUpdateModeSettings({ allowSandboxDemo: e.target.checked })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                      />
                      <span>Enable Demo Preview Accounts</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAddHoldingAccount}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                <Plus className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Add Holding Bank / Wallet Account
              </div>
              <input
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Label (e.g., Operator Primary Telebirr or CBE Main)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <select
                value={newRail}
                onChange={(e) => setNewRail(e.target.value as PaymentRail)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {ETHIOPIAN_PAYMENT_RAILS.map((rail) => (
                  <option key={rail} value={rail}>
                    {PAYMENT_RAIL_LABELS[rail]}
                  </option>
                ))}
                <option value="ONCHAIN_VAULT">{PAYMENT_RAIL_LABELS.ONCHAIN_VAULT}</option>
              </select>
              <input
                type="text"
                required
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                placeholder="Account Holder Full Name"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <input
                type="text"
                required
                value={newAccNumber}
                onChange={(e) => setNewAccNumber(e.target.value)}
                placeholder="Phone (+251...), Bank Account #, or 0x Wallet"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <input
                type="text"
                value={newAccNotes}
                onChange={(e) => setNewAccNotes(e.target.value)}
                placeholder="Payment instructions shown to buyers (optional)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                className="min-h-[42px] w-full rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Save &amp; Set as Active Holding Account
              </button>
            </form>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Your Switchable Holding Accounts ({settings.holdingAccounts.length})
            </h2>
            {settings.holdingAccounts.map((acc) => {
              const isPrimary = settings.activeHoldingAccountId === acc.id || acc.isActive;
              const isEditing = editingAccId === acc.id;
              return (
                <div
                  key={acc.id}
                  className={`rounded-xl border p-4 ${
                    isPrimary
                      ? 'border-emerald-700 bg-emerald-50/40 dark:border-emerald-500 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editAccName}
                          onChange={(e) => setEditAccName(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={editAccNumber}
                          onChange={(e) => setEditAccNumber(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Notes / Memo hint..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveHoldingEdit(acc.id)}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAccId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {acc.label}
                          </span>
                          {isPrimary && (
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              · Active Primary
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {PAYMENT_RAIL_LABELS[acc.rail]} · {acc.accountName}
                        </div>
                        <div className="mt-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {acc.accountNumber}
                        </div>
                        {acc.notes && (
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {acc.notes}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateModeSettings({ activeHoldingAccountId: acc.id })
                            }
                            className="min-h-[36px] rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            Switch To This Account
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccId(acc.id);
                            setEditLabel(acc.label);
                            setEditAccName(acc.accountName);
                            setEditAccNumber(acc.accountNumber);
                            setEditNotes(acc.notes || '');
                          }}
                          className="min-h-[36px] rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        >
                          Edit
                        </button>
                        {settings.holdingAccounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteHoldingAccount(acc.id)}
                            aria-label="Delete holding account"
                            className="min-h-[36px] rounded-lg border border-red-200 px-2.5 py-1 text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: Users, SQLite Database & Incidents Export Directory */}
      {section === 'users' && (
        <div className="space-y-4">
          {/* Free Built-in SQLite Database & Instant Export Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  <Database className="h-4 w-4" />
                  {dbDiagnostics?.engine || 'SQLite WAL (node:sqlite)'} · Zero-Cost Built-In Database
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Persistent on-disk relational database for user profiles, support data, escrow contracts, incident/dispute logs, withdrawals, and security audits. Export spreadsheets or JSON backups anytime.
                </p>
              </div>
              {dbDiagnostics && (
                <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <span className="text-slate-500">Users:</span>{' '}
                    <strong className="font-mono">{dbDiagnostics.counts.users}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Support Info:</span>{' '}
                    <strong className="font-mono">{dbDiagnostics.counts.supportProfiles}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Incidents:</span>{' '}
                    <strong className="font-mono text-amber-700 dark:text-amber-400">
                      {dbDiagnostics.counts.incidents}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Escrows:</span>{' '}
                    <strong className="font-mono">{dbDiagnostics.counts.escrows}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">DB Size:</span>{' '}
                    <strong className="font-mono">
                      {(dbDiagnostics.dbFileSizeBytes / 1024).toFixed(1)} KB
                    </strong>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(
                [
                  { dataset: 'users', format: 'csv', label: 'Export Users & Support (CSV)' },
                  { dataset: 'incidents', format: 'csv', label: 'Export Disputes & Incidents (CSV)' },
                  { dataset: 'escrows', format: 'csv', label: 'Export All Escrows (CSV)' },
                  { dataset: 'security', format: 'csv', label: 'Export Security Audit (CSV)' },
                  { dataset: 'all', format: 'json', label: 'Full Database Backup (JSON)' },
                ] as const
              ).map((btn) => {
                const key = `${btn.dataset}-${btn.format}`;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={exportBusy === key}
                    onClick={() => handleExportDataset(btn.dataset, btn.format)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    {exportBusy === key ? 'Preparing...' : btn.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                All Users &amp; Full Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap <strong>View Full Details</strong> on any user to see their balances, banks, trades, offers,
                withdrawals, transfers, safety alerts, and activity history. Reset phone lock anytime if a user loses
                their phone.
              </p>
            </div>
            <div className="relative w-full min-w-0 sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, phone, bank, Telegram, ID..."
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className={`rounded-xl border p-4 text-xs ${
                  u.isBanned
                    ? 'border-red-300 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {u.fullName}
                      </span>
                      {u.nickname && (
                        <span className="font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          @{u.nickname}
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="font-mono text-[11px] font-bold text-red-600 dark:text-red-400">
                          Banned
                        </span>
                      )}
                      {u.isFrozen && (
                        <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                          Paused
                        </span>
                      )}
                      {(u.spamStrikes24h || 0) > 0 && (
                        <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                          {u.spamStrikes24h}/3 strikes (24h)
                        </span>
                      )}
                      {u.tradeCooldownUntil && Date.parse(u.tradeCooldownUntil) > Date.now() && (
                        <span className="font-mono text-[11px] font-bold text-red-600 dark:text-red-400">
                          Trade pause active
                        </span>
                      )}
                      {u.withdrawCooldownUntil && Date.parse(u.withdrawCooldownUntil) > Date.now() && (
                        <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          Withdraw hold
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {u.role} · Level {u.kycTier} · {u.escrowCount} trades
                        {u.disputedCount > 0 ? ` (${u.disputedCount} disputes)` : ''} ·{' '}
                        {u.deviceLocked || u.deviceDnaLocked ? 'Phone locked' : 'Phone unlocked'}
                        {u.isIncompleteSetup ? ' · Incomplete setup' : ''}
                        {u.hasRecoveryCode ? ' · Backup code saved' : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      Login: {u.identifier} · Last seen:{' '}
                      {u.lastSeenAt || u.lastLoginAt ? new Date(u.lastSeenAt || u.lastLoginAt || '').toLocaleString() : 'Never'} · Sign-ins:{' '}
                      <span className="font-mono">{u.loginCount || 0}</span>
                      {(u.passwordResetCount || 0) > 0 ? ` · Password resets: ${u.passwordResetCount}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openUserDossier(u.id)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Full Details
                    </button>
                    {((u.spamStrikes24h || 0) > 0 ||
                      (u.strikeCycleHits7d || 0) > 0 ||
                      (u.tradeCooldownUntil && Date.parse(u.tradeCooldownUntil) > Date.now()) ||
                      (u.withdrawCooldownUntil && Date.parse(u.withdrawCooldownUntil) > Date.now())) && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUserGovernanceControl(
                            u.id,
                            { clearStrikesAndCooldown: true },
                            `Cleared strikes and cooldowns for ${u.fullName}.`
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Clear Strikes
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleUserGovernanceControl(
                          u.id,
                          { resetDeviceLock: true },
                          `Reset phone lock for ${u.fullName}. Their old phone is signed out and their next sign-in locks to the new phone.`
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Lost Phone Reset
                    </button>
                    <select
                      aria-label="User role"
                      value={u.role}
                      onChange={(e) =>
                        handleUserGovernanceControl(
                          u.id,
                          { role: e.target.value as 'TRADER' | 'MERCHANT' | 'ARBITRATOR' },
                          `Updated ${u.fullName} type to ${e.target.value}.`
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="TRADER">TRADER</option>
                      <option value="MERCHANT">MERCHANT</option>
                      <option value="ARBITRATOR">ARBITRATOR</option>
                    </select>
                    <select
                      aria-label="Verification level"
                      value={u.kycTier}
                      onChange={(e) =>
                        handleUserGovernanceControl(
                          u.id,
                          { kycTier: Number(e.target.value) as 0 | 1 | 2 },
                          `Updated ${u.fullName} level to ${e.target.value}.`
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value={0}>Level 0</option>
                      <option value={1}>Level 1</option>
                      <option value={2}>Level 2</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handleUserGovernanceControl(
                          u.id,
                          {
                            isFrozen: !u.isFrozen,
                            frozenReason: !u.isFrozen ? 'Paused by Admin.' : '',
                          },
                          !u.isFrozen
                            ? `Paused account for ${u.fullName}.`
                            : `Unpaused ${u.fullName}.`
                        )
                      }
                      className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        u.isFrozen
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {u.isFrozen ? 'Unpause' : 'Pause'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickBanUser(u)}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        u.isBanned
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {u.isBanned ? 'Unban' : 'Ban'}
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Phone / Telegram:</span>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.supportProfile?.phoneNumber || '—'} ·{' '}
                      {u.supportProfile?.telegramHandle || '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">City &amp; ID:</span>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.supportProfile?.cityRegion || '—'} ·{' '}
                      {u.supportProfile?.idNumberRef
                        ? `${u.supportProfile.idDocumentType || 'ID'}: ${u.supportProfile.idNumberRef}`
                        : 'No ID added'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Banks / Telebirr:</span>
                    <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                      {formatReceivingRailsEntries(u.receivingRails)
                        .map((item) => `${item.label}: ${item.value}`)
                        .join(' · ') || 'None added yet'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Activity Summary:</span>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.offersCount || 0} offers · {u.withdrawalsCount || 0} withdrawals ·{' '}
                      {u.transfersCount || 0} transfers · {u.securityAlertsCount || 0} alerts
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={noteDrafts[u.id] ?? ''}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                    }
                    placeholder="Private Admin note about this user..."
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveUserSupport(u.id)}
                    className="min-h-[36px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: Fee Earnings & Collection Crypto Wallets */}
      {section === 'revenue' && (() => {
        const feeWallets = settings?.feeCollectionWallets || [];
        const compatibleNetworks = CRYPTO_NETWORK_CATALOG.filter((n) =>
          n.supportedAssets.includes(fwCurrency)
        );
        const walletTotals: Record<string, { amount: number; count: number }> = {};
        for (const r of feeRevenues) {
          if (!r.feeWalletId) continue;
          const prev = walletTotals[r.feeWalletId] || { amount: 0, count: 0 };
          walletTotals[r.feeWalletId] = {
            amount: Number((prev.amount + r.feeAmount).toFixed(8)),
            count: prev.count + 1,
          };
        }

        return (
          <div className="space-y-6">
            {/* Header & Totals Strip */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Your Fee Earnings &amp; Crypto Fee Wallets
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Transfers have <strong>no maximum limit</strong>. Set different crypto wallet addresses below to
                    collect fees from in-app trades ({feePercentLabel}%) and external sends (
                    {extFeePercentLabel}% + network gas buffer).
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Unlimited Transfers: Active
                </span>
              </div>

              {revenueTotals.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {revenueTotals.map(([currency, total]) => (
                    <div
                      key={currency}
                      className="rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-slate-950"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Total {currency} Fees
                      </div>
                      <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {total.toLocaleString(undefined, { maximumFractionDigits: 8 })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Deposit Treasury Readiness Panel */}
            {depositNetworks.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Deposit Treasury Readiness (Fail-Closed)
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Only networks with a real wallet configured in Railway env vars accept deposits. Unconfigured
                  networks stay PAUSED — fake fallback addresses are permanently removed. (Note: these are separate
                  from your fee-tagging wallets below.)
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {depositNetworks.map((net) => {
                    const live = net.configured && net.autoVerifySupported;
                    return (
                      <div
                        key={net.network}
                        className={`rounded-lg border p-3 text-xs ${
                          live
                            ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                            : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{net.label}</span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              live ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {live ? 'LIVE' : net.configured ? 'MANUAL ONLY' : 'PAUSED'}
                          </span>
                        </div>
                        <div className="mt-1 truncate font-mono text-[10px] text-slate-600 dark:text-slate-400">
                          {net.depositAddressPreview || `Set ${net.envKey}`}
                        </div>
                        {net.supportedDepositAssets && net.supportedDepositAssets.length > 0 && (
                          <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                            Verifies: {net.supportedDepositAssets.join(', ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {depositIntents.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Recent Crypto Deposits ({depositIntents.length})
                    </div>
                    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                      {depositIntents.slice(0, 20).map((dep) => {
                        const isExpired =
                          dep.status === 'EXPIRED' ||
                          (dep.status === 'AWAITING_TX' && dep.expiresAt && Date.parse(dep.expiresAt) < Date.now());
                        const isCredited = dep.status === 'CREDITED';
                        const isOpen = depCreditOpenId === dep.id;
                        const isDepBusy = depBusyId === dep.id;
                        return (
                          <div
                            key={dep.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{dep.id}</span>{' '}
                                · {dep.userName} · {dep.currency} ({dep.network})
                                {dep.txHash && (
                                  <span className="ml-1 font-mono text-[10px] text-slate-500">
                                    TX: {dep.txHash.slice(0, 10)}...{dep.txHash.slice(-6)}
                                    {(() => {
                                      const url = getTxExplorerUrl(dep.network, dep.txHash);
                                      return url ? (
                                        <a
                                          href={url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="ml-1 font-sans font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                                        >
                                          Verify TX ↗
                                        </a>
                                      ) : null;
                                    })()}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`shrink-0 font-mono text-[10px] font-bold uppercase ${
                                    isCredited
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : isExpired
                                      ? 'text-slate-500'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {isCredited
                                    ? `CREDITED +${dep.creditedAmount}`
                                    : isExpired
                                    ? 'EXPIRED'
                                    : 'AWAITING TX'}
                                </span>
                                {!isCredited && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isOpen) {
                                        setDepCreditOpenId(null);
                                      } else {
                                        setDepCreditOpenId(dep.id);
                                        setDepCreditTx(dep.txHash || '');
                                        setDepCreditAmt(dep.expectedAmount ? String(dep.expectedAmount) : '');
                                        setDepCreditNet(dep.network);
                                        setDepCreditNote('');
                                      }
                                    }}
                                    className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-400"
                                  >
                                    {isOpen ? 'Close' : 'Manual Credit'}
                                  </button>
                                )}
                              </div>
                            </div>
                            {!isCredited && isOpen && (
                              <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2 dark:border-slate-800">
                                <input
                                  type="text"
                                  value={depCreditTx}
                                  onChange={(e) => setDepCreditTx(e.target.value)}
                                  placeholder="Verified TXID or explorer URL"
                                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] sm:col-span-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                                <input
                                  type="number"
                                  step="any"
                                  min="0.0001"
                                  value={depCreditAmt}
                                  onChange={(e) => setDepCreditAmt(e.target.value)}
                                  placeholder={`Actual ${dep.currency} received`}
                                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                                <select
                                  value={depCreditNet}
                                  onChange={(e) => setDepCreditNet(e.target.value as CryptoTransferNetwork)}
                                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                >
                                  {CRYPTO_NETWORK_CATALOG.map((n) => (
                                    <option key={n.id} value={n.id}>
                                      {n.label}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={depCreditNote}
                                  onChange={(e) => setDepCreditNote(e.target.value)}
                                  placeholder="Admin note (e.g. wrong-chain recovery)"
                                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] sm:col-span-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                                <button
                                  type="button"
                                  disabled={isDepBusy || depCreditTx.trim().length < 8 || !(Number(depCreditAmt) > 0)}
                                  onClick={async () => {
                                    if (!adminToken) return;
                                    setDepBusyId(dep.id);
                                    setDashError(null);
                                    try {
                                      const res = await adminApi.manualCreditDeposit(adminToken, dep.id, {
                                        txHash: depCreditTx.trim(),
                                        creditedAmount: Number(depCreditAmt),
                                        actualNetwork: depCreditNet,
                                        reason: depCreditNote.trim() || undefined,
                                      });
                                      setDepositIntents(res.depositIntents);
                                      setCryptoTransfers(res.cryptoTransfers);
                                      setDepCreditOpenId(null);
                                      setDashNotice(`Manually credited +${res.intent.creditedAmount} ${dep.currency} for ${dep.id}.`);
                                    } catch (err) {
                                      setDashError(err instanceof Error ? err.message : 'Unable to credit deposit.');
                                    } finally {
                                      setDepBusyId(null);
                                    }
                                  }}
                                  className="min-h-[34px] rounded-lg bg-emerald-700 px-3 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 sm:col-span-2"
                                >
                                  {isDepBusy ? 'Crediting...' : `Confirm Manual Credit (+${depCreditAmt || 0} ${dep.currency}, 0% Fee)`}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Fee Collection Crypto Wallets Manager */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Where Your Fees Go ({feeWallets.length} Saved Wallets)
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add a separate address for each coin or network (for example, one USDT Tron wallet, one USDT Polygon
                wallet, one ETH wallet, one BTC wallet). New fees are tagged to the active wallet automatically.
              </p>

              <form
                onSubmit={handleCreateFeeWallet}
                className="mt-4 grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  value={fwLabel}
                  onChange={(e) => setFwLabel(e.target.value)}
                  placeholder="Wallet label (e.g. My USDT Tron)"
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-3"
                />
                <select
                  aria-label="Fee coin"
                  value={fwCurrency}
                  onChange={(e) => {
                    const nextAsset = e.target.value as Exclude<CurrencyCode, 'ETB'>;
                    setFwCurrency(nextAsset);
                    const firstNet = CRYPTO_NETWORK_CATALOG.find((n) =>
                      n.supportedAssets.includes(nextAsset)
                    );
                    if (firstNet) setFwNetwork(firstNet.id);
                  }}
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                >
                  <option value="USDT">USDT</option>
                  <option value="USDC">USDC</option>
                  <option value="ETH">ETH</option>
                  <option value="BTC">BTC</option>
                </select>
                <select
                  aria-label="Fee network"
                  value={fwNetwork}
                  onChange={(e) => setFwNetwork(e.target.value as CryptoTransferNetwork)}
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                >
                  {compatibleNetworks.map((net) => (
                    <option key={net.id} value={net.id}>
                      {net.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={fwAddress}
                  onChange={(e) => setFwAddress(e.target.value)}
                  placeholder="Paste crypto wallet address..."
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-5"
                />
                <input
                  type="text"
                  value={fwNotes}
                  onChange={(e) => setFwNotes(e.target.value)}
                  placeholder="Optional note (e.g. Binance deposit / Cold wallet)"
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-9"
                />
                <button
                  type="submit"
                  disabled={fwBusy}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 sm:col-span-3"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {fwBusy ? 'Saving...' : 'Add Fee Wallet'}
                </button>
              </form>

              {feeWallets.length === 0 ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  No fee wallet addresses saved yet. Add your first crypto address above to start routing fees there.
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {feeWallets.map((w) => {
                    const stats = walletTotals[w.id] || { amount: 0, count: 0 };
                    const netLabel =
                      CRYPTO_NETWORK_CATALOG.find((n) => n.id === w.network)?.label || w.network;
                    return (
                      <div
                        key={w.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                          w.isActive
                            ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {w.label}
                            </span>
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {w.currency} · {netLabel}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                w.isActive
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {w.isActive ? 'Active' : 'Paused'}
                            </span>
                          </div>
                          <div className="mt-1 break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                            {w.address}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Collected here:{' '}
                            <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                              {stats.amount.toLocaleString(undefined, { maximumFractionDigits: 8 })}{' '}
                              {w.currency}
                            </strong>{' '}
                            ({stats.count} fee{stats.count === 1 ? '' : 's'})
                            {w.notes ? ` · ${w.notes}` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(w.address);
                              setCopiedFeeWalletId(w.id);
                              setTimeout(() => setCopiedFeeWalletId(null), 1800);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copiedFeeWalletId === w.id ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetFeeWalletActive(w)}
                            className="min-h-[34px] rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          >
                            {w.isActive ? 'Pause' : 'Set Active'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${w.label}`}
                            onClick={() => handleDeleteFeeWallet(w)}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fee History Table */}
            {feeRevenues.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                No fees recorded yet. As soon as a trade, send, or withdrawal completes, the fee and the wallet it
                routes to appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Reference</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">User</th>
                      <th className="px-4 py-3 font-medium">Gross Amount</th>
                      <th className="px-4 py-3 font-medium">Fee Earned</th>
                      <th className="px-4 py-3 font-medium">Fee Wallet Destination</th>
                      <th className="px-4 py-3 font-medium">Net Delivered</th>
                      <th className="px-4 py-3 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {feeRevenues.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                          {r.escrowId}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                          {r.sourceType === 'EXTERNAL_SEND'
                            ? 'External Send'
                            : r.sourceType === 'INTERNAL_SEND'
                            ? 'In-App Send'
                            : r.sourceType === 'WITHDRAWAL'
                            ? 'Withdrawal'
                            : 'P2P / Escrow'}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{r.sellerName}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {r.grossAmount} {r.currency}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{r.feeAmount} {r.currency} ({(r.feeRate * 100).toFixed(1)}%)
                        </td>
                        <td className="px-4 py-3">
                          {r.feeWalletAddress ? (
                            <div className="max-w-[200px]">
                              <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                                {r.feeWalletLabel || 'Fee Wallet'}
                              </div>
                              <div className="truncate font-mono text-[11px] text-slate-500">
                                {r.feeWalletAddress}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Not assigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {r.netAmount} {r.currency}
                        </td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                          {new Date(r.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* SECTION 5: Progressive Security Hardening, Biometric Devices & Intrusion Firewall */}
      {section === 'security' && (
        <div className="space-y-6">
          {/* Progressive Security Hardening Card */}
          <form
            onSubmit={handleUpdateSecurityLevel}
            className="space-y-4 rounded-xl border border-emerald-200 bg-white p-5 dark:border-emerald-900/50 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Lock className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Admin Access Security (Harden Over Time)
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Start with Open Access now, then step up to Passcode, Face ID/Fingerprint, or full Fortress Lockdown whenever you are ready.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {securityDraftDirty && (
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    Unsaved changes
                  </span>
                )}
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  Active:{' '}
                  {settings?.adminSecurityLevel === 'FORTRESS'
                    ? 'Maximum Lock'
                    : settings?.adminSecurityLevel === 'BIOMETRIC'
                    ? 'Face ID + Password'
                    : settings?.adminSecurityLevel === 'PASSCODE'
                    ? 'Password Lock'
                    : settings?.adminSecurityLevel === 'PATTERN'
                    ? 'Pattern Lock'
                    : 'Open Mode'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  {
                    id: 'OPEN',
                    title: '1. Open Mode (Free Now)',
                    desc: 'Enter with 1 tap. No lock yet.',
                  },
                  {
                    id: 'PATTERN',
                    title: '2. Pattern Lock (Phone Easy)',
                    desc: 'Draw your own pattern on 9 dots. Works smoothly on every phone APK.',
                  },
                  {
                    id: 'PASSCODE',
                    title: '3. Password Lock',
                    desc: 'Needs your Admin password. Allows up to 10 tries.',
                  },
                  {
                    id: 'BIOMETRIC',
                    title: '4. Face ID + Password',
                    desc: 'Face ID or Fingerprint unlock with password backup.',
                  },
                  {
                    id: 'FORTRESS',
                    title: '5. Maximum Lock',
                    desc: 'Email + secret key + password + Face ID. Auto-blocks after 3 wrong tries.',
                  },
                ] as const
              ).map((tier) => {
                const selected = securityDraftLevel === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      securityDraftDirtyRef.current = true;
                      setSecurityDraftDirty(true);
                      setSecurityDraftLevel(tier.id);
                      setDashError(null);
                      if (tier.id === 'PATTERN') {
                        setPatternSetupError(null);
                      }
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tier.title}
                    </div>
                    <div className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {tier.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {securityDraftLevel === 'PATTERN' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {settings?.hasPatternConfigured && setupPatternStep === 'FIRST' && !draftPatternConfirmed
                        ? 'Your pattern is saved (draw below to change it)'
                        : setupPatternStep === 'FIRST'
                        ? 'Step 1 of 2: Draw your new pattern (at least 5 dots)'
                        : setupPatternStep === 'CONFIRM'
                        ? 'Step 2 of 2: Draw the exact same pattern again to confirm'
                        : 'Pattern confirmed — tap Save Security Settings below'}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      Your pattern is stored scrambled (hashed) on the server. Your backup password always unlocks Admin if you forget it.
                    </p>
                  </div>
                  {(draftPatternFirst || draftPatternConfirmed) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPatternFirst(null);
                        setDraftPatternConfirmed(null);
                        setSetupPatternStep('FIRST');
                        setPatternSetupError(null);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Redraw Pattern
                    </button>
                  )}
                </div>
                {setupPatternStep !== 'DONE' && (
                  <div className="mt-3">
                    <AdminPatternPad
                      mode="setup"
                      minDots={5}
                      errorText={patternSetupError}
                      onComplete={(drawn) => {
                        if (setupPatternStep === 'FIRST') {
                          setDraftPatternFirst(drawn);
                          setSetupPatternStep('CONFIRM');
                          setPatternSetupError(null);
                        } else if (setupPatternStep === 'CONFIRM') {
                          const matches =
                            draftPatternFirst &&
                            drawn.length === draftPatternFirst.length &&
                            drawn.every((dot, idx) => dot === draftPatternFirst[idx]);
                          if (!matches) {
                            setPatternSetupError('Those two patterns did not match. Draw your first pattern again.');
                            setDraftPatternFirst(null);
                            setSetupPatternStep('FIRST');
                          } else {
                            setDraftPatternConfirmed(drawn);
                            setSetupPatternStep('DONE');
                            setPatternSetupError(null);
                          }
                        }
                      }}
                    />
                  </div>
                )}
                {setupPatternStep === 'DONE' && (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-100/70 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    New {draftPatternConfirmed?.length}-dot pattern ready. Tap Save Security Settings below to turn it on.
                  </div>
                )}
              </div>
            )}

            {/* Which Devices Can Enter Admin */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Which Devices Can Enter Admin?
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Use Admin freely from any phone, tablet, or laptop you own now, or lock it strictly to approved devices later.
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    securityDraftDirtyRef.current = true;
                    setSecurityDraftDirty(true);
                    setAllowAnyDeviceDraft(true);
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    allowAnyDeviceDraft
                      ? 'border-emerald-700 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Any of My Devices (Recommended)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Sign in from any phone, tablet, or laptop you have. You can still see and sign out any device below.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    securityDraftDirtyRef.current = true;
                    setSecurityDraftDirty(true);
                    setAllowAnyDeviceDraft(false);
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    !allowAnyDeviceDraft
                      ? 'border-emerald-700 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Approved Devices Only (Strict Lock)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    When Face ID or Maximum Lock is active, only approved devices (or your backup recovery key) can enter.
                  </div>
                </button>
              </div>
            </div>

            {securityDraftLevel !== 'OPEN' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {settings?.hasPasscodeConfigured
                      ? 'Update Admin Password (leave blank to keep current)'
                      : 'Set Admin Password (Required, 12+ chars recommended)'}
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    required={!settings?.hasPasscodeConfigured}
                    value={newAdminPasscode}
                    onChange={(e) => setNewAdminPasscode(e.target.value)}
                    placeholder={
                      settings?.hasPasscodeConfigured
                        ? 'Leave blank to keep existing password'
                        : 'Enter a strong Admin password...'
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  {newAdminPasscode.length > 0 && (
                    <div className="mt-1 text-[11px] font-medium">
                      {newAdminPasscode.length >= 12 &&
                      /[A-Z]/.test(newAdminPasscode) &&
                      /\d/.test(newAdminPasscode) ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Strength: Very Strong
                        </span>
                      ) : newAdminPasscode.length >= 8 ? (
                        <span className="text-amber-700 dark:text-amber-400">
                          Strength: Good (add uppercase + number for 12+ chars)
                        </span>
                      ) : (
                        <span className="text-red-600 dark:text-red-400">
                          Strength: Weak (use 12+ characters if possible)
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Owner Email (Optional for Face ID / Maximum Lock)
                  </label>
                  <input
                    type="email"
                    value={newOwnerEmail}
                    onChange={(e) => setNewOwnerEmail(e.target.value)}
                    placeholder={settings?.masterEmailHint || 'owner@yourdomain.com'}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Auto-lock Admin when phone is idle
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {([
                      { mins: 0, label: 'Off' },
                      { mins: 1, label: '1 min' },
                      { mins: 5, label: '5 min' },
                      { mins: 15, label: '15 min' },
                      { mins: 30, label: '30 min' },
                    ]).map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => {
                          securityDraftDirtyRef.current = true;
                          setSecurityDraftDirty(true);
                          setAutoLockDraftMinutes(opt.mins);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          autoLockDraftMinutes === opt.mins
                            ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* One-Time Backup Recovery Key */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Backup Recovery Key {settings?.hasRecoveryKey ? '(Saved)' : '(Not created yet)'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Keep one backup key written down offline so you can always get back in if you lose every phone.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={rotatingRecovery}
                  onClick={handleRotateRecoveryKey}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {rotatingRecovery
                    ? 'Creating...'
                    : settings?.hasRecoveryKey
                    ? 'Create New Key'
                    : 'Generate Recovery Key'}
                </button>
              </div>
              {generatedRecoveryKey && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/40">
                  <code className="break-all font-mono text-xs font-bold text-amber-950 dark:text-amber-200">
                    {generatedRecoveryKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(generatedRecoveryKey);
                      setCopiedGenRecovery(true);
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedGenRecovery ? 'Copied' : 'Copy Key'}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {settings?.hasPasscodeConfigured
                  ? 'An Admin password is set on the server. Switching up from Open Mode signs out all other old sessions automatically while keeping this device signed in.'
                  : 'Right now it is free to enter from any device. Add a password whenever you are ready.'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {securityDraftDirty && (
                  <button
                    type="button"
                    onClick={() => {
                      securityDraftDirtyRef.current = false;
                      setSecurityDraftDirty(false);
                      setSecurityDraftLevel(settings?.adminSecurityLevel || 'OPEN');
                      setAllowAnyDeviceDraft(settings?.allowAnyAdminDevice !== false);
                      setAutoLockDraftMinutes(settings?.adminAutoLockMinutes ?? 5);
                      setDraftPatternFirst(null);
                      setDraftPatternConfirmed(null);
                      setSetupPatternStep('FIRST');
                      setPatternSetupError(null);
                      setNewAdminPasscode('');
                      setDashError(null);
                    }}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingSecurityLevel}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {savingSecurityLevel
                    ? 'Saving...'
                    : securityDraftLevel === 'PATTERN'
                    ? 'Save & Turn On Pattern Lock'
                    : securityDraftLevel === 'PASSCODE'
                    ? 'Save & Turn On Password Lock'
                    : securityDraftLevel === 'BIOMETRIC'
                    ? 'Save & Turn On Face ID Lock'
                    : securityDraftLevel === 'FORTRESS'
                    ? 'Save & Turn On Maximum Lock'
                    : 'Save (Open Mode)'}
                </button>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trusted Biometric Hardware Keys */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Enrolled Biometric Hardware Passkeys ({passkeys.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Only devices listed below can unlock Operator Command with Face ID, Touch ID, or Fingerprint.
                Enrollment is locked unless triggered from your verified Master session.
              </p>

              <div className="space-y-2.5">
                {passkeys.map((pk) => (
                  <div
                    key={pk.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-start gap-2.5">
                      <Laptop className="mt-0.5 h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {pk.deviceLabel}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {pk.credentialDeviceType} · Sign Count: {pk.counter} · Last verified:{' '}
                          {new Date(pk.lastUsedAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    {passkeys.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePasskey(pk.id)}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddTrustedDevice}
                className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800"
              >
                <input
                  type="text"
                  required
                  value={extraDeviceLabel}
                  onChange={(e) => setExtraDeviceLabel(e.target.value)}
                  placeholder="Add backup device (e.g. Owner iPhone Face ID)..."
                  className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Fingerprint className="h-4 w-4" />
                  Bind Trusted Device
                </button>
              </form>
            </div>

            {/* Permanent Ban Firewall Control */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-red-600 dark:text-red-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Intrusion Firewall &amp; Permanent Bans ({bannedEntities.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatic rules permanently ban IPs/devices after 6 consecutive failed Admin attempts, forged clone
                counters, or user role-escalation probes.
              </p>

              <form onSubmit={handleBanEntitySubmit} className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    value={banType}
                    onChange={(e) => setBanType(e.target.value as 'IP' | 'DEVICE' | 'USER')}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="IP">IP Address</option>
                    <option value="USER">User ID</option>
                    <option value="DEVICE">Device Hash</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={banTarget}
                    onChange={(e) => setBanTarget(e.target.value)}
                    placeholder={
                      banType === 'IP'
                        ? 'e.g. 203.0.113.45'
                        : banType === 'USER'
                        ? 'e.g. usr_...'
                        : 'Device lock ID'
                    }
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Reason for permanent ban..."
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Permanent Ban
                  </button>
                </div>
              </form>

              <div className="max-h-56 space-y-2 overflow-y-auto">
                {bannedEntities.length === 0 ? (
                  <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    No active permanent bans recorded.
                  </div>
                ) : (
                  bannedEntities.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/40 p-2.5 text-xs dark:border-red-900/50 dark:bg-red-950/20"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          [{b.type}] {b.label || b.value}
                        </div>
                        <div className="truncate text-[11px] text-red-700 dark:text-red-300">
                          {b.reason}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUnbanEntity(b.id)}
                        className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        Unban
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Live Security Threat Event Log */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Real-Time Security &amp; Intrusion Audit Log ({securityEvents.length})
              </h2>
            </div>

            {securityEvents.length === 0 ? (
              <div className="mt-3 rounded-lg bg-slate-50 p-6 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                No suspicious probes or intrusion events logged yet.
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Severity</th>
                      <th className="px-3 py-2.5 font-medium">Event</th>
                      <th className="px-3 py-2.5 font-medium">Action</th>
                      <th className="px-3 py-2.5 font-medium">IP / User</th>
                      <th className="px-3 py-2.5 font-medium">Details</th>
                      <th className="px-3 py-2.5 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {securityEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              ev.severity === 'CRITICAL'
                                ? 'bg-red-600 text-white'
                                : ev.severity === 'HIGH'
                                ? 'bg-amber-600 text-white'
                                : 'bg-emerald-700 text-white'
                            }`}
                          >
                            {ev.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100">
                          {ev.type}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-semibold">
                          {ev.actionTaken}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {ev.ipAddress}
                          {ev.userId ? ` · ${ev.userId}` : ''}
                        </td>
                        <td className="max-w-xs truncate px-3 py-2.5 text-slate-700 dark:text-slate-300" title={ev.details}>
                          {ev.details}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-500 dark:text-slate-400">
                          {new Date(ev.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Active Operator Sessions */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Signed-In Admin Devices ({adminSessions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every phone or laptop currently signed into Admin. Sign out any single device or all other devices in 1 tap.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRevokeOtherSessions}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out Other Devices
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {adminSessions.length === 0 ? (
                <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  No active device sessions right now.
                </div>
              ) : (
                adminSessions.map((sess) => (
                  <div
                    key={sess.jti}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {sess.adminLabel}
                      </span>{' '}
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        · IP {sess.ipAddress} · Session {sess.jti}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Expires {new Date(sess.expiresAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        disabled={revokingSessionJti === sess.jti}
                        onClick={() => handleRevokeSingleSession(sess.jti)}
                        className="rounded-md border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {revokingSessionJti === sess.jti ? 'Signing out...' : 'Sign Out'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: Live Platform Monitor (Live Activity, P2P Offers, Withdrawals & SMS Bridge) */}
      {section === 'monitor' && (
        <div className="space-y-6">
          {/* Live User & Security Activity Feed */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Radio className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Live User Activity ({liveActivity.length})
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Every sign-up, sign-in, sign-out, password reset, setup release, trade, transfer, and blocked attempt — newest first. Updates every 5 seconds while open.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Filter name, action, IP..."
                  className="min-h-[36px] w-48 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'ALL', label: 'All' },
                      { id: 'USER_ACTION', label: 'Users' },
                      { id: 'SECURITY_EVENT', label: 'Alerts' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActivityFilter(f.id)}
                      className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold ${
                        activityFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(() => {
              const q = activitySearch.trim().toLowerCase();
              const filtered = liveActivity.filter((item) => {
                if (activityFilter !== 'ALL' && item.source !== activityFilter) return false;
                if (!q) return true;
                return (
                  (item.userName || '').toLowerCase().includes(q) ||
                  (item.identifier || '').toLowerCase().includes(q) ||
                  item.action.toLowerCase().includes(q) ||
                  item.details.toLowerCase().includes(q) ||
                  (item.ipAddress || '').toLowerCase().includes(q)
                );
              });
              if (filtered.length === 0) {
                return (
                  <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                    No matching activity recorded yet.
                  </div>
                );
              }
              return (
                <div className="mt-3 max-h-[380px] overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {filtered.slice(0, 80).map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-1.5 px-3.5 py-2.5 text-xs sm:flex-row sm:items-start"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              item.source === 'SECURITY_EVENT'
                                ? item.severity === 'CRITICAL' || item.severity === 'HIGH'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {item.action}
                          </span>
                          {item.userName && (
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.userName}
                            </span>
                          )}
                          {item.identifier && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              ({item.identifier})
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">{item.details}</p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        <div>{new Date(item.createdAt).toLocaleString()}</div>
                        {item.ipAddress && <div>{item.ipAddress}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* P2P Marketplace Offer Governance */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  P2P Marketplace Offers ({p2pOffers.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Pause, resume, or remove any merchant offer in real time
              </span>
            </div>

            {p2pOffers.length === 0 ? (
              <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                No P2P offers listed yet.
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Offer</th>
                      <th className="px-3 py-2.5 font-medium">Merchant</th>
                      <th className="px-3 py-2.5 font-medium">Rate &amp; Liquidity</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {p2pOffers.map((offer) => (
                      <tr key={offer.id}>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                          {offer.cryptoAsset} ({offer.chain})
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                          {offer.merchantName} · {offer.completedTrades} trades
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {offer.priceEtbPerUnit.toLocaleString()} ETB · {offer.availableCrypto} {offer.cryptoAsset} left
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              offer.isActive
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {offer.isActive ? 'ACTIVE' : 'PAUSED'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleControlP2POffer(offer.id, offer.isActive ? 'PAUSE' : 'RESUME')
                              }
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                            >
                              {offer.isActive ? (
                                <>
                                  <PauseCircle className="h-3 w-3" /> Pause
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="h-3 w-3" /> Resume
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleControlP2POffer(offer.id, 'DELETE')}
                              className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                            >
                              <Trash2 className="h-3 w-3" /> Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Crypto App Bridge & External Transfers Monitor */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Crypto App Bridge &amp; Transfers Monitor ({cryptoTransfers.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {feePercentLabel}% In-App · {extFeePercentLabel}% + Gas External Send Out · 0% Incoming Deposits
              </span>
            </div>

            {cryptoTransfers.length === 0 ? (
              <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                No external crypto app or internal peer transfers recorded yet.
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Direction</th>
                      <th className="px-3 py-2.5 font-medium">User</th>
                      <th className="px-3 py-2.5 font-medium">App / Recipient</th>
                      <th className="px-3 py-2.5 font-medium">Masked Dest / Network</th>
                      <th className="px-3 py-2.5 font-medium">Gross &rarr; Net</th>
                      <th className="px-3 py-2.5 font-medium">Fee</th>
                      <th className="px-3 py-2.5 font-medium">Ref &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {cryptoTransfers.map((tr) => (
                      <tr key={tr.id}>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              tr.direction === 'SEND_EXTERNAL'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : tr.direction === 'RECEIVE_EXTERNAL'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {tr.direction}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {tr.userName}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                          {tr.appName || tr.recipientUserName || '—'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {tr.maskedDestination || 'Internal'}{tr.network ? ` · ${tr.network}` : ''}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {tr.grossAmount} &rarr; {tr.netAmount} {tr.currency}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                          {(tr.feeRate * 100).toFixed(1)}%
                          {tr.networkFeeAmount && tr.networkFeeAmount > 0 ? ` + ${tr.networkFeeAmount} gas` : ''} ({tr.feeAmount})
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {tr.txReference} · {new Date(tr.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Withdrawals Ledger */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    All User Withdrawals (
                    {withdrawals.filter((x) => (x.status || 'PENDING_PAYOUT') === 'PENDING_PAYOUT').length} pending ·{' '}
                    {withdrawals.length} total)
                  </h2>
                </div>
                {withdrawals.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {(['ALL', 'PENDING'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setWdFilter(mode)}
                        className={`rounded-lg px-2.5 py-1 font-semibold ${
                          wdFilter === mode
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {mode === 'ALL' ? 'All' : 'Pending Only'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {(() => {
                const visibleWithdrawals =
                  wdFilter === 'PENDING'
                    ? withdrawals.filter((x) => (x.status || 'PENDING_PAYOUT') === 'PENDING_PAYOUT')
                    : withdrawals;
                if (visibleWithdrawals.length === 0) {
                  return (
                    <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                      {wdFilter === 'PENDING'
                        ? 'No pending withdrawals waiting right now.'
                        : 'No user withdrawals recorded yet.'}
                    </div>
                  );
                }
                return (
                <div className="mt-3 max-h-[28rem] space-y-2.5 overflow-y-auto">
                  {visibleWithdrawals.map((w) => {
                    const st = w.status || 'PENDING_PAYOUT';
                    const isPending = st === 'PENDING_PAYOUT';
                    const draftRef = wdPayoutRefs[w.id] || '';
                    const draftRefund = wdRefundReasons[w.id] || '';
                    const isBusy = wdBusyId === w.id;
                    const createdMs = Date.parse(w.createdAt || '');
                    const hoursElapsed = Number.isFinite(createdMs) ? (Date.now() - createdMs) / 3600000 : 0;
                    const hoursLeft = Math.max(0, Math.ceil(48 - hoursElapsed));
                    const isOverdue = isPending && hoursElapsed > 48;
                    const txUrl = getTxExplorerUrl(w.network, w.payoutTxRef || w.txReference);
                    return (
                      <div
                        key={w.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {w.userName} ({w.userIdentifier})
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {isPending && (
                              <span
                                className={`font-mono text-[10px] font-bold ${
                                  isOverdue
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {isOverdue
                                  ? `OVERDUE (+${Math.floor(hoursElapsed - 48)}h)`
                                  : `${hoursLeft}h left of 48h`}
                              </span>
                            )}
                            <span
                              className={`font-mono text-[10px] font-bold uppercase ${
                                st === 'PAID'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : st === 'REFUNDED'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {st === 'PAID' ? 'PAID' : st === 'REFUNDED' ? 'REFUNDED' : 'PENDING PAYOUT'}
                            </span>
                            <span className="font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100">
                              Send {w.amount} {w.currency}
                            </span>
                          </div>
                        </div>
                        <div className="mt-1 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          ID: {w.id} · Dest: {w.destination} · Ref: {w.payoutTxRef || w.txReference} ·{' '}
                          {new Date(w.createdAt).toLocaleString()}
                        </div>
                        {(w.grossAmount !== undefined || (w.feeAmount ?? 0) > 0) && (
                          <div className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                            Gross: {w.grossAmount ?? w.amount} {w.currency}
                            {w.serviceFeeAmount !== undefined ? ` · Service: ${w.serviceFeeAmount}` : ''}
                            {w.networkFeeAmount !== undefined ? ` · Gas: ${w.networkFeeAmount}` : ''}
                            {w.feeAmount !== undefined ? ` · Total fee: ${w.feeAmount}` : ''}
                          </div>
                        )}
                        {w.destinationAddress && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-slate-800 dark:bg-slate-900">
                            <span className="min-w-0 flex-1 break-all text-slate-900 dark:text-slate-100">
                              {w.destinationAddress}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(w.destinationAddress || '').catch(() => undefined);
                                setWdCopiedId(w.id);
                                setTimeout(() => setWdCopiedId(null), 1500);
                              }}
                              className="shrink-0 rounded border border-slate-300 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                            >
                              {wdCopiedId === w.id ? 'Copied' : 'Copy Address'}
                            </button>
                          </div>
                        )}
                        {w.memoTag && (
                          <div className="mt-1 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            Memo / Tag: {w.memoTag}
                          </div>
                        )}
                        {txUrl && (
                          <div className="mt-1">
                            <a
                              href={txUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                            >
                              Verify TX on Explorer ↗
                            </a>
                          </div>
                        )}
                        {w.refundReason && (
                          <div className="mt-1 text-[11px] text-red-700 dark:text-red-400">
                            Refund note: {w.refundReason}
                          </div>
                        )}
                        {isPending && (
                          <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={draftRef}
                                onChange={(e) =>
                                  setWdPayoutRefs((prev) => ({ ...prev, [w.id]: e.target.value }))
                                }
                                placeholder="Real outbound TXID / bank ref (min 4 chars)"
                                className="min-h-[34px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                disabled={isBusy || draftRef.trim().length < 4}
                                onClick={async () => {
                                  if (!adminToken) return;
                                  setWdBusyId(w.id);
                                  setDashError(null);
                                  try {
                                    const res = await adminApi.settleWithdrawal(adminToken, w.id, {
                                      action: 'MARK_PAID',
                                      payoutTxRef: draftRef.trim(),
                                    });
                                    setWithdrawals(res.withdrawals);
                                    setCryptoTransfers(res.cryptoTransfers);
                                    setFeeRevenues(res.feeRevenues);
                                    setWdPayoutRefs((prev) => ({ ...prev, [w.id]: '' }));
                                    setDashNotice(`Withdrawal ${w.id} marked PAID.`);
                                  } catch (err) {
                                    setDashError(err instanceof Error ? err.message : 'Unable to mark withdrawal paid.');
                                  } finally {
                                    setWdBusyId(null);
                                  }
                                }}
                                className="min-h-[34px] rounded-lg bg-emerald-700 px-3 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                              >
                                {isBusy ? 'Saving...' : 'Mark Paid'}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={draftRefund}
                                onChange={(e) =>
                                  setWdRefundReasons((prev) => ({ ...prev, [w.id]: e.target.value }))
                                }
                                placeholder="Optional refund reason (shown to user)"
                                className="min-h-[32px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  if (!adminToken) return;
                                  setWdBusyId(w.id);
                                  setDashError(null);
                                  try {
                                    const res = await adminApi.settleWithdrawal(adminToken, w.id, {
                                      action: 'REFUND',
                                      reason: draftRefund.trim() || 'Returned to available balance by operator',
                                    });
                                    setWithdrawals(res.withdrawals);
                                    setCryptoTransfers(res.cryptoTransfers);
                                    setFeeRevenues(res.feeRevenues);
                                    setWdRefundReasons((prev) => ({ ...prev, [w.id]: '' }));
                                    setDashNotice(`Withdrawal ${w.id} refunded to user balance.`);
                                  } catch (err) {
                                    setDashError(err instanceof Error ? err.message : 'Unable to refund withdrawal.');
                                  } finally {
                                    setWdBusyId(null);
                                  }
                                }}
                                className="min-h-[32px] rounded-lg border border-red-300 bg-red-50 px-3 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                              >
                                Refund
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                );
              })()}
            </div>

            {/* Telebirr / CBE SMS Auto-Verifier Log */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <Radio className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  ETB SMS Webhook Monitor ({smsEvents.length})
                </h2>
              </div>
              {smsEvents.length === 0 ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  No SMS bridge events received yet.
                </div>
              ) : (
                <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                  {smsEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {ev.escrowId} {ev.detectedRail ? `· ${ev.detectedRail}` : ''}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            ev.status === 'VERIFIED'
                              ? 'bg-emerald-700 text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {ev.reason} {ev.reference ? `· Ref: ${ev.reference}` : ''}{' '}
                        {ev.amountEtb ? `· ${ev.amountEtb} ETB` : ''}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {ev.source} · {new Date(ev.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {dossierOpen && (
        <AdminUserDetailsPanel
          dossier={selectedUserDossier}
          loading={dossierLoading}
          error={dossierError}
          onClose={() => {
            setDossierOpen(false);
            setDossierError(null);
          }}
          onRefresh={(uid) => void openUserDossier(uid)}
          onResetDeviceLock={(uid, name) =>
            void handleUserGovernanceControl(
              uid,
              { resetDeviceLock: true },
              `Reset phone lock for ${name}. Old phone is logged out and next sign-in locks to the new phone.`
            )
          }
          onLogoutAllDevices={(uid, name) =>
            void handleUserGovernanceControl(
              uid,
              { revokeSessions: true },
              `Signed out all devices for ${name}.`
            )
          }
          onToggleFreeze={(uid, name, currentlyFrozen) =>
            void handleUserGovernanceControl(
              uid,
              {
                isFrozen: !currentlyFrozen,
                frozenReason: !currentlyFrozen ? 'Paused by Admin.' : '',
              },
              !currentlyFrozen ? `Paused account for ${name}.` : `Unpaused ${name}.`
            )
          }
          onClearStrikes={(uid, name) =>
            void handleUserGovernanceControl(
              uid,
              { clearStrikesAndCooldown: true },
              `Cleared strikes and cooldowns for ${name}.`
            )
          }
          onToggleBan={() => {
            if (selectedUserDossier?.user) {
              void handleQuickBanUser(selectedUserDossier.user).then(() => {
                if (selectedUserDossier?.user) {
                  void openUserDossier(selectedUserDossier.user.id);
                }
              });
            }
          }}
          noteValue={
            selectedUserDossier?.user ? noteDrafts[selectedUserDossier.user.id] ?? '' : ''
          }
          onNoteChange={(val) => {
            if (selectedUserDossier?.user) {
              const uid = selectedUserDossier.user.id;
              setNoteDrafts((prev) => ({ ...prev, [uid]: val }));
            }
          }}
          onSaveNote={() => {
            if (selectedUserDossier?.user) {
              void handleSaveUserSupport(selectedUserDossier.user.id);
            }
          }}
        />
      )}
    </div>
  );
};
