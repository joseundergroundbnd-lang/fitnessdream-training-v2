import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Coins,
  Copy,
  CreditCard,
  Crown,
  Download,
  Dumbbell,
  FileSpreadsheet,
  FileText,
  Gift,
  History,
  KeyRound,
  Lock,
  Mail,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sunrise,
  Trash2,
  Unlock,
  Usb,
  X,
} from 'lucide-react';
import { useHardwareQrScanner } from '../hooks/useHardwareQrScanner';
import type { TurnstileScanOutcome } from '../services/liveGymService';
import type {
  AccountingSaleCategory,
  AccountingTransaction,
  CashDenominationCounts,
  ClubOperationsConfig,
  DailyCashClosure,
  GymLocker,
  MemberInvoice,
  MembershipTier,
  PaymentMethod,
} from '../types/gym';
import type { DirectoryMemberWithSource } from '../utils/memberSync';
import {
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_PREMIUM_AVATAR,
} from '../data/seedData';
import {
  DAY_PASS_PRICE_EUR,
  EMPTY_DENOMINATIONS,
  FIXED_CASH_FLOAT_EUR,
  MEMBERSHIP_PRICE_ANNUAL_EUR,
  MEMBERSHIP_PRICE_BOXEO_EUR,
  MEMBERSHIP_PRICE_JIUJITSU_EUR,
  MEMBERSHIP_PRICE_MONTHLY_EUR,
  MEMBERSHIP_PRICE_PREMIUM_EUR,
  MEMBERSHIP_PRICE_QUARTERLY_EUR,
  MEMBERSHIP_PRICE_SEMIANNUAL_EUR,
  RETIREE_DISCOUNT_PCT,
  SECURITY_FORCES_DISCOUNT_PCT,
  TORO_MANCUERNAS_AVATAR_URL,
  WEEK_PASS_PRICE_EUR,
  buildBillingPeriodConcept,
  buildBillingPeriodNote,
  buildCashRegisterHistoryDays,
  buildDailyRevenueChartSeries,
  buildExactDenominationsForAmount,
  buildNextReceiptNumber,
  buildZClosureNumber,
  calculatePosCartTotals,
  computeDailyCashSummary,
  computeDrawerTotalFromDenominations,
  computeMemberAdvanceCoverage,
  computePaidUntilDateIsoForBillingPeriod,
  extractBillingPeriodKeyFromTransaction,
  formatEur,
  formatTimeHHmm,
  getBillingPeriodOptions,
  getLocalDateIso,
  isValidEmailAddress,
  matchesMemberSearchQuery,
  roundEur,
  type MemberSaleMembershipUpdate,
} from '../utils/accountingLogic';
import { extractNumberFromMemberCode } from '../utils/direccionLogic';
import {
  BOYS_LOCKER_MAX,
  DEFAULT_LOCKER_PRICE_EUR,
  TOTAL_GYM_LOCKERS,
  buildFullLockerBoard,
  canRentLocker,
  formatLockerLabel,
  formatLockerMemberNumberShort,
  getLockerAvailabilityStats,
  getLockerZone,
  resolveLockerMemberNumber,
} from '../utils/lockerLogic';
import {
  computeDefaultPaidUntilDateIso,
  formatDateEsFromIso,
  isMembershipExpiredByDate,
  isValidIsoDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import { buildTurnstileScannerUrl, resolveDirectPublicUrl } from '../utils/pwaUtils';
import {
  buildMemberQrPayload,
  matchMemberForQrPayload,
  parseMemberQrPayload,
} from '../utils/qrPass';
import {
  buildClosureExcelArtifact,
  downloadClosureExcel,
} from '../utils/accountingExcel';
import { MemberAvatar, MemberPhotoLightbox } from './MemberPhotoTools';
import { InvoiceGeneratorModal, type InvoiceDraftSeed } from './InvoiceGeneratorModal';
import { RealQrCode } from './RealQrCode';
import {
  authorizeGmailSendAccess,
  hasCachedGmailSendToken,
  sendZClosureEmailWithExcel,
} from '../services/gmailAccountingService';
import {
  connectDirectPosPrinter,
  disconnectDirectPosPrinter,
  getDirectPosPrinterLabel,
  isDirectPosHardwareSupported,
  isDirectPosPrinterConnected,
  openCashDrawerNow,
  printPosTicketAndOpenDrawer,
  tryAutoReconnectDirectPosPrinter,
} from '../utils/posPrinterDrawer';

interface AccountingPosPanelProps {
  authUser: User | null;
  isLiveAdmin: boolean;
  directoryMembers: DirectoryMemberWithSource[];
  transactions: AccountingTransaction[];
  closures: DailyCashClosure[];
  invoices?: MemberInvoice[];
  cloudClosureIds?: string[];
  clubOperationsConfig?: ClubOperationsConfig;
  emailRecipients: string[];
  onUpdateEmailRecipients: (next: string[]) => void;
  onRecordSale: (
    tx: AccountingTransaction,
    grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' },
    memberUpdate?: MemberSaleMembershipUpdate
  ) => Promise<{ savedToCloud: boolean; error?: string }>;
  onRecordGroupSales?: (
    items: Array<{
      tx: AccountingTransaction;
      grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' };
      memberUpdate?: MemberSaleMembershipUpdate;
    }>
  ) => Promise<{ savedCount: number; cloudSyncedCount: number; error?: string }>;
  onVoidSale: (txId: string, reason: string) => Promise<void>;
  onSaveClosure: (closure: DailyCashClosure) => Promise<{ savedToCloud: boolean; error?: string }>;
  onMarkClosureEmailSent: (
    closureId: string,
    recipients: string[],
    sentAtIso: string
  ) => Promise<void>;
  onSaveInvoice?: (invoice: MemberInvoice) => Promise<{ savedToCloud: boolean; error?: string }>;
  onMarkInvoiceEmailSent?: (
    invoiceId: string,
    recipientEmail: string,
    sentAtIso: string
  ) => Promise<void>;
  onOpenMorningCashRegister?: () => Promise<{
    savedToCloud: boolean;
    openedAtLabel: string;
    dateIso: string;
    error?: string;
  }>;
  gymLockers?: GymLocker[];
  onRentGymLocker?: (params: {
    lockerNumber: number;
    memberId?: string;
    memberCode?: string;
    memberNumber?: number;
    memberName: string;
    monthlyPriceEur: number;
    billingMonthKey: string;
    rentedSinceIso: string;
    lastReceiptNumber?: string;
    notes?: string;
  }) => Promise<{ savedToCloud: boolean; locker: GymLocker }>;
  onReleaseGymLocker?: (
    lockerNumber: number
  ) => Promise<{ savedToCloud: boolean; locker: GymLocker }>;
  onOpenGestionVideoTutorial?: () => void;
  onOpenScannerVideoTutorial?: () => void;
  onHardwareAccessScan?: (rawQr: string) => Promise<TurnstileScanOutcome | null>;
  onRefreshCloudSync?: () => Promise<{ count: number; error?: string }>;
  isRefreshingCloud?: boolean;
  onSignInGoogle?: (loginHintEmail?: string) => Promise<void>;
  onOpenTurnstileScanner?: () => void;
  initialSelectedMemberId?: string | null;
  onConsumeInitialSelectedMember?: () => void;
}

interface PendingEmailConfirmation {
  mode: 'new-closure' | 'resend-closure';
  closure: DailyCashClosure;
  dayTransactions: AccountingTransaction[];
  recipients: string[];
  excelFilename: string;
}

const DENOMINATION_FIELDS: Array<{
  key: keyof CashDenominationCounts;
  label: string;
  unitEur: number;
}> = [
  { key: 'd50', label: '50 €', unitEur: 50 },
  { key: 'd20', label: '20 €', unitEur: 20 },
  { key: 'd10', label: '10 €', unitEur: 10 },
  { key: 'd5', label: '5 €', unitEur: 5 },
  { key: 'd2', label: '2 €', unitEur: 2 },
  { key: 'd1', label: '1 €', unitEur: 1 },
  { key: 'd050', label: '0,50 €', unitEur: 0.5 },
  { key: 'd020', label: '0,20 €', unitEur: 0.2 },
  { key: 'd010', label: '0,10 €', unitEur: 0.1 },
];

export const AccountingPosPanel: React.FC<AccountingPosPanelProps> = ({
  authUser,
  isLiveAdmin,
  directoryMembers,
  transactions,
  closures,
  invoices = [],
  cloudClosureIds,
  clubOperationsConfig,
  emailRecipients,
  onUpdateEmailRecipients,
  onRecordSale,
  onVoidSale,
  onSaveClosure,
  onMarkClosureEmailSent,
  onSaveInvoice,
  onMarkInvoiceEmailSent,
  onOpenMorningCashRegister,
  gymLockers = [],
  onRentGymLocker,
  onReleaseGymLocker,
  onOpenGestionVideoTutorial,
  onOpenScannerVideoTutorial,
  onHardwareAccessScan,
  onRefreshCloudSync,
  isRefreshingCloud = false,
  onSignInGoogle,
  onOpenTurnstileScanner,
  initialSelectedMemberId,
  onConsumeInitialSelectedMember,
}) => {
  const todayIso = useMemo(() => getLocalDateIso(), []);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [chartRangeDays, setChartRangeDays] = useState<7 | 14>(7);
  const [expandedHistoryDateIso, setExpandedHistoryDateIso] = useState<string | null>(todayIso);

  // Morning cash register opening + Cloud sync notice
  const [confirmMorningOpen, setConfirmMorningOpen] = useState(false);
  const [openingCashBusy, setOpeningCashBusy] = useState(false);
  const [topBannerNotice, setTopBannerNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  // Invoice Generator Modal seed
  const [invoiceSeed, setInvoiceSeed] = useState<InvoiceDraftSeed | null>(null);

  // QR Panel View: Tera HW0001 Hardware Reader by default, with Member QR & Mobile Camera as alternatives
  const [copiedScannerLink, setCopiedScannerLink] = useState(false);
  const [qrVerifyMemberModal, setQrVerifyMemberModal] =
    useState<DirectoryMemberWithSource | null>(null);
  const [qrCardView, setQrCardView] = useState<'tera' | 'member' | 'scanner'>('tera');

  // Hardware USB / 2.4GHz / Bluetooth QR Scanner (Tera HW0001) live integration
  const [hwScannerEnabled, setHwScannerEnabled] = useState<boolean>(true);
  const [hwScannerActionMode, setHwScannerActionMode] = useState<'tpv' | 'acceso'>('tpv');
  const [hwScannerFeedback, setHwScannerFeedback] = useState<{
    tone: 'ok' | 'warn' | 'err';
    title: string;
    detail: string;
    atLabel: string;
    memberId?: string;
  } | null>(null);

  const scannerUrl = useMemo(() => {
    const base =
      typeof window === 'undefined'
        ? resolveDirectPublicUrl()
        : resolveDirectPublicUrl(window.location.origin);
    return buildTurnstileScannerUrl(base);
  }, []);

  const handleCopyScannerUrl = async () => {
    try {
      await navigator.clipboard.writeText(scannerUrl);
      setCopiedScannerLink(true);
      window.setTimeout(() => setCopiedScannerLink(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  // TPV / Cash Register state
  const [memberSearchQuery, setMemberSearchQuery] = useState<string>('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [walkInName, setWalkInName] = useState<string>('');
  const [posMembershipTier, setPosMembershipTier] = useState<MembershipTier>('Normal');
  const [posBillingDay, setPosBillingDay] = useState<number>(5);
  const [posPremiumActivity, setPosPremiumActivity] = useState<'Jiu-Jitsu' | 'Boxeo'>('Jiu-Jitsu');
  const billingPeriodOptions = useMemo(() => getBillingPeriodOptions(new Date(), 3), []);
  const [posBillingPeriodKey, setPosBillingPeriodKey] = useState<string>(
    () => billingPeriodOptions[0]?.key ?? getLocalDateIso().slice(0, 7)
  );
  const [posConcept, setPosConcept] = useState<string>('Gym Mensual');
  const [posCategory, setPosCategory] = useState<AccountingSaleCategory>('mensualidad');
  const [posHasPlan, setPosHasPlan] = useState<boolean>(true);
  const [posIncludeLocker, setPosIncludeLocker] = useState<boolean>(false);
  const [posLockerCourtesy, setPosLockerCourtesy] = useState<boolean>(false);
  const [posLockerPriceEur, setPosLockerPriceEur] = useState<string>(
    String(DEFAULT_LOCKER_PRICE_EUR)
  );
  const [posIncludeFitCafe, setPosIncludeFitCafe] = useState<boolean>(false);
  const [posFitCafePriceEur, setPosFitCafePriceEur] = useState<string>('6');
  const [posPaidUntilDateIso, setPosPaidUntilDateIso] = useState<string>(() =>
    computeDefaultPaidUntilDateIso('mensualidad')
  );
  const [posBaseEur, setPosBaseEur] = useState<string>(String(MEMBERSHIP_PRICE_MONTHLY_EUR));
  const [posDiscountPct, setPosDiscountPct] = useState<number>(0);
  const [posDiscountLabel, setPosDiscountLabel] = useState<string>('');
  const [posNotes, setPosNotes] = useState<string>('');
  const [showCustomConceptEditor, setShowCustomConceptEditor] = useState<boolean>(false);
  const [charging, setCharging] = useState(false);
  const [voidingLocked, setVoidingLocked] = useState(false);
  const [lastChargedTxId, setLastChargedTxId] = useState<string | null>(null);
  const [posNotice, setPosNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );
  const [openingDrawer, setOpeningDrawer] = useState(false);
  const [connectingPrinter, setConnectingPrinter] = useState(false);
  const [directPrinterLabel, setDirectPrinterLabel] = useState<string | null>(() =>
    getDirectPosPrinterLabel()
  );
  const directPosHardwareAvailable = useMemo(() => isDirectPosHardwareSupported(), []);

  useEffect(() => {
    let active = true;
    void tryAutoReconnectDirectPosPrinter().then((connected) => {
      if (active && connected) {
        setDirectPrinterLabel(getDirectPosPrinterLabel());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Pre-select member handed off from "Recepción y Altas" or "Panel de Avisos (Impagos)"
  useEffect(() => {
    if (!initialSelectedMemberId) return;
    const match = directoryMembers.find(
      (m) => m.id === initialSelectedMemberId || m.receptionSourceId === initialSelectedMemberId
    );
    if (match) {
      setSelectedMemberId(match.id);
      setPosBillingDay(match.billingDay ?? 5);
      setMemberSearchQuery('');
      setLastChargedTxId(null);
      setPosNotice({
        tone: 'ok',
        text: `Socio ${match.name} (${match.memberCode}) cargado en el TPV. Elige su membresía (Gym, Jiu-Jitsu, Boxeo o Premium), añade taquilla o descuento y cobra para poner su QR en VERDE.`,
      });
    }
    onConsumeInitialSelectedMember?.();
  }, [directoryMembers, initialSelectedMemberId, onConsumeInitialSelectedMember]);

  const isRecurringMembershipCategory = (cat: AccountingSaleCategory) =>
    cat === 'mensualidad' ||
    cat === 'trimestral' ||
    cat === 'semestral' ||
    cat === 'anual' ||
    cat === 'jiu-jitsu' ||
    cat === 'boxeo' ||
    cat === 'premium';

  const isMembershipCategory = posHasPlan && isRecurringMembershipCategory(posCategory);
  const isDateBasedAccessCategory =
    posHasPlan &&
    (isRecurringMembershipCategory(posCategory) ||
      posCategory === 'pase-semana' ||
      posCategory === 'pase-dia');
  const isLockerCategory = posIncludeLocker;
  const activeBillingPeriod = useMemo(
    () =>
      isMembershipCategory || isLockerCategory
        ? billingPeriodOptions.find((opt) => opt.key === posBillingPeriodKey) ??
          billingPeriodOptions[0] ??
          null
        : null,
    [billingPeriodOptions, isLockerCategory, isMembershipCategory, posBillingPeriodKey]
  );

  // Numbered Gym Lockers (1..50) state & live board
  const lockerBoard = useMemo(() => buildFullLockerBoard(gymLockers), [gymLockers]);
  const lockerStats = useMemo(() => getLockerAvailabilityStats(lockerBoard), [lockerBoard]);
  const [selectedLockerNumber, setSelectedLockerNumber] = useState<number>(
    () => lockerStats.firstAvailableNumber ?? 1
  );
  const [lockerBoardFilter, setLockerBoardFilter] = useState<
    'todas' | 'libres' | 'alquiladas' | 'chicos' | 'chicas'
  >('todas');
  const [lockerSearchQuery, setLockerSearchQuery] = useState<string>('');
  const [inspectedLockerNumber, setInspectedLockerNumber] = useState<number | null>(null);
  const [confirmReleaseLockerNum, setConfirmReleaseLockerNum] = useState<number | null>(null);
  const [lockerActionBusy, setLockerActionBusy] = useState<boolean>(false);
  const [lockerNotice, setLockerNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  const selectedLockerValidation = useMemo(
    () =>
      canRentLocker(lockerBoard, selectedLockerNumber, {
        allowRenewalForMemberId: selectedMemberId || undefined,
      }),
    [lockerBoard, selectedLockerNumber, selectedMemberId]
  );

  const isLockerSaleBlocked = isLockerCategory && !selectedLockerValidation.ok;

  // Keep selectedLockerNumber pointed at a valid available locker when current choice becomes occupied
  useEffect(() => {
    if (!isLockerCategory) return;
    if (selectedLockerValidation.ok) return;
    if (lockerStats.firstAvailableNumber !== null) {
      setSelectedLockerNumber(lockerStats.firstAvailableNumber);
    }
  }, [isLockerCategory, lockerStats.firstAvailableNumber, selectedLockerValidation.ok]);

  const filteredLockerBoard = useMemo(() => {
    const q = lockerSearchQuery.trim().toLowerCase();
    return lockerBoard.filter((locker) => {
      if (lockerBoardFilter === 'libres' && locker.status !== 'disponible') return false;
      if (lockerBoardFilter === 'alquiladas' && locker.status !== 'alquilada') return false;
      if (lockerBoardFilter === 'chicos' && getLockerZone(locker.lockerNumber) !== 'chicos')
        return false;
      if (lockerBoardFilter === 'chicas' && getLockerZone(locker.lockerNumber) !== 'chicas')
        return false;
      if (!q) return true;
      const numStr = String(locker.lockerNumber);
      const padded = numStr.padStart(2, '0');
      const nameStr = (locker.memberName || '').toLowerCase();
      const codeStr = (locker.memberCode || '').toLowerCase();
      const memNum = resolveLockerMemberNumber(locker);
      const memNumStr = memNum !== null ? String(memNum) : '';
      const zoneStr = getLockerZone(locker.lockerNumber);
      return (
        numStr.includes(q) ||
        padded.includes(q) ||
        `#${padded}`.includes(q) ||
        `taquilla ${padded}`.includes(q) ||
        zoneStr.includes(q) ||
        nameStr.includes(q) ||
        codeStr.includes(q) ||
        (memNumStr !== '' &&
          (memNumStr.includes(q) ||
            `nº ${memNumStr}`.includes(q) ||
            `socio ${memNumStr}`.includes(q) ||
            `#${memNumStr}`.includes(q)))
      );
    });
  }, [lockerBoard, lockerBoardFilter, lockerSearchQuery]);

  const rentedLockersList = useMemo(
    () => lockerBoard.filter((l) => l.status === 'alquilada'),
    [lockerBoard]
  );

  const inspectedLocker = useMemo(
    () =>
      inspectedLockerNumber !== null
        ? lockerBoard.find((l) => l.lockerNumber === inspectedLockerNumber) ?? null
        : null,
    [inspectedLockerNumber, lockerBoard]
  );

  const selectLockerForPosSale = (lockerNumber: number, renewMemberId?: string) => {
    const num = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(lockerNumber)));
    setPosHasPlan(false);
    setPosIncludeLocker(true);
    setPosLockerCourtesy(false);
    setPosIncludeFitCafe(false);
    setSelectedLockerNumber(num);
    const existing = lockerBoard.find((l) => l.lockerNumber === num);
    setPosLockerPriceEur(String(existing?.monthlyPriceEur || DEFAULT_LOCKER_PRICE_EUR));
    setPosDiscountPct(0);
    setPosDiscountLabel('');
    if (renewMemberId) {
      setSelectedMemberId(renewMemberId);
    }
    setLastChargedTxId(null);
    setPosNotice(null);
    if (typeof document !== 'undefined') {
      document.getElementById('tpv-venta-rapida-panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const handleReleaseLockerConfirm = async (lockerNumber: number) => {
    if (!onReleaseGymLocker || lockerActionBusy) return;
    setLockerActionBusy(true);
    setLockerNotice(null);
    try {
      const res = await onReleaseGymLocker(lockerNumber);
      setConfirmReleaseLockerNum(null);
      setLockerNotice({
        tone: res.savedToCloud ? 'ok' : 'warn',
        text: `${formatLockerLabel(lockerNumber)} liberada y disponible de nuevo para alquilar${
          res.savedToCloud ? ' (sincronizado en la nube).' : ' (guardado local).'
        }`,
      });
    } catch (err) {
      setLockerNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : `No se pudo liberar la ${formatLockerLabel(lockerNumber)}.`,
      });
    } finally {
      setLockerActionBusy(false);
    }
  };

  // Cash Drawer Arqueo + Z Closure state
  const [denominations, setDenominations] = useState<CashDenominationCounts>(EMPTY_DENOMINATIONS);
  const [useManualCount, setUseManualCount] = useState<boolean>(false);
  const [manualCountInput, setManualCountInput] = useState<string>('');
  const [closureNotes, setClosureNotes] = useState<string>('');
  const [newRecipientEmail, setNewRecipientEmail] = useState<string>('');
  const [recipientError, setRecipientError] = useState<string | null>(null);
  const [closureStatusNotice, setClosureStatusNotice] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  // Mandatory Gmail Send Confirmation Modal
  const [pendingConfirm, setPendingConfirm] = useState<PendingEmailConfirmation | null>(null);
  const [sendingZ, setSendingZ] = useState<boolean>(false);
  const [sendingStep, setSendingStep] = useState<string>('');

  const cloudClosureIdSet = useMemo(() => new Set(cloudClosureIds ?? []), [cloudClosureIds]);
  const historyDays = useMemo(
    () => buildCashRegisterHistoryDays(transactions, closures),
    [closures, transactions]
  );

  const filteredPosMembers = useMemo(() => {
    const q = memberSearchQuery.trim();
    if (!q) return directoryMembers;
    return directoryMembers.filter((m) => matchesMemberSearchQuery(m, q));
  }, [directoryMembers, memberSearchQuery]);

  const selectedMember = useMemo(
    () =>
      directoryMembers.find(
        (m) => m.id === selectedMemberId || m.receptionSourceId === selectedMemberId
      ) ?? null,
    [directoryMembers, selectedMemberId]
  );

  // If the selected pilot_* alta just linked their Google account on their phone,
  // smoothly upgrade selectedMemberId to their canonical Google UID without losing selection.
  useEffect(() => {
    if (selectedMember && selectedMemberId && selectedMember.id !== selectedMemberId) {
      setSelectedMemberId(selectedMember.id);
    }
  }, [selectedMember, selectedMemberId]);

  const [lightboxMember, setLightboxMember] = useState<{
    name: string;
    memberCode?: string;
    subtitle?: string;
    avatarUrl?: string | null;
  } | null>(null);

  const playPosScannerBeep = (tone: 'ok' | 'err') => {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = tone === 'ok' ? [880, 1320] : [240, 210];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = tone === 'ok' ? 'sine' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.2);
      });
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 600);
    } catch {
      // Ignore autoplay audio restrictions
    }
  };

  const handleHardwareQrScanned = async (normalizedQr: string) => {
    const nowLabel = formatTimeHHmm(new Date());
    const parsed = parseMemberQrPayload(normalizedQr);
    const matched = parsed.valid ? matchMemberForQrPayload(parsed, directoryMembers) : null;

    if (hwScannerActionMode === 'acceso' && onHardwareAccessScan) {
      try {
        const outcome = await onHardwareAccessScan(normalizedQr);
        if (outcome) {
          playPosScannerBeep(outcome.allowed ? 'ok' : 'err');
          setHwScannerFeedback({
            tone: outcome.allowed
              ? 'ok'
              : outcome.status === 'blocked_fee_overdue' || outcome.status === 'blocked_admission'
                ? 'err'
                : 'warn',
            title: outcome.title,
            detail: `${outcome.memberName} (${outcome.memberCode}) · ${outcome.message}`,
            atLabel: outcome.scannedAtLabel || nowLabel,
            memberId: matched?.id,
          });
          return;
        }
      } catch {
        // Fallback to local TPV member resolution below
      }
    }

    if (!matched) {
      playPosScannerBeep('err');
      setHwScannerFeedback({
        tone: 'warn',
        title: 'QR leído pero socio no encontrado',
        detail: `Código leído: ${normalizedQr}. Pulsa «Sincronizar ahora» si el socio se acaba de registrar.`,
        atLabel: nowLabel,
      });
      return;
    }

    const isQrBlocked = Boolean(matched.qrBlocked);
    const effectiveStatus = resolveEffectiveFeeStatus(matched.feeStatus, matched.paidUntilDateIso);
    const isApto = !isQrBlocked && effectiveStatus === 'al-dia';
    const numTag =
      typeof matched.memberNumber === 'number' && matched.memberNumber >= 1
        ? `Socio Nº ${matched.memberNumber} · `
        : '';

    setSelectedMemberId(matched.id);
    setPosBillingDay(matched.billingDay ?? 5);
    setMemberSearchQuery('');
    setLastChargedTxId(null);
    setPosNotice(null);
    playPosScannerBeep(isApto ? 'ok' : 'err');
    setHwScannerFeedback({
      tone: isApto ? 'ok' : 'err',
      title: isQrBlocked
        ? `ACCESO BLOQUEADO · ${matched.name} (DERECHO DE ADMISIÓN)`
        : isApto
          ? `Cargado en TPV · ${matched.name} (QR EN VERDE)`
          : `Cargado en TPV · ${matched.name} (CUOTA PENDIENTE)`,
      detail: isQrBlocked
        ? `${numTag}${matched.memberCode} · ${matched.qrBlockedReason?.trim() || 'Bloqueado desde Dirección -> Usuarios.'}`
        : `${numTag}${matched.memberCode}${
            matched.paidUntilDateIso ? ` · Pagado hasta ${formatDateEsFromIso(matched.paidUntilDateIso)}` : ''
          } · Listo para cobrar cuota, bono o taquilla.`,
      atLabel: nowLabel,
      memberId: matched.id,
    });
  };

  const { lastHardwareScan, hardwareScanCount } = useHardwareQrScanner({
    enabled: hwScannerEnabled,
    onScan: (normalized) => {
      void handleHardwareQrScanned(normalized);
    },
  });

  const findDirectoryMemberForTx = (tx: AccountingTransaction): DirectoryMemberWithSource | null => {
    const cleanName = tx.memberName.trim().toLowerCase();
    return (
      directoryMembers.find(
        (m) =>
          (tx.memberId &&
            (m.id === tx.memberId ||
              m.uid === tx.memberId ||
              m.receptionSourceId === tx.memberId)) ||
          (tx.memberCode && m.memberCode === tx.memberCode) ||
          (cleanName && m.name.trim().toLowerCase() === cleanName)
      ) ?? null
    );
  };

  // Active morning shift opening timestamp (only applies to the date where Apertura de Caja was pressed)
  const activeShiftStartMs = useMemo(() => {
    if (
      clubOperationsConfig?.cashOpeningDateIso === selectedDateIso &&
      typeof clubOperationsConfig.cashOpeningAtMs === 'number' &&
      clubOperationsConfig.cashOpeningAtMs > 0
    ) {
      return clubOperationsConfig.cashOpeningAtMs;
    }
    return undefined;
  }, [clubOperationsConfig?.cashOpeningAtMs, clubOperationsConfig?.cashOpeningDateIso, selectedDateIso]);

  const morningOpeningLabel = useMemo(() => {
    if (!activeShiftStartMs) return null;
    return formatTimeHHmm(new Date(activeShiftStartMs));
  }, [activeShiftStartMs]);

  const dayTransactions = useMemo(
    () =>
      transactions
        .filter((t) => {
          if (t.dateIso !== selectedDateIso) return false;
          if (typeof activeShiftStartMs === 'number' && t.createdAtMs < activeShiftStartMs) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [activeShiftStartMs, selectedDateIso, transactions]
  );

  const selectedMemberCoverage = useMemo(
    () =>
      selectedMember
        ? computeMemberAdvanceCoverage(transactions, {
            memberId: selectedMember.id,
            uid: selectedMember.uid,
            memberCode: selectedMember.memberCode,
            memberName: selectedMember.name,
            billingDay: selectedMember.billingDay,
          })
        : null,
    [selectedMember, transactions]
  );

  // Auto-calculate default paid-until / next-payment date whenever tariff, advance period, billing day, or member changes
  useEffect(() => {
    const isPlanDateEligible =
      isRecurringMembershipCategory(posCategory) ||
      posCategory === 'pase-semana' ||
      posCategory === 'pase-dia';
    if (!isPlanDateEligible) {
      return;
    }
    const baseDefaultIso = computeDefaultPaidUntilDateIso(posCategory, {
      fromDateIso: selectedDateIso,
      existingPaidUntilDateIso: selectedMember?.paidUntilDateIso,
    });
    if (isRecurringMembershipCategory(posCategory)) {
      const periodDueIso = computePaidUntilDateIsoForBillingPeriod(
        posBillingPeriodKey,
        posCategory,
        posBillingDay,
        selectedDateIso,
        posConcept
      );
      setPosPaidUntilDateIso(periodDueIso > baseDefaultIso ? periodDueIso : baseDefaultIso);
      return;
    }
    setPosPaidUntilDateIso(baseDefaultIso);
  }, [
    posBillingDay,
    posBillingPeriodKey,
    posCategory,
    posConcept,
    selectedDateIso,
    selectedMember?.id,
    selectedMember?.paidUntilDateIso,
  ]);

  // Double-charge protection: lock payment buttons when just charged OR when this member already paid this exact category + period today.
  // Switching to an advance month (Pago adelantado) intentionally unlocks so members can pay early before their billing date.
  const lockedPaidTx = useMemo<AccountingTransaction | null>(() => {
    if (lastChargedTxId) {
      const recent = transactions.find(
        (t) => t.id === lastChargedTxId && t.status === 'cobrada'
      );
      if (recent) {
        if (
          isMembershipCategory &&
          activeBillingPeriod &&
          isRecurringMembershipCategory(recent.category) &&
          extractBillingPeriodKeyFromTransaction(recent) !== activeBillingPeriod.key
        ) {
          // User switched to a different advance billing month -> unlock for that period
        } else {
          return recent;
        }
      }
    }
    if (selectedMember && posHasPlan && !posIncludeLocker && !posIncludeFitCafe) {
      const existingToday = dayTransactions.find((t) => {
        if (t.status !== 'cobrada' || t.category !== posCategory) return false;
        const matchesMember =
          (t.memberId &&
            (t.memberId === selectedMember.id ||
              t.memberId === selectedMember.uid ||
              (selectedMember.receptionSourceId &&
                t.memberId === selectedMember.receptionSourceId))) ||
          Boolean(selectedMember.memberCode && t.memberCode === selectedMember.memberCode);
        if (!matchesMember) return false;
        if (isMembershipCategory && activeBillingPeriod) {
          return extractBillingPeriodKeyFromTransaction(t) === activeBillingPeriod.key;
        }
        return true;
      });
      if (existingToday) return existingToday;
    }
    return null;
  }, [
    activeBillingPeriod,
    dayTransactions,
    isMembershipCategory,
    lastChargedTxId,
    posCategory,
    posHasPlan,
    posIncludeFitCafe,
    posIncludeLocker,
    selectedMember,
    transactions,
  ]);

  const baseSummary = useMemo(
    () =>
      computeDailyCashSummary(
        transactions,
        selectedDateIso,
        FIXED_CASH_FLOAT_EUR,
        undefined,
        activeShiftStartMs
      ),
    [activeShiftStartMs, selectedDateIso, transactions]
  );

  // Sync default cash drawer count to expected amount whenever expected cash changes (unless user already counted manually)
  useEffect(() => {
    setDenominations(buildExactDenominationsForAmount(baseSummary.expectedDrawerCashEur));
    setManualCountInput(baseSummary.expectedDrawerCashEur.toFixed(2));
    setUseManualCount(false);
  }, [baseSummary.expectedDrawerCashEur, selectedDateIso]);

  const countedDrawerEur = useMemo(() => {
    if (useManualCount) {
      const parsed = Number.parseFloat(manualCountInput.replace(',', '.'));
      return Number.isFinite(parsed) && parsed >= 0 ? roundEur(parsed) : 0;
    }
    return computeDrawerTotalFromDenominations(denominations);
  }, [denominations, manualCountInput, useManualCount]);

  const liveSummary = useMemo(
    () =>
      computeDailyCashSummary(
        transactions,
        selectedDateIso,
        FIXED_CASH_FLOAT_EUR,
        countedDrawerEur,
        activeShiftStartMs
      ),
    [activeShiftStartMs, countedDrawerEur, selectedDateIso, transactions]
  );

  const chartData = useMemo(
    () => buildDailyRevenueChartSeries(transactions, chartRangeDays),
    [chartRangeDays, transactions]
  );

  const parsedPosBase = useMemo(() => {
    const num = Number.parseFloat(posBaseEur.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? roundEur(num) : 0;
  }, [posBaseEur]);

  const parsedLockerEur = useMemo(() => {
    const num = Number.parseFloat(posLockerPriceEur.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? roundEur(num) : 0;
  }, [posLockerPriceEur]);

  const parsedFitCafeEur = useMemo(() => {
    const num = Number.parseFloat(posFitCafePriceEur.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? roundEur(num) : 0;
  }, [posFitCafePriceEur]);

  const posCartTotals = useMemo(
    () =>
      calculatePosCartTotals({
        hasPlan: posHasPlan,
        planAmountEur: parsedPosBase,
        includeLocker: posIncludeLocker,
        lockerAmountEur: parsedLockerEur,
        lockerCourtesy: posLockerCourtesy,
        bonosSubtotalEur: 0,
        includeFitCafe: posIncludeFitCafe,
        fitCafeAmountEur: parsedFitCafeEur,
        discountPct: posDiscountPct,
      }),
    [
      parsedFitCafeEur,
      parsedLockerEur,
      parsedPosBase,
      posDiscountPct,
      posHasPlan,
      posIncludeFitCafe,
      posIncludeLocker,
      posLockerCourtesy,
    ]
  );

  const posGrossTotalEur = posCartTotals.grossTotalEur;
  const posFinalEur = posCartTotals.finalTotalEur;

  const effectivePosCategory = useMemo<AccountingSaleCategory>(() => {
    if (posHasPlan) return posCategory;
    if (posIncludeLocker) return 'taquilla';
    if (posIncludeFitCafe) return 'fit-cafe-tienda';
    return 'otro';
  }, [posCategory, posHasPlan, posIncludeFitCafe, posIncludeLocker]);

  const composedPosConcept = useMemo(() => {
    const parts: string[] = [];
    if (posHasPlan && posConcept.trim()) {
      parts.push(posConcept.trim());
    }
    if (posIncludeLocker) {
      const zoneLabel = getLockerZone(selectedLockerNumber) === 'chicos' ? 'Chicos' : 'Chicas';
      parts.push(
        posLockerCourtesy
          ? `${formatLockerLabel(selectedLockerNumber)} (${zoneLabel}) · Cortesía 0 €`
          : `Alquiler ${formatLockerLabel(selectedLockerNumber)} (${zoneLabel})`
      );
    }
    if (posIncludeFitCafe) {
      parts.push('Fit Café / Tienda');
    }
    return parts.join(' + ') || 'Cobro TPV';
  }, [
    posConcept,
    posHasPlan,
    posIncludeFitCafe,
    posIncludeLocker,
    posLockerCourtesy,
    selectedLockerNumber,
  ]);

  const applyPosPreset = (preset: {
    concept: string;
    category: AccountingSaleCategory;
    priceEur: number;
    tier?: MembershipTier;
  }) => {
    const isSamePlanActive =
      posHasPlan &&
      posCategory === preset.category &&
      (!preset.tier || posMembershipTier === preset.tier);

    if (isSamePlanActive) {
      // Clicking the already-selected cuota toggles the base cuota OFF without erasing Taquilla/Tienda
      setPosHasPlan(false);
      setLastChargedTxId(null);
      setPosNotice(null);
      return;
    }

    setPosHasPlan(true);
    setPosConcept(preset.concept);
    setPosCategory(preset.category);
    if (preset.tier) {
      setPosMembershipTier(preset.tier);
    }
    setPosBaseEur(String(preset.priceEur));
    setLastChargedTxId(null);
    setPosNotice(null);
  };

  const handleOpenMorningShift = async () => {
    if (!onOpenMorningCashRegister) return;
    setOpeningCashBusy(true);
    setTopBannerNotice(null);
    try {
      const res = await onOpenMorningCashRegister();
      setSelectedDateIso(res.dateIso);
      setLastChargedTxId(null);
      setConfirmMorningOpen(false);
      setTopBannerNotice({
        tone: res.savedToCloud ? 'ok' : 'warn',
        text: res.savedToCloud
          ? `Apertura de caja realizada a las ${res.openedAtLabel} · Turno a 0,00 € con ${formatEur(
              FIXED_CASH_FLOAT_EUR
            )} de cambio inicial (sincronizado en la nube).`
          : `Apertura de caja realizada a las ${res.openedAtLabel} en modo local (${
              res.error || 'conecta Google para sincronizar con el otro ordenador'
            }).`,
      });
    } catch (err) {
      setTopBannerNotice({
        tone: 'err',
        text:
          err instanceof Error ? err.message : 'No se pudo completar la apertura de caja.',
      });
    } finally {
      setOpeningCashBusy(false);
    }
  };

  const handleManualCloudRefresh = async () => {
    if (!onRefreshCloudSync) return;
    const res = await onRefreshCloudSync();
    if (res.error) {
      setTopBannerNotice({ tone: 'err', text: res.error });
    } else {
      setTopBannerNotice({
        tone: 'ok',
        text: `Sincronización completada en tiempo real (${res.count} socios, cobros y caja actualizados desde la nube).`,
      });
    }
  };

  const handleVoidLockedCharge = async () => {
    if (!lockedPaidTx) return;
    setVoidingLocked(true);
    try {
      await onVoidSale(lockedPaidTx.id, 'Borrado por error desde TPV');
      const receipt = lockedPaidTx.receiptNumber;
      const amountText = formatEur(lockedPaidTx.finalAmountEur);
      const memberLabel = lockedPaidTx.memberName;
      setLastChargedTxId(null);
      setPosNotice({
        tone: 'warn',
        text: `Cobro borrado (${receipt} · ${amountText} de ${memberLabel}). Los botones de Metálico y Tarjeta vuelven a estar activos.`,
      });
    } catch (err) {
      setPosNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudo borrar el cobro.',
      });
    } finally {
      setVoidingLocked(false);
    }
  };

  const handlePrepareNextSale = () => {
    setLastChargedTxId(null);
    setSelectedMemberId('');
    setMemberSearchQuery('');
    setWalkInName('');
    setPosIncludeLocker(false);
    setPosLockerCourtesy(false);
    setPosIncludeFitCafe(false);
    setPosDiscountPct(0);
    setPosDiscountLabel('');
    setPosNotes('');
    setPosNotice(null);
  };

  const handleOpenCashDrawer = async () => {
    if (openingDrawer) return;
    setOpeningDrawer(true);
    try {
      const res = await openCashDrawerNow({
        issuerCif: clubOperationsConfig?.issuerCif,
      });
      setDirectPrinterLabel(getDirectPosPrinterLabel());
      setPosNotice({
        tone: 'ok',
        text: res.label,
      });
    } catch (err) {
      setPosNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo enviar la señal de apertura al cajón portamonedas.',
      });
    } finally {
      setOpeningDrawer(false);
    }
  };

  const handleReprintPosTicket = async (tx: AccountingTransaction) => {
    try {
      const res = await printPosTicketAndOpenDrawer(tx, {
        issuerCif: clubOperationsConfig?.issuerCif,
      });
      setDirectPrinterLabel(getDirectPosPrinterLabel());
      setPosNotice({
        tone: 'ok',
        text: res.label,
      });
    } catch (err) {
      setPosNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo enviar el ticket a la impresora térmica.',
      });
    }
  };

  const handleToggleDirectPosPrinter = async () => {
    if (connectingPrinter) return;
    setConnectingPrinter(true);
    try {
      if (isDirectPosPrinterConnected()) {
        await disconnectDirectPosPrinter();
        setDirectPrinterLabel(null);
        setPosNotice({
          tone: 'ok',
          text: 'Impresora USB/Serie directa desconectada. El TPV volverá a usar la impresora predeterminada del sistema.',
        });
        return;
      }
      const res = await connectDirectPosPrinter();
      if (res.ok) {
        setDirectPrinterLabel(res.label || 'Impresora Térmica USB');
        setPosNotice({
          tone: 'ok',
          text: `${res.label || 'Impresora TPV'} vinculada directamente por ESC/POS. Al cobrar o pulsar «Apertura Cajón» imprimirá y abrirá el cajón al instante sin cuadros de diálogo.`,
        });
      } else if (res.error) {
        setPosNotice({
          tone: 'warn',
          text: res.error,
        });
      }
    } finally {
      setConnectingPrinter(false);
    }
  };

  const handleChargePos = async (method: PaymentMethod) => {
    // Hard double-charge guard: if already charged, alert and block duplicate payment
    if (lockedPaidTx) {
      const paidMethodLabel =
        lockedPaidTx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta';
      setPosNotice({
        tone: 'err',
        text: `¡AVISO: Ya cobrado! Ticket ${lockedPaidTx.receiptNumber} (${formatEur(
          lockedPaidTx.finalAmountEur
        )} en ${paidMethodLabel}) para ${lockedPaidTx.memberName} ya está registrado. No se ha duplicado el cobro. Si te equivocaste, pulsa «Borrar cobro».`,
      });
      return;
    }

    const isStandaloneCourtesyLocker = posIncludeLocker && posLockerCourtesy && !posHasPlan && !posIncludeFitCafe;
    if (posFinalEur <= 0 && !isStandaloneCourtesyLocker) {
      setPosNotice({
        tone: 'err',
        text: 'Introduce un importe mayor que 0,00 € (o marca Cortesía Taquilla) para registrar el movimiento.',
      });
      return;
    }

    // Hard cap validation for numbered Gym Lockers (1..50): automatically blocks sale at 50/50
    if (posIncludeLocker) {
      const lockerCheck = canRentLocker(lockerBoard, selectedLockerNumber, {
        allowRenewalForMemberId: selectedMember?.id,
      });
      if (!lockerCheck.ok) {
        setPosNotice({
          tone: 'err',
          text:
            lockerCheck.reason ||
            'Las 50 taquillas están alquiladas. Libera una taquilla en Control de Taquillas para poder asignar otra.',
        });
        return;
      }
    }

    const memberDisplayName = selectedMember
      ? selectedMember.alias
        ? `${selectedMember.name} (@${selectedMember.alias})`
        : selectedMember.name
      : walkInName.trim() || 'Cliente mostrador';

    const now = new Date();
    const rawConcept = composedPosConcept;
    const finalConcept = activeBillingPeriod
      ? buildBillingPeriodConcept(rawConcept, activeBillingPeriod)
      : rawConcept;
    const effectivePaidUntilIso =
      isDateBasedAccessCategory && isValidIsoDate(posPaidUntilDateIso)
        ? posPaidUntilDateIso
        : undefined;
    const courtesyNotePrefix =
      posIncludeLocker && posLockerCourtesy
        ? `Cortesía ${formatLockerLabel(selectedLockerNumber)} (0,00 €)`
        : '';
    const baseNoteJoined = [courtesyNotePrefix, posNotes.trim()].filter(Boolean).join(' · ');
    const notesWithExpiry = effectivePaidUntilIso
      ? `${baseNoteJoined ? `${baseNoteJoined} · ` : ''}Próximo pago / Fin mes pagado: ${formatDateEsFromIso(effectivePaidUntilIso)}`
      : baseNoteJoined;
    const finalNotes = activeBillingPeriod
      ? buildBillingPeriodNote(notesWithExpiry, activeBillingPeriod)
      : notesWithExpiry || undefined;

    const discountParts: string[] = [];
    if (posDiscountPct > 0) {
      discountParts.push(posDiscountLabel || `Descuento -${posDiscountPct}%`);
    }
    if (posIncludeLocker && posLockerCourtesy) {
      discountParts.push('Cortesía Taquilla (0 €)');
    }

    const tx: AccountingTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber: buildNextReceiptNumber(selectedDateIso, transactions),
      dateIso: selectedDateIso,
      timeLabel: formatTimeHHmm(now),
      memberId: selectedMember?.id,
      memberCode: selectedMember?.memberCode,
      memberName: memberDisplayName,
      concept: finalConcept,
      category: effectivePosCategory,
      paymentMethod: method,
      baseAmountEur: posGrossTotalEur,
      discountPct: posDiscountPct,
      discountLabel: discountParts.length > 0 ? discountParts.join(' + ') : undefined,
      finalAmountEur: posFinalEur,
      status: 'cobrada',
      source: 'tpv',
      recordedByName: authUser?.displayName || 'Dirección FitnessDreams',
      notes: finalNotes,
      createdAtMs: now.getTime(),
    };

    const grantGymPass =
      selectedMember &&
      posHasPlan &&
      (posCategory === 'pase-dia' || posCategory === 'pase-semana')
        ? { memberId: selectedMember.id, passType: posCategory as 'pase-dia' | 'pase-semana' }
        : undefined;

    const shouldUpdateMembership = Boolean(selectedMember) && posHasPlan;

    const memberUpdate: MemberSaleMembershipUpdate | undefined =
      selectedMember && shouldUpdateMembership
        ? {
            memberId: selectedMember.id,
            tier: posMembershipTier,
            monthlyFee: roundEur(
              posCartTotals.planEur *
                (1 - Math.max(0, Math.min(100, posDiscountPct)) / 100)
            ),
            billingDay: isMembershipCategory ? posBillingDay : undefined,
            paidUntilDateIso: effectivePaidUntilIso,
            activateFeeStatus: true,
          }
        : undefined;

    setCharging(true);
    setPosNotice(null);
    try {
      const res = await onRecordSale(tx, grantGymPass, memberUpdate);
      let lockerSavedNote = '';
      if (posIncludeLocker && onRentGymLocker) {
        const resolvedSelectedMemberNum = selectedMember
          ? selectedMember.memberNumber ??
            extractNumberFromMemberCode(selectedMember.memberCode) ??
            undefined
          : undefined;
        const lockerRentRes = await onRentGymLocker({
          lockerNumber: selectedLockerNumber,
          memberId: selectedMember?.id,
          memberCode: selectedMember?.memberCode,
          memberNumber: resolvedSelectedMemberNum,
          memberName: selectedMember?.name || memberDisplayName,
          monthlyPriceEur: posLockerCourtesy
            ? 0
            : posCartTotals.lockerEur || DEFAULT_LOCKER_PRICE_EUR,
          billingMonthKey: activeBillingPeriod?.key ?? selectedDateIso.slice(0, 7),
          rentedSinceIso: selectedDateIso,
          lastReceiptNumber: tx.receiptNumber,
          notes: posLockerCourtesy
            ? posNotes.trim()
              ? `Cortesía Taquilla · ${posNotes.trim()}`
              : 'Cortesía Taquilla'
            : posNotes.trim() || undefined,
        });
        lockerSavedNote = ` · ${formatLockerLabel(selectedLockerNumber)} (${
          getLockerZone(selectedLockerNumber) === 'chicos' ? 'Chicos' : 'Chicas'
        })${posLockerCourtesy ? ' [CORTESÍA 0 €]' : ''} registrada a ${
          selectedMember?.name || memberDisplayName
        }${resolvedSelectedMemberNum ? ` (Socio Nº ${resolvedSelectedMemberNum})` : ''}${
          lockerRentRes.savedToCloud ? ' en la nube' : ' en modo local'
        }.`;
        // Advance selector to next free locker automatically
        const nextFree = lockerBoard.find(
          (l) => l.status === 'disponible' && l.lockerNumber !== selectedLockerNumber
        );
        if (nextFree) {
          setSelectedLockerNumber(nextFree.lockerNumber);
        }
      }
      setLastChargedTxId(tx.id);
      const printOutcome = await printPosTicketAndOpenDrawer(tx, {
        issuerCif: clubOperationsConfig?.issuerCif,
      }).catch(() => null);
      setDirectPrinterLabel(getDirectPosPrinterLabel());
      const printNote = printOutcome ? ` · ${printOutcome.label}` : '';
      const untilPhrase = effectivePaidUntilIso
        ? ` · Próximo pago: ${formatDateEsFromIso(effectivePaidUntilIso)}`
        : '';
      const membershipNote = grantGymPass
        ? ` · Añadido Pase Toro con Mancuernas (${
            grantGymPass.passType === 'pase-semana' ? '7 fichas' : '1 ficha'
          }) y QR EN VERDE${untilPhrase}.`
        : selectedMember && shouldUpdateMembership
          ? ` · QR EN VERDE ACTIVADO${untilPhrase} · Ya puedes comprobar su QR con el Lector Tera o el móvil.`
          : selectedMember && !posIncludeLocker
            ? ' · Ticket enviado a su App Socio y guardado en su Historial de Pagos.'
            : '';
      const tokenNote = `${membershipNote}${lockerSavedNote}`;
      const cloudNote = res.savedToCloud
        ? ' Sincronizado en la nube.'
        : res.error
          ? ` Guardado local (${res.error}).`
          : ' Guardado en modo local (conecta Google arriba para sincronizar con el otro ordenador).';
      setPosNotice({
        tone: res.savedToCloud ? 'ok' : 'warn',
        text: `COBRADO (${tx.receiptNumber}) · ${formatEur(tx.finalAmountEur)} en ${
          method === 'efectivo' ? 'Metálico' : 'Tarjeta'
        } para ${memberDisplayName}.${tokenNote}${printNote}${cloudNote}`,
      });
      setWalkInName('');
      setPosNotes('');
      setPosIncludeLocker(false);
      setPosLockerCourtesy(false);
      setPosIncludeFitCafe(false);
    } catch (err) {
      setPosNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'No se pudo registrar el cobro.',
      });
    } finally {
      setCharging(false);
    }
  };

  const buildCurrentDraftClosure = (): DailyCashClosure => {
    const now = new Date();
    const closureNumber = buildZClosureNumber(selectedDateIso, closures);
    return {
      id: `z_${selectedDateIso.replace(/-/g, '')}_${Date.now().toString(36)}`,
      closureNumber,
      dateIso: selectedDateIso,
      closedAtLabel: formatTimeHHmm(now),
      closedAtIso: now.toISOString(),
      closedByName: authUser?.displayName || authUser?.email || 'Dirección FitnessDreams',
      fixedFloatEur: FIXED_CASH_FLOAT_EUR,
      cashSalesEur: liveSummary.cashSalesEur,
      cardSalesEur: liveSummary.cardSalesEur,
      totalSalesEur: liveSummary.totalSalesEur,
      cashCount: liveSummary.cashCount,
      cardCount: liveSummary.cardCount,
      expectedDrawerCashEur: liveSummary.expectedDrawerCashEur,
      countedDrawerCashEur: liveSummary.countedDrawerCashEur,
      varianceEur: liveSummary.varianceEur,
      cashToWithdrawEur: liveSummary.cashToWithdrawEur,
      paidMembersSummary: liveSummary.paidMembersSummary,
      emailRecipients: [...emailRecipients],
      emailSent: false,
      notes: closureNotes.trim() || undefined,
    };
  };

  const handleDownloadCurrentExcel = () => {
    const draft = buildCurrentDraftClosure();
    const artifact = buildClosureExcelArtifact({
      closure: draft,
      dayTransactions,
      allClosures: closures,
    });
    downloadClosureExcel(artifact);
    setClosureStatusNotice({
      tone: 'ok',
      text: `Excel descargado: ${artifact.filename} (3 hojas: Resumen Caja Z, Cobros y Socios e Histórico).`,
    });
  };

  const handleOpenCloseZConfirmModal = () => {
    const draft = buildCurrentDraftClosure();
    const artifact = buildClosureExcelArtifact({
      closure: draft,
      dayTransactions,
      allClosures: closures,
    });
    setPendingConfirm({
      mode: 'new-closure',
      closure: draft,
      dayTransactions,
      recipients: [...emailRecipients],
      excelFilename: artifact.filename,
    });
  };

  const handleOpenResendConfirmModal = (closure: DailyCashClosure) => {
    const txsForDay = transactions.filter((t) => t.dateIso === closure.dateIso);
    const artifact = buildClosureExcelArtifact({
      closure,
      dayTransactions: txsForDay,
      allClosures: closures,
    });
    setPendingConfirm({
      mode: 'resend-closure',
      closure,
      dayTransactions: txsForDay,
      recipients:
        emailRecipients.length > 0 ? [...emailRecipients] : [...closure.emailRecipients],
      excelFilename: artifact.filename,
    });
  };

  const handleConfirmCloseAndSend = async (sendEmail: boolean) => {
    if (!pendingConfirm) return;
    const { closure, dayTransactions: txsForClosure, recipients, mode } = pendingConfirm;

    if (sendEmail && recipients.length === 0) {
      setClosureStatusNotice({
        tone: 'err',
        text: 'Añade al menos un correo destinatario para enviar el Excel por Gmail.',
      });
      setPendingConfirm(null);
      return;
    }

    setSendingZ(true);
    setClosureStatusNotice(null);

    // Step 1: Request Gmail OAuth popup FIRST synchronously within user click gesture
    // (awaiting Firestore first breaks user-gesture activation in Chrome/Safari and stalls popups)
    let preAuthorizedGmailToken: string | undefined;
    let gmailAuthErrorMsg: string | null = null;

    if (sendEmail && !hasCachedGmailSendToken()) {
      setSendingStep('Autorizando ventana de Google Gmail...');
      try {
        preAuthorizedGmailToken = await authorizeGmailSendAccess(authUser?.email ?? undefined);
      } catch (authErr) {
        gmailAuthErrorMsg =
          authErr instanceof Error
            ? authErr.message
            : 'No se pudo autorizar el envío de Gmail.';
      }
    }

    try {
      const artifact = buildClosureExcelArtifact({
        closure,
        dayTransactions: txsForClosure,
        allClosures: closures,
      });

      // Step 2: Always persist the Z closure in Firebase Cloud first (even if Gmail popup was cancelled)
      let savedToCloud = mode === 'resend-closure' ? cloudClosureIdSet.has(closure.id) : false;
      if (mode === 'new-closure') {
        setSendingStep('Guardando Cierre Z en la nube (Firebase)...');
        const saveRes = await onSaveClosure(closure);
        savedToCloud = saveRes.savedToCloud;
      }

      const cloudLabel = savedToCloud
        ? 'Guardado en la nube (Firebase) ✓'
        : 'Guardado localmente en este dispositivo';

      if (sendEmail) {
        if (gmailAuthErrorMsg) {
          downloadClosureExcel(artifact);
          setClosureStatusNotice({
            tone: 'warn',
            text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}). No se envió por Gmail: ${gmailAuthErrorMsg}`,
          });
        } else {
          setSendingStep('Enviando Excel (.xlsx) por Gmail...');
          try {
            await sendZClosureEmailWithExcel({
              recipients,
              closure,
              dayTransactions: txsForClosure,
              excelArtifact: artifact,
              loginHintEmail: authUser?.email ?? undefined,
              accessToken: preAuthorizedGmailToken,
            });
            const sentAtIso = new Date().toISOString();
            await onMarkClosureEmailSent(closure.id, recipients, sentAtIso);
            downloadClosureExcel(artifact);
            setClosureStatusNotice({
              tone: 'ok',
              text: `Cierre ${closure.closureNumber}: ${cloudLabel} · Excel descargado y enviado por Gmail a ${recipients.join(', ')}.`,
            });
          } catch (gmailErr) {
            downloadClosureExcel(artifact);
            const reason =
              gmailErr instanceof Error
                ? gmailErr.message
                : 'No se pudo completar el envío por Gmail.';
            setClosureStatusNotice({
              tone: 'warn',
              text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}). Gmail falló: ${reason}`,
            });
          }
        }
      } else {
        downloadClosureExcel(artifact);
        setClosureStatusNotice({
          tone: savedToCloud ? 'ok' : 'warn',
          text: `Cierre ${closure.closureNumber}: ${cloudLabel} y Excel descargado (${artifact.filename}).`,
        });
      }

      setExpandedHistoryDateIso(closure.dateIso);
      setPendingConfirm(null);
      setClosureNotes('');
    } catch (err) {
      setClosureStatusNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el Cierre Z. Revisa tu conexión e inténtalo de nuevo.',
      });
      setPendingConfirm(null);
    } finally {
      setSendingZ(false);
      setSendingStep('');
    }
  };

  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newRecipientEmail.trim().toLowerCase();
    if (!isValidEmailAddress(clean)) {
      setRecipientError('Escribe un correo válido (ej. socio@gmail.com).');
      return;
    }
    if (emailRecipients.includes(clean)) {
      setRecipientError('Ese correo ya está en la lista de destinatarios.');
      return;
    }
    setRecipientError(null);
    onUpdateEmailRecipients([...emailRecipients, clean]);
    setNewRecipientEmail('');
  };

  const handleRemoveRecipient = (target: string) => {
    onUpdateEmailRecipients(emailRecipients.filter((e) => e !== target));
  };

  return (
    <div className="space-y-6">
      {/* TOP BAR: APERTURA DE CAJA + CLOUD SYNC + DATE SELECTOR + EXCEL + CIERRE Z */}
      <div className="rounded-2xl bg-[#0D121B] border-2 border-amber-400/35 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Dumbbell className="w-4 h-4" />
              MEMBRESIAS y TPV · Gym, Jiu-Jitsu, Boxeo, Premium, Taquillas y Caja Z
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              MEMBRESIAS y TPV · Cobro de Socios y Cierre Diario (Z)
            </h2>
            <p className="text-xs text-slate-400">
              Cambio inicial fijo en caja:{' '}
              <strong className="font-mono tabular-nums text-amber-200">
                {formatEur(FIXED_CASH_FLOAT_EUR)}
              </strong>
              {morningOpeningLabel ? (
                <span className="text-emerald-300 font-semibold">
                  {' '}
                  · Caja abierta hoy a las {morningOpeningLabel}
                  {clubOperationsConfig?.cashOpeningByName
                    ? ` (${clubOperationsConfig.cashOpeningByName})`
                    : ''}
                </span>
              ) : (
                <span> · Pulsa «Apertura de Caja» al abrir por la mañana para empezar a 0,00 €.</span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="flex items-center gap-2 rounded-xl bg-[#06080D] border-2 border-white/15 px-3 min-h-[44px] text-xs text-slate-300">
              <span>Jornada:</span>
              <input
                type="date"
                value={selectedDateIso}
                onChange={(e) => {
                  setSelectedDateIso(e.target.value || todayIso);
                  setLastChargedTxId(null);
                }}
                aria-label="Seleccionar fecha contable"
                className="bg-transparent font-mono font-bold text-white focus:outline-none"
              />
            </label>

            {onOpenGestionVideoTutorial && (
              <button
                type="button"
                onClick={onOpenGestionVideoTutorial}
                className="min-h-[44px] px-3.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border-2 border-amber-400/60 text-xs font-black text-amber-200 flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
              >
                <PlayCircle className="w-4 h-4 text-amber-300" />
                Vídeo Guía Gestión
              </button>
            )}

            {onOpenScannerVideoTutorial && (
              <button
                type="button"
                onClick={onOpenScannerVideoTutorial}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#00A8FF]/15 hover:bg-[#00A8FF]/25 border-2 border-[#00A8FF]/55 text-xs font-black text-[#7CEEFF] flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Usb className="w-4 h-4 text-[#33C1FF]" />
                Vídeo Lector QR
              </button>
            )}

            {onOpenMorningCashRegister && (
              <button
                type="button"
                onClick={() => setConfirmMorningOpen((prev) => !prev)}
                className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border-2 border-emerald-400/60 text-xs font-black text-emerald-200 flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Sunrise className="w-4 h-4 text-emerald-300" />
                Apertura de Caja
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadCurrentExcel}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#131B28] hover:border-amber-400 border-2 border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Excel Día
            </button>

            <button
              type="button"
              onClick={handleOpenCloseZConfirmModal}
              className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-amber-300 text-[#04070D] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
            >
              <Send className="w-4 h-4" />
              Cerrar Caja Z
            </button>
          </div>
        </div>

        {/* Cloud Sync Status Bar so both PCs verify live cloud sync at a glance */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          {isLiveAdmin && authUser ? (
            <div className="flex items-center gap-2 text-emerald-300 font-semibold">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                Sincronización en la nube activa ·{' '}
                <strong className="font-mono text-white">{authUser.email}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-amber-200 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Modo local: inicia sesión con Google para sincronizar socios y cobros entre
                ordenadores.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isLiveAdmin && onSignInGoogle && (
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black cursor-pointer"
              >
                Conectar Google (Nube)
              </button>
            )}
            {onRefreshCloudSync && (
              <button
                type="button"
                disabled={isRefreshingCloud}
                onClick={() => void handleManualCloudRefresh()}
                className="min-h-[34px] px-3 rounded-lg bg-[#06080D] hover:border-amber-400 border border-white/20 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-amber-300 ${isRefreshingCloud ? 'animate-spin' : ''}`}
                />
                {isRefreshingCloud ? 'Sincronizando...' : 'Sincronizar ahora'}
              </button>
            )}
          </div>
        </div>

        {/* Confirmation Panel for Morning Apertura de Caja */}
        {confirmMorningOpen && (
          <div className="rounded-xl bg-emerald-950/35 border-2 border-emerald-400/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <p className="font-black text-emerald-200 flex items-center gap-1.5">
                <Sunrise className="w-4 h-4" />
                Confirmar Apertura de Caja de Mañana
              </p>
              <p className="text-slate-200">
                Pondrá el turno de hoy a <strong className="font-mono text-white">0,00 €</strong> en
                ventas y dejará el cambio inicial en{' '}
                <strong className="font-mono text-amber-300">
                  {formatEur(FIXED_CASH_FLOAT_EUR)}
                </strong>
                . Los cobros y cajas anteriores siguen guardados en el Historial.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmMorningOpen(false)}
                className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={openingCashBusy}
                onClick={() => void handleOpenMorningShift()}
                className="min-h-[38px] px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-[#04070D] text-xs font-black cursor-pointer"
              >
                {openingCashBusy ? 'Abriendo caja...' : 'Sí, Abrir Caja (0 € · 100 € cambio)'}
              </button>
            </div>
          </div>
        )}

        {topBannerNotice && (
          <div
            role={topBannerNotice.tone === 'err' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-2.5 border text-xs font-semibold flex items-center justify-between gap-2 ${
              topBannerNotice.tone === 'err'
                ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
                : topBannerNotice.tone === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                  : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
            }`}
          >
            <span>{topBannerNotice.text}</span>
            <button
              type="button"
              onClick={() => setTopBannerNotice(null)}
              aria-label="Cerrar aviso"
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      </div>

      {/* ROW 2: MEMBRESIAS y TPV CONSOLE (7 cols) + LECTOR QR TERA HW0001 / VISOR MÓVIL (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* TPV REGISTER CONSOLE */}
        <section
          id="tpv-venta-rapida-panel"
          aria-label="MEMBRESIAS y TPV Caja Registradora"
          className="lg:col-span-7 rounded-2xl bg-[#0B1019] border-2 border-amber-400/45 shadow-[0_18px_48px_rgba(0,0,0,0.5)] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-amber-300">
                MEMBRESIAS Y TPV · TERMINAL PUNTO DE VENTA
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                Busca al socio, elige cuota, bonos Toro, descuento y cobra
              </h3>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#06080D] border border-white/15 text-slate-200">
              {selectedDateIso}
            </span>
          </div>

          {/* 1 · BUSCAR SOCIO PRIMERO (CON ESTADO LIVE DEL QR) */}
          <div className="rounded-xl bg-[#060910] border-2 border-amber-400/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                1 · Buscar socio (por nombre, @alias o nº de socio)
              </p>
              {selectedMember && (
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-black ${
                    resolveEffectiveFeeStatus(
                      selectedMember.feeStatus,
                      selectedMember.paidUntilDateIso
                    ) === 'al-dia'
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                  }`}
                >
                  {resolveEffectiveFeeStatus(
                    selectedMember.feeStatus,
                    selectedMember.paidUntilDateIso
                  ) === 'al-dia' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      QR APTO · Cuota al día
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5" />
                      QR BLOQUEADO · Pendiente de pago
                    </>
                  )}
                </span>
              )}
            </div>

            {/* Instant Search by Member Number or Name */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={memberSearchQuery}
                  onChange={(e) => setMemberSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const parsed = parseMemberQrPayload(memberSearchQuery);
                      const qrMatched = parsed.valid
                        ? matchMemberForQrPayload(parsed, directoryMembers)
                        : null;
                      const chosen = qrMatched ?? filteredPosMembers[0];
                      if (chosen) {
                        e.preventDefault();
                        setSelectedMemberId(chosen.id);
                        setPosBillingDay(chosen.billingDay ?? 5);
                        setMemberSearchQuery('');
                        setLastChargedTxId(null);
                        setPosNotice(null);
                      }
                    }
                  }}
                  aria-label="Buscar socio en MEMBRESIAS y TPV por nombre, número de socio o escaneo QR"
                  placeholder="Escanea el QR con la pistola o busca por nº socio (ej. 1, FD-0001), nombre o @alias..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#0D131F] border-2 border-slate-700/90 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              {memberSearchQuery.trim().length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                  {filteredPosMembers.length === 0 ? (
                    <p className="sm:col-span-2 text-xs text-slate-400 py-1.5 px-2">
                      Sin socios que coincidan con «{memberSearchQuery}».
                    </p>
                  ) : (
                    filteredPosMembers.slice(0, 6).map((m) => {
                      const active = selectedMemberId === m.id;
                      const effectiveStatus = resolveEffectiveFeeStatus(
                        m.feeStatus,
                        m.paidUntilDateIso
                      );
                      const isApto = effectiveStatus === 'al-dia';
                      const isExpiredDate = isMembershipExpiredByDate(m.paidUntilDateIso);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMemberId(m.id);
                            setPosBillingDay(m.billingDay ?? 5);
                            setMemberSearchQuery('');
                            setLastChargedTxId(null);
                            setPosNotice(null);
                          }}
                          className={`p-2 rounded-xl border-2 text-left flex items-center gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-400/20 border-amber-400'
                              : 'bg-[#0D131F] border-slate-700/70 hover:border-amber-400/70'
                          }`}
                        >
                          <MemberAvatar
                            name={m.name}
                            avatarUrl={m.avatarUrl}
                            size="xs"
                            accent={isApto ? 'emerald' : 'gold'}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{m.name}</p>
                            <p
                              className={`text-[10px] font-mono truncate ${
                                isApto ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {m.memberCode} ·{' '}
                              {isApto
                                ? m.paidUntilDateIso
                                  ? `QR Verde hasta ${formatDateEsFromIso(m.paidUntilDateIso)}`
                                  : 'QR Verde · Al día'
                                : isExpiredDate && m.paidUntilDateIso
                                  ? `Vencida ${formatDateEsFromIso(m.paidUntilDateIso)}`
                                  : 'Pendiente pago'}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-300">Socio seleccionado</span>
                  <select
                    value={selectedMemberId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedMemberId(nextId);
                      const found = directoryMembers.find((m) => m.id === nextId);
                      if (found) setPosBillingDay(found.billingDay ?? 5);
                      setLastChargedTxId(null);
                      setPosNotice(null);
                    }}
                    aria-label="Seleccionar socio para cobrar"
                    className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="">Cliente nuevo / Visitante sin ficha</option>
                    {directoryMembers.map((m) => {
                      const effectiveStatus = resolveEffectiveFeeStatus(
                        m.feeStatus,
                        m.paidUntilDateIso
                      );
                      const isExpiredDate = isMembershipExpiredByDate(m.paidUntilDateIso);
                      const statusTag =
                        effectiveStatus === 'al-dia'
                          ? m.paidUntilDateIso
                            ? `(Al día hasta ${formatDateEsFromIso(m.paidUntilDateIso)})`
                            : '(Al día)'
                          : isExpiredDate && m.paidUntilDateIso
                            ? `(Vencida ${formatDateEsFromIso(m.paidUntilDateIso)})`
                            : '(Pendiente)';
                      return (
                        <option key={m.id} value={m.id}>
                          {m.memberCode} · {m.name} {statusTag}
                        </option>
                      );
                    })}
                  </select>
                </label>

                {selectedMember ? (
                  (() => {
                    const isQrBlocked = Boolean(selectedMember.qrBlocked);
                    const effectiveStatus = resolveEffectiveFeeStatus(
                      selectedMember.feeStatus,
                      selectedMember.paidUntilDateIso
                    );
                    const isApto = !isQrBlocked && effectiveStatus === 'al-dia';
                    const isExpiredDate = isMembershipExpiredByDate(
                      selectedMember.paidUntilDateIso
                    );
                    return (
                  <div
                    className={`rounded-xl bg-[#0D131F] border-2 px-3 py-2 flex items-center justify-between gap-2 ${
                      isApto ? 'border-emerald-400/60' : 'border-rose-500/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar
                        name={selectedMember.name}
                        avatarUrl={selectedMember.avatarUrl}
                        size="md"
                        accent={isApto ? 'emerald' : 'gold'}
                        onClick={() =>
                          setLightboxMember({
                            name: selectedMember.name,
                            memberCode: selectedMember.memberCode,
                            subtitle: `${selectedMember.tier} · ${
                              isQrBlocked
                                ? 'QR Bloqueado · Derecho de admisión'
                                : isApto
                                  ? selectedMember.paidUntilDateIso
                                    ? `QR Verde hasta ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                    : 'QR Verde · Al día'
                                  : isExpiredDate && selectedMember.paidUntilDateIso
                                    ? `QR Bloqueado · Vencida ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                    : 'Pendiente de pago'
                            }`,
                            avatarUrl: selectedMember.avatarUrl,
                          })
                        }
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {selectedMember.name}
                        </p>
                        <p className="text-[11px] font-mono text-amber-300 truncate">
                          {selectedMember.memberCode} · {selectedMember.tier}
                        </p>
                        <p
                          className={`text-[10px] font-bold truncate ${
                            isApto ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {isQrBlocked
                            ? 'QR Bloqueado · Derecho de admisión'
                            : isApto
                              ? selectedMember.paidUntilDateIso
                                ? `QR Verde hasta ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                : 'QR Verde · Al día'
                              : isExpiredDate && selectedMember.paidUntilDateIso
                                ? `Bloqueado · Venció ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                : 'Bloqueado · Pendiente de pago'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQrVerifyMemberModal(selectedMember)}
                        title="Mostrar QR del socio para comprobar con el lector móvil"
                        className="min-h-[32px] px-2.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/60 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Ver QR
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMemberId('');
                          setLastChargedTxId(null);
                          setPosNotice(null);
                        }}
                        aria-label="Quitar socio seleccionado"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                    );
                  })()
                ) : (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-300">
                      Nombre cliente / visitante
                    </span>
                    <input
                      type="text"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                      placeholder="Ej. Laura Martín (Pase 1 Día)"
                      className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </label>
                )}
              </div>
          </div>

          {/* 2 · ELEGIR MEMBRESÍA (GYM · JIU-JITSU · BOXEO · PREMIUM) + TAQUILLA + EXTRAS */}
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  2 · Elegir membresía mensual / tarifa del socio
                </p>
                {selectedMember && isMembershipCategory && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                    <span>Día de cobro:</span>
                    <select
                      value={posBillingDay}
                      onChange={(e) => setPosBillingDay(Number(e.target.value))}
                      aria-label="Día de cobro mensual del socio"
                      className="min-h-[30px] rounded-lg bg-[#060910] border border-white/15 px-2 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-400"
                    >
                      {[1, 5, 10, 15, 20, 25].map((d) => (
                        <option key={d} value={d}>
                          Día {d}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* A · MEMBRESÍA GYM (TORO CON MANCUERNAS): MENSUAL 45 € · TRIMESTRAL 115 € · SEMESTRAL 205 € · ANUAL 350 € */}
              <div
                className={`rounded-2xl border-2 p-3.5 space-y-3 transition-all ${
                  posHasPlan &&
                  (posCategory === 'mensualidad' ||
                    posCategory === 'trimestral' ||
                    posCategory === 'semestral' ||
                    posCategory === 'anual')
                    ? 'bg-amber-400/10 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                    : 'bg-[#101724] border-slate-700/80'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={TORO_MANCUERNAS_AVATAR_URL}
                      alt="Toro con Mancuernas · Gimnasio"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border-2 border-amber-400/75 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                        <Dumbbell className="w-4 h-4 text-amber-300 shrink-0" />
                        GYM · Sala FitnessDreams
                      </p>
                      <p className="text-[11px] text-slate-300">
                        Elige duración · Admite Jubilado (-10%), Cuerpos Seguridad (-20%) y Familia (-10%)
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      label: 'Mensual',
                      sub: '1 mes',
                      price: MEMBERSHIP_PRICE_MONTHLY_EUR,
                      concept: 'Gym Mensual',
                      category: 'mensualidad' as AccountingSaleCategory,
                      tier: 'Normal' as MembershipTier,
                    },
                    {
                      label: 'Trimestral',
                      sub: '3 meses',
                      price: MEMBERSHIP_PRICE_QUARTERLY_EUR,
                      concept: 'Gym Trimestral (3 meses)',
                      category: 'trimestral' as AccountingSaleCategory,
                      tier: 'Trimestral' as MembershipTier,
                    },
                    {
                      label: 'Semestral',
                      sub: '6 meses',
                      price: MEMBERSHIP_PRICE_SEMIANNUAL_EUR,
                      concept: 'Gym Semestral (6 meses)',
                      category: 'semestral' as AccountingSaleCategory,
                      tier: 'Semestral' as MembershipTier,
                    },
                    {
                      label: 'Anual',
                      sub: '12 meses',
                      price: MEMBERSHIP_PRICE_ANNUAL_EUR,
                      concept: 'Gym Anual (12 meses)',
                      category: 'anual' as AccountingSaleCategory,
                      tier: 'Anual' as MembershipTier,
                    },
                  ].map((opt) => {
                    const active = posHasPlan && posCategory === opt.category;
                    return (
                      <button
                        key={opt.category}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          applyPosPreset({
                            concept: opt.concept,
                            category: opt.category,
                            priceEur: opt.price,
                            tier: opt.tier,
                          })
                        }
                        className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                          active
                            ? 'bg-amber-400/22 border-amber-300 text-white shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                            : 'bg-[#090E17] border-slate-700/80 text-slate-200 hover:border-amber-400/65 hover:bg-[#141D2D]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold uppercase tracking-wide">
                            {opt.label}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                        </div>
                        <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-amber-300 mt-0.5">
                          {formatEur(opt.price)}
                        </p>
                        <p className="text-[10px] text-slate-400">{opt.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* B · JIU-JITSU (45 €) · BOXEO (45 €) · PREMIUM CAMPEÓN (75 € = GYM + 1 ACTIVIDAD) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* JIU-JITSU · TORO CON KIMONO */}
                <button
                  type="button"
                  aria-pressed={posHasPlan && posCategory === 'jiu-jitsu'}
                  onClick={() =>
                    applyPosPreset({
                      concept: 'Cuota Mensual Jiu-Jitsu',
                      category: 'jiu-jitsu',
                      priceEur: MEMBERSHIP_PRICE_JIUJITSU_EUR,
                      tier: 'Jiu-Jitsu',
                    })
                  }
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] flex flex-col justify-between gap-2 ${
                    posHasPlan && posCategory === 'jiu-jitsu'
                      ? 'bg-sky-500/18 border-[#00A8FF] text-white shadow-[0_0_24px_rgba(0,168,255,0.22)]'
                      : 'bg-[#101724] border-slate-700/80 text-slate-200 hover:border-[#00A8FF]/70 hover:bg-[#141E30]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={TORO_JIUJITSU_AVATAR}
                      alt="Toro con Kimono · Jiu-Jitsu"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border-2 border-[#00A8FF]/70 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-black uppercase tracking-wide text-white truncate">
                          Jiu-Jitsu
                        </p>
                        {posHasPlan && posCategory === 'jiu-jitsu' && (
                          <Check className="w-4 h-4 text-[#33C1FF] shrink-0" />
                        )}
                      </div>
                      <p className="text-xl font-black font-mono tabular-nums text-[#7CEEFF]">
                        {formatEur(MEMBERSHIP_PRICE_JIUJITSU_EUR)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">Cuota mensual · Toro con Kimono</p>
                </button>

                {/* BOXEO · TORO CON GUANTES */}
                <button
                  type="button"
                  aria-pressed={posHasPlan && posCategory === 'boxeo'}
                  onClick={() =>
                    applyPosPreset({
                      concept: 'Cuota Mensual Boxeo',
                      category: 'boxeo',
                      priceEur: MEMBERSHIP_PRICE_BOXEO_EUR,
                      tier: 'Boxeo',
                    })
                  }
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] flex flex-col justify-between gap-2 ${
                    posHasPlan && posCategory === 'boxeo'
                      ? 'bg-rose-500/18 border-rose-400 text-white shadow-[0_0_24px_rgba(244,63,94,0.22)]'
                      : 'bg-[#101724] border-slate-700/80 text-slate-200 hover:border-rose-400/70 hover:bg-[#1B1622]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={TORO_BOXEO_AVATAR}
                      alt="Toro con Guantes · Boxeo"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border-2 border-rose-400/70 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-black uppercase tracking-wide text-white truncate">
                          Boxeo
                        </p>
                        {posHasPlan && posCategory === 'boxeo' && (
                          <Check className="w-4 h-4 text-rose-300 shrink-0" />
                        )}
                      </div>
                      <p className="text-xl font-black font-mono tabular-nums text-rose-300">
                        {formatEur(MEMBERSHIP_PRICE_BOXEO_EUR)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">Cuota mensual · Toro con Guantes</p>
                </button>

                {/* PREMIUM · TORO CON CINTURÓN DORADO DE CAMPEÓN (75 € = GYM + 1 ACTIVIDAD) */}
                <div
                  className={`p-3.5 rounded-2xl border-2 transition-all flex flex-col justify-between gap-2 ${
                    posHasPlan && posCategory === 'premium'
                      ? 'bg-gradient-to-br from-amber-500/25 via-amber-400/15 to-[#0D131F] border-amber-300 text-white shadow-[0_0_26px_rgba(251,191,36,0.28)]'
                      : 'bg-[#101724] border-amber-400/45 text-slate-200 hover:border-amber-300 hover:bg-[#1A1A1F]'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={posHasPlan && posCategory === 'premium'}
                    onClick={() =>
                      applyPosPreset({
                        concept: `Membresía PREMIUM (Gym + ${posPremiumActivity})`,
                        category: 'premium',
                        priceEur: MEMBERSHIP_PRICE_PREMIUM_EUR,
                        tier: 'Premium',
                      })
                    }
                    className="w-full text-left cursor-pointer active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={TORO_PREMIUM_AVATAR}
                        alt="Toro con Cinturón Dorado de Campeón · PREMIUM"
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border-2 border-amber-300 shrink-0 shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-black uppercase tracking-wide text-amber-200 flex items-center gap-1 truncate">
                            <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            PREMIUM
                          </p>
                          {posHasPlan && posCategory === 'premium' && (
                            <Check className="w-4 h-4 text-amber-300 shrink-0" />
                          )}
                        </div>
                        <p className="text-xl font-black font-mono tabular-nums text-amber-300">
                          {formatEur(MEMBERSHIP_PRICE_PREMIUM_EUR)}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-amber-100/90 mt-1.5">
                      Gym + 1 actividad a elegir
                    </p>
                  </button>

                  {posHasPlan && posCategory === 'premium' && (
                    <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-amber-400/25">
                      {(['Jiu-Jitsu', 'Boxeo'] as const).map((act) => (
                        <button
                          key={act}
                          type="button"
                          onClick={() => {
                            setPosPremiumActivity(act);
                            setPosConcept(`Membresía PREMIUM (Gym + ${act})`);
                            setLastChargedTxId(null);
                          }}
                          className={`min-h-[28px] px-2 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                            posPremiumActivity === act
                              ? 'bg-amber-400 text-[#04070D]'
                              : 'bg-[#090E17] text-amber-100 border border-amber-400/35 hover:bg-amber-400/15'
                          }`}
                        >
                          + {act}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* C · TAQUILLA (5 € / CORTESÍA 0 €) + FIT CAFÉ + PASES PUNTUALES */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {/* BOTÓN ACUMULATIVO TAQUILLA 5 € -> REGISTRA NOMBRE Y Nº SOCIO HASTA 50/50 */}
                <button
                  type="button"
                  aria-pressed={posIncludeLocker}
                  onClick={() => {
                    const nextInclude = !posIncludeLocker;
                    setPosIncludeLocker(nextInclude);
                    if (!nextInclude) {
                      setPosLockerCourtesy(false);
                    } else {
                      const targetNum = lockerStats.firstAvailableNumber ?? selectedLockerNumber;
                      setSelectedLockerNumber(targetNum);
                      if (!posLockerPriceEur || Number.parseFloat(posLockerPriceEur) <= 0) {
                        setPosLockerPriceEur(String(DEFAULT_LOCKER_PRICE_EUR));
                      }
                    }
                    setLastChargedTxId(null);
                    setPosNotice(null);
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    posIncludeLocker
                      ? lockerStats.isSoldOut
                        ? 'bg-rose-500/20 border-rose-400 text-white shadow-[0_0_22px_rgba(244,63,94,0.3)]'
                        : 'bg-[#071A26] border-[#00E5FF] text-white shadow-[0_0_22px_rgba(0,229,255,0.35)]'
                      : lockerStats.isSoldOut
                        ? 'bg-rose-950/35 border-rose-500/60 text-rose-100 hover:border-rose-400'
                        : 'bg-[#121926] border-[#00E5FF]/55 text-slate-100 hover:border-[#00E5FF] hover:bg-[#0B2030]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                      {posIncludeLocker ? '+ Taquilla ✓' : '+ Taquilla'}
                    </p>
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF] shadow-[0_0_6px_#00E5FF]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FF2E93] shadow-[0_0_6px_#FF2E93]" />
                    </span>
                  </div>
                  <p className="text-lg font-black font-mono tabular-nums text-[#7CF5FF] mt-1">
                    {posLockerCourtesy
                      ? '0,00 € · Cortesía'
                      : `+${formatEur(parsedLockerEur || DEFAULT_LOCKER_PRICE_EUR)}`}
                  </p>
                  <p className="text-[10px] font-bold mt-0.5 truncate">
                    {lockerStats.isSoldOut ? (
                      <span className="text-rose-300">AGOTADAS 50/50</span>
                    ) : (
                      <span>
                        <span className="text-[#7CF5FF]">{lockerStats.boysAvailableCount}/25</span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-[#FF85C2]">{lockerStats.girlsAvailableCount}/25</span>
                        <span className="text-slate-400"> libres</span>
                      </span>
                    )}
                  </p>
                </button>

                {/* BOTÓN ACUMULATIVO FIT CAFÉ / TIENDA */}
                <button
                  type="button"
                  aria-pressed={posIncludeFitCafe}
                  onClick={() => {
                    const nextCafe = !posIncludeFitCafe;
                    setPosIncludeFitCafe(nextCafe);
                    if (
                      nextCafe &&
                      (!posFitCafePriceEur || Number.parseFloat(posFitCafePriceEur) <= 0)
                    ) {
                      setPosFitCafePriceEur('6');
                    }
                    setLastChargedTxId(null);
                    setPosNotice(null);
                  }}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    posIncludeFitCafe
                      ? 'bg-amber-400/18 border-amber-400 text-white shadow-[0_0_24px_rgba(251,191,36,0.18)]'
                      : 'bg-[#121926] border-slate-700/80 text-slate-200 hover:border-amber-400/60 hover:bg-[#162032]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-extrabold uppercase tracking-wide">
                      {posIncludeFitCafe ? '+ Fit Café ✓' : '+ Fit Café'}
                    </p>
                    {posIncludeFitCafe && (
                      <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-1">
                    +{formatEur(parsedFitCafeEur || 6)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Suplementos · Bebidas</p>
                </button>

                {/* PASE 1 DÍA (VISITANTES) */}
                <button
                  type="button"
                  aria-pressed={posHasPlan && posCategory === 'pase-dia'}
                  onClick={() =>
                    applyPosPreset({
                      concept: 'Pase 1 Día · 1 ficha Toro con Mancuernas',
                      category: 'pase-dia',
                      priceEur: DAY_PASS_PRICE_EUR,
                      tier: 'Pase 1 Día',
                    })
                  }
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    posHasPlan && posCategory === 'pase-dia'
                      ? 'bg-amber-400/18 border-amber-400 text-white'
                      : 'bg-[#121926] border-slate-700/80 text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide">Pase 1 Día</p>
                  <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-1">
                    {formatEur(DAY_PASS_PRICE_EUR)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Visitante · 1 acceso</p>
                </button>

                {/* PASE 1 SEMANA (VISITANTES) */}
                <button
                  type="button"
                  aria-pressed={posHasPlan && posCategory === 'pase-semana'}
                  onClick={() =>
                    applyPosPreset({
                      concept: 'Pase 1 Semana · 7 fichas Toro con Mancuernas',
                      category: 'pase-semana',
                      priceEur: WEEK_PASS_PRICE_EUR,
                      tier: 'Pase 1 Semana',
                    })
                  }
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
                    posHasPlan && posCategory === 'pase-semana'
                      ? 'bg-amber-400/18 border-amber-400 text-white'
                      : 'bg-[#121926] border-slate-700/80 text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide">Pase Semana</p>
                  <p className="text-lg font-black font-mono tabular-nums text-amber-300 mt-1">
                    {formatEur(WEEK_PASS_PRICE_EUR)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Visitante · 7 accesos</p>
                </button>
              </div>

              {/* TAQUILLAS DISPONIBLES (5 €) · CHICOS #01-#25 (AZUL FLUORESCENTE) / CHICAS #26-#50 (ROSA FLUORESCENTE) */}
              {posIncludeLocker && (
                <div
                  aria-label="Selector visual de taquillas disponibles por zona"
                  className={`rounded-xl border-2 p-4 space-y-3.5 ${
                    isLockerSaleBlocked
                      ? 'bg-rose-950/45 border-rose-500/70'
                      : 'bg-[#070C15] border-[#00E5FF]/45'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isLockerSaleBlocked ? (
                        <Lock className="w-4 h-4 text-rose-300 shrink-0" />
                      ) : (
                        <KeyRound className="w-4 h-4 text-[#00E5FF] shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                          Taquillas Disponibles · +{formatEur(parsedLockerEur)} / mes (#01–#50)
                        </p>
                        <p className="text-[11px] text-slate-300">
                          Se suma al total junto a la cuota y bonos. Azul fluorescente chicos (#01–#25)
                          y rosa fluorescente chicas (#26–#50).
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {posHasPlan && (
                        <button
                          type="button"
                          onClick={() => {
                            setPosHasPlan(false);
                            setLastChargedTxId(null);
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#0D1A26] hover:bg-cyan-500/20 border border-[#00E5FF]/50 text-[11px] font-bold text-[#7CF5FF] cursor-pointer"
                        >
                          Cobrar solo taquilla (5,00 €)
                        </button>
                      )}
                      <span
                        className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border ${
                          lockerStats.isSoldOut
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                            : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        }`}
                      >
                        {lockerStats.availableCount} libres · {lockerStats.rentedCount}/50 alquiladas
                      </span>
                    </div>
                  </div>

                  {isLockerSaleBlocked ? (
                    <div className="rounded-lg bg-rose-950/70 border border-rose-400/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-rose-100">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          <strong className="text-white">
                            Venta bloqueada automáticamente (50/50 ocupadas):
                          </strong>{' '}
                          {selectedLockerValidation.reason ||
                            'No quedan taquillas libres. Si un socio no renueva este mes, libera su taquilla en Control de Taquillas para volver a venderla.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById('control-taquillas-panel')?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          })
                        }
                        className="min-h-[34px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-black shrink-0 cursor-pointer"
                      >
                        Ir a Control de Taquillas
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {/* CHICOS #01 - #25 (AZUL FLUORESCENTE) */}
                      <div className="rounded-xl bg-[#04101A] border border-[#00E5FF]/40 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[#7CF5FF] flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
                            Chicos · Taquillas #01 – #{BOYS_LOCKER_MAX}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#7CF5FF]">
                            {lockerStats.boysAvailableCount}/25 disponibles
                          </span>
                        </div>
                        {(() => {
                          const boysAll = lockerBoard.filter(
                            (l) => l.lockerNumber <= BOYS_LOCKER_MAX
                          );
                          const selectedMemberShortNum = selectedMember
                            ? selectedMember.memberNumber ??
                              extractNumberFromMemberCode(selectedMember.memberCode)
                            : null;
                          return (
                            <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
                              {boysAll.map((l) => {
                                const isChosen = selectedLockerNumber === l.lockerNumber;
                                const isRented = l.status === 'alquilada';
                                const isSameMember =
                                  isRented &&
                                  Boolean(selectedMemberId) &&
                                  l.memberId === selectedMemberId;
                                const isBlockedByOther = isRented && !isSameMember;
                                const padded = String(l.lockerNumber).padStart(2, '0');
                                const ownerNumLabel = formatLockerMemberNumberShort(l);
                                return (
                                  <button
                                    key={l.lockerNumber}
                                    type="button"
                                    disabled={isBlockedByOther}
                                    aria-pressed={isChosen}
                                    title={
                                      isRented
                                        ? `Taquilla #${padded} alquilada por ${l.memberName || 'Socio'}${ownerNumLabel ? ` (${ownerNumLabel})` : ''}`
                                        : `Seleccionar Taquilla #${padded} (Chicos)`
                                    }
                                    onClick={() => {
                                      if (isBlockedByOther) return;
                                      setSelectedLockerNumber(l.lockerNumber);
                                      setLastChargedTxId(null);
                                    }}
                                    className={`min-h-[48px] px-1 py-1 rounded-lg border-2 font-mono font-black text-xs flex flex-col items-center justify-center transition-all ${
                                      isBlockedByOther
                                        ? 'bg-amber-950/40 border-amber-400/55 text-amber-200/90 opacity-85 cursor-not-allowed'
                                        : isChosen
                                          ? 'bg-[#00E5FF]/25 border-[#00E5FF] text-white shadow-[0_0_16px_rgba(0,229,255,0.9)] ring-2 ring-[#00E5FF]/70 cursor-pointer active:scale-95'
                                          : 'bg-[#041824] border-[#00E5FF]/85 text-[#7CF5FF] shadow-[0_0_10px_rgba(0,229,255,0.45)] hover:bg-[#00E5FF]/15 hover:shadow-[0_0_14px_rgba(0,229,255,0.75)] cursor-pointer active:scale-95'
                                    }`}
                                  >
                                    <span>#{padded}</span>
                                    {isRented ? (
                                      <span className="text-[9px] font-mono font-extrabold text-amber-300 leading-tight mt-0.5 truncate max-w-full">
                                        {ownerNumLabel || 'Ocup.'}
                                      </span>
                                    ) : isChosen && selectedMemberShortNum ? (
                                      <span className="text-[9px] font-mono font-extrabold text-emerald-300 leading-tight mt-0.5 truncate max-w-full">
                                        Nº {selectedMemberShortNum}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>

                      {/* CHICAS #26 - #50 (ROSA FLUORESCENTE) */}
                      <div className="rounded-xl bg-[#1A0412] border border-[#FF2E93]/40 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[#FF85C2] flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#FF2E93] shadow-[0_0_8px_#FF2E93]" />
                            Chicas · Taquillas #26 – #{TOTAL_GYM_LOCKERS}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#FF85C2]">
                            {lockerStats.girlsAvailableCount}/25 disponibles
                          </span>
                        </div>
                        {(() => {
                          const girlsAll = lockerBoard.filter(
                            (l) => l.lockerNumber > BOYS_LOCKER_MAX
                          );
                          const selectedMemberShortNum = selectedMember
                            ? selectedMember.memberNumber ??
                              extractNumberFromMemberCode(selectedMember.memberCode)
                            : null;
                          return (
                            <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
                              {girlsAll.map((l) => {
                                const isChosen = selectedLockerNumber === l.lockerNumber;
                                const isRented = l.status === 'alquilada';
                                const isSameMember =
                                  isRented &&
                                  Boolean(selectedMemberId) &&
                                  l.memberId === selectedMemberId;
                                const isBlockedByOther = isRented && !isSameMember;
                                const padded = String(l.lockerNumber).padStart(2, '0');
                                const ownerNumLabel = formatLockerMemberNumberShort(l);
                                return (
                                  <button
                                    key={l.lockerNumber}
                                    type="button"
                                    disabled={isBlockedByOther}
                                    aria-pressed={isChosen}
                                    title={
                                      isRented
                                        ? `Taquilla #${padded} alquilada por ${l.memberName || 'Socio'}${ownerNumLabel ? ` (${ownerNumLabel})` : ''}`
                                        : `Seleccionar Taquilla #${padded} (Chicas)`
                                    }
                                    onClick={() => {
                                      if (isBlockedByOther) return;
                                      setSelectedLockerNumber(l.lockerNumber);
                                      setLastChargedTxId(null);
                                    }}
                                    className={`min-h-[48px] px-1 py-1 rounded-lg border-2 font-mono font-black text-xs flex flex-col items-center justify-center transition-all ${
                                      isBlockedByOther
                                        ? 'bg-amber-950/40 border-amber-400/55 text-amber-200/90 opacity-85 cursor-not-allowed'
                                        : isChosen
                                          ? 'bg-[#FF2E93]/25 border-[#FF2E93] text-white shadow-[0_0_16px_rgba(255,46,147,0.9)] ring-2 ring-[#FF2E93]/70 cursor-pointer active:scale-95'
                                          : 'bg-[#240417] border-[#FF2E93]/85 text-[#FF85C2] shadow-[0_0_10px_rgba(255,46,147,0.45)] hover:bg-[#FF2E93]/15 hover:shadow-[0_0_14px_rgba(255,46,147,0.75)] cursor-pointer active:scale-95'
                                    }`}
                                  >
                                    <span>#{padded}</span>
                                    {isRented ? (
                                      <span className="text-[9px] font-mono font-extrabold text-amber-300 leading-tight mt-0.5 truncate max-w-full">
                                        {ownerNumLabel || 'Ocup.'}
                                      </span>
                                    ) : isChosen && selectedMemberShortNum ? (
                                      <span className="text-[9px] font-mono font-extrabold text-emerald-300 leading-tight mt-0.5 truncate max-w-full">
                                        Nº {selectedMemberShortNum}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Selected summary bar + editable locker price */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#060910] border border-white/15 px-3 py-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono font-black border-2 ${
                              getLockerZone(selectedLockerNumber) === 'chicos'
                                ? 'border-[#00E5FF] text-[#7CF5FF] bg-[#041824] shadow-[0_0_10px_rgba(0,229,255,0.6)]'
                                : 'border-[#FF2E93] text-[#FF85C2] bg-[#240417] shadow-[0_0_10px_rgba(255,46,147,0.6)]'
                            }`}
                          >
                            #{String(selectedLockerNumber).padStart(2, '0')}
                          </span>
                          <span className="text-slate-200">
                            Seleccionada:{' '}
                            <strong className="text-white">
                              {formatLockerLabel(selectedLockerNumber)} (
                              {getLockerZone(selectedLockerNumber) === 'chicos'
                                ? 'Chicos'
                                : 'Chicas'}
                              )
                            </strong>
                            {selectedMember && (
                              <span className="ml-1.5 text-amber-300 font-mono font-bold">
                                → Socio Nº{' '}
                                {selectedMember.memberNumber ??
                                  extractNumberFromMemberCode(selectedMember.memberCode) ??
                                  selectedMember.memberCode}{' '}
                                ({selectedMember.name})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                            <span>Precio (€):</span>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={posLockerPriceEur}
                              onChange={(e) => {
                                setPosLockerPriceEur(e.target.value);
                                setLastChargedTxId(null);
                              }}
                              aria-label="Precio de alquiler de taquilla en euros"
                              className="w-16 min-h-[30px] rounded-lg bg-[#0D131F] border border-[#00E5FF]/50 px-2 text-xs font-mono font-bold text-[#7CF5FF] text-right focus:outline-none focus:border-[#00E5FF]"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              document.getElementById('control-taquillas-panel')?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              })
                            }
                            className="text-[#7CF5FF] hover:text-white font-bold underline cursor-pointer shrink-0"
                          >
                            Ver mapa 1–50
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CASILLA FIN DEL MES PAGADO + PAGO ADELANTADO DEL MES SIGUIENTE -> BLOQUEO AUTOMÁTICO DEL QR */}
              {(isDateBasedAccessCategory || isLockerCategory) && (
                <div className="rounded-xl bg-[#08131D] border-2 border-emerald-400/45 p-3.5 space-y-3">
                  {isDateBasedAccessCategory && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-200">
                            Fin del mes pagado · Próximo día de pago (Auto-bloqueo QR)
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { label: '+1 mes', cat: 'mensualidad' },
                            { label: '+3 meses', cat: 'trimestral' },
                            { label: '+6 meses', cat: 'semestral' },
                            { label: '+12 meses', cat: 'anual' },
                          ].map((dur) => (
                            <button
                              key={dur.cat}
                              type="button"
                              onClick={() => {
                                setPosPaidUntilDateIso(
                                  computeDefaultPaidUntilDateIso(dur.cat, {
                                    fromDateIso: selectedDateIso,
                                    existingPaidUntilDateIso: selectedMember?.paidUntilDateIso,
                                  })
                                );
                                setLastChargedTxId(null);
                              }}
                              className="min-h-[28px] px-2 rounded-lg bg-[#0D1A26] hover:bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-200 cursor-pointer"
                            >
                              {dur.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-slate-200">
                            Fecha de fin del mes pagado / cuando debe volver a pagar
                          </span>
                          <input
                            type="date"
                            value={posPaidUntilDateIso}
                            onChange={(e) => {
                              setPosPaidUntilDateIso(e.target.value);
                              setLastChargedTxId(null);
                            }}
                            aria-label="Fecha fin del mes pagado y próximo día de pago"
                            className="w-full min-h-[42px] rounded-xl bg-[#050A12] border-2 border-emerald-400/60 px-3 text-sm font-mono font-black text-white focus:outline-none focus:border-emerald-300"
                          />
                        </label>

                        <div className="rounded-xl bg-[#050A12] border border-white/10 p-2.5 text-[11px] space-y-1">
                          <p className="text-emerald-300 font-bold flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Al cobrar: QR en VERDE hasta{' '}
                            <span className="font-mono text-white">
                              {formatDateEsFromIso(posPaidUntilDateIso) || '—'}
                            </span>
                          </p>
                          <p className="text-rose-300 flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            Al llegar ese día el QR se bloquea solo en ROJO hasta nuevo pago.
                          </p>
                        </div>
                      </div>
                    </>
                  )}

                  {/* PAGO ADELANTADO DEL MES SIGUIENTE INTEGRADO AQUÍ */}
                  {(isMembershipCategory || isLockerCategory) && (
                    <div
                      className={`space-y-2.5 ${
                        isDateBasedAccessCategory ? 'pt-3 border-t border-emerald-400/25' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          Pagar mes siguiente por adelantado (días antes de que se cumpla)
                        </span>
                        {activeBillingPeriod?.isAdvance && (
                          <span className="text-[11px] font-bold text-amber-300">
                            Pago adelantado · Entra en la Caja Z de hoy
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {billingPeriodOptions.map((opt) => {
                          const isSelected = activeBillingPeriod?.key === opt.key;
                          const alreadyPaidForMember = Boolean(
                            selectedMemberCoverage?.paidPeriodKeys.includes(opt.key)
                          );
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => {
                                setPosBillingPeriodKey(opt.key);
                                setLastChargedTxId(null);
                                setPosNotice(null);
                              }}
                              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                isSelected
                                  ? opt.isAdvance
                                    ? 'bg-amber-400/20 border-amber-400 text-amber-100'
                                    : 'bg-sky-500/20 border-sky-400 text-white'
                                  : 'bg-[#050A12] border-slate-700/80 text-slate-300 hover:border-white/30'
                              }`}
                            >
                              <p className="text-xs font-bold leading-tight truncate">
                                {opt.monthLabel}
                              </p>
                              <p
                                className={`text-[10px] font-semibold mt-0.5 truncate ${
                                  alreadyPaidForMember
                                    ? 'text-emerald-400'
                                    : opt.isAdvance
                                      ? 'text-amber-300'
                                      : 'text-slate-400'
                                }`}
                              >
                                {alreadyPaidForMember ? '✓ Ya pagado' : opt.shortTag}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {selectedMember && selectedMemberCoverage && (
                        <div className="rounded-lg bg-[#050A12] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="space-y-0.5">
                            <p className="text-slate-200">
                              <strong className="text-white">{selectedMember.name}</strong> · Día
                              de cobro:{' '}
                              <strong className="text-amber-300 font-mono">
                                día {posBillingDay}
                              </strong>
                              {selectedMemberCoverage.latestCoveredMonthLabel && (
                                <>
                                  {' · '}Cubierto hasta:{' '}
                                  <strong className="text-emerald-400">
                                    {selectedMemberCoverage.latestCoveredMonthLabel}
                                  </strong>
                                </>
                              )}
                            </p>
                            <p className="text-slate-400">
                              Próximo vencimiento estimado: {selectedMemberCoverage.nextDueDateLabel}
                            </p>
                          </div>
                          {selectedMemberCoverage.nextUnpaidPeriod.isAdvance &&
                            activeBillingPeriod?.key !==
                              selectedMemberCoverage.nextUnpaidPeriod.key && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPosBillingPeriodKey(
                                    selectedMemberCoverage.nextUnpaidPeriod.key
                                  );
                                  setLastChargedTxId(null);
                                  setPosNotice({
                                    tone: 'ok',
                                    text: `Periodo cambiado a Pago Adelantado (${selectedMemberCoverage.nextUnpaidPeriod.monthLabel}) para ${selectedMember.name}. Ya puedes cobrarlo en Metálico o Tarjeta.`,
                                  });
                                }}
                                className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[11px] font-black cursor-pointer shrink-0"
                              >
                                Adelantar {selectedMemberCoverage.nextUnpaidPeriod.monthLabel}
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* DETALLE TICKET + IMPORTE CUOTA BASE CALCULADO + DESCUENTOS + CORTESÍA TAQUILLA */}
            <div className="rounded-xl bg-[#060910] border border-slate-800 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      Texto que saldrá en el ticket (se rellena solo con todo lo pagado)
                    </span>
                    {posHasPlan && (
                      <button
                        type="button"
                        onClick={() => setShowCustomConceptEditor((prev) => !prev)}
                        className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                      >
                        {showCustomConceptEditor ? 'Ocultar edición' : 'Cambiar nombre si quieres'}
                      </button>
                    )}
                  </div>
                  <div className="w-full min-h-[40px] rounded-xl bg-[#0D131F] border border-slate-700/80 px-3 py-2 text-xs sm:text-sm text-sky-200 font-semibold flex items-center">
                    {activeBillingPeriod
                      ? buildBillingPeriodConcept(composedPosConcept, activeBillingPeriod)
                      : composedPosConcept}
                  </div>
                  {posHasPlan && showCustomConceptEditor && (
                    <input
                      type="text"
                      value={posConcept}
                      onChange={(e) => {
                        setPosConcept(e.target.value);
                        setLastChargedTxId(null);
                      }}
                      placeholder="Ej. Gym Mensual Especial"
                      aria-label="Editar nombre personalizado de la cuota"
                      className="w-full min-h-[40px] rounded-xl bg-[#0D131F] border-2 border-amber-400/60 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  )}
                </div>

                {posHasPlan ? (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-300">
                      Importe cuota base (€) · Calculado automático
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={posBaseEur}
                      onChange={(e) => {
                        setPosBaseEur(e.target.value);
                        setLastChargedTxId(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-3 text-base font-mono font-bold tabular-nums text-white focus:outline-none focus:border-amber-400"
                    />
                  </label>
                ) : (
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-slate-300">
                      Importe cuota base (€) · Calculado
                    </span>
                    <div className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-3 text-base font-mono font-bold tabular-nums text-amber-300 flex items-center">
                      {formatEur(posGrossTotalEur)}
                    </div>
                  </div>
                )}

                {posIncludeFitCafe && (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-amber-200">
                      Importe Fit Café / Tienda (€)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={posFitCafePriceEur}
                      onChange={(e) => {
                        setPosFitCafePriceEur(e.target.value);
                        setLastChargedTxId(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-amber-400/50 px-3 text-base font-mono font-bold tabular-nums text-amber-200 focus:outline-none focus:border-amber-400"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-300">Nota opcional</span>
                  <input
                    type="text"
                    value={posNotes}
                    onChange={(e) => setPosNotes(e.target.value)}
                    placeholder="Ej. Jubilado / Policía / Familia..."
                    aria-label="Nota del cobro"
                    className="w-full min-h-[42px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </label>
              </div>

              {/* DESCUENTOS (FAMILIA, JUBILADO -10%, CUERPOS SEGURIDAD -20%, CORTESÍA TAQUILLA 0 €) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Descuentos y cortesías aplicables al socio
                  </span>
                  {(posDiscountPct > 0 || posLockerCourtesy) && (
                    <span className="text-xs font-mono font-bold text-emerald-300">
                      {posDiscountPct > 0
                        ? `-${posDiscountPct}% (${formatEur(roundEur(posGrossTotalEur - posFinalEur))})`
                        : ''}
                      {posDiscountPct > 0 && posLockerCourtesy ? ' · ' : ''}
                      {posLockerCourtesy ? 'Taquilla Cortesía 0 €' : ''}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: 'none', pct: 0, label: 'Sin dto.', discountLabel: '' },
                    {
                      key: 'familia',
                      pct: 10,
                      label: '-10% Familia',
                      discountLabel: 'Pareja / Familia -10%',
                    },
                    {
                      key: 'jubilado',
                      pct: RETIREE_DISCOUNT_PCT,
                      label: '-10% Jubilado',
                      discountLabel: 'Jubilado -10%',
                    },
                    {
                      key: 'seguridad',
                      pct: SECURITY_FORCES_DISCOUNT_PCT,
                      label: '-20% Cuerpos Seguridad',
                      discountLabel: 'Cuerpos de Seguridad -20%',
                    },
                    {
                      key: '15',
                      pct: 15,
                      label: '-15%',
                      discountLabel: 'Descuento especial -15%',
                    },
                    {
                      key: '20',
                      pct: 20,
                      label: '-20%',
                      discountLabel: 'Descuento especial -20%',
                    },
                  ].map((opt) => {
                    const isActive =
                      opt.pct === 0
                        ? posDiscountPct === 0
                        : posDiscountPct === opt.pct &&
                          (posDiscountLabel === opt.discountLabel ||
                            (opt.key === '15' && posDiscountPct === 15));
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setPosDiscountPct(opt.pct);
                          setPosDiscountLabel(opt.discountLabel);
                          setLastChargedTxId(null);
                        }}
                        className={`min-h-[38px] px-3 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                          isActive
                            ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                            : 'bg-[#0D131F] border-slate-700/80 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {opt.key === 'seguridad' && (
                          <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        )}
                        {opt.label}
                      </button>
                    );
                  })}

                  {/* CORTESÍA TAQUILLA (0 € PERO SE REGISTRA EN CONTROL DE TAQUILLAS) */}
                  <button
                    type="button"
                    aria-pressed={posLockerCourtesy}
                    onClick={() => {
                      const nextCourtesy = !posLockerCourtesy;
                      setPosLockerCourtesy(nextCourtesy);
                      if (nextCourtesy) {
                        setPosIncludeLocker(true);
                        const targetNum =
                          lockerStats.firstAvailableNumber ?? selectedLockerNumber;
                        setSelectedLockerNumber(targetNum);
                      }
                      setLastChargedTxId(null);
                      setPosNotice(null);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl border-2 text-xs font-black cursor-pointer transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                      posLockerCourtesy
                        ? 'bg-cyan-500/22 border-[#00E5FF] text-[#7CF5FF] shadow-[0_0_14px_rgba(0,229,255,0.3)]'
                        : 'bg-[#0D131F] border-[#00E5FF]/45 text-[#7CF5FF] hover:border-[#00E5FF]'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    {posLockerCourtesy ? 'Cortesía Taquilla (0 €) ✓' : 'Cortesía Taquilla (0 €)'}
                  </button>

                  <label className="inline-flex items-center gap-1.5 ml-auto text-xs text-slate-300">
                    <span>Otro %:</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={posDiscountPct}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                        setPosDiscountPct(val);
                        setPosDiscountLabel(val === 0 ? '' : `Descuento -${val}%`);
                        setLastChargedTxId(null);
                      }}
                      aria-label="Porcentaje de descuento personalizado"
                      className="w-16 min-h-[38px] rounded-xl bg-[#0D131F] border-2 border-slate-700/80 px-2 text-xs font-mono font-bold tabular-nums text-white text-center focus:outline-none focus:border-amber-400"
                    />
                  </label>
                </div>
                {posLockerCourtesy && (
                  <p className="text-[11px] text-[#7CF5FF] leading-snug">
                    Cortesía Taquilla activa: no se cobra la taquilla (0,00 €), pero queda registrada
                    en Control de Taquillas con el nombre y número del socio.
                  </p>
                )}
              </div>
            </div>
          </div>

          {posHasPlan && (posCategory === 'pase-dia' || posCategory === 'pase-semana') && (
            <div className="rounded-xl bg-[#060910] border-2 border-amber-400/40 p-3 flex items-center gap-3">
              <img
                src={TORO_MANCUERNAS_AVATAR_URL}
                alt="Avatar Toro con Mancuernas"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover border border-amber-400/60 shrink-0"
              />
              <div className="text-xs">
                <p className="font-bold text-amber-200">
                  Sistema Pase Toro con Mancuernas activo
                </p>
                <p className="text-slate-300">
                  {posCategory === 'pase-semana'
                    ? 'Asigna 7 fichas Toro con Mancuernas. Al pasar el QR en el torno se descuenta 1 ficha automáticamente.'
                    : 'Asigna 1 ficha Toro con Mancuernas. Se descuenta automáticamente al entrar al gimnasio.'}
                </p>
              </div>
            </div>
          )}

          {/* 3 · HIGH-CONTRAST PAYMENT DECK WITH LIVE ADDITIVE BREAKDOWN + "COBRADO" LOCK */}
          <div
            className={`rounded-2xl p-4 sm:p-5 space-y-3.5 border-2 transition-colors ${
              lockedPaidTx
                ? 'bg-[#05070B] border-slate-700/90'
                : 'bg-[#060910] border-amber-400/35'
            }`}
          >
            {/* Live Additive Cart Breakdown */}
            {!lockedPaidTx && (
              <div className="rounded-xl bg-[#0C121D] border border-white/10 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/8">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Desglose suma del ticket
                  </span>
                  {(posHasPlan || posIncludeLocker || posIncludeFitCafe) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPosHasPlan(false);
                        setPosIncludeLocker(false);
                        setPosLockerCourtesy(false);
                        setPosIncludeFitCafe(false);
                        setPosDiscountPct(0);
                        setPosDiscountLabel('');
                        setLastChargedTxId(null);
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      Limpiar todo
                    </button>
                  )}
                </div>

                {!posHasPlan && !posIncludeLocker && !posIncludeFitCafe ? (
                  <p className="text-[11px] text-slate-400 py-1">
                    Selecciona una membresía, taquilla o Fit Café arriba para sumar al total.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {posHasPlan && (
                      <div className="flex items-center justify-between gap-2 text-slate-200">
                        <span className="truncate">{posConcept.trim() || 'Cuota'}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold tabular-nums text-white">
                            {formatEur(posCartTotals.planEur)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPosHasPlan(false);
                              setLastChargedTxId(null);
                            }}
                            aria-label="Quitar cuota del ticket"
                            className="p-0.5 rounded text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {posIncludeLocker && (
                      <div className="flex items-center justify-between gap-2 text-[#7CF5FF]">
                        <span className="truncate">
                          + {formatLockerLabel(selectedLockerNumber)} (
                          {getLockerZone(selectedLockerNumber) === 'chicos' ? 'Chicos' : 'Chicas'})
                          {posLockerCourtesy ? ' · Cortesía' : ''}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold tabular-nums">
                            {posLockerCourtesy ? '0,00 €' : formatEur(posCartTotals.lockerEur)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPosIncludeLocker(false);
                              setPosLockerCourtesy(false);
                              setLastChargedTxId(null);
                            }}
                            aria-label="Quitar taquilla del ticket"
                            className="p-0.5 rounded text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {posIncludeFitCafe && (
                      <div className="flex items-center justify-between gap-2 text-amber-200">
                        <span className="truncate">+ Fit Café / Tienda</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold tabular-nums">
                            {formatEur(posCartTotals.fitCafeEur)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPosIncludeFitCafe(false);
                              setLastChargedTxId(null);
                            }}
                            aria-label="Quitar Fit Café del ticket"
                            className="p-0.5 rounded text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {posDiscountPct > 0 && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8 text-emerald-300 font-semibold">
                        <span>
                          {posDiscountLabel || `Descuento (-${posDiscountPct}%)`}
                        </span>
                        <span className="font-mono tabular-nums">
                          -{formatEur(posCartTotals.discountAmountEur)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  3 · {lockedPaidTx ? 'Estado del cobro' : 'Total a cobrar ahora'}
                  {posDiscountPct > 0 && !lockedPaidTx ? ` (Dto. -${posDiscountPct}%)` : ''}
                </span>
                {lockedPaidTx && (
                  <p className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    COBRADO · {lockedPaidTx.receiptNumber} ·{' '}
                    {lockedPaidTx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'} ·{' '}
                    {lockedPaidTx.memberName}
                  </p>
                )}
              </div>
              <span
                data-testid="tpv-final-amount"
                className={`text-3xl font-black font-mono tabular-nums ${
                  lockedPaidTx ? 'text-slate-500' : 'text-amber-300'
                }`}
              >
                {formatEur(lockedPaidTx ? lockedPaidTx.finalAmountEur : posFinalEur)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={charging || isLockerSaleBlocked}
                aria-disabled={Boolean(lockedPaidTx) || isLockerSaleBlocked}
                onClick={() => void handleChargePos('efectivo')}
                className={`min-h-[60px] px-4 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-2 transition-all ${
                  isLockerSaleBlocked
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-300 cursor-not-allowed opacity-75'
                    : lockedPaidTx
                      ? lockedPaidTx.paymentMethod === 'efectivo'
                        ? 'bg-[#0B1018] border-emerald-900/90 text-emerald-500/80 shadow-inner cursor-pointer'
                        : 'bg-[#090C12] border-slate-800 text-slate-600 cursor-pointer'
                      : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-[#04070D] shadow-[0_8px_22px_rgba(16,185,129,0.28)] active:scale-[0.98] cursor-pointer'
                }`}
              >
                {isLockerSaleBlocked ? (
                  <>
                    <Lock className="w-4 h-4" />
                    TAQUILLAS AGOTADAS (50/50)
                  </>
                ) : lockedPaidTx ? (
                  lockedPaidTx.paymentMethod === 'efectivo' ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      COBRADO METÁLICO · {formatEur(lockedPaidTx.finalAmountEur)}
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      METÁLICO BLOQUEADO
                    </>
                  )
                ) : (
                  <>
                    <Banknote className="w-5 h-5" />
                    Cobrar en Metálico · {formatEur(posFinalEur)}
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={charging || isLockerSaleBlocked}
                aria-disabled={Boolean(lockedPaidTx) || isLockerSaleBlocked}
                onClick={() => void handleChargePos('tarjeta')}
                className={`min-h-[60px] px-4 rounded-xl border-2 font-black text-sm flex items-center justify-center gap-2 transition-all ${
                  isLockerSaleBlocked
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-300 cursor-not-allowed opacity-75'
                    : lockedPaidTx
                      ? lockedPaidTx.paymentMethod === 'tarjeta'
                        ? 'bg-[#0B1018] border-sky-900/90 text-sky-400/80 shadow-inner cursor-pointer'
                        : 'bg-[#090C12] border-slate-800 text-slate-600 cursor-pointer'
                      : 'bg-sky-400 hover:bg-sky-300 border-sky-200 text-[#04070D] shadow-[0_8px_22px_rgba(56,189,248,0.28)] active:scale-[0.98] cursor-pointer'
                }`}
              >
                {isLockerSaleBlocked ? (
                  <>
                    <Lock className="w-4 h-4" />
                    TAQUILLAS AGOTADAS (50/50)
                  </>
                ) : lockedPaidTx ? (
                  lockedPaidTx.paymentMethod === 'tarjeta' ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      COBRADO TARJETA · {formatEur(lockedPaidTx.finalAmountEur)}
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      TARJETA BLOQUEADA
                    </>
                  )
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    Cobrar con Tarjeta · {formatEur(posFinalEur)}
                  </>
                )}
              </button>
            </div>

            {/* Prominent Official Invoice + Immediate QR Check right inside TPV Deck */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const txForInvoice = lockedPaidTx ?? null;
                    const memberForInvoice =
                      (txForInvoice?.memberId
                        ? directoryMembers.find((m) => m.id === txForInvoice.memberId)
                        : selectedMember) ?? null;
                    setInvoiceSeed({
                      member: memberForInvoice,
                      transaction: txForInvoice,
                      concept: txForInvoice?.concept || posConcept,
                      totalEur: txForInvoice?.finalAmountEur ?? posFinalEur,
                      paymentMethod: txForInvoice?.paymentMethod || 'tarjeta',
                      memberNameFallback: walkInName.trim() || undefined,
                    });
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-400/18 hover:bg-amber-400/28 border-2 border-amber-400/70 text-amber-200 text-xs font-black inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                >
                  <FileText className="w-4 h-4 text-amber-300" />
                  Hacer Factura (Email + Perfil Socio)
                </button>

                <button
                  type="button"
                  disabled={openingDrawer}
                  onClick={() => void handleOpenCashDrawer()}
                  title="Abrir cajón portamonedas inmediatamente para dar cambio o revisar efectivo"
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border-2 border-emerald-400/70 text-emerald-200 text-xs font-black inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  <Unlock className="w-4 h-4 text-emerald-300" />
                  {openingDrawer ? 'Abriendo cajón...' : 'Apertura Cajón'}
                </button>

                {directPosHardwareAvailable && (
                  <button
                    type="button"
                    disabled={connectingPrinter}
                    onClick={() => void handleToggleDirectPosPrinter()}
                    title={
                      directPrinterLabel
                        ? `Conectada: ${directPrinterLabel}. Pulsa para desconectar.`
                        : 'Vincular impresora térmica USB/Serie (ESC/POS) para impresión directa sin diálogo y apertura de cajón sin gastar papel'
                    }
                    className={`min-h-[44px] px-3.5 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 ${
                      directPrinterLabel
                        ? 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/70 text-sky-100'
                        : 'bg-[#131B28] hover:border-sky-400/60 border-white/20 text-slate-300'
                    }`}
                  >
                    <Printer className="w-4 h-4 text-sky-300" />
                    {connectingPrinter
                      ? 'Conectando...'
                      : directPrinterLabel
                        ? 'Impresora USB Directa'
                        : 'Vincular Impresora USB'}
                  </button>
                )}

                {selectedMember && (
                  <button
                    type="button"
                    onClick={() => setQrVerifyMemberModal(selectedMember)}
                    className={`min-h-[44px] px-4 rounded-xl border-2 text-xs font-black inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] ${
                      resolveEffectiveFeeStatus(
                        selectedMember.feeStatus,
                        selectedMember.paidUntilDateIso
                      ) === 'al-dia'
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400 text-emerald-200'
                        : 'bg-[#131B28] hover:border-amber-400 border-white/20 text-slate-200'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    {resolveEffectiveFeeStatus(
                      selectedMember.feeStatus,
                      selectedMember.paidUntilDateIso
                    ) === 'al-dia'
                      ? `✓ QR APTO · Comprobar QR`
                      : `Ver QR (${selectedMember.memberCode})`}
                  </button>
                )}
              </div>

              {lockedPaidTx && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReprintPosTicket(lockedPaidTx)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#131B28] hover:bg-[#1B2638] border-2 border-sky-400/50 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                  >
                    <Printer className="w-4 h-4 text-sky-300" />
                    Reimprimir Ticket
                  </button>

                  {isMembershipCategory &&
                    billingPeriodOptions.find(
                      (o) => o.isAdvance && o.key !== activeBillingPeriod?.key
                    ) && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpt =
                            selectedMemberCoverage?.nextUnpaidPeriod &&
                            selectedMemberCoverage.nextUnpaidPeriod.key !== activeBillingPeriod?.key
                              ? selectedMemberCoverage.nextUnpaidPeriod
                              : billingPeriodOptions.find(
                                  (o) => o.isAdvance && o.key !== activeBillingPeriod?.key
                                );
                          if (!nextOpt) return;
                          setPosBillingPeriodKey(nextOpt.key);
                          setLastChargedTxId(null);
                          setPosNotice({
                            tone: 'ok',
                            text: `Modo Pago Adelantado activado (${nextOpt.monthLabel}). El dinero entra en la caja de hoy y el ticket queda imputado al mes siguiente.`,
                          });
                        }}
                        className="min-h-[42px] px-4 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border-2 border-amber-400/75 text-amber-100 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                      >
                        <CalendarDays className="w-4 h-4 text-amber-300" />
                        Adelantar siguiente mes
                      </button>
                    )}

                  <button
                    type="button"
                    disabled={voidingLocked}
                    onClick={() => void handleVoidLockedCharge()}
                    className="min-h-[42px] px-4 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border-2 border-rose-500/70 text-rose-100 text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all active:scale-[0.98]"
                  >
                    <Trash2 className="w-4 h-4" />
                    {voidingLocked ? 'Borrando cobro...' : 'Borrar / Anular'}
                  </button>

                  <button
                    type="button"
                    onClick={handlePrepareNextSale}
                    className="min-h-[42px] px-4 rounded-xl bg-[#162033] hover:bg-[#1E2B44] border-2 border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                  >
                    <Plus className="w-4 h-4 text-amber-300" />
                    Siguiente cobro
                  </button>
                </div>
              )}
            </div>
          </div>

          {posNotice && (
            <div
              role={posNotice.tone === 'err' ? 'alert' : 'status'}
              className={`rounded-xl px-4 py-3 border-2 text-xs font-semibold flex items-start gap-2 ${
                posNotice.tone === 'err'
                  ? 'bg-rose-950/60 border-rose-500/65 text-rose-100'
                  : posNotice.tone === 'ok'
                    ? 'bg-emerald-950/55 border-emerald-500/55 text-emerald-100'
                    : 'bg-amber-950/55 border-amber-500/55 text-amber-100'
              }`}
            >
              {posNotice.tone === 'err' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              )}
              <span>{posNotice.text}</span>
            </div>
          )}
        </section>

        {/* RIGHT 5 COLS: VISOR QR (LECTOR TERA HW0001 POR DEFECTO + QR SOCIO + MÓVIL ALTERNATIVA) */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="Visor QR y Lector Tera HW0001"
            className="rounded-2xl bg-[#0D121B] border-2 border-[#00A8FF]/45 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    qrCardView === 'tera'
                      ? 'bg-[#00A8FF]/18 border-[#00A8FF]/55 text-[#33C1FF]'
                      : 'bg-amber-400/15 border-amber-400/45 text-amber-300'
                  }`}
                >
                  {qrCardView === 'tera' ? (
                    <ScanLine className="w-5 h-5" />
                  ) : qrCardView === 'member' ? (
                    <QrCode className="w-5 h-5" />
                  ) : (
                    <Smartphone className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#33C1FF]">
                    Visor QR · Lector Tera por defecto
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-white leading-tight mt-0.5">
                    Lector Tera HW0001 y Alternativa Móvil
                  </h3>
                </div>
              </div>
            </div>

            {/* 3-Tab Switcher: Lector Tera (DEFAULT) | QR Socio | Móvil (Alternativa) */}
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#060910] border border-white/10"
              role="tablist"
              aria-label="Modo de lectura QR"
            >
              <button
                type="button"
                role="tab"
                aria-selected={qrCardView === 'tera'}
                onClick={() => setQrCardView('tera')}
                className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  qrCardView === 'tera'
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <ScanLine className="w-3.5 h-3.5 shrink-0" />
                Lector Tera
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={qrCardView === 'member'}
                onClick={() => setQrCardView('member')}
                className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  qrCardView === 'member'
                    ? 'bg-amber-400 text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                QR Socio
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={qrCardView === 'scanner'}
                onClick={() => setQrCardView('scanner')}
                className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  qrCardView === 'scanner'
                    ? 'bg-amber-400 text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                Móvil (Alt.)
              </button>
            </div>

            {qrCardView === 'tera' ? (
              <div className="space-y-3.5">
                <div
                  className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                    hwScannerEnabled
                      ? 'bg-[#07131E] border-[#00A8FF]/55'
                      : 'bg-[#070B11] border-white/12'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white flex items-center gap-1.5">
                        <Usb className="w-4 h-4 text-[#33C1FF] shrink-0" />
                        Tera HW0001 (USB · 2.4GHz · BT)
                      </p>
                      <p
                        className={`text-[11px] font-bold mt-0.5 ${
                          hwScannerEnabled ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        {hwScannerEnabled ? '● Activo en segundo plano' : '○ En pausa'}
                        {hardwareScanCount > 0
                          ? ` · ${hardwareScanCount} ${hardwareScanCount === 1 ? 'lectura' : 'lecturas'}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHwScannerEnabled((prev) => !prev)}
                      className={`min-h-[36px] px-3 rounded-lg border text-[11px] font-black cursor-pointer whitespace-nowrap shrink-0 ${
                        hwScannerEnabled
                          ? 'bg-emerald-500/18 hover:bg-emerald-500/28 border-emerald-400/60 text-emerald-200'
                          : 'bg-[#131B28] hover:bg-white/10 border-white/15 text-slate-300'
                      }`}
                    >
                      {hwScannerEnabled ? 'Pistola ON' : 'Pistola OFF'}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {lastHardwareScan
                      ? `Último QR leído a las ${lastHardwareScan.atLabel} (${lastHardwareScan.normalized}). Auto-corrección teclado español activa.`
                      : 'Pasa el móvil del socio por delante del lector Tera en su soporte sin hacer clic en ningún recuadro: carga su ficha en el TPV o valida su entrada al instante.'}
                  </p>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Acción al escanear con Tera HW0001
                    </span>
                    <div
                      className="grid grid-cols-2 p-0.5 rounded-lg bg-[#05080F] border border-white/12 gap-1"
                      role="tablist"
                      aria-label="Acción del lector QR físico Tera"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={hwScannerActionMode === 'tpv'}
                        onClick={() => setHwScannerActionMode('tpv')}
                        className={`min-h-[36px] px-2.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                          hwScannerActionMode === 'tpv'
                            ? 'bg-amber-400 text-[#04070D]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Cargar en TPV
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={hwScannerActionMode === 'acceso'}
                        onClick={() => setHwScannerActionMode('acceso')}
                        className={`min-h-[36px] px-2.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                          hwScannerActionMode === 'acceso'
                            ? 'bg-[#00A8FF] text-[#04070D]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Control de Acceso
                      </button>
                    </div>
                  </div>
                </div>

                {hwScannerFeedback && (
                  <div
                    role="status"
                    aria-live="assertive"
                    className={`rounded-xl px-3.5 py-3 border space-y-2 text-xs ${
                      hwScannerFeedback.tone === 'ok'
                        ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-100'
                        : hwScannerFeedback.tone === 'err'
                          ? 'bg-rose-950/70 border-rose-500/65 text-rose-100'
                          : 'bg-amber-950/60 border-amber-400/55 text-amber-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black">
                          {hwScannerFeedback.title}{' '}
                          <span className="font-mono font-normal opacity-80">
                            · {hwScannerFeedback.atLabel}
                          </span>
                        </p>
                        <p className="text-[11px] opacity-90 mt-0.5">{hwScannerFeedback.detail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setHwScannerFeedback(null)}
                        aria-label="Cerrar lectura del lector QR"
                        className="text-current opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {hwScannerFeedback.tone === 'err' && hwScannerFeedback.memberId && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = directoryMembers.find(
                            (m) => m.id === hwScannerFeedback.memberId
                          );
                          if (found) {
                            setSelectedMemberId(found.id);
                            setPosBillingDay(found.billingDay ?? 5);
                            setLastChargedTxId(null);
                          }
                        }}
                        className="w-full min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black cursor-pointer"
                      >
                        Cargar en TPV para cobrar
                      </button>
                    )}
                  </div>
                )}

                {selectedMember && (
                  <div className="rounded-xl bg-[#060910] border border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {selectedMember.name} ·{' '}
                        <span className="font-mono text-amber-300">
                          {selectedMember.memberCode}
                        </span>
                      </p>
                      <p
                        className={`text-[11px] font-bold ${
                          resolveEffectiveFeeStatus(
                            selectedMember.feeStatus,
                            selectedMember.paidUntilDateIso
                          ) === 'al-dia'
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                      >
                        {resolveEffectiveFeeStatus(
                          selectedMember.feeStatus,
                          selectedMember.paidUntilDateIso
                        ) === 'al-dia'
                          ? '● QR EN VERDE · APTO'
                          : '● QR EN ROJO · PENDIENTE'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQrCardView('member')}
                      className="min-h-[34px] px-3 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      Ver su QR
                    </button>
                  </div>
                )}

                <div className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400">
                    ¿No tienes el lector Tera conectado?
                  </span>
                  <button
                    type="button"
                    onClick={() => setQrCardView('scanner')}
                    className="font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer shrink-0"
                  >
                    Usar móvil (alternativa)
                  </button>
                </div>
              </div>
            ) : qrCardView === 'member' ? (
              selectedMember ? (
                (() => {
                  const isQrBlocked = Boolean(selectedMember.qrBlocked);
                  const effectiveStatus = resolveEffectiveFeeStatus(
                    selectedMember.feeStatus,
                    selectedMember.paidUntilDateIso
                  );
                  const isApto = !isQrBlocked && effectiveStatus === 'al-dia';
                  const isExpiredDate = isMembershipExpiredByDate(
                    selectedMember.paidUntilDateIso
                  );
                  return (
                    <div className="space-y-3">
                      <div
                        className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                          isApto
                            ? 'bg-emerald-950/45 border-emerald-500/60 text-emerald-100'
                            : 'bg-rose-950/55 border-rose-500/70 text-rose-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isApto ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-black truncate">
                              {isQrBlocked
                                ? 'QR BLOQUEADO · DERECHO DE ADMISIÓN'
                                : isApto
                                  ? 'QR VERDE · ACCESO PERMITIDO'
                                  : isExpiredDate && selectedMember.paidUntilDateIso
                                    ? `QR BLOQUEADO · VENCIÓ ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                    : 'PENDIENTE DE PAGO · BLOQUEADO'}
                            </p>
                            <p className="text-[11px] opacity-90 truncate">
                              {selectedMember.name} · {selectedMember.memberCode} ·{' '}
                              {isQrBlocked
                                ? selectedMember.qrBlockedReason?.trim() || 'Bloqueado en Dirección'
                                : selectedMember.paidUntilDateIso
                                  ? isApto
                                    ? `Válido hasta ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                    : `Renovar desde ${formatDateEsFromIso(selectedMember.paidUntilDateIso)}`
                                  : selectedMember.tier}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`rounded-xl bg-white p-3.5 flex flex-col items-center border-4 ${
                          isApto ? 'border-emerald-500' : 'border-rose-500'
                        }`}
                      >
                        <RealQrCode
                          value={buildMemberQrPayload(selectedMember.id, selectedMember.memberCode)}
                          size={156}
                          label={`Pase QR oficial de ${selectedMember.name}`}
                        />
                        <p
                          className={`mt-2 text-xs font-mono font-black ${
                            isApto ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {selectedMember.memberCode} ·{' '}
                          {isApto ? 'VERDE · APTO' : 'ROJO · BLOQUEADO'}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setQrVerifyMemberModal(selectedMember)}
                          className="min-h-[40px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <QrCode className="w-4 h-4" />
                          Ampliar QR
                        </button>
                        {onOpenTurnstileScanner && (
                          <button
                            type="button"
                            onClick={onOpenTurnstileScanner}
                            className="min-h-[40px] px-3 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Camera className="w-4 h-4 text-amber-300" />
                            Abrir Lector aquí
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="rounded-xl bg-[#060910] border border-white/10 p-4 text-center space-y-3">
                  <QrCode className="w-9 h-9 text-amber-300/70 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-white">
                      Selecciona o escanea un socio en el TPV
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Al elegir un socio verás aquí su estado de acceso y su QR para comprobarlo tras cobrarle.
                    </p>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Alternativa móvil por si no está el lector Tera: escanea este QR con el{' '}
                  <strong className="text-white">móvil de mostrador</strong> para abrir el{' '}
                  <strong className="text-amber-200">Lector QR Dual con cámara</strong>.
                </p>

                <div className="rounded-xl bg-white p-3.5 flex flex-col items-center">
                  <RealQrCode
                    value={scannerUrl}
                    size={148}
                    label="Código QR para abrir el Lector QR Dual en el móvil de mostrador"
                  />
                  <p className="mt-2 text-[11px] font-mono text-slate-700 break-all text-center">
                    {scannerUrl}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {onOpenTurnstileScanner && (
                    <button
                      type="button"
                      onClick={onOpenTurnstileScanner}
                      className="min-h-[42px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-4 h-4" />
                      Abrir Lector aquí
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyScannerUrl()}
                    className="min-h-[42px] px-3 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedScannerLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-amber-300" />
                        Copiar enlace Lector
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ROW 2B: CONTROL DE TAQUILLAS NUMERADAS (1–50) · DISPONIBILIDAD, RENOVACIÓN Y LIBERACIÓN */}
      <section
        id="control-taquillas-panel"
        aria-label="Control de alquiler de taquillas numeradas del 1 al 50"
        className="rounded-2xl bg-[#0D121B] border border-cyan-400/30 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" />
              Control de Taquillas · 50 Unidades Numeradas (#01 – #50)
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Disponibilidad en tiempo real · Tope automático en 50/50
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Pulsa una taquilla libre para alquilarla en el TPV o una ocupada para renovarla o
              liberarla si el cliente no la quiere este mes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-2 rounded-xl bg-[#041824] border border-[#00E5FF]/60 text-xs shadow-[0_0_12px_rgba(0,229,255,0.2)]">
              <span className="text-[#7CF5FF] font-bold">Chicos (#01–#25): </span>
              <strong className="font-mono font-black text-white tabular-nums">
                {lockerStats.boysAvailableCount}/25 libres
              </strong>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#240417] border border-[#FF2E93]/60 text-xs shadow-[0_0_12px_rgba(255,46,147,0.2)]">
              <span className="text-[#FF85C2] font-bold">Chicas (#26–#50): </span>
              <strong className="font-mono font-black text-white tabular-nums">
                {lockerStats.girlsAvailableCount}/25 libres
              </strong>
            </div>
            <div
              className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 ${
                lockerStats.isSoldOut
                  ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                  : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
              }`}
            >
              {lockerStats.isSoldOut ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  COMPLETO 50/50 · VENTA BLOQUEADA
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  5,00 € · {lockerStats.availableCount}/50 libres
                </>
              )}
            </div>
          </div>
        </div>

        {lockerNotice && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 ${
              lockerNotice.tone === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                : lockerNotice.tone === 'warn'
                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-100'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-100'
            }`}
          >
            <span>{lockerNotice.text}</span>
            <button
              type="button"
              onClick={() => setLockerNotice(null)}
              className="text-slate-300 hover:text-white cursor-pointer"
              aria-label="Cerrar aviso de taquilla"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter Bar + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#06080D] p-1 rounded-xl border border-white/10">
            {(
              [
                { id: 'todas', label: `Todas (${TOTAL_GYM_LOCKERS})` },
                { id: 'libres', label: `Libres (${lockerStats.availableCount})` },
                { id: 'alquiladas', label: `Alquiladas (${lockerStats.rentedCount})` },
                { id: 'chicos', label: `Chicos 1–25 (${lockerStats.boysAvailableCount} lib.)` },
                { id: 'chicas', label: `Chicas 26–50 (${lockerStats.girlsAvailableCount} lib.)` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLockerBoardFilter(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  lockerBoardFilter === tab.id
                    ? tab.id === 'chicos'
                      ? 'bg-[#00E5FF] text-[#04070D]'
                      : tab.id === 'chicas'
                        ? 'bg-[#FF2E93] text-white'
                        : 'bg-cyan-400 text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={lockerSearchQuery}
              onChange={(e) => setLockerSearchQuery(e.target.value)}
              aria-label="Buscar taquilla por número o nombre del socio"
              placeholder="Buscar nº taquilla (#12), chicos, chicas o socio..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* 1..50 Visual Numbered Grid (Azul Fluorescente 1-25 Chicos · Rosa Fluorescente 26-50 Chicas) */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {filteredLockerBoard.map((locker) => {
            const isRented = locker.status === 'alquilada';
            const isInspected = inspectedLockerNumber === locker.lockerNumber;
            const isBoys = getLockerZone(locker.lockerNumber) === 'chicos';
            const padded = String(locker.lockerNumber).padStart(2, '0');
            const shortOwner = locker.memberName
              ? locker.memberName.split(' ')[0]
              : 'Socio';
            const ownerNumberBadge = formatLockerMemberNumberShort(locker);
            return (
              <button
                key={locker.lockerNumber}
                type="button"
                onClick={() => {
                  setInspectedLockerNumber(locker.lockerNumber);
                  setConfirmReleaseLockerNum(null);
                }}
                aria-label={`${formatLockerLabel(locker.lockerNumber)} (${
                  isBoys ? 'Chicos' : 'Chicas'
                }) ${
                  isRented
                    ? `alquilada por ${locker.memberName || 'socio'}${ownerNumberBadge ? ` (${ownerNumberBadge})` : ''}`
                    : 'disponible'
                }`}
                className={`min-h-[78px] p-1.5 rounded-xl border-2 text-left flex flex-col justify-between transition-all cursor-pointer active:scale-[0.97] ${
                  isInspected
                    ? isBoys
                      ? 'bg-[#00E5FF]/20 border-[#00E5FF] ring-2 ring-[#00E5FF]/60 shadow-[0_0_16px_rgba(0,229,255,0.65)]'
                      : 'bg-[#FF2E93]/20 border-[#FF2E93] ring-2 ring-[#FF2E93]/60 shadow-[0_0_16px_rgba(255,46,147,0.65)]'
                    : isRented
                      ? 'bg-amber-500/12 border-amber-400/65 hover:border-amber-300'
                      : isBoys
                        ? 'bg-[#041420] border-[#00E5FF]/55 hover:border-[#00E5FF]'
                        : 'bg-[#1D0414] border-[#FF2E93]/55 hover:border-[#FF2E93]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`px-1.5 py-0.5 rounded-md border-2 text-[11px] font-mono font-black leading-none ${
                      isBoys
                        ? 'border-[#00E5FF] text-[#7CF5FF] bg-[#041824] shadow-[0_0_10px_rgba(0,229,255,0.65)]'
                        : 'border-[#FF2E93] text-[#FF85C2] bg-[#240417] shadow-[0_0_10px_rgba(255,46,147,0.65)]'
                    }`}
                  >
                    #{padded}
                  </span>
                  {isRented ? (
                    <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                  ) : (
                    <Unlock
                      className={`w-3 h-3 shrink-0 ${
                        isBoys ? 'text-[#7CF5FF]' : 'text-[#FF85C2]'
                      }`}
                    />
                  )}
                </div>
                {isRented ? (
                  <div className="space-y-0.5 min-w-0">
                    {ownerNumberBadge && (
                      <span className="inline-block px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/60 text-[10px] font-mono font-black text-amber-200 leading-none">
                        Socio {ownerNumberBadge}
                      </span>
                    )}
                    <p className="text-[10px] font-bold text-white truncate leading-tight">
                      {shortOwner}
                    </p>
                  </div>
                ) : (
                  <span
                    className={`text-[10px] font-bold truncate ${
                      isBoys ? 'text-[#7CF5FF]' : 'text-[#FF85C2]'
                    }`}
                  >
                    {isBoys ? 'Libre · Chico' : 'Libre · Chica'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Inspected Locker Detail & Quick Action Bar */}
        {inspectedLocker && (
          <div
            className={`rounded-xl border-2 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
              inspectedLocker.status === 'alquilada'
                ? 'bg-amber-950/35 border-amber-400/60'
                : 'bg-emerald-950/30 border-emerald-400/50'
            }`}
          >
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-black font-mono text-white">
                  {formatLockerLabel(inspectedLocker.lockerNumber)}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                    inspectedLocker.status === 'alquilada'
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  }`}
                >
                  {inspectedLocker.status === 'alquilada' ? 'Alquilada' : 'Disponible'}
                </span>
              </div>
              {inspectedLocker.status === 'alquilada' ? (
                <p className="text-slate-200">
                  Titular:{' '}
                  {formatLockerMemberNumberShort(inspectedLocker) && (
                    <strong className="px-1.5 py-0.5 mr-1.5 rounded bg-amber-400/20 border border-amber-300/60 font-mono text-amber-200">
                      Socio {formatLockerMemberNumberShort(inspectedLocker)}
                    </strong>
                  )}
                  <strong className="text-white">{inspectedLocker.memberName || 'Socio'}</strong>
                  {inspectedLocker.memberCode ? ` (${inspectedLocker.memberCode})` : ''}
                  {inspectedLocker.billingMonthKey ? ` · Mes: ${inspectedLocker.billingMonthKey}` : ''}
                  {' · '}
                  <strong className="font-mono text-amber-300">
                    {formatEur(inspectedLocker.monthlyPriceEur)}/mes
                  </strong>
                  {inspectedLocker.lastReceiptNumber
                    ? ` · Ticket ${inspectedLocker.lastReceiptNumber}`
                    : ''}
                </p>
              ) : (
                <p className="text-emerald-100">
                  Taquilla libre y lista para asignar a un socio en el TPV ({formatEur(DEFAULT_LOCKER_PRICE_EUR)}/mes editable).
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {inspectedLocker.status === 'disponible' ? (
                <button
                  type="button"
                  onClick={() => selectLockerForPosSale(inspectedLocker.lockerNumber)}
                  className="min-h-[40px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  Alquilar {formatLockerLabel(inspectedLocker.lockerNumber)} en TPV
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      selectLockerForPosSale(
                        inspectedLocker.lockerNumber,
                        inspectedLocker.memberId
                      )
                    }
                    className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Renovar mes en TPV
                  </button>

                  {confirmReleaseLockerNum === inspectedLocker.lockerNumber ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={lockerActionBusy}
                        onClick={() =>
                          void handleReleaseLockerConfirm(inspectedLocker.lockerNumber)
                        }
                        className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                      >
                        {lockerActionBusy ? 'Liberando...' : 'Sí, liberar ahora'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReleaseLockerNum(null)}
                        className="min-h-[38px] px-3 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReleaseLockerNum(inspectedLocker.lockerNumber)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Liberar (No renueva este mes)
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Active Rented Lockers Quick Table for Monthly Control */}
        {rentedLockersList.length > 0 && (
          <div className="rounded-xl bg-[#060910] border border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                Listado de taquillas alquiladas actualmente ({rentedLockersList.length})
              </span>
              <span className="text-[11px] text-slate-400">
                Si un cliente no la quiere este mes, pulsa Liberar para volver a venderla
              </span>
            </div>
            <div className="divide-y divide-white/8 max-h-60 overflow-y-auto">
              {rentedLockersList.map((locker) => (
                <div
                  key={locker.lockerNumber}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-200 font-mono font-black shrink-0">
                      #{String(locker.lockerNumber).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {formatLockerMemberNumberShort(locker) && (
                          <span className="px-1.5 py-0.5 mr-1.5 rounded bg-amber-400/20 border border-amber-300/50 font-mono text-[11px] text-amber-200">
                            Socio {formatLockerMemberNumberShort(locker)}
                          </span>
                        )}
                        {locker.memberName || 'Socio'}
                        {locker.memberCode ? (
                          <span className="text-slate-400 font-mono font-normal ml-1.5">
                            ({locker.memberCode})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Mes: {locker.billingMonthKey || '—'} ·{' '}
                        {formatEur(locker.monthlyPriceEur)}/mes
                        {locker.lastReceiptNumber ? ` · ${locker.lastReceiptNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        selectLockerForPosSale(locker.lockerNumber, locker.memberId)
                      }
                      className="min-h-[30px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold cursor-pointer"
                    >
                      Renovar
                    </button>
                    {confirmReleaseLockerNum === locker.lockerNumber ? (
                      <button
                        type="button"
                        disabled={lockerActionBusy}
                        onClick={() => void handleReleaseLockerConfirm(locker.lockerNumber)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-black cursor-pointer"
                      >
                        Confirmar liberar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReleaseLockerNum(locker.lockerNumber)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/50 text-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        Liberar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* KPI STRIP: METÁLICO | TARJETA | TOTAL VENTAS (CAJA Z) | CAMBIO INICIAL (DEBAJO DE COBRAR Y ENCIMA DE GRÁFICAS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0D121B] border-2 border-emerald-500/35 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
            <span>Metálico ({selectedDateIso === todayIso ? 'Hoy' : selectedDateIso})</span>
            <Banknote className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-cash-sales"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white"
          >
            {formatEur(liveSummary.cashSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {liveSummary.cashCount} {liveSummary.cashCount === 1 ? 'cobro' : 'cobros'} en efectivo
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border-2 border-sky-500/35 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-300">
            <span>Tarjeta TPV</span>
            <CreditCard className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-card-sales"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white"
          >
            {formatEur(liveSummary.cardSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            {liveSummary.cardCount} {liveSummary.cardCount === 1 ? 'cobro' : 'cobros'} con tarjeta
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border-2 border-amber-400/55 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
            <span>Total Ventas (Caja Z)</span>
            <Sparkles className="w-4 h-4 shrink-0" />
          </div>
          <p
            data-testid="kpi-total-z"
            className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-amber-300"
          >
            {formatEur(liveSummary.totalSalesEur)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Metálico + Tarjeta · {liveSummary.activeCount} tickets
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border-2 border-white/15 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span>Cambio Inicial Caja</span>
            <Coins className="w-4 h-4 text-amber-300 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
            {formatEur(FIXED_CASH_FLOAT_EUR)}
          </p>
          <p className="text-[11px] text-slate-400 font-mono tabular-nums">
            Cajón esperado: {formatEur(liveSummary.expectedDrawerCashEur)}
          </p>
        </div>
      </div>

      {/* ROW 3: GRÁFICAS DE VENTAS POR SEPARADO (METÁLICO, TARJETA) Y TOTAL Z */}
      <section
        aria-label="Gráficas de ventas en metálico, tarjeta y total"
        className="rounded-2xl bg-[#0D121B] border border-white/15 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4" />
              Gráficas Contables · Metálico, Tarjeta y Total Diario
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Evolución de ingresos ({chartRangeDays} últimos días) · Total{' '}
              <span className="font-mono tabular-nums text-amber-300">
                {formatEur(chartData.periodTotalEur)}
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 bg-[#06080D] p-1 rounded-xl border border-white/10">
            {([7, 14] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setChartRangeDays(days)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  chartRangeDays === days
                    ? 'bg-amber-400 text-[#04070D]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {days} días
              </button>
            ))}
          </div>
        </div>

        {/* TWO SEPARATE CHARTS SIDE BY SIDE: METÁLICO vs TARJETA */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart A: Metálico */}
          <div className="rounded-xl bg-[#06080D] border border-emerald-500/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-300">Ingresos en Metálico</p>
                <p className="text-lg font-black font-mono tabular-nums text-white">
                  {formatEur(chartData.periodCashEur)}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-300">
                {chartData.cashSharePct}% del total
              </span>
            </div>
            <div className="h-36 flex items-end gap-1.5 pt-5">
              {chartData.days.map((pt) => {
                const heightPct =
                  pt.cashEur > 0 ? Math.max(8, Math.round((pt.cashEur / chartData.maxDayCashEur) * 100)) : 2;
                return (
                  <div key={pt.dateIso} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-mono tabular-nums text-emerald-200 truncate">
                      {pt.cashEur > 0 ? `${Math.round(pt.cashEur)}€` : ''}
                    </span>
                    <div className="w-full h-24 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          pt.cashEur > 0 ? 'bg-emerald-400' : 'bg-white/5'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${pt.shortLabel}: ${formatEur(pt.cashEur)} en metálico`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate">
                      {pt.shortLabel.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chart B: Tarjeta */}
          <div className="rounded-xl bg-[#06080D] border border-sky-500/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-sky-300">Ingresos con Tarjeta (TPV)</p>
                <p className="text-lg font-black font-mono tabular-nums text-white">
                  {formatEur(chartData.periodCardEur)}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-sky-300">
                {chartData.cardSharePct}% del total
              </span>
            </div>
            <div className="h-36 flex items-end gap-1.5 pt-5">
              {chartData.days.map((pt) => {
                const heightPct =
                  pt.cardEur > 0 ? Math.max(8, Math.round((pt.cardEur / chartData.maxDayCardEur) * 100)) : 2;
                return (
                  <div key={pt.dateIso} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-mono tabular-nums text-sky-200 truncate">
                      {pt.cardEur > 0 ? `${Math.round(pt.cardEur)}€` : ''}
                    </span>
                    <div className="w-full h-24 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          pt.cardEur > 0 ? 'bg-sky-400' : 'bg-white/5'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${pt.shortLabel}: ${formatEur(pt.cardEur)} con tarjeta`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate">
                      {pt.shortLabel.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* CHART C: TOTAL COMBINED (STACKED CASH + CARD) + CATEGORY BREAKDOWN */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 rounded-xl bg-[#06080D] border border-amber-400/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-300">
                  Total Ventas Combinadas (Caja Z = Metálico + Tarjeta)
                </p>
                <p className="text-xs text-slate-400">
                  Comparativa diaria apilada con el total recaudado cada noche
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                  Metálico
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
                  Tarjeta
                </span>
              </div>
            </div>

            <div className="h-44 flex items-end gap-2 pt-5">
              {chartData.days.map((pt) => {
                const totalPct =
                  pt.totalEur > 0
                    ? Math.max(10, Math.round((pt.totalEur / chartData.maxDayTotalEur) * 100))
                    : 2;
                const cashRatio = pt.totalEur > 0 ? (pt.cashEur / pt.totalEur) * 100 : 0;
                const cardRatio = pt.totalEur > 0 ? 100 - cashRatio : 0;
                const isSelected = pt.dateIso === selectedDateIso;

                return (
                  <button
                    key={pt.dateIso}
                    type="button"
                    onClick={() => setSelectedDateIso(pt.dateIso)}
                    className="flex-1 flex flex-col items-center gap-1 min-w-0 cursor-pointer group"
                    title={`${pt.shortLabel}: Total ${formatEur(pt.totalEur)} (Metálico ${formatEur(pt.cashEur)} · Tarjeta ${formatEur(pt.cardEur)})`}
                  >
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums truncate ${
                        isSelected ? 'text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {pt.totalEur > 0 ? `${Math.round(pt.totalEur)}€` : '0€'}
                    </span>
                    <div className="w-full h-28 flex items-end">
                      <div
                        className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all ${
                          isSelected ? 'ring-2 ring-amber-400' : 'group-hover:brightness-110'
                        }`}
                        style={{ height: `${totalPct}%` }}
                      >
                        {pt.totalEur > 0 ? (
                          <>
                            <div
                              className="w-full bg-sky-400"
                              style={{ height: `${cardRatio}%` }}
                            />
                            <div
                              className="w-full bg-emerald-400"
                              style={{ height: `${cashRatio}%` }}
                            />
                          </>
                        ) : (
                          <div className="w-full h-full bg-white/5" />
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono truncate ${
                        isSelected ? 'text-amber-300 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {pt.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
            <p className="text-xs font-bold text-white">Desglose por concepto ({chartRangeDays}d)</p>
            {chartData.categoryTotals.length === 0 ? (
              <p className="text-xs text-slate-400">Sin cobros en este periodo.</p>
            ) : (
              <div className="space-y-2.5">
                {chartData.categoryTotals.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-300 truncate">{cat.label}</span>
                      <span className="font-mono tabular-nums font-bold text-white shrink-0">
                        {formatEur(cat.amountEur)} ({cat.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${Math.max(4, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ROW 4: ARQUEO DE CAJA (100 € FONDO FIJO) + CIERRE Z + GMAIL + NUBE */}
      <section
        aria-label="Arqueo de caja y Cierre Z nocturno"
        className="rounded-2xl bg-[#0D121B] border-2 border-amber-400/45 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Cierre Z Nocturno · Arqueo, Copia en la Nube y Envío Excel por Gmail
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Cuadre final de caja dejando {formatEur(FIXED_CASH_FLOAT_EUR)} de cambio fijo
            </h3>
          </div>
          <span
            className={`text-xs font-mono font-bold px-3 py-1.5 rounded-xl border ${
              liveSummary.isBalanced
                ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-300'
                : 'bg-rose-950/50 border-rose-500/45 text-rose-200'
            }`}
          >
            {liveSummary.isBalanced
              ? 'CAJA CUADRADA · 0,00 €'
              : `DESCUADRE: ${liveSummary.varianceEur > 0 ? '+' : ''}${formatEur(liveSummary.varianceEur)}`}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Physical bill/coin count */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Recuento físico de billetes y monedas en cajón
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUseManualCount(false);
                    setDenominations(
                      buildExactDenominationsForAmount(liveSummary.expectedDrawerCashEur)
                    );
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#131B28] hover:border-amber-400 border border-white/15 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Cuadrar exacto ({formatEur(liveSummary.expectedDrawerCashEur)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseManualCount((v) => !v);
                    setManualCountInput(countedDrawerEur.toFixed(2));
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] border border-white/15 text-[11px] font-semibold text-slate-300 cursor-pointer"
                >
                  {useManualCount ? 'Usar billetes' : 'Importe directo'}
                </button>
              </div>
            </div>

            {useManualCount ? (
              <label className="block rounded-xl bg-[#06080D] border border-white/15 p-4 space-y-1.5">
                <span className="text-xs text-slate-300">
                  Total efectivo contado físicamente en el cajón (€)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={manualCountInput}
                  onChange={(e) => setManualCountInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D121B] border border-amber-400/50 px-3.5 text-xl font-mono font-black tabular-nums text-white"
                />
              </label>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-3 gap-2">
                {DENOMINATION_FIELDS.map((field) => {
                  const qty = denominations[field.key];
                  return (
                    <div
                      key={field.key}
                      className="rounded-xl bg-[#06080D] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-mono font-bold text-amber-200">
                        {field.label}
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="999"
                        aria-label={`Cantidad de ${field.label}`}
                        value={qty}
                        onChange={(e) => {
                          const nextVal = Math.max(0, Math.min(999, Number.parseInt(e.target.value, 10) || 0));
                          setDenominations((prev) => ({ ...prev, [field.key]: nextVal }));
                        }}
                        className="w-16 min-h-[34px] rounded-lg bg-[#0D121B] border border-white/15 px-2 text-right text-xs font-mono font-bold tabular-nums text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Recipients editor */}
            <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-amber-300" />
                  Correos destinatarios del Excel Z ({emailRecipients.length})
                </p>
                <span className="text-[11px] text-slate-400">
                  {hasCachedGmailSendToken() ? 'Gmail autorizado' : 'Autoriza Gmail al enviar'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {emailRecipients.map((email) => (
                  <div
                    key={email}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D121B] border border-white/15 px-2.5 py-1 text-xs font-mono text-amber-200"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(email)}
                      aria-label={`Quitar correo ${email}`}
                      className="text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddRecipient} className="flex gap-2">
                <input
                  type="email"
                  value={newRecipientEmail}
                  onChange={(e) => setNewRecipientEmail(e.target.value)}
                  placeholder="Añadir correo de socio/gestoría..."
                  aria-label="Añadir correo destinatario para informe Z"
                  className="flex-1 min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir
                </button>
              </form>
              {recipientError && <p className="text-[11px] text-rose-300">{recipientError}</p>}
            </div>
          </div>

          {/* Right 5 cols: Accounting Z Reconciliation Summary + Action */}
          <div className="lg:col-span-5 rounded-2xl bg-[#06080D] border border-amber-400/35 p-4 sm:p-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Resumen Oficial Cierre Z ({selectedDateIso})
            </p>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Ventas Metálico ({liveSummary.cashCount})</span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {formatEur(liveSummary.cashSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Ventas Tarjeta ({liveSummary.cardCount})</span>
                <span className="font-mono tabular-nums font-bold text-sky-300">
                  {formatEur(liveSummary.cardSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-white font-bold pt-2 border-t border-white/10 text-sm">
                <span>TOTAL VENTAS DEL DÍA (Z)</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {formatEur(liveSummary.totalSalesEur)}
                </span>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Fondo fijo cambio (siempre queda)</span>
                  <span className="font-mono tabular-nums text-white">
                    {formatEur(FIXED_CASH_FLOAT_EUR)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Efectivo esperado ({formatEur(FIXED_CASH_FLOAT_EUR)} + Metálico)</span>
                  <span className="font-mono tabular-nums text-white">
                    {formatEur(liveSummary.expectedDrawerCashEur)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Efectivo contado (Arqueo)</span>
                  <span className="font-mono tabular-nums font-bold text-white">
                    {formatEur(liveSummary.countedDrawerCashEur)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-slate-300">Descuadre</span>
                  <span
                    className={`font-mono tabular-nums ${
                      liveSummary.isBalanced ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {liveSummary.varianceEur > 0 ? '+' : ''}
                    {formatEur(liveSummary.varianceEur)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-amber-400/12 border border-amber-400/40 p-3 flex items-center justify-between mt-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    Efectivo a retirar hoy
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Quedan {formatEur(FIXED_CASH_FLOAT_EUR)} exactos para mañana
                  </p>
                </div>
                <span
                  data-testid="z-cash-withdraw"
                  className="text-xl font-black font-mono tabular-nums text-amber-300"
                >
                  {formatEur(liveSummary.cashToWithdrawEur)}
                </span>
              </div>
            </div>

            <input
              type="text"
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
              placeholder="Notas del cierre nocturno (opcional)..."
              aria-label="Notas del cierre Z"
              className="w-full min-h-[38px] rounded-xl bg-[#0D121B] border border-white/15 px-3 text-xs text-white placeholder:text-slate-500"
            />

            <button
              type="button"
              onClick={handleOpenCloseZConfirmModal}
              className="w-full min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Cerrar Caja Z · Guardar Nube y Enviar Excel
            </button>
          </div>
        </div>

        {closureStatusNotice && (
          <div
            role={closureStatusNotice.tone === 'err' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 border text-xs font-semibold flex items-center gap-2 ${
              closureStatusNotice.tone === 'err'
                ? 'bg-rose-950/50 border-rose-500/45 text-rose-100'
                : closureStatusNotice.tone === 'ok'
                  ? 'bg-emerald-950/50 border-emerald-500/45 text-emerald-100'
                  : 'bg-amber-950/50 border-amber-500/45 text-amber-100'
            }`}
          >
            {closureStatusNotice.tone === 'err' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{closureStatusNotice.text}</span>
          </div>
        )}
      </section>

      {/* ROW 5: HISTORIAL INTERACTIVO DE CAJAS POR DÍA (CON DESGLOSE DE PAGOS Y SOCIOS) */}
      <section
        aria-label="Historial completo de cajas y cierres Z"
        className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-amber-300" />
              Historial de Cajas y Cierres Z (Nube)
            </h3>
            <p className="text-xs text-slate-400">
              Pincha cualquier día para desplegar todos los pagos, ver qué socio abonó cada cobro,
              comprobar si está respaldado en Firebase, descargar Excel o enviar por Gmail.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {historyDays.length} {historyDays.length === 1 ? 'jornada' : 'jornadas'} ·{' '}
              {closures.length} {closures.length === 1 ? 'cierre Z' : 'cierres Z'}
            </span>
          </div>
        </div>

        {historyDays.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border-t border-white/8">
            Todavía no hay jornadas ni Cierres Z registrados. Al registrar tu primer cobro o cerrar
            la caja aparecerán aquí por fecha.
          </p>
        ) : (
          <div className="space-y-2.5 border-t border-white/8 pt-3">
            {historyDays.map((day) => {
              const isExpanded = expandedHistoryDateIso === day.dateIso;
              const isInCloud = day.closure ? cloudClosureIdSet.has(day.closure.id) : false;

              return (
                <div
                  key={day.dateIso}
                  className={`rounded-xl border transition-colors overflow-hidden ${
                    isExpanded
                      ? 'bg-[#06080D] border-amber-400/50'
                      : 'bg-[#06080D]/80 border-white/10 hover:border-white/25'
                  }`}
                >
                  {/* Clickable Day Summary Row */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedHistoryDateIso((prev) =>
                        prev === day.dateIso ? null : day.dateIso
                      )
                    }
                    aria-expanded={isExpanded}
                    className="w-full p-3.5 sm:p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-amber-400/12 border border-amber-400/30 flex items-center justify-center shrink-0">
                        <CalendarDays className="w-4 h-4 text-amber-300" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-bold font-mono text-white">
                            {day.dateIso}
                          </span>
                          {day.closure ? (
                            <span className="text-xs font-mono font-bold text-amber-300">
                              {day.closure.closureNumber} · Cerrada {day.closure.closedAtLabel}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-sky-300">
                              Caja abierta (sin Cierre Z)
                            </span>
                          )}
                          {day.closure && (
                            <span
                              className={`text-[11px] font-semibold ${
                                isInCloud ? 'text-emerald-400' : 'text-amber-200'
                              }`}
                            >
                              · {isInCloud ? 'En la nube ✓' : 'Guardada local'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {day.activeCount} {day.activeCount === 1 ? 'pago' : 'pagos'} · Metálico{' '}
                          <span className="font-mono text-emerald-300">
                            {formatEur(day.cashSalesEur)}
                          </span>{' '}
                          · Tarjeta{' '}
                          <span className="font-mono text-sky-300">
                            {formatEur(day.cardSalesEur)}
                          </span>
                          {day.closure && (
                            <>
                              {' '}
                              ·{' '}
                              <span
                                className={day.isBalanced ? 'text-emerald-300' : 'text-rose-300'}
                              >
                                {day.isBalanced
                                  ? 'Cuadrada'
                                  : `Descuadre ${formatEur(day.closure.varianceEur)}`}
                              </span>
                            </>
                          )}
                          {day.closure?.emailSent && (
                            <span className="text-emerald-300"> · Gmail enviado ✓</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <p className="text-base font-black font-mono tabular-nums text-white">
                          {formatEur(day.totalSalesEur)}
                        </p>
                        <p className="text-[11px] text-amber-300/90 font-semibold">
                          {isExpanded ? 'Ocultar desglose' : 'Ver pagos y socios'}
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </button>

                  {/* Expanded Day Breakdown */}
                  {isExpanded && (
                    <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                      {/* Day Closure Metrics + Quick Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0D121B] border border-white/10 p-3">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                          {day.closure ? (
                            <>
                              <span>
                                Fondo fijo:{' '}
                                <strong className="font-mono text-white">
                                  {formatEur(day.closure.fixedFloatEur)}
                                </strong>
                              </span>
                              <span>
                                Retirado:{' '}
                                <strong className="font-mono text-emerald-300">
                                  {formatEur(day.closure.cashToWithdrawEur)}
                                </strong>
                              </span>
                              <span>
                                Cerrado por:{' '}
                                <strong className="text-white">{day.closure.closedByName}</strong>
                              </span>
                            </>
                          ) : (
                            <span>
                              Jornada abierta · Fondo fijo{' '}
                              <strong className="font-mono text-white">
                                {formatEur(FIXED_CASH_FLOAT_EUR)}
                              </strong>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedDateIso(day.dateIso)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] hover:border-amber-400 border border-white/15 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Abrir jornada arriba
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const closureForExcel: DailyCashClosure = day.closure ?? {
                                id: `preview_${day.dateIso}`,
                                closureNumber: buildZClosureNumber(day.dateIso, closures),
                                dateIso: day.dateIso,
                                closedAtLabel: formatTimeHHmm(),
                                closedAtIso: new Date().toISOString(),
                                closedByName: authUser?.displayName || 'Dirección FitnessDreams',
                                fixedFloatEur: FIXED_CASH_FLOAT_EUR,
                                cashSalesEur: day.cashSalesEur,
                                cardSalesEur: day.cardSalesEur,
                                totalSalesEur: day.totalSalesEur,
                                cashCount: day.cashCount,
                                cardCount: day.cardCount,
                                expectedDrawerCashEur: roundEur(
                                  FIXED_CASH_FLOAT_EUR + day.cashSalesEur
                                ),
                                countedDrawerCashEur: roundEur(
                                  FIXED_CASH_FLOAT_EUR + day.cashSalesEur
                                ),
                                varianceEur: 0,
                                cashToWithdrawEur: day.cashSalesEur,
                                paidMembersSummary: day.transactions
                                  .filter((t) => t.status === 'cobrada')
                                  .map(
                                    (t) =>
                                      `${t.timeLabel} · ${t.memberName} · ${t.concept} · ${formatEur(
                                        t.finalAmountEur
                                      )}`
                                  ),
                                emailRecipients: [...emailRecipients],
                                emailSent: false,
                              };
                              const art = buildClosureExcelArtifact({
                                closure: closureForExcel,
                                dayTransactions: day.transactions,
                                allClosures: closures,
                              });
                              downloadClosureExcel(art);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#06080D] hover:border-emerald-400 border border-white/15 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            Excel (.xlsx)
                          </button>
                          {day.closure && (
                            <button
                              type="button"
                              onClick={() => handleOpenResendConfirmModal(day.closure!)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              {day.closure.emailSent ? 'Reenviar Gmail' : 'Enviar Gmail'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Full Per-Payment Breakdown Including Which Member Paid */}
                      {day.transactions.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-white/10 text-[11px] text-slate-400">
                                <th className="py-2 pr-3 font-semibold">Hora / Ticket</th>
                                <th className="py-2 px-3 font-semibold">Socio</th>
                                <th className="py-2 px-3 font-semibold">Concepto</th>
                                <th className="py-2 px-3 font-semibold">Método</th>
                                <th className="py-2 px-3 font-semibold">Estado</th>
                                <th className="py-2 pl-3 font-semibold text-right">Importe</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/8 text-xs">
                              {day.transactions.map((tx) => {
                                const voided = tx.status === 'anulada';
                                return (
                                  <tr key={tx.id} className={voided ? 'opacity-50 line-through' : ''}>
                                    <td className="py-2.5 pr-3 whitespace-nowrap">
                                      <p className="font-mono font-bold text-white">{tx.timeLabel}</p>
                                      <p className="text-[10px] font-mono text-slate-400">
                                        {tx.receiptNumber}
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-3">
                                      {(() => {
                                        const matched = findDirectoryMemberForTx(tx);
                                        return (
                                          <div className="flex items-center gap-2 min-w-0">
                                            <MemberAvatar
                                              name={tx.memberName}
                                              avatarUrl={matched?.avatarUrl}
                                              size="xs"
                                              accent="gold"
                                              onClick={() =>
                                                setLightboxMember({
                                                  name: matched?.name || tx.memberName,
                                                  memberCode: matched?.memberCode || tx.memberCode,
                                                  subtitle: matched?.tier || tx.concept,
                                                  avatarUrl: matched?.avatarUrl,
                                                })
                                              }
                                            />
                                            <div className="min-w-0">
                                              <p className="font-semibold text-white truncate">
                                                {tx.memberName}
                                              </p>
                                              {tx.memberCode && (
                                                <p className="text-[10px] font-mono text-amber-300">
                                                  {tx.memberCode}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-300">
                                      <p>{tx.concept}</p>
                                      <p className="text-[10px] text-slate-500">
                                        {tx.source.toUpperCase()}
                                        {tx.discountPct > 0 ? ` · Dto -${tx.discountPct}%` : ''}
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span
                                        className={`font-bold ${
                                          tx.paymentMethod === 'efectivo'
                                            ? 'text-emerald-300'
                                            : 'text-sky-300'
                                        }`}
                                      >
                                        {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                      <span
                                        className={`text-[11px] font-semibold ${
                                          voided ? 'text-rose-400' : 'text-emerald-400'
                                        }`}
                                      >
                                        {voided ? 'Anulada' : 'Cobrada'}
                                      </span>
                                    </td>
                                    <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                                      {formatEur(tx.finalAmountEur)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : day.closure && day.closure.paidMembersSummary.length > 0 ? (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-400">
                            Resumen de socios guardado en el Cierre Z:
                          </p>
                          <ul className="space-y-1 text-xs text-slate-200 font-mono">
                            {day.closure.paidMembersSummary.map((line, i) => (
                              <li
                                key={`${day.dateIso}-summary-${i}`}
                                className="rounded-lg bg-[#0D121B] px-3 py-1.5 border border-white/8"
                              >
                                {line}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 py-2">
                          Sin pagos individuales registrados en esta jornada.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ROW 6: DIARIO DE COBROS DE LA JORNADA ACTIVA */}
      <section
        aria-label="Diario de socios que han abonado en la jornada seleccionada"
        className="rounded-2xl bg-[#0D121B] border border-white/15 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white">
              Socios y Cobros de la Jornada Seleccionada ({selectedDateIso})
            </h3>
            <p className="text-xs text-slate-400">
              Sincronizado con Altas, Renovaciones, Bonos Toro y TPV · Puedes anular tickets
              erróneos aquí
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-amber-300">
            {liveSummary.activeCount} cobros · {formatEur(liveSummary.totalSalesEur)}
          </span>
        </div>

        {dayTransactions.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center border-t border-white/8">
            No hay cobros registrados en la jornada {selectedDateIso}.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-white/8">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Hora / Ticket</th>
                  <th className="py-2.5 px-3 font-semibold">Socio / Concepto</th>
                  <th className="py-2.5 px-3 font-semibold">Pago</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Importe</th>
                  <th className="py-2.5 pl-2 font-semibold text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-xs">
                {dayTransactions.map((tx) => {
                  const voided = tx.status === 'anulada';
                  return (
                    <tr key={tx.id} className={voided ? 'opacity-45 line-through' : ''}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <p className="font-mono font-bold text-white">{tx.timeLabel}</p>
                        <p className="text-[10px] font-mono text-slate-400">{tx.receiptNumber}</p>
                      </td>
                      <td className="py-2.5 px-3 min-w-[200px]">
                        {(() => {
                          const matched = findDirectoryMemberForTx(tx);
                          return (
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MemberAvatar
                                name={tx.memberName}
                                avatarUrl={matched?.avatarUrl}
                                size="xs"
                                accent="gold"
                                onClick={() =>
                                  setLightboxMember({
                                    name: matched?.name || tx.memberName,
                                    memberCode: matched?.memberCode || tx.memberCode,
                                    subtitle: matched?.tier || tx.concept,
                                    avatarUrl: matched?.avatarUrl,
                                  })
                                }
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-white truncate">
                                  {tx.memberName}{' '}
                                  {tx.memberCode && (
                                    <span className="font-mono text-[11px] text-amber-300">
                                      · {tx.memberCode}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {tx.concept} · {tx.source.toUpperCase()}
                                  {tx.discountPct > 0 ? ` · -${tx.discountPct}%` : ''}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            tx.paymentMethod === 'efectivo' ? 'text-emerald-300' : 'text-sky-300'
                          }`}
                        >
                          {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                        {formatEur(tx.finalAmountEur)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        {!voided && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleReprintPosTicket(tx)}
                              title="Imprimir ticket térmico en la impresora del TPV"
                              aria-label={`Imprimir ticket ${tx.receiptNumber}`}
                              className="px-2 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/25 border border-sky-400/40 text-[10px] font-bold text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              Ticket
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const matchedMember = tx.memberId
                                  ? directoryMembers.find((m) => m.id === tx.memberId) ?? null
                                  : null;
                                setInvoiceSeed({
                                  member: matchedMember,
                                  transaction: tx,
                                  concept: tx.concept,
                                  totalEur: tx.finalAmountEur,
                                  paymentMethod: tx.paymentMethod,
                                  memberNameFallback: tx.memberName,
                                });
                              }}
                              title="Emitir factura oficial para este cobro"
                              aria-label={`Emitir factura para ${tx.receiptNumber}`}
                              className="px-2 py-1 rounded-lg bg-amber-400/12 hover:bg-amber-400/25 border border-amber-400/40 text-[10px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              Factura
                            </button>
                            <button
                              type="button"
                              onClick={() => void onVoidSale(tx.id, 'Anulado desde TPV Gestión')}
                              title="Anular cobro"
                              aria-label={`Anular cobro ${tx.receiptNumber}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MANDATORY CONFIRMATION DIALOG BEFORE SENDING EMAIL VIA GMAIL */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar Cierre Z y envío de informe Excel por Gmail"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#0D121B] border-2 border-amber-400/55 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Confirmación de Cierre Z y Envío Gmail
                </p>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  {pendingConfirm.closure.closureNumber} · {pendingConfirm.closure.dateIso}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm(null);
                  setSendingZ(false);
                  setSendingStep('');
                }}
                aria-label="Cancelar cierre Z"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#06080D] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Ventas Día (Z)</span>
                <span className="font-mono font-black tabular-nums text-amber-300 text-sm">
                  {formatEur(pendingConfirm.closure.totalSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Metálico / Tarjeta</span>
                <span className="font-mono tabular-nums">
                  {formatEur(pendingConfirm.closure.cashSalesEur)} /{' '}
                  {formatEur(pendingConfirm.closure.cardSalesEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Fondo fijo que queda en caja</span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {formatEur(pendingConfirm.closure.fixedFloatEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Efectivo a retirar hoy</span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {formatEur(pendingConfirm.closure.cashToWithdrawEur)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Archivo Excel adjunto</span>
                <span className="font-mono text-amber-200 truncate max-w-[230px]">
                  {pendingConfirm.excelFilename}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="text-slate-400 mb-1.5">Se enviará por Gmail a:</p>
                {pendingConfirm.recipients.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingConfirm.recipients.map((email) => (
                      <span
                        key={email}
                        className="px-2 py-0.5 rounded-md bg-white/8 border border-white/10 font-mono text-[11px] text-white"
                      >
                        {email}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-slate-400">Sin destinatarios configurados</p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={sendingZ || pendingConfirm.recipients.length === 0}
                onClick={() => void handleConfirmCloseAndSend(true)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sendingZ
                  ? sendingStep || 'Procesando Cierre Z y Gmail...'
                  : 'Confirmar, Guardar en la Nube y Enviar Gmail'}
              </button>

              {pendingConfirm.mode === 'new-closure' && (
                <button
                  type="button"
                  disabled={sendingZ}
                  onClick={() => void handleConfirmCloseAndSend(false)}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#131B28] hover:border-amber-400 disabled:opacity-50 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-emerald-400" />
                  Solo Guardar en la Nube y Descargar Excel (sin correo)
                </button>
              )}

              {sendingZ && (
                <p className="text-[11px] text-center text-slate-400">
                  Si tu navegador pregunta por ventanas emergentes de Google, pulsa «Permitir». El
                  Cierre Z siempre se guarda en la nube aunque canceles el correo.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <MemberPhotoLightbox
        isOpen={Boolean(lightboxMember)}
        name={lightboxMember?.name ?? ''}
        memberCode={lightboxMember?.memberCode}
        subtitle={lightboxMember?.subtitle}
        avatarUrl={lightboxMember?.avatarUrl}
        onClose={() => setLightboxMember(null)}
      />

      <InvoiceGeneratorModal
        isOpen={Boolean(invoiceSeed)}
        onClose={() => setInvoiceSeed(null)}
        seed={invoiceSeed}
        existingInvoices={invoices}
        defaultIssuerCif={clubOperationsConfig?.issuerCif ?? ''}
        loginHintEmail={authUser?.email ?? undefined}
        recordedByName={authUser?.displayName || authUser?.email || 'Dirección FitnessDreams'}
        onSaveInvoice={onSaveInvoice}
        onMarkInvoiceEmailSent={onMarkInvoiceEmailSent}
      />

      {/* Scannable Member QR Verification Modal (Comprobar tras cobro en MEMBRESIAS y TPV) */}
      {qrVerifyMemberModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Comprobar pase QR de ${qrVerifyMemberModal.name}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#0D121B] border-2 border-amber-400/55 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Verificación QR · MEMBRESIAS y TPV
                </p>
                <h3 className="text-xl font-bold text-white">{qrVerifyMemberModal.name}</h3>
                <p className="text-xs font-mono text-slate-400">
                  {qrVerifyMemberModal.memberCode} · {qrVerifyMemberModal.tier}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrVerifyMemberModal(null)}
                aria-label="Cerrar ventana QR"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const liveTarget =
                directoryMembers.find((m) => m.id === qrVerifyMemberModal.id) ??
                qrVerifyMemberModal;
              const isQrBlocked = Boolean(liveTarget.qrBlocked);
              const effectiveStatus = resolveEffectiveFeeStatus(
                liveTarget.feeStatus,
                liveTarget.paidUntilDateIso
              );
              const isApto = !isQrBlocked && effectiveStatus === 'al-dia';
              const isExpiredDate = isMembershipExpiredByDate(liveTarget.paidUntilDateIso);
              return (
                <>
                  <div
                    className={`rounded-xl px-3.5 py-2.5 border text-xs font-bold flex items-center gap-2 ${
                      isApto
                        ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                        : 'bg-rose-950/55 border-rose-500/70 text-rose-200'
                    }`}
                  >
                    {isApto ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          QR VERDE · Acceso permitido
                          {liveTarget.paidUntilDateIso
                            ? ` (hasta ${formatDateEsFromIso(liveTarget.paidUntilDateIso)})`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>
                          {isQrBlocked
                            ? 'QR BLOQUEADO · Derecho de admisión'
                            : isExpiredDate && liveTarget.paidUntilDateIso
                              ? `QR BLOQUEADO · Cuota vencida el ${formatDateEsFromIso(liveTarget.paidUntilDateIso)}`
                              : 'QR BLOQUEADO · Pendiente de pago'}
                        </span>
                      </>
                    )}
                  </div>

                  <div
                    className={`rounded-2xl bg-white p-4 flex flex-col items-center border-4 ${
                      isApto ? 'border-emerald-500' : 'border-rose-500'
                    }`}
                  >
                    <RealQrCode
                      value={buildMemberQrPayload(liveTarget.id, liveTarget.memberCode)}
                      size={210}
                      label={`Pase QR oficial de ${liveTarget.name}`}
                    />
                    <p
                      className={`mt-2 text-xs font-mono font-black ${
                        isApto ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {liveTarget.memberCode} · {isApto ? 'VERDE · APTO' : 'ROJO · BLOQUEADO'}
                    </p>
                  </div>

                  <p className="text-xs text-slate-300 text-center">
                    Apunta el móvil con el <strong className="text-white">Lector QR</strong> a este
                    código para comprobar que el socio accede correctamente.
                  </p>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
