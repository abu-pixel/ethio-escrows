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
import {
  ETHIOPIAN_PAYMENT_RAILS,
  formatReceivingRailsEntries,
  PAYMENT_RAIL_LABELS,
  type AdminSecurityLevel,
  type AdminSessionItem,
  type AdminUserDirectoryEntry,
  type AdminWithdrawalItem,
  type BannedEntityItem,
  type CryptoTransferRecord,
  type CurrencyCode,
  type EscrowOrder,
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
  const [dbDiagnostics, setDbDiagnostics] = useState<AdminDatabaseDiagnostics | null>(null);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [liveAutoSync, setLiveAutoSync] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Holding Queue filter & dispatch state
  const [queueFilter, setQueueFilter] = useState<'HOLDING_ONLY' | 'ALL'>('HOLDING_ONLY');
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});

  // Settings & Holding Account creation/edit form
  const [feePercentInput, setFeePercentInput] = useState('5.0');
  const [extFeePercentInput, setExtFeePercentInput] = useState('10.0');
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

  // Support Directory filter & notes
  const [userSearch, setUserSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Security, Passkeys & Ban controls
  const [manualLock, setManualLock] = useState(false);
  const [securityDraftLevel, setSecurityDraftLevel] = useState<AdminSecurityLevel>('OPEN');
  const [newAdminPasscode, setNewAdminPasscode] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [savingSecurityLevel, setSavingSecurityLevel] = useState(false);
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
    async (tok: string) => {
      setLoadingDash(true);
      setDashError(null);
      try {
        const res = await adminApi.getDashboard(tok);
        setSettings(res.settings);
        setSecurityDraftLevel(res.settings?.adminSecurityLevel || 'OPEN');
        setFeePercentInput(((res.settings?.cryptoSellerFeeRate ?? 0.05) * 100).toFixed(1));
        setExtFeePercentInput(((res.settings?.externalTransferFeeRate ?? 0.1) * 100).toFixed(1));
        setFreezeReasonDraft(res.settings?.platformFreezeReason || '');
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
        setDbDiagnostics(res.dbDiagnostics || null);
        setLastSyncedAt(new Date().toLocaleTimeString());
        const notesMap: Record<string, string> = {};
        safeUsers.forEach((u) => {
          notesMap[u.id] = u.supportProfile?.supportNotes || '';
        });
        setNoteDrafts(notesMap);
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
    }
  }, [adminToken, loadDashboard]);

  useEffect(() => {
    if (!adminToken || !liveAutoSync) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDashboard(adminToken);
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [adminToken, liveAutoSync, loadDashboard]);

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
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.identifier.toLowerCase().includes(q) ||
        (u.supportProfile?.phoneNumber || '').toLowerCase().includes(q) ||
        (u.supportProfile?.cityRegion || '').toLowerCase().includes(q) ||
        (u.supportProfile?.telegramHandle || '').toLowerCase().includes(q) ||
        (u.supportProfile?.idNumberRef || '').toLowerCase().includes(q)
    );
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
    ? (settings.cryptoSellerFeeRate * 100).toFixed(1)
    : '5.0';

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

  const handleUserGovernanceControl = async (
    userId: string,
    patch: {
      role?: 'TRADER' | 'MERCHANT' | 'ARBITRATOR';
      kycTier?: 0 | 1 | 2;
      isFrozen?: boolean;
      frozenReason?: string;
      revokeSessions?: boolean;
    },
    noticeLabel: string
  ) => {
    if (!adminToken) return;
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateUserControl(adminToken, userId, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
      setDashNotice(noticeLabel);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to apply user governance action');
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

  const handleUpdateSecurityLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSecurityLevel(true);
    setDashError(null);
    setDashNotice(null);
    try {
      const res = await adminApi.updateSecurityLevel(adminToken, {
        securityLevel: securityDraftLevel,
        newPasscode: newAdminPasscode.trim() || undefined,
        ownerEmail: newOwnerEmail.trim() || undefined,
      });
      setSettings(res.settings);
      setNewAdminPasscode('');
      await checkAdminStatus();
      const labels: Record<AdminSecurityLevel, string> = {
        OPEN: 'Open Access (Free Instant Entry)',
        PASSCODE: 'Passcode Lock',
        BIOMETRIC: 'Biometric + Passcode Lock',
        FORTRESS: 'Maximum Fortress Lockdown',
      };
      setDashNotice(`Admin security updated to: ${labels[securityDraftLevel]}.`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update Admin security level');
    } finally {
      setSavingSecurityLevel(false);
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
            ? 'Admin entry is currently set to Open Access so you can manage escrows, users, and banks immediately. You can raise security anytime inside Security & Firewall.'
            : securityLevel === 'PASSCODE'
            ? 'Enter your Admin password to unlock Operator Command.'
            : needsFirstRunEnrollment
            ? 'Bind your device Fingerprint, Face ID, or Touch ID once. After enrollment, registration permanently locks so nobody else can claim this portal.'
            : hasPasskeys
            ? 'Unlock instantly with your enrolled Face ID, Touch ID, Fingerprint, or with your verified Owner Passcode on any browser or mobile WebView.'
            : 'Enter your configured Owner credentials to unlock.'}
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
              {authBusy ? 'Entering Admin...' : 'Enter Admin Command Now'}
            </button>
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              Free entry mode active · Upgrade to Passcode, Face ID, or Fortress anytime inside Admin.
            </p>
          </div>
        ) : securityLevel === 'PASSCODE' ? (
          <form onSubmit={handlePasscodeLogin} className="mt-5 space-y-3">
            <input
              type="password"
              required
              autoFocus
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Enter Admin password..."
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
              <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-mono text-xs font-bold text-slate-900 dark:border-amber-700 dark:bg-slate-950 dark:text-amber-200">
                <span>{issuedRecoveryKey}</span>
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
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Master Operator Control Center
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Escrow Holding, Payout Dispatch &amp; Intrusion Defense
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Switch between Direct P2P and Operator Bank Holding, manage holding accounts anytime, inspect
            user support data, monitor permanent bans, and collect the {feePercentLabel}% crypto seller service charge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastSyncedAt && (
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Synced {lastSyncedAt}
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
            <Radio className={`h-3.5 w-3.5 ${liveAutoSync ? 'animate-pulse text-emerald-600 dark:text-emerald-400' : ''}`} />
            {liveAutoSync ? 'Live Monitor: ON (10s)' : 'Live Monitor: OFF'}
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
          <button
            type="button"
            onClick={() => {
              setManualLock(true);
              onAdminSignOut();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock &amp; Revoke Session
          </button>
        </div>
      </section>

      {settings && (
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <span>Admin Security Level:</span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                    (settings.adminSecurityLevel || 'OPEN') === 'OPEN'
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                      : (settings.adminSecurityLevel || 'OPEN') === 'PASSCODE'
                      ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {settings.adminSecurityLevel === 'FORTRESS'
                    ? '4 · MAXIMUM FORTRESS'
                    : settings.adminSecurityLevel === 'BIOMETRIC'
                    ? '3 · BIOMETRIC + PASSCODE'
                    : settings.adminSecurityLevel === 'PASSCODE'
                    ? '2 · PASSCODE LOCK'
                    : '1 · OPEN ACCESS (FREE NOW)'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {settings.adminSecurityLevel === 'OPEN' || !settings.adminSecurityLevel
                  ? 'Currently free for effortless entry. Raise security to Passcode, Face ID/Fingerprint, or Fortress whenever you are ready.'
                  : 'Progressive Admin lock active. You can tighten or adjust your security level anytime.'}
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
              ? 'Harden Security Over Time'
              : 'Adjust Security Level'}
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
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              <ArrowRightLeft className="h-4 w-4" />
              1-Click Global Settlement Mode Switch
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Switch live at any time between Buyer/Seller Birr message verification and holding funds inside your active Operator bank/wallet account.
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
              1. Buyer/Seller Birr Message Verify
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
              2. My Account Holding Escrow
            </button>
            <button
              type="button"
              onClick={() =>
                handleUpdateModeSettings({ allowUserModeSelection: !settings.allowUserModeSelection })
              }
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {settings.allowUserModeSelection ? 'Users Can Self-Switch' : 'Locked by Operator'}
            </button>
          </div>
        </section>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            { id: 'queue', label: 'Holding Queue & Payout Dispatch', Icon: ArrowRightLeft },
            { id: 'monitor', label: 'Live Monitor (P2P, Withdrawals & SMS)', Icon: Activity },
            { id: 'accounts', label: 'Mode & Holding Accounts', Icon: Landmark },
            { id: 'users', label: 'Users & Support Data', Icon: Users },
            { id: 'revenue', label: `${feePercentLabel}% Service Charge Ledger`, Icon: Coins },
            { id: 'security', label: 'Biometrics, Firewall & Bans', Icon: Shield },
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

      {/* SECTION 1: Holding Queue & Payout Dispatch */}
      {section === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Held Payments &amp; Recipient Dispatch Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect who paid into your holding account, where the funds are going, confirm holding, or
                dispatch to the verified recipient.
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
                const escFeePct = ((esc.sellerServiceFeeRate || 0.05) * 100).toFixed(1);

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
                          <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {escFeePct}% Fee: -{esc.sellerServiceFeeAmount} {esc.currency} · Net Payout:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-400">
                              {esc.netRecipientAmount} {esc.currency}
                            </strong>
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
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      In-App Service Fee (%) — P2P, Escrows &amp; Internal Transfers (Default 5.0%)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="25"
                        value={feePercentInput}
                        onChange={(e) => setFeePercentInput(e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const pct = Number(feePercentInput);
                          if (!Number.isFinite(pct) || pct < 0 || pct > 25) return;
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
                      External Crypto Send Fee (%) — Bybit, MEXC &amp; External Wallets (Default 10.0%)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="35"
                        value={extFeePercentInput}
                        onChange={(e) => setExtFeePercentInput(e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const pct = Number(extFeePercentInput);
                          if (!Number.isFinite(pct) || pct < 0 || pct > 35) return;
                          handleUpdateModeSettings({ externalTransferFeeRate: pct / 100 });
                        }}
                        className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                      >
                        Save External Fee %
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                    Global Emergency Freeze &amp; Preview Sandbox Control
                  </div>
                  <input
                    type="text"
                    value={freezeReasonDraft}
                    onChange={(e) => setFreezeReasonDraft(e.target.value)}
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
                User Support Data &amp; Account Controls
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Private support contact channels, city/region, ID references, payout accounts, and instant freeze/ban controls.
              </p>
            </div>
            <div className="relative min-w-[240px] sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, phone, Telegram, city..."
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
                      {u.isBanned && (
                        <span className="rounded-md bg-red-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          PERMANENTLY BANNED
                        </span>
                      )}
                      {u.isFrozen && (
                        <span className="rounded-md bg-amber-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          ACCOUNT FROZEN
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {u.role} · KYC Tier {u.kycTier} · {u.escrowCount} escrows
                        {u.disputedCount > 0 ? ` (${u.disputedCount} disputed)` : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      ID: <span className="font-mono">{u.id}</span> · Login: {u.identifier} · Wallet:{' '}
                      <span className="font-mono">{u.walletAddress}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="User role"
                      value={u.role}
                      onChange={(e) =>
                        handleUserGovernanceControl(
                          u.id,
                          { role: e.target.value as 'TRADER' | 'MERCHANT' | 'ARBITRATOR' },
                          `Updated ${u.fullName} role to ${e.target.value}.`
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="TRADER">TRADER</option>
                      <option value="MERCHANT">MERCHANT</option>
                      <option value="ARBITRATOR">ARBITRATOR</option>
                    </select>
                    <select
                      aria-label="KYC tier"
                      value={u.kycTier}
                      onChange={(e) =>
                        handleUserGovernanceControl(
                          u.id,
                          { kycTier: Number(e.target.value) as 0 | 1 | 2 },
                          `Updated ${u.fullName} KYC Tier to ${e.target.value}.`
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value={0}>Tier 0</option>
                      <option value={1}>Tier 1</option>
                      <option value={2}>Tier 2</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handleUserGovernanceControl(
                          u.id,
                          {
                            isFrozen: !u.isFrozen,
                            frozenReason: !u.isFrozen ? 'Frozen by Operator Governance.' : '',
                          },
                          !u.isFrozen
                            ? `Froze financial operations for ${u.fullName}.`
                            : `Unfroze ${u.fullName}.`
                        )
                      }
                      className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        u.isFrozen
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {u.isFrozen ? 'Unfreeze' : 'Freeze'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUserGovernanceControl(
                          u.id,
                          { revokeSessions: true },
                          `Revoked all active sessions for ${u.fullName}.`
                        )
                      }
                      className="min-h-[34px] rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      Revoke Sessions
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

                <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50 sm:grid-cols-3">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Support Phone / Telegram:</span>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.supportProfile?.phoneNumber || '—'} ·{' '}
                      {u.supportProfile?.telegramHandle || '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">City &amp; ID Reference:</span>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.supportProfile?.cityRegion || '—'} ·{' '}
                      {u.supportProfile?.idNumberRef
                        ? `${u.supportProfile.idDocumentType || 'ID'}: ${u.supportProfile.idNumberRef}`
                        : 'No ID Ref'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Payout Rails:</span>
                    <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                      {formatReceivingRailsEntries(u.receivingRails)
                        .map((item) => `${item.label}: ${item.value}`)
                        .join(' · ') || 'None added yet'}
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
                    placeholder="Internal operator support notes for this user..."
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveUserSupport(u.id)}
                    className="min-h-[36px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Save Support Note
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: Service Charge Ledger */}
      {section === 'revenue' && (
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Crypto Seller {feePercentLabel}% Service Charge Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically recorded whenever a crypto seller&apos;s order settles (gross crypto sent minus{' '}
              {feePercentLabel}% service deduction).
            </p>
          </div>

          {feeRevenues.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              No completed crypto sales logged yet. Once a P2P or crypto escrow completes, its {feePercentLabel}%
              fee entry appears here.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Escrow</th>
                    <th className="px-4 py-3 font-medium">Crypto Seller</th>
                    <th className="px-4 py-3 font-medium">Gross Sent</th>
                    <th className="px-4 py-3 font-medium">Service Fee</th>
                    <th className="px-4 py-3 font-medium">Net Delivered</th>
                    <th className="px-4 py-3 font-medium">Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {feeRevenues.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                        {r.escrowId}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{r.sellerName}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {r.grossAmount} {r.currency}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        +{r.feeAmount} {r.currency} ({(r.feeRate * 100).toFixed(1)}%)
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
      )}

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
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                Active: {settings?.adminSecurityLevel || 'OPEN'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  {
                    id: 'OPEN',
                    title: '1. Open Access (Free)',
                    desc: 'Instant 1-tap entry. Zero password, zero biometrics, no auto-bans.',
                  },
                  {
                    id: 'PASSCODE',
                    title: '2. Passcode Lock',
                    desc: 'Requires your Admin password. Tolerates up to 10 retries.',
                  },
                  {
                    id: 'BIOMETRIC',
                    title: '3. Biometric + Passcode',
                    desc: 'Face ID / Fingerprint unlock + Passcode backup + 6-strike firewall.',
                  },
                  {
                    id: 'FORTRESS',
                    title: '4. Maximum Fortress',
                    desc: 'Email + Owner Seal + Passcode + Biometrics + strict 3-strike ban.',
                  },
                ] as const
              ).map((tier) => {
                const selected = securityDraftLevel === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSecurityDraftLevel(tier.id)}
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

            {securityDraftLevel !== 'OPEN' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {settings?.hasPasscodeConfigured
                      ? 'Update Admin Password (leave blank to keep current)'
                      : 'Set Admin Password (Required, min 6 chars)'}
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
                        : 'Enter new Admin password...'
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Owner Email (Optional for Biometric / Fortress)
                  </label>
                  <input
                    type="email"
                    value={newOwnerEmail}
                    onChange={(e) => setNewOwnerEmail(e.target.value)}
                    placeholder={settings?.masterEmailHint || 'owner@yourdomain.com'}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {settings?.hasPasscodeConfigured
                  ? 'An Admin password is already set on the server.'
                  : 'No Admin password set yet — you can set one right here when upgrading.'}
              </div>
              <button
                type="submit"
                disabled={savingSecurityLevel}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {savingSecurityLevel ? 'Saving Security Level...' : `Save Security Level (${securityDraftLevel})`}
              </button>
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
                        ? 'e.g. usr_client_selam'
                        : 'SHA-256 device hash'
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
                  Active Operator Sessions ({adminSessions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hardware-bound Admin sessions currently valid on the server. Revoke all other sessions immediately if you switch devices.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRevokeOtherSessions}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Revoke Other Sessions
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {adminSessions.length === 0 ? (
                <div className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  No active sessions returned.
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
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Expires {new Date(sess.expiresAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: Live Platform Monitor (P2P Offers, Withdrawals & SMS Bridge) */}
      {section === 'monitor' && (
        <div className="space-y-6">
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
                5% In-App · 10% External Send Out · 0% Incoming Deposits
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
                          {(tr.feeRate * 100).toFixed(1)}% ({tr.feeAmount})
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
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  All User Withdrawals ({withdrawals.length})
                </h2>
              </div>
              {withdrawals.length === 0 ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                  No user withdrawals recorded yet.
                </div>
              ) : (
                <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                  {withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {w.userName} ({w.userIdentifier})
                        </span>
                        <span className="font-mono font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {w.amount} {w.currency}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Dest: {w.destination} · Ref: {w.txReference} · {new Date(w.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
    </div>
  );
};
