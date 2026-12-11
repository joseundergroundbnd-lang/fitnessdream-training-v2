import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  BicepsFlexed,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Dumbbell,
  Eye,
  FileText,
  Flame,
  Hash,
  HeartPulse,
  Image as ImageIcon,
  Mail,
  MessageSquare,
  Pencil,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Timer,
  Trash2,
  Trophy,
  Usb,
  Users,
  X,
} from 'lucide-react';
import {
  COACH_BOXEO_AVATAR,
  COACH_TEAM,
  INITIAL_HOURLY_OCCUPANCY,
  PEPE_SENSEI_AVATAR,
  RECEPTION_CHAT_PROFILE,
  SINEGO_LOGO_URL,
  TELJU_LOGO_URL,
} from '../data/seedData';
import { buildStandaloneInstallUrl } from '../utils/appIdentity';
import { useHardwareQrScanner } from '../hooks/useHardwareQrScanner';
import {
  computeLiveOccupancy,
  type AccessGateMode,
  type InsideMemberPresence,
} from '../utils/gymOccupancyAnalytics';
import { ClassAttendanceAnalyticsPanel } from './ClassAttendanceAnalyticsPanel';
import { ClubCorbelAnalyticsDashboard } from './ClubCorbelAnalyticsDashboard';
import { GymOccupancyAnalyticsPanel } from './GymOccupancyAnalyticsPanel';
import {
  LiquidGlassBottomTabBar,
  LiquidGlassDockBar,
  type LiquidGlassNavItem,
} from './ui/liquid-glass-nav';
import type {
  AccountingTransaction,
  ActivityPack,
  ChallengeAttempt,
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubAnnouncementMediaType,
  ClubMemberRecord,
  ClubOperationsConfig,
  CoachRoutine,
  DailyCashClosure,
  DirectMessage,
  FeeStatus,
  GuestPass,
  GymClassSession,
  MemberInvoice,
  MemberProfile,
  MemberSuggestion,
  MembershipTier,
  MonthlyChallengeCategory,
  MonthlyClubChallenge,
  GymLocker,
  OnDutyCoachId,
  PrivacyArcoRequest,
  StaffEmployee,
  StaffTimeLog,
  StrengthLiftAttempt,
} from '../types/gym';
import {
  classifyHourlySaturation,
  computeClassOccupancyMetrics,
  formatDateEsFromIso,
  getAtRiskMembers,
  isMembershipExpiredByDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import {
  computeMemberPaymentSummary,
  filterInvoicesForMember,
  filterTransactionsForMember,
  formatEur,
  isTemporaryPilotMemberId,
  matchesMemberSearchQuery,
  normalizeIdentityText,
  type MemberSaleMembershipUpdate,
} from '../utils/accountingLogic';
import {
  buildInvoiceHtmlDocument,
  downloadInvoiceDocument,
  downloadReceiptTicketDocument,
  printHtmlDocument,
} from '../utils/invoiceTemplate';
import { sendMemberInvoiceEmail } from '../services/gmailAccountingService';
import {
  extractNumberFromMemberCode,
  formatMembershipDisplay,
  formatSequentialMemberCode,
  getLowDemandClasses,
  getTopDemandedClasses,
  isLikelyNonGoogleEmail,
} from '../utils/direccionLogic';
import { buildMemberDossierSummary } from '../utils/coachInsights';
import {
  findMemberRentedLockers,
  formatLockerLabel,
  getLockerZone,
} from '../utils/lockerLogic';
import { mergeCoachDirectoryMembers, type DirectoryMemberWithSource } from '../utils/memberSync';
import {
  fetchLiveMemberPrivateContact,
  type LiveAccessLog,
  type LiveClassBookingDoc,
  type LiveGymMember,
  type LiveWorkoutLogDoc,
  type MemberFullProfileUpdateInput,
  type TurnstileScanOutcome,
} from '../services/liveGymService';
import type { AuthorizedStaffRecord, AuthorizedStaffRole } from '../utils/staffAuth';
import type { NotificationPermissionState } from '../utils/notifications';
import { buildMemberQrPayload } from '../utils/qrPass';
import { AccountingPosPanel } from './AccountingPosPanel';
import { CoachMemberDossierCard } from './CoachMemberDossierCard';
import { CoachMessageThread, type SendDirectMessageResult } from './CoachMessageThread';
import { ClubBulletinBoardPanel } from './ClubBulletinBoardPanel';
import {
  MemberAvatar,
  MemberPhotoCaptureModal,
  MemberPhotoLightbox,
} from './MemberPhotoTools';
import { RealQrCode } from './RealQrCode';
import { GymSignageAndPromoPanel } from './GymSignageAndPromoPanel';
import { ReceptionLivePanel, type WalkInMemberCreateInput } from './ReceptionLivePanel';
import { StaffTimeClockPanel } from './StaffTimeClockPanel';

export type DireccionSubtab =
  | 'recepcion'
  | 'gestion'
  | 'usuarios'
  | 'fichajes'
  | 'tablon'
  | 'estadisticas'
  | 'retos'
  | 'vinilos';

interface AdminDashboardViewProps {
  members: ClubMemberRecord[];
  classes: GymClassSession[];
  monthlyChallenges: MonthlyClubChallenge[];
  coachRoutines: CoachRoutine[];
  mancuernaLeaderboard: ChallengeAttempt[];
  strengthLeaderboard: StrengthLiftAttempt[];
  onSendOutreach: (memberId: string, note: string) => void;
  onMarkReactivated: (memberId: string) => void;
  onCreateMonthlyChallenge: (challenge: {
    title: string;
    category: MonthlyChallengeCategory;
    targetDescription: string;
    prize: string;
    endDateLabel: string;
  }) => void;
  onToggleChallengeActive: (challengeId: string) => void;
  onDeleteChallenge: (challengeId: string) => void;
  onPreviewInMemberView: () => void;
  memberProfile: MemberProfile;
  directMessages: DirectMessage[];
  onSendDirectMessage: (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'>
  ) => Promise<SendDirectMessageResult | void> | SendDirectMessageResult | void;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => Promise<void>;
  onTestNotification?: () => Promise<void>;
  authUser: User | null;
  isLiveAdmin: boolean;
  isSigningIn: boolean;
  primaryGymEmail: string;
  authorizedStaff: AuthorizedStaffRecord[];
  onAddAuthorizedStaff: (input: {
    email: string;
    label: string;
    role: AuthorizedStaffRole;
  }) => Promise<{ savedToCloud: boolean; record: AuthorizedStaffRecord }>;
  onRemoveAuthorizedStaff: (staffId: string) => Promise<void>;
  onSignInGoogle: (loginHintEmail?: string) => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  liveMembers: LiveGymMember[];
  localDemoMembers: LiveGymMember[];
  liveAccessLogs: LiveAccessLog[];
  liveWorkoutLogs?: LiveWorkoutLogDoc[];
  liveClassBookings?: LiveClassBookingDoc[];
  onToggleLiveMemberFee: (memberId: string, nextStatus: FeeStatus) => Promise<void>;
  onUpdateMemberReceptionSettings?: (
    memberId: string,
    updates: {
      tier?: MembershipTier;
      billingDay?: number;
      loyaltyPoints?: number;
      activityPacks?: ActivityPack[];
    }
  ) => Promise<void>;
  onUpdateMemberFullProfile?: (
    memberId: string,
    updates: MemberFullProfileUpdateInput
  ) => Promise<void>;
  onSetMemberQrBlock?: (
    memberId: string,
    params: { blocked: boolean; reason?: string }
  ) => Promise<void>;
  onDeleteMember?: (memberId: string) => Promise<void>;
  onRenumberMembersCorrelatively?: () => Promise<{
    updatedCount: number;
    nextMemberNumber: number;
    savedToCloud: boolean;
  }>;
  onSyncRealRosterToCloud?: (
    deleteOthers: boolean
  ) => Promise<{ createdOrUpdated: number; deletedCount: number; savedToCloud: boolean }>;
  onCreateWalkInMember: (
    input: WalkInMemberCreateInput
  ) => Promise<{ savedToCloud: boolean; member: LiveGymMember }>;
  onRefreshLiveMembers?: () => Promise<{ count: number; error?: string }>;
  isRefreshingMembers?: boolean;
  onOpenTurnstileScanner: () => void;
  clubOperationsConfig: ClubOperationsConfig;
  onSelectOnDutyCoach: (onDutyCoachId: OnDutyCoachId, shiftNote?: string) => Promise<void> | void;
  staffEmployees: StaffEmployee[];
  staffTimeLogs: StaffTimeLog[];
  onStaffClockToggle: (employee: StaffEmployee, source: 'qr' | 'manual') => Promise<void> | void;
  onAddStaffEmployee: (employee: StaffEmployee) => void;
  onOpenDisciplineCoachApp?: (mode: 'coach-jiujitsu' | 'coach-boxeo') => void;
  clubAnnouncements?: ClubAnnouncement[];
  memberSuggestions?: MemberSuggestion[];
  onPublishAnnouncement?: (input: {
    category: ClubAnnouncementCategory;
    title: string;
    body: string;
    scheduleLabel: string;
    djName?: string;
    djStyle?: string;
    mediaType?: ClubAnnouncementMediaType;
    mediaUrl?: string;
  }) => Promise<void> | void;
  onUpdateAnnouncement?: (
    announcementId: string,
    updates: Partial<ClubAnnouncement>
  ) => Promise<void> | void;
  onDeleteAnnouncement?: (announcementId: string) => Promise<void> | void;
  onReplySuggestion?: (
    suggestionId: string,
    replyText: string,
    repliedByName: string
  ) => Promise<void> | void;
  accountingTransactions: AccountingTransaction[];
  dailyCashClosures: DailyCashClosure[];
  memberInvoices?: MemberInvoice[];
  cloudClosureIds?: string[];
  accountingEmailRecipients: string[];
  onUpdateAccountingEmailRecipients: (next: string[]) => void;
  onRecordAccountingSale: (
    tx: AccountingTransaction,
    grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' },
    memberUpdate?: MemberSaleMembershipUpdate
  ) => Promise<{ savedToCloud: boolean; error?: string }>;
  onRecordGroupAccountingSales?: (
    items: Array<{
      tx: AccountingTransaction;
      grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' };
      memberUpdate?: MemberSaleMembershipUpdate;
    }>
  ) => Promise<{ savedCount: number; cloudSyncedCount: number; error?: string }>;
  onLinkTransactionToMember?: (
    tx: AccountingTransaction,
    member: DirectoryMemberWithSource
  ) => Promise<{ ok: boolean; message: string }>;
  onVoidAccountingSale: (txId: string, reason: string) => Promise<void>;
  onSaveDailyCashClosure: (
    closure: DailyCashClosure
  ) => Promise<{ savedToCloud: boolean; error?: string }>;
  onMarkClosureEmailSent: (
    closureId: string,
    recipients: string[],
    sentAtIso: string
  ) => Promise<void>;
  onSaveMemberInvoice?: (
    invoice: MemberInvoice
  ) => Promise<{ savedToCloud: boolean; error?: string }>;
  onMarkMemberInvoiceEmailSent?: (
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
  onHardwareAccessScan?: (
    rawQr: string,
    gateMode?: AccessGateMode
  ) => Promise<TurnstileScanOutcome | null>;
  onManualMemberExit?: (member: InsideMemberPresence) => Promise<void> | void;
  privacyRequests?: PrivacyArcoRequest[];
  onUpdatePrivacyRequestStatus?: (params: {
    requestId: string;
    status: 'pendiente' | 'en-proceso' | 'completada';
    resolutionNote?: string;
  }) => Promise<void>;
  guestPasses?: GuestPass[];
  onMarkGuestPassEmailSent?: (passId: string) => Promise<void> | void;
  onConsumeGuestPassOnce?: (passId: string) => Promise<void> | void;
  onConvertGuestPassToMember?: (
    pass: GuestPass
  ) => Promise<{ awardedPoints: number } | void> | void;
}

const CHALLENGE_CATEGORIES: MonthlyChallengeCategory[] = [
  'Constancia',
  'Mancuerna 70 kg',
  'Fuerza',
  'Sala Multifunción',
  'Cardio',
];

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  members,
  classes,
  monthlyChallenges,
  coachRoutines,
  mancuernaLeaderboard,
  strengthLeaderboard,
  onSendOutreach,
  onMarkReactivated,
  onCreateMonthlyChallenge,
  onToggleChallengeActive,
  onDeleteChallenge,
  onPreviewInMemberView,
  memberProfile,
  directMessages,
  onSendDirectMessage,
  notificationPermission,
  onRequestNotificationPermission,
  onTestNotification,
  authUser,
  isLiveAdmin,
  isSigningIn,
  primaryGymEmail,
  authorizedStaff,
  onAddAuthorizedStaff,
  onRemoveAuthorizedStaff,
  onSignInGoogle,
  onSignOutGoogle,
  liveMembers,
  localDemoMembers,
  liveAccessLogs,
  liveWorkoutLogs = [],
  liveClassBookings = [],
  onToggleLiveMemberFee,
  onUpdateMemberReceptionSettings,
  onUpdateMemberFullProfile,
  onSetMemberQrBlock,
  onDeleteMember,
  onRenumberMembersCorrelatively,
  onSyncRealRosterToCloud,
  onCreateWalkInMember,
  onRefreshLiveMembers,
  isRefreshingMembers = false,
  onOpenTurnstileScanner,
  clubOperationsConfig,
  onSelectOnDutyCoach,
  staffEmployees,
  staffTimeLogs,
  onStaffClockToggle,
  onAddStaffEmployee,
  onOpenDisciplineCoachApp,
  clubAnnouncements = [],
  memberSuggestions = [],
  onPublishAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onReplySuggestion,
  accountingTransactions,
  dailyCashClosures,
  memberInvoices = [],
  cloudClosureIds,
  accountingEmailRecipients,
  onUpdateAccountingEmailRecipients,
  onRecordAccountingSale,
  onRecordGroupAccountingSales,
  onLinkTransactionToMember,
  onVoidAccountingSale,
  onSaveDailyCashClosure,
  onMarkClosureEmailSent,
  onSaveMemberInvoice,
  onMarkMemberInvoiceEmailSent,
  onOpenMorningCashRegister,
  gymLockers = [],
  onRentGymLocker,
  onReleaseGymLocker,
  onOpenGestionVideoTutorial,
  onOpenScannerVideoTutorial,
  onHardwareAccessScan,
  onManualMemberExit,
  privacyRequests = [],
  onUpdatePrivacyRequestStatus,
  guestPasses = [],
  onMarkGuestPassEmailSent,
  onConsumeGuestPassOnce,
  onConvertGuestPassToMember,
}) => {
  const wantsAuthorizedEmailsOnLoad =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('section')?.toLowerCase() ===
      'correos-autorizados' ||
      window.location.hash.toLowerCase() === '#correos-autorizados');
  const [subtab, setSubtab] = useState<DireccionSubtab>('recepcion');
  const [focusStaffAccountsNonce, setFocusStaffAccountsNonce] = useState<number>(
    wantsAuthorizedEmailsOnLoad ? 1 : 0
  );
  const [pendingPosMemberId, setPendingPosMemberId] = useState<string | null>(null);
  const [resendingInvoiceId, setResendingInvoiceId] = useState<string | null>(null);
  const [memberInvoiceNotice, setMemberInvoiceNotice] = useState<string | null>(null);
  const [copiedCoachLink, setCopiedCoachLink] = useState<
    'coach-javi' | 'coach-joel' | 'coach-miguel' | 'coach-jiujitsu' | 'coach-boxeo' | null
  >(null);

  // Global Tera HW0001 Access Control (active across ALL Dirección tabs: Altas, TPV, Usuarios, Estadísticas...)
  const [globalTeraEnabled, setGlobalTeraEnabled] = useState<boolean>(true);
  const [globalGateMode, setGlobalGateMode] = useState<AccessGateMode>('auto');
  const [manualScanCode, setManualScanCode] = useState<string>('');
  const [isScanningManual, setIsScanningManual] = useState<boolean>(false);
  const [globalTeraFeedback, setGlobalTeraFeedback] = useState<{
    tone: 'ok' | 'exit' | 'err' | 'warn';
    title: string;
    detail: string;
    atLabel: string;
    savedNote?: string;
  } | null>(null);

  const liveOccupancyNow = useMemo(
    () => computeLiveOccupancy(liveAccessLogs),
    [liveAccessLogs]
  );

  const playGlobalTeraBeep = (tone: 'ok' | 'exit' | 'err') => {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs =
        tone === 'ok' ? [880, 1320] : tone === 'exit' ? [1046, 784] : [240, 210];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = tone === 'err' ? 'sawtooth' : 'sine';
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
      // ignore autoplay audio block
    }
  };

  const triggerGlobalHardwareAccessScan = async (rawPayload: string) => {
    const trimmed = rawPayload.trim();
    if (!trimmed || !onHardwareAccessScan) return;
    setIsScanningManual(true);
    try {
      const outcome = await onHardwareAccessScan(trimmed, globalGateMode);
      if (!outcome) return;
      const isExit = outcome.allowed && outcome.direction === 'salida';
      playGlobalTeraBeep(outcome.allowed ? (isExit ? 'exit' : 'ok') : 'err');
      setGlobalTeraFeedback({
        tone: !outcome.allowed
          ? outcome.status === 'blocked_fee_overdue' || outcome.status === 'blocked_admission'
            ? 'err'
            : 'warn'
          : isExit
            ? 'exit'
            : 'ok',
        title: outcome.title,
        detail: `${outcome.memberName} (${outcome.memberCode}) · ${outcome.message}`,
        atLabel: outcome.scannedAtLabel,
        savedNote:
          outcome.found && outcome.logSavedToCloud === false
            ? outcome.cloudError
              ? `Aviso nube: ${outcome.cloudError}`
              : 'Aviso: guardado solo en pantalla (revisa que estés conectado con tu correo de Dirección).'
            : outcome.found && outcome.logSavedToCloud
              ? 'Guardado en Registro del Torno y Aforo en directo.'
              : undefined,
      });
    } catch (err) {
      playGlobalTeraBeep('err');
      setGlobalTeraFeedback({
        tone: 'err',
        title: 'ERROR LEYENDO QR CON TERA',
        detail: err instanceof Error ? err.message : 'No se pudo validar el código ahora mismo.',
        atLabel: new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });
    } finally {
      setIsScanningManual(false);
    }
  };

  const { lastHardwareScan: globalLastTeraScan, hardwareScanCount: globalTeraScanCount } =
    useHardwareQrScanner({
      enabled: globalTeraEnabled && Boolean(onHardwareAccessScan),
      onScan: (normalized) => {
        void triggerGlobalHardwareAccessScan(normalized);
      },
    });

  const handleJumpToAuthorizedEmails = () => {
    setSubtab('recepcion');
    setFocusStaffAccountsNonce((n) => n + 1);
  };

  const handleCopyExternalCoachLink = (
    appId: 'coach-javi' | 'coach-joel' | 'coach-miguel' | 'coach-jiujitsu' | 'coach-boxeo'
  ) => {
    const url = buildStandaloneInstallUrl(appId);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => undefined);
    }
    setCopiedCoachLink(appId);
    window.setTimeout(() => {
      setCopiedCoachLink((curr) => (curr === appId ? null : curr));
    }, 3000);
  };

  // Users directory + 360 dossier + Reception Chat state
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'todos' | 'pendiente'>('todos');
  const [selectedDirectoryMemberId, setSelectedDirectoryMemberId] = useState<string>('');
  const [busyUserAction, setBusyUserAction] = useState(false);
  const [userActionNotice, setUserActionNotice] = useState<string | null>(null);
  const [userActionTone, setUserActionTone] = useState<'ok' | 'warn'>('ok');
  const [qrBlockConfirmMemberId, setQrBlockConfirmMemberId] = useState<string | null>(null);
  const [qrBlockReasonDraft, setQrBlockReasonDraft] = useState<string>('');
  const [busyQrBlock, setBusyQrBlock] = useState(false);
  const [qrPreviewMember, setQrPreviewMember] = useState<DirectoryMemberWithSource | null>(null);
  const [lightboxMember, setLightboxMember] = useState<DirectoryMemberWithSource | null>(null);
  const [photoCaptureMember, setPhotoCaptureMember] = useState<DirectoryMemberWithSource | null>(
    null
  );
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    alias: string;
    memberNumber: string;
    phone: string;
    email: string;
    goal: string;
    assignedCoach: string;
    tier: MembershipTier;
    monthlyFee: string;
    billingDay: number;
    feeStatus: FeeStatus;
  }>({
    name: '',
    alias: '',
    memberNumber: '',
    phone: '',
    email: '',
    goal: '',
    assignedCoach: 'Javi Busta',
    tier: 'Normal',
    monthlyFee: '44',
    billingDay: 1,
    feeStatus: 'pendiente',
  });
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [receiptLinkerMemberId, setReceiptLinkerMemberId] = useState<string | null>(null);
  const [linkingTxId, setLinkingTxId] = useState<string | null>(null);
  const [renumberingMembers, setRenumberingMembers] = useState(false);
  const [justDeletedNotice, setJustDeletedNotice] = useState<string | null>(null);

  // Retention outreach state inside Estadísticas
  const [selectedRiskMemberId, setSelectedRiskMemberId] = useState<string | null>(null);
  const [outreachDraft, setOutreachDraft] = useState('');
  const [retentionNotice, setRetentionNotice] = useState<string | null>(null);

  // Create monthly challenge form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MonthlyChallengeCategory>('Constancia');
  const [targetDescription, setTargetDescription] = useState('');
  const [prize, setPrize] = useState('');
  const [endDateLabel, setEndDateLabel] = useState('30 Dic');
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [challengeSuccess, setChallengeSuccess] = useState<string | null>(null);

  const directoryMembers = useMemo<DirectoryMemberWithSource[]>(() => {
    const merged = mergeCoachDirectoryMembers(isLiveAdmin ? liveMembers : [], localDemoMembers);
    return [...merged].sort((a, b) => {
      const aNum =
        typeof a.memberNumber === 'number' && a.memberNumber >= 1
          ? a.memberNumber
          : (extractNumberFromMemberCode(a.memberCode) ?? Number.MAX_SAFE_INTEGER);
      const bNum =
        typeof b.memberNumber === 'number' && b.memberNumber >= 1
          ? b.memberNumber
          : (extractNumberFromMemberCode(b.memberCode) ?? Number.MAX_SAFE_INTEGER);
      if (aNum !== bNum) return aNum - bNum;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [isLiveAdmin, liveMembers, localDemoMembers]);

  const openMemberEditor = (member: DirectoryMemberWithSource) => {
    const resolvedNum =
      typeof member.memberNumber === 'number' && member.memberNumber >= 1
        ? member.memberNumber
        : extractNumberFromMemberCode(member.memberCode);
    setSelectedDirectoryMemberId(member.id);
    setConfirmDeleteMemberId(null);
    setEditingMemberId(member.id);
    setEditDraft({
      name: member.name,
      alias: member.alias ?? '',
      memberNumber: resolvedNum ? String(resolvedNum) : '',
      phone: member.phone ?? '',
      email: member.email ?? '',
      goal: member.goal ?? '',
      assignedCoach: member.assignedCoach || 'Javi Busta',
      tier: member.tier,
      monthlyFee: String(member.monthlyFee ?? 44),
      billingDay: member.billingDay ?? 1,
      feeStatus: member.feeStatus,
    });
    if (isLiveAdmin && member.id !== 'current-user' && !member.id.startsWith('local_pilot_')) {
      void fetchLiveMemberPrivateContact(member.id).then((contact) => {
        if (!contact.email && !contact.phone) return;
        setEditDraft((prev) => ({
          ...prev,
          email: prev.email || contact.email,
          phone: prev.phone || contact.phone,
        }));
      });
    }
  };

  const handleDeleteMemberWithFeedback = async (member: DirectoryMemberWithSource) => {
    if (!onDeleteMember) return;
    setBusyUserAction(true);
    try {
      const deletedName = member.name;
      await onDeleteMember(member.id);
      setConfirmDeleteMemberId(null);
      setEditingMemberId((prev) => (prev === member.id ? null : prev));
      setSelectedDirectoryMemberId((prev) => (prev === member.id ? '' : prev));
      setUserActionTone('ok');
      setUserActionNotice(`Socio eliminado correctamente: ${deletedName}.`);
      setJustDeletedNotice(
        `«${deletedName}» ha sido eliminado de la base de datos. Ya puedes hacerle un alta nueva limpia.`
      );
      window.setTimeout(() => setUserActionNotice(null), 5000);
    } catch (err) {
      setUserActionTone('warn');
      setUserActionNotice(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar el socio. Comprueba tu conexión Google de Dirección.'
      );
    } finally {
      setBusyUserAction(false);
    }
  };

  const handleRenumberAction = async () => {
    if (!onRenumberMembersCorrelatively) return;
    setRenumberingMembers(true);
    try {
      const res = await onRenumberMembersCorrelatively();
      setUserActionTone('ok');
      setUserActionNotice(
        `Números ordenados correlativamente desde el #1 (José Martínez Cervera = FD-0001). ${
          res.updatedCount > 0 ? `${res.updatedCount} fichas actualizadas.` : 'Ya estaban ordenados.'
        } Siguiente alta: ${formatSequentialMemberCode(res.nextMemberNumber)}.`
      );
      window.setTimeout(() => setUserActionNotice(null), 5500);
    } catch (err) {
      setUserActionTone('warn');
      setUserActionNotice(
        err instanceof Error ? err.message : 'No se pudieron renumerar los socios.'
      );
    } finally {
      setRenumberingMembers(false);
    }
  };

  const filteredDirectoryMembers = useMemo(() => {
    const q = userSearch.trim();
    return directoryMembers.filter((m) => {
      if (
        userFilter === 'pendiente' &&
        resolveEffectiveFeeStatus(m.feeStatus, m.paidUntilDateIso) !== 'pendiente'
      ) {
        return false;
      }
      if (!q) return true;
      return matchesMemberSearchQuery(m, q);
    });
  }, [directoryMembers, userFilter, userSearch]);

  const activeDirectoryMember = useMemo(
    () =>
      filteredDirectoryMembers.find(
        (m) =>
          m.id === selectedDirectoryMemberId ||
          m.receptionSourceId === selectedDirectoryMemberId
      ) ??
      directoryMembers.find(
        (m) =>
          m.id === selectedDirectoryMemberId ||
          m.receptionSourceId === selectedDirectoryMemberId
      ) ??
      filteredDirectoryMembers[0] ??
      directoryMembers[0] ??
      null,
    [directoryMembers, filteredDirectoryMembers, selectedDirectoryMemberId]
  );

  const activeMemberPayments = useMemo(
    () =>
      activeDirectoryMember
        ? filterTransactionsForMember(accountingTransactions, {
            memberId: activeDirectoryMember.id,
            uid: activeDirectoryMember.uid,
            memberCode: activeDirectoryMember.memberCode,
            memberName: activeDirectoryMember.name,
          })
        : [],
    [accountingTransactions, activeDirectoryMember]
  );

  const activeMemberDossier = useMemo(() => {
    if (!activeDirectoryMember) return null;
    const completedSelf = monthlyChallenges.filter((c) => c.joinedByUser).length;
    return buildMemberDossierSummary({
      member: activeDirectoryMember,
      accessLogs: liveAccessLogs,
      workoutLogs: liveWorkoutLogs,
      classBookings: liveClassBookings,
      classes,
      coachRoutines,
      currentMemberUid: authUser?.uid ?? null,
      currentMemberAvatarUrl: memberProfile.avatarUrl,
      currentMemberPacks: memberProfile.activityPacks,
      currentMemberCompletedChallenges: completedSelf,
      gymLockers,
    });
  }, [
    activeDirectoryMember,
    authUser?.uid,
    classes,
    coachRoutines,
    gymLockers,
    liveAccessLogs,
    liveClassBookings,
    liveWorkoutLogs,
    memberProfile.activityPacks,
    memberProfile.avatarUrl,
    monthlyChallenges,
  ]);

  const receptionUnreadCount = useMemo(
    () =>
      directMessages.filter(
        (m) => m.coachId === RECEPTION_CHAT_PROFILE.id && m.senderRole === 'member'
      ).length,
    [directMessages]
  );

  const atRiskMembers = useMemo(() => getAtRiskMembers(members, 10), [members]);
  const uncontactedRiskCount = useMemo(
    () => atRiskMembers.filter((m) => m.outreachStatus === 'pendiente').length,
    [atRiskMembers]
  );
  const classMetrics = useMemo(() => computeClassOccupancyMetrics(classes), [classes]);
  const lowDemandClasses = useMemo(() => getLowDemandClasses(classes, 20), [classes]);
  const topDemandedClasses = useMemo(() => getTopDemandedClasses(classes, 5), [classes]);
  const activeChallenges = useMemo(
    () => monthlyChallenges.filter((c) => c.active),
    [monthlyChallenges]
  );
  const challengeLeaders = useMemo(
    () =>
      [...members]
        .filter((m) => m.challengesCompleted > 0 || m.streakDays >= 7)
        .sort((a, b) => b.challengesCompleted - a.challengesCompleted || b.streakDays - a.streakDays),
    [members]
  );

  const selectedRiskMember = useMemo(
    () => members.find((m) => m.id === selectedRiskMemberId) ?? null,
    [members, selectedRiskMemberId]
  );

  // Manual QR / feeStatus toggling and charging from the member dossier are disabled: all contracting & payments happen strictly in MEMBRESIAS y TPV.
  void onToggleLiveMemberFee;
  void onUpdateMemberReceptionSettings;

  const handleConfirmOutreach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRiskMember || !outreachDraft.trim()) return;
    onSendOutreach(selectedRiskMember.id, outreachDraft.trim());
    setRetentionNotice(
      `Aviso de seguimiento enviado a ${selectedRiskMember.name} (${selectedRiskMember.phone}).`
    );
    setSelectedRiskMemberId(null);
    setOutreachDraft('');
    window.setTimeout(() => setRetentionNotice(null), 4000);
  };

  const handleSubmitChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetDescription.trim() || !prize.trim()) {
      setChallengeError('Completa título, objetivo medible y premio oficial antes de publicar.');
      return;
    }
    setChallengeError(null);
    onCreateMonthlyChallenge({
      title: title.trim(),
      category,
      targetDescription: targetDescription.trim(),
      prize: prize.trim(),
      endDateLabel: endDateLabel.trim() || 'Fin de mes',
    });
    setChallengeSuccess(
      `Reto «${title.trim()}» publicado. Ya aparece visible con su premio en la app de los socios.`
    );
    setTitle('');
    setTargetDescription('');
    setPrize('');
    window.setTimeout(() => setChallengeSuccess(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* UNMISTAKABLE APP IDENTITY BANNER: DIRECCIÓN (GOLD DUMBBELL) */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-[#0D121B] border-2 border-amber-400/55 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/icon-direccion-192.png"
            alt="Icono Dirección FitnessDreams"
            className="w-12 h-12 rounded-xl object-cover border-2 border-amber-400/75 shadow-[0_0_18px_rgba(251,191,36,0.3)] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                APP DIRECCIÓN Y RECEPCIÓN · FITNESSDREAMS BENIDORM
              </p>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-mono font-bold text-emerald-300">
                v10.12 · Tera + Aforo
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
              Gestión del Club, Altas, Empleados y Estadísticas
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void (async () => {
                try {
                  if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.unregister()));
                  }
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                } catch {
                  // ignore cache cleanup errors
                }
                window.location.reload();
              })();
            }}
            title="Forzar descarga de la última versión publicada en Vercel/GitHub"
            className="min-h-[42px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-300" />
            Actualizar app
          </button>
          {onOpenScannerVideoTutorial && (
            <button
              type="button"
              onClick={onOpenScannerVideoTutorial}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#00A8FF]/15 hover:bg-[#00A8FF]/25 border border-[#00A8FF]/55 text-[#7CEEFF] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <PlayCircle className="w-4 h-4 text-[#33C1FF]" />
              Vídeo Lector QR
            </button>
          )}
          <button
            type="button"
            onClick={onOpenTurnstileScanner}
            className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            Lector QR (Acceso / Puntos)
          </button>
        </div>
      </div>

      {/* GLOBAL TERA HW0001 ACCESS BAR (ACTIVE ON EVERY DIRECCIÓN TAB + ENTRY/EXIT SMART MODE) */}
      {onHardwareAccessScan && (
        <div className="rounded-2xl bg-[#08131E] border border-[#00A8FF]/40 p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  globalTeraEnabled
                    ? 'bg-[#00A8FF]/20 text-[#33C1FF]'
                    : 'bg-white/5 text-slate-400'
                }`}
              >
                <Usb className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-white">
                    Control de Acceso Tera HW0001
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      globalTeraEnabled ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {globalTeraEnabled ? '● Escuchando en toda Dirección' : '○ En pausa'}
                    {globalTeraScanCount > 0 ? ` · ${globalTeraScanCount} lecturas` : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {globalLastTeraScan
                    ? `Último QR: ${globalLastTeraScan.normalized} (${globalLastTeraScan.atLabel})`
                    : 'Pasa el QR del socio por el lector Tera estés en la pestaña que estés. Mismo QR sirve para entrar y salir.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Live Occupancy Shortcut */}
              <button
                type="button"
                onClick={() => setSubtab('estadisticas')}
                className="min-h-[36px] px-3 rounded-xl bg-[#060910] border border-[#00A8FF]/40 text-xs font-bold text-white flex items-center gap-1.5 hover:border-[#00A8FF] cursor-pointer"
                title="Ver Aforo en Directo y Horas Críticas"
              >
                <Users className="w-3.5 h-3.5 text-[#33C1FF]" />
                <span>Aforo ahora:</span>
                <span className="font-mono font-black text-[#33C1FF]">
                  {liveOccupancyNow.currentCount}
                </span>
              </button>

              {/* Entry / Exit Door Mode Selector */}
              <div
                className="inline-flex rounded-xl bg-[#060910] border border-white/12 p-0.5"
                role="group"
                aria-label="Modo de puerta Entrada o Salida"
              >
                {(
                  [
                    { id: 'auto', label: 'Auto (E/S)' },
                    { id: 'entrada', label: 'Solo Entrada' },
                    { id: 'salida', label: 'Solo Salida' },
                  ] as const
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => setGlobalGateMode(modeOpt.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      globalGateMode === modeOpt.id
                        ? modeOpt.id === 'salida'
                          ? 'bg-sky-400 text-[#04070D]'
                          : 'bg-emerald-400 text-[#04070D]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                ))}
              </div>

              {/* Quick Manual Test Input (e.g. 3986 or FD-3986) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualScanCode.trim()) return;
                  void triggerGlobalHardwareAccessScan(manualScanCode);
                  setManualScanCode('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={manualScanCode}
                  onChange={(e) => setManualScanCode(e.target.value)}
                  placeholder="Probar Nº o QR (ej. 3986)"
                  className="w-40 min-h-[36px] rounded-xl bg-[#060910] border border-white/15 px-2.5 text-xs font-mono text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={isScanningManual || !manualScanCode.trim()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-40 text-[#04070D] text-[11px] font-black cursor-pointer whitespace-nowrap"
                >
                  Probar
                </button>
              </form>

              <button
                type="button"
                onClick={() => setGlobalTeraEnabled((v) => !v)}
                className={`min-h-[36px] px-3 rounded-xl border text-[11px] font-black cursor-pointer whitespace-nowrap ${
                  globalTeraEnabled
                    ? 'bg-emerald-500/18 border-emerald-400/55 text-emerald-200'
                    : 'bg-white/5 border-white/15 text-slate-400'
                }`}
              >
                {globalTeraEnabled ? 'Pistola ON' : 'Pistola OFF'}
              </button>
            </div>
          </div>

          {globalTeraFeedback && (
            <div
              role="status"
              aria-live="assertive"
              className={`rounded-xl px-3.5 py-2.5 border flex items-start justify-between gap-2 text-xs ${
                globalTeraFeedback.tone === 'ok'
                  ? 'bg-emerald-950/65 border-emerald-400/60 text-emerald-100'
                  : globalTeraFeedback.tone === 'exit'
                    ? 'bg-sky-950/65 border-sky-400/60 text-sky-100'
                    : globalTeraFeedback.tone === 'err'
                      ? 'bg-rose-950/70 border-rose-500/65 text-rose-100'
                      : 'bg-amber-950/65 border-amber-400/55 text-amber-100'
              }`}
            >
              <div className="min-w-0">
                <p className="font-black">
                  {globalTeraFeedback.title}{' '}
                  <span className="font-mono font-normal opacity-80">
                    · {globalTeraFeedback.atLabel}
                  </span>
                </p>
                <p className="text-[11px] opacity-90 mt-0.5">{globalTeraFeedback.detail}</p>
                {globalTeraFeedback.savedNote && (
                  <p className="text-[11px] font-semibold mt-0.5 opacity-95">
                    {globalTeraFeedback.savedNote}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setGlobalTeraFeedback(null)}
                aria-label="Cerrar aviso del lector Tera"
                className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* LIQUID GLASS CORPORATE BOTONERA (DIRECCIÓN Y RECEPCIÓN) */}
      <LiquidGlassDockBar
        tone="gold"
        wrap
        ariaLabel="Secciones de la app de Dirección"
        activeId={subtab}
        onSelect={(id) => setSubtab(id)}
        items={(
          [
            { id: 'recepcion', label: 'Recepción y Altas', icon: BicepsFlexed },
            { id: 'gestion', label: 'MEMBRESIAS y TPV', icon: Dumbbell },
            {
              id: 'usuarios',
              label: `Usuarios y Chat (${directoryMembers.length})`,
              icon: HeartPulse,
              badge: receptionUnreadCount > 0 ? receptionUnreadCount : undefined,
            },
            { id: 'fichajes', label: 'Fichaje Empleados', icon: Timer },
            {
              id: 'tablon',
              label: `Tablón y Buzón (${memberSuggestions.length})`,
              icon: Flame,
            },
            {
              id: 'estadisticas',
              label: 'Estadísticas y Aforo',
              icon: Activity,
              badge: lowDemandClasses.length > 0 ? lowDemandClasses.length : undefined,
            },
            { id: 'retos', label: `Retos y Premios (${activeChallenges.length})`, icon: Trophy },
            { id: 'vinilos', label: 'Dossiers, Logo, Vinilos y Vídeo', icon: ImageIcon },
          ] as LiquidGlassNavItem<DireccionSubtab>[]
        )}
      />

      {/* TAB 1: RECEPCIÓN, COACH DE TURNO, ALTA DE SOCIO, LECTOR QR Y PANEL DE AVISOS */}
      {subtab === 'recepcion' && (
        <ReceptionLivePanel
          authUser={authUser}
          isLiveAdmin={isLiveAdmin}
          isSigningIn={isSigningIn}
          authorizedStaff={authorizedStaff}
          onAddAuthorizedStaff={onAddAuthorizedStaff}
          onRemoveAuthorizedStaff={onRemoveAuthorizedStaff}
          onSignInGoogle={onSignInGoogle}
          onSignOutGoogle={onSignOutGoogle}
          liveMembers={liveMembers}
          localDemoMembers={localDemoMembers}
          liveAccessLogs={liveAccessLogs}
          classes={classes}
          atRiskMembersCount={uncontactedRiskCount}
          clubOperationsConfig={clubOperationsConfig}
          onSelectOnDutyCoach={onSelectOnDutyCoach}
          onCreateWalkInMember={onCreateWalkInMember}
          onSyncRealRosterToCloud={onSyncRealRosterToCloud}
          onRefreshLiveMembers={onRefreshLiveMembers}
          isRefreshingMembers={isRefreshingMembers}
          onOpenTurnstileScanner={onOpenTurnstileScanner}
          onNavigateTab={(target) => setSubtab(target)}
          onGoToMembershipsPos={(memberId) => {
            if (memberId) {
              setPendingPosMemberId(memberId);
            }
            setSubtab('gestion');
          }}
          onEditMemberFromReception={(memberId) => {
            const found = directoryMembers.find((m) => m.id === memberId);
            setSubtab('usuarios');
            if (found) {
              openMemberEditor(found);
            } else {
              setSelectedDirectoryMemberId(memberId);
            }
          }}
          onDeleteMember={onDeleteMember}
          onRenumberMembersCorrelatively={onRenumberMembersCorrelatively}
          privacyRequests={privacyRequests}
          onUpdatePrivacyRequestStatus={onUpdatePrivacyRequestStatus}
          guestPasses={guestPasses}
          onMarkGuestPassEmailSent={onMarkGuestPassEmailSent}
          onConsumeGuestPassOnce={onConsumeGuestPassOnce}
          onConvertGuestPassToMember={onConvertGuestPassToMember}
          focusStaffAccountsNonce={focusStaffAccountsNonce}
        />
      )}

      {/* TAB 1B: MEMBRESIAS y TPV — CUOTAS, BONOS TORO, DESCUENTOS, VERIFICACIÓN QR, ARQUEO 100 € Y CIERRE Z */}
      {subtab === 'gestion' && (
        <AccountingPosPanel
          authUser={authUser}
          isLiveAdmin={isLiveAdmin}
          directoryMembers={directoryMembers}
          transactions={accountingTransactions}
          closures={dailyCashClosures}
          invoices={memberInvoices}
          cloudClosureIds={cloudClosureIds}
          clubOperationsConfig={clubOperationsConfig}
          emailRecipients={accountingEmailRecipients}
          onUpdateEmailRecipients={onUpdateAccountingEmailRecipients}
          onRecordSale={onRecordAccountingSale}
          onRecordGroupSales={onRecordGroupAccountingSales}
          onVoidSale={onVoidAccountingSale}
          onSaveClosure={onSaveDailyCashClosure}
          onMarkClosureEmailSent={onMarkClosureEmailSent}
          onSaveInvoice={onSaveMemberInvoice}
          onMarkInvoiceEmailSent={onMarkMemberInvoiceEmailSent}
          onOpenMorningCashRegister={onOpenMorningCashRegister}
          gymLockers={gymLockers}
          onRentGymLocker={onRentGymLocker}
          onReleaseGymLocker={onReleaseGymLocker}
          onOpenGestionVideoTutorial={onOpenGestionVideoTutorial}
          onOpenScannerVideoTutorial={onOpenScannerVideoTutorial}
          onHardwareAccessScan={onHardwareAccessScan}
          externalHardwareScannerActive={globalTeraEnabled}
          externalGateMode={globalGateMode}
          onChangeExternalGateMode={setGlobalGateMode}
          onRefreshCloudSync={onRefreshLiveMembers}
          isRefreshingCloud={isRefreshingMembers}
          onSignInGoogle={onSignInGoogle}
          onOpenTurnstileScanner={onOpenTurnstileScanner}
          initialSelectedMemberId={pendingPosMemberId}
          onConsumeInitialSelectedMember={() => setPendingPosMemberId(null)}
        />
      )}

      {/* TAB 2: DIRECTORIO DE USUARIOS CON BUSCADOR + FICHA 360° + CHAT DE RECEPCIÓN */}
      {subtab === 'usuarios' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Searchable Member Directory */}
          <div className="lg:col-span-4 rounded-2xl bg-[#0D121B] border border-amber-400/25 p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Directorio Completo de Socios
                </p>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  Buscar por nombre, alias o nº socio
                </h2>
              </div>
              {onRenumberMembersCorrelatively && (
                <button
                  type="button"
                  disabled={renumberingMembers}
                  onClick={() => void handleRenumberAction()}
                  title="Ordenar todos los números desde el 1 (José Martínez Cervera = #1)"
                  className="min-h-[34px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Hash className="w-3.5 h-3.5" />
                  <span>{renumberingMembers ? 'Ordenando...' : 'Ordenar #1…'}</span>
                </button>
              )}
            </div>

            {justDeletedNotice && (
              <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 p-3 space-y-2 text-xs text-emerald-100">
                <p className="font-semibold">{justDeletedNotice}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setJustDeletedNotice(null);
                      setSubtab('recepcion');
                    }}
                    className="min-h-[32px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[11px] font-black cursor-pointer"
                  >
                    Ir a hacer alta nueva
                  </button>
                  <button
                    type="button"
                    onClick={() => setJustDeletedNotice(null)}
                    className="min-h-[32px] px-2.5 rounded-lg bg-white/10 text-[11px] text-slate-200 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                aria-label="Buscar socio por nombre, alias o número de socio"
                placeholder="Nombre, @alias o nº socio (ej. 1, 001, FD-0001)..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'todos', label: `Todos (${directoryMembers.length})` },
                  {
                    id: 'pendiente',
                    label: `Impagos (${
                      directoryMembers.filter(
                        (m) =>
                          resolveEffectiveFeeStatus(m.feeStatus, m.paidUntilDateIso) === 'pendiente'
                      ).length
                    })`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`flex-1 min-h-[34px] px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                    userFilter === f.id
                      ? 'bg-amber-400 text-[#04070D]'
                      : 'bg-[#06080D] text-slate-300 border border-white/10 hover:border-white/25'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
              {filteredDirectoryMembers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  No se encontraron socios con «{userSearch}».
                </p>
              ) : (
                filteredDirectoryMembers.map((m) => {
                  const isSelected = activeDirectoryMember?.id === m.id;
                  const effectiveStatus = resolveEffectiveFeeStatus(
                    m.feeStatus,
                    m.paidUntilDateIso
                  );
                  const isQrBlocked = Boolean(m.qrBlocked);
                  const isOverdue = effectiveStatus === 'pendiente';
                  const isBlockedOrOverdue = isQrBlocked || isOverdue;
                  const isExpiredDate = isMembershipExpiredByDate(m.paidUntilDateIso);
                  const planText = formatMembershipDisplay(m.tier, m.monthlyFee).planLabel;
                  const isConfirmingRowDelete = confirmDeleteMemberId === m.id;
                  const displayNum =
                    typeof m.memberNumber === 'number' && m.memberNumber >= 1
                      ? `#${m.memberNumber}`
                      : m.memberCode;
                  const memberLockers = findMemberRentedLockers(gymLockers, {
                    id: m.id,
                    uid: m.uid,
                    memberCode: m.memberCode,
                    memberNumber: m.memberNumber,
                    lockerNumber: m.lockerNumber,
                  });
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border transition-all p-2.5 space-y-2 ${
                        isSelected
                          ? 'bg-amber-400/15 border-amber-400'
                          : isBlockedOrOverdue
                            ? 'bg-rose-950/25 border-rose-500/35 hover:border-rose-400'
                            : 'bg-[#06080D] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          size="sm"
                          accent={isBlockedOrOverdue ? 'gold' : 'emerald'}
                          onClick={() => setLightboxMember(m)}
                          title={`Ver foto de ${m.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryMemberId(m.id);
                            setConfirmDeleteMemberId(null);
                            setQrBlockConfirmMemberId(null);
                            setQrBlockReasonDraft('');
                          }}
                          aria-pressed={isSelected}
                          className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-white truncate">{m.name}</p>
                            <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
                              {displayNum} · {m.memberCode}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                            {m.alias && <span className="text-amber-200 font-mono">@{m.alias}</span>}
                            <span className="text-slate-400">{planText}</span>
                            {isQrBlocked && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600/30 border border-rose-500/70 text-[10px] font-black text-rose-200 uppercase">
                                QR Bloqueado · Admisión
                              </span>
                            )}
                            <span
                              className={`font-bold ${
                                isBlockedOrOverdue ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              ·{' '}
                              {isQrBlocked
                                ? 'Bloqueo Dirección'
                                : isOverdue
                                  ? isExpiredDate && m.paidUntilDateIso
                                    ? `Vencida ${formatDateEsFromIso(m.paidUntilDateIso)}`
                                    : 'Pendiente'
                                  : m.paidUntilDateIso
                                    ? `Al día · Hasta ${formatDateEsFromIso(m.paidUntilDateIso)}`
                                    : 'Al día'}
                            </span>
                            {memberLockers.map((locker) => {
                              const isGirls = getLockerZone(locker.lockerNumber) === 'chicas';
                              return (
                                <span
                                  key={locker.lockerId}
                                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                                    isGirls
                                      ? 'bg-[#FF2E93]/15 border-[#FF2E93]/60 text-[#FF8EC4]'
                                      : 'bg-[#00E5FF]/15 border-[#00E5FF]/60 text-[#7CEEFF]'
                                  }`}
                                >
                                  {formatLockerLabel(locker.lockerNumber)}
                                </span>
                              );
                            })}
                          </div>
                        </button>
                      </div>

                      {/* Quick Edit & Delete controls right on each member row */}
                      {(onUpdateMemberFullProfile || onDeleteMember) && (
                        <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-white/8">
                          {isConfirmingRowDelete ? (
                            <>
                              <span className="text-[10px] text-rose-200 mr-auto">
                                ¿Eliminar definitivamente?
                              </span>
                              <button
                                type="button"
                                disabled={busyUserAction}
                                onClick={() => void handleDeleteMemberWithFeedback(m)}
                                className="min-h-[28px] px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                              >
                                Sí, borrar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="min-h-[28px] px-2 rounded-lg bg-white/10 text-[11px] text-slate-200 cursor-pointer"
                              >
                                No
                              </button>
                            </>
                          ) : (
                            <>
                              {onUpdateMemberFullProfile && (
                                <button
                                  type="button"
                                  onClick={() => openMemberEditor(m)}
                                  className="min-h-[28px] px-2.5 rounded-lg bg-white/8 hover:bg-amber-400/20 border border-white/12 hover:border-amber-400/50 text-[11px] font-semibold text-amber-100 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  Editar
                                </button>
                              )}
                              {onDeleteMember && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDirectoryMemberId(m.id);
                                    setConfirmDeleteMemberId(m.id);
                                  }}
                                  className="min-h-[28px] px-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-600/35 border border-rose-500/35 text-[11px] font-semibold text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Eliminar
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right 8 cols: Full 360° Dossier + Reception Controls + General Reception Chat */}
          <div className="lg:col-span-8 space-y-5">
            {activeMemberDossier && activeDirectoryMember ? (
              <>
                {userActionNotice && (
                  <div
                    role={userActionTone === 'warn' ? 'alert' : 'status'}
                    className={`rounded-xl px-4 py-2.5 border text-xs font-semibold flex items-center justify-between gap-2 ${
                      userActionTone === 'warn'
                        ? 'bg-amber-950/55 border-amber-400/60 text-amber-100'
                        : 'bg-emerald-950/50 border-emerald-500/45 text-emerald-200'
                    }`}
                  >
                    <span>{userActionNotice}</span>
                    <button
                      type="button"
                      onClick={() => setUserActionNotice(null)}
                      aria-label="Cerrar aviso"
                      className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <CoachMemberDossierCard
                  dossier={activeMemberDossier}
                  accentTheme="gold"
                  memberTransactions={activeMemberPayments}
                  onRequestChangePhoto={() => setPhotoCaptureMember(activeDirectoryMember)}
                  receptionActions={
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {(() => {
                          const isQrBlocked = Boolean(activeDirectoryMember.qrBlocked);
                          const effectiveStatus = resolveEffectiveFeeStatus(
                            activeDirectoryMember.feeStatus,
                            activeDirectoryMember.paidUntilDateIso
                          );
                          const formattedUntil = formatDateEsFromIso(
                            activeDirectoryMember.paidUntilDateIso
                          );
                          return (
                            <span
                              title={
                                isQrBlocked
                                  ? 'QR bloqueado manualmente por Dirección (Derecho de admisión)'
                                  : 'El QR solo se activa o bloquea automáticamente según los cobros registrados en TPV'
                              }
                              className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                                isQrBlocked
                                  ? 'bg-rose-600/30 border-rose-500 text-rose-100'
                                  : effectiveStatus === 'al-dia'
                                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                                    : 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                              }`}
                            >
                              {isQrBlocked ? (
                                <>
                                  <ShieldBan className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                                  QR BLOQUEADO · Derecho de admisión
                                </>
                              ) : effectiveStatus === 'al-dia' ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  {formattedUntil
                                    ? `QR Verde · Pagado hasta ${formattedUntil}`
                                    : 'QR Verde · Pago al día'}
                                </>
                              ) : (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                  QR Rojo · Pendiente de pago (cobros solo desde TPV)
                                </>
                              )}
                            </span>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => setPhotoCaptureMember(activeDirectoryMember)}
                          className="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Foto (Cámara / QR)
                        </button>

                        {onUpdateMemberFullProfile && (
                          <button
                            type="button"
                            onClick={() => {
                              if (editingMemberId === activeDirectoryMember.id) {
                                setEditingMemberId(null);
                              } else {
                                openMemberEditor(activeDirectoryMember);
                              }
                            }}
                            className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              editingMemberId === activeDirectoryMember.id
                                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                : 'bg-[#131B28] hover:border-amber-400 border-white/15 text-white'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>
                              {editingMemberId === activeDirectoryMember.id
                                ? 'Cerrar edición'
                                : 'Editar Datos'}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setQrPreviewMember(activeDirectoryMember)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#131B28] hover:border-amber-400 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 text-amber-300" />
                          Ver QR Socio
                        </button>

                        {onLinkTransactionToMember && (
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptLinkerMemberId((prev) =>
                                prev === activeDirectoryMember.id ? null : activeDirectoryMember.id
                              )
                            }
                            className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              receiptLinkerMemberId === activeDirectoryMember.id
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                : 'bg-[#131B28] hover:border-emerald-400 border-white/15 text-emerald-200'
                            }`}
                          >
                            <Receipt className="w-3.5 h-3.5 text-emerald-300" />
                            <span>
                              {receiptLinkerMemberId === activeDirectoryMember.id
                                ? 'Cerrar cobros'
                                : 'Vincular cobro / Ticket'}
                            </span>
                          </button>
                        )}

                        <span
                          className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 ${
                            !isTemporaryPilotMemberId(activeDirectoryMember.id) &&
                            activeDirectoryMember.id !== 'current-user'
                              ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                              : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                          }`}
                        >
                          {!isTemporaryPilotMemberId(activeDirectoryMember.id) &&
                          activeDirectoryMember.id !== 'current-user'
                            ? 'App móvil vinculada'
                            : 'Ficha recepción (aún sin entrar en App)'}
                        </span>

                        {onSetMemberQrBlock && (
                          activeDirectoryMember.qrBlocked ? (
                            <button
                              type="button"
                              disabled={busyQrBlock}
                              onClick={async () => {
                                setBusyQrBlock(true);
                                try {
                                  await onSetMemberQrBlock(activeDirectoryMember.id, {
                                    blocked: false,
                                  });
                                  setQrBlockConfirmMemberId(null);
                                  setQrBlockReasonDraft('');
                                  setUserActionTone('ok');
                                  setUserActionNotice(
                                    `QR de ${activeDirectoryMember.name} desbloqueado. Su pase vuelve a responder a su estado de cuota.`
                                  );
                                } catch (err) {
                                  setUserActionTone('warn');
                                  setUserActionNotice(
                                    err instanceof Error
                                      ? err.message
                                      : 'No se pudo desbloquear el QR.'
                                  );
                                } finally {
                                  setBusyQrBlock(false);
                                }
                              }}
                              className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {busyQrBlock ? 'Desbloqueando...' : 'Desbloquear QR'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (qrBlockConfirmMemberId === activeDirectoryMember.id) {
                                  setQrBlockConfirmMemberId(null);
                                } else {
                                  setQrBlockConfirmMemberId(activeDirectoryMember.id);
                                  setQrBlockReasonDraft(
                                    activeDirectoryMember.qrBlockedReason ?? ''
                                  );
                                }
                              }}
                              className="min-h-[38px] px-3 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/60 text-xs font-bold text-rose-100 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <ShieldBan className="w-3.5 h-3.5 text-rose-300" />
                              Bloquear QR (Admisión)
                            </button>
                          )
                        )}

                        {onDeleteMember && (
                          confirmDeleteMemberId === activeDirectoryMember.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyUserAction}
                                onClick={() => void handleDeleteMemberWithFeedback(activeDirectoryMember)}
                                className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                              >
                                Confirmar borrar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="min-h-[38px] px-2.5 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemberId(activeDirectoryMember.id)}
                              title={`Eliminar a ${activeDirectoryMember.name}`}
                              className="min-h-[38px] px-3 rounded-xl bg-rose-950/35 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Eliminar Socio
                            </button>
                          )
                        )}
                      </div>

                      {/* Active QR Admission Block Banner (only manageable here in Dirección -> Usuarios) */}
                      {activeDirectoryMember.qrBlocked && (
                        <div
                          role="alert"
                          className="rounded-xl bg-rose-950/55 border border-rose-500/60 px-3.5 py-2.5 text-xs text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-rose-200 flex items-center gap-1.5">
                              <ShieldBan className="w-4 h-4 text-rose-400 shrink-0" />
                              QR bloqueado por Derecho de Admisión (bloquea torno y App Socio aunque esté al día)
                            </p>
                            {activeDirectoryMember.qrBlockedReason && (
                              <p className="text-[11px] text-rose-100/90">
                                Motivo: <strong>{activeDirectoryMember.qrBlockedReason}</strong>
                              </p>
                            )}
                            {(activeDirectoryMember.qrBlockedBy || activeDirectoryMember.qrBlockedAtIso) && (
                              <p className="text-[10px] text-rose-200/75 font-mono">
                                {activeDirectoryMember.qrBlockedBy
                                  ? `Aplicado por ${activeDirectoryMember.qrBlockedBy}`
                                  : ''}
                                {activeDirectoryMember.qrBlockedAtIso
                                  ? ` · ${activeDirectoryMember.qrBlockedAtIso.slice(0, 10)}`
                                  : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Inline QR Block Confirmation Panel (strictly Dirección -> Usuarios) */}
                      {onSetMemberQrBlock &&
                        !activeDirectoryMember.qrBlocked &&
                        qrBlockConfirmMemberId === activeDirectoryMember.id && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              setBusyQrBlock(true);
                              try {
                                await onSetMemberQrBlock(activeDirectoryMember.id, {
                                  blocked: true,
                                  reason:
                                    qrBlockReasonDraft.trim() ||
                                    'Derecho de admisión por incumplimiento de normas del centro',
                                });
                                setQrBlockConfirmMemberId(null);
                                setQrBlockReasonDraft('');
                                setUserActionTone('warn');
                                setUserActionNotice(
                                  `QR de ${activeDirectoryMember.name} bloqueado por derecho de admisión. El torno y su App Socio mostrarán acceso denegado al instante.`
                                );
                              } catch (err) {
                                setUserActionTone('warn');
                                setUserActionNotice(
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo bloquear el QR del socio.'
                                );
                              } finally {
                                setBusyQrBlock(false);
                              }
                            }}
                            className="rounded-xl bg-rose-950/45 border border-rose-500/60 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                                  <ShieldBan className="w-4 h-4 text-rose-400" />
                                  Bloquear acceso QR de {activeDirectoryMember.name} (Derecho de admisión)
                                </p>
                                <p className="text-[11px] text-rose-100/85 mt-0.5">
                                  Bloquea inmediatamente su QR en rojo y deniega el paso en el torno aunque tenga la cuota pagada. Solo Dirección puede desbloquearlo desde esta ficha.
                                </p>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={qrBlockReasonDraft}
                              onChange={(e) => setQrBlockReasonDraft(e.target.value)}
                              maxLength={220}
                              placeholder="Motivo opcional (ej. Incumplimiento de normas del centro)"
                              aria-label="Motivo del bloqueo de QR"
                              className="w-full min-h-[38px] px-3 rounded-lg bg-[#06080D] border border-rose-500/45 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="submit"
                                disabled={busyQrBlock}
                                className="min-h-[36px] px-3.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <ShieldBan className="w-3.5 h-3.5" />
                                {busyQrBlock ? 'Bloqueando QR...' : 'Confirmar bloqueo de QR'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setQrBlockConfirmMemberId(null);
                                  setQrBlockReasonDraft('');
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-200 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </form>
                        )}

                      {/* 1-Click Receipt Linker & QR Green Re-sync Panel (Dirección -> Usuarios) */}
                      {onLinkTransactionToMember &&
                        receiptLinkerMemberId === activeDirectoryMember.id && (() => {
                          const memberTokens = normalizeIdentityText(activeDirectoryMember.name)
                            .split(' ')
                            .filter((w) => w.length >= 3);
                          const activeTxs = accountingTransactions
                            .filter((tx) => tx.status === 'cobrada')
                            .map((tx) => {
                              const txNorm = normalizeIdentityText(tx.memberName);
                              const alreadyLinkedToThis =
                                tx.memberId === activeDirectoryMember.id;
                              const overlapScore = memberTokens.reduce(
                                (acc, token) => (txNorm.includes(token) ? acc + 1 : acc),
                                0
                              );
                              return { tx, alreadyLinkedToThis, overlapScore };
                            })
                            .sort((a, b) => {
                              if (a.overlapScore !== b.overlapScore) {
                                return b.overlapScore - a.overlapScore;
                              }
                              return b.tx.createdAtMs - a.tx.createdAtMs;
                            })
                            .slice(0, 12);

                          return (
                            <div className="rounded-xl bg-[#090F19] border border-emerald-400/40 p-3.5 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                                    <Receipt className="w-4 h-4 text-emerald-400" />
                                    Vincular cobro TPV y activar QR Verde a {activeDirectoryMember.name}
                                  </p>
                                  <p className="text-[11px] text-slate-300 mt-0.5">
                                    Si el socio pagó en caja pero entró con otro correo o nombre en la App, elige su ticket abajo para pasárselo a su móvil y poner su QR en verde al instante.
                                  </p>
                                </div>
                              </div>

                              {activeTxs.length === 0 ? (
                                <p className="text-xs text-slate-400">
                                  No hay cobros recientes registrados en caja.
                                </p>
                              ) : (
                                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                                  {activeTxs.map(({ tx, alreadyLinkedToThis, overlapScore }) => (
                                    <div
                                      key={tx.id}
                                      className={`rounded-lg border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                        overlapScore > 0
                                          ? 'bg-emerald-950/35 border-emerald-400/45'
                                          : 'bg-[#0D131F] border-white/10'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold text-white truncate">
                                          {tx.receiptNumber} · {tx.memberName} ·{' '}
                                          <span className="text-emerald-300">
                                            {formatEur(tx.finalAmountEur)}
                                          </span>
                                        </p>
                                        <p className="text-[11px] text-slate-300 truncate">
                                          {tx.dateIso} {tx.timeLabel} · {tx.concept}
                                          {alreadyLinkedToThis ? ' · (Ya en esta ficha)' : ''}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={linkingTxId !== null}
                                        onClick={async () => {
                                          setLinkingTxId(tx.id);
                                          try {
                                            const res = await onLinkTransactionToMember(
                                              tx,
                                              activeDirectoryMember
                                            );
                                            setUserActionTone(res.ok ? 'ok' : 'warn');
                                            setUserActionNotice(res.message);
                                            if (res.ok) {
                                              setReceiptLinkerMemberId(null);
                                            }
                                          } finally {
                                            setLinkingTxId(null);
                                          }
                                        }}
                                        className="min-h-[34px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#04070D] text-[11px] font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        {linkingTxId === tx.id
                                          ? 'Enviando...'
                                          : alreadyLinkedToThis
                                            ? 'Refrescar QR + Reenviar ticket'
                                            : 'Vincular y poner QR Verde'}
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                      <p className="text-[11px] text-slate-400">
                        Ficha informativa del socio. Todas las contrataciones de membresías, actividades (Jiu-Jitsu / Boxeo), taquillas, cobros y pagos adelantados se realizan exclusivamente desde <strong className="text-amber-300">MEMBRESIAS y TPV</strong>.
                      </p>

                      {/* Personal Member Data Editor (no contracting/pricing here — strictly TPV) */}
                      {editingMemberId === activeDirectoryMember.id && onUpdateMemberFullProfile && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setBusyUserAction(true);
                            try {
                              const parsedMemberNum = Number.parseInt(
                                editDraft.memberNumber.trim(),
                                10
                              );
                              const validMemberNum =
                                Number.isFinite(parsedMemberNum) && parsedMemberNum >= 1
                                  ? parsedMemberNum
                                  : undefined;
                              await onUpdateMemberFullProfile(activeDirectoryMember.id, {
                                name: editDraft.name.trim() || activeDirectoryMember.name,
                                alias: editDraft.alias.trim(),
                                ...(validMemberNum !== undefined
                                  ? {
                                      memberNumber: validMemberNum,
                                      memberCode: formatSequentialMemberCode(validMemberNum),
                                    }
                                  : {}),
                                phone: editDraft.phone.trim(),
                                email: editDraft.email.trim(),
                                goal: editDraft.goal.trim() || 'Sala general',
                                assignedCoach: editDraft.assignedCoach,
                              });
                              setEditingMemberId(null);
                              setUserActionTone('ok');
                              setUserActionNotice(
                                `Datos personales actualizados para ${editDraft.name.trim() || activeDirectoryMember.name}${
                                  validMemberNum
                                    ? ` (${formatSequentialMemberCode(validMemberNum)})`
                                    : ''
                                }.`
                              );
                              window.setTimeout(() => setUserActionNotice(null), 4000);
                            } catch (err) {
                              setUserActionTone('warn');
                              setUserActionNotice(
                                err instanceof Error
                                  ? err.message
                                  : 'No se pudo guardar la ficha.'
                              );
                            } finally {
                              setBusyUserAction(false);
                            }
                          }}
                          className="rounded-xl bg-[#06080D] border border-amber-400/45 p-4 space-y-3"
                        >
                          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            Editar Datos Personales del Socio (Nombre, Nº de Socio, Contacto)
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Nombre completo</span>
                              <input
                                type="text"
                                required
                                value={editDraft.name}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="block space-y-1">
                                <span className="text-[11px] text-slate-400">
                                  Nº de Socio{' '}
                                  {Number.parseInt(editDraft.memberNumber, 10) >= 1 && (
                                    <span className="font-mono text-amber-300">
                                      ({formatSequentialMemberCode(Number.parseInt(editDraft.memberNumber, 10))})
                                    </span>
                                  )}
                                </span>
                                <input
                                  type="number"
                                  min="1"
                                  max="999999"
                                  value={editDraft.memberNumber}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({ ...d, memberNumber: e.target.value }))
                                  }
                                  placeholder="1"
                                  className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-amber-400/40 px-3 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-[11px] text-slate-400">Alias (@)</span>
                                <input
                                  type="text"
                                  value={editDraft.alias}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({ ...d, alias: e.target.value }))
                                  }
                                  className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                                />
                              </label>
                            </div>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Teléfono</span>
                              <input
                                type="tel"
                                value={editDraft.phone}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, phone: e.target.value }))
                                }
                                placeholder="Ej. 611 223 344"
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">
                                Correo electrónico (Google / Gmail)
                              </span>
                              <input
                                type="email"
                                value={editDraft.email}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, email: e.target.value }))
                                }
                                placeholder="socio@gmail.com"
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                              {isLikelyNonGoogleEmail(editDraft.email) && (
                                <p className="text-[11px] text-amber-300 leading-snug">
                                  Aviso: para iniciar sesión en la App de Socio se usa cuenta de
                                  Google. Recomendamos cambiarlo a un correo @gmail.com.
                                </p>
                              )}
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Objetivo / Notas</span>
                              <input
                                type="text"
                                value={editDraft.goal}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, goal: e.target.value }))
                                }
                                placeholder="Ej. Hipertrofia, Pérdida de peso..."
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Coach asignado</span>
                              <select
                                value={editDraft.assignedCoach}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, assignedCoach: e.target.value }))
                                }
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                              >
                                <option value="Javi Busta">Javi Busta</option>
                                <option value="Joel">Joel</option>
                                <option value="Miguel">Miguel</option>
                              </select>
                            </label>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingMemberId(null)}
                              className="min-h-[36px] px-3.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={busyUserAction}
                              className="min-h-[36px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Guardar cambios
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  }
                />

                {/* Historial de Pagos del Socio seleccionado (Solo consulta informativa) */}
                {(() => {
                  const memberPayments = activeMemberPayments;
                  const memberPaySummary = computeMemberPaymentSummary(memberPayments);
                  return (
                    <section
                      aria-label={`Historial de pagos de ${activeDirectoryMember.name}`}
                      className="rounded-2xl bg-[#0D121B] border border-amber-400/25 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                            <Receipt className="w-3.5 h-3.5" />
                            Historial de Pagos del Socio
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Consulta de cuotas, actividades y taquillas abonadas por{' '}
                            {activeDirectoryMember.name}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold tabular-nums text-amber-200">
                          {memberPaySummary.paymentsCount}{' '}
                          {memberPaySummary.paymentsCount === 1 ? 'pago' : 'pagos'} ·{' '}
                          {formatEur(memberPaySummary.totalPaidEur)}
                        </span>
                      </div>

                      {memberPayments.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 border-t border-white/8">
                          Sin cobros registrados todavía para este socio. Los cobros y contrataciones
                          se realizan desde MEMBRESIAS y TPV.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/8 border-t border-white/8 max-h-60 overflow-y-auto">
                          {memberPayments.map((tx) => {
                            const voided = tx.status === 'anulada';
                            return (
                              <div
                                key={tx.id}
                                className={`py-2.5 flex items-center justify-between gap-3 text-xs ${
                                  voided ? 'opacity-50 line-through' : ''
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">{tx.concept}</p>
                                  <p className="text-[11px] text-slate-400 font-mono">
                                    {tx.dateIso} · {tx.timeLabel} · {tx.receiptNumber} ·{' '}
                                    <span
                                      className={
                                        tx.paymentMethod === 'efectivo'
                                          ? 'text-emerald-300'
                                          : 'text-sky-300'
                                      }
                                    >
                                      {tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}
                                    </span>
                                    {tx.discountPct > 0 ? ` · -${tx.discountPct}%` : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="text-right">
                                    <p className="font-mono font-bold tabular-nums text-white">
                                      {formatEur(tx.finalAmountEur)}
                                    </p>
                                    <p
                                      className={`text-[10px] font-semibold ${
                                        voided ? 'text-rose-400' : 'text-emerald-400'
                                      }`}
                                    >
                                      {voided ? 'Anulado' : 'Cobrado'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => downloadReceiptTicketDocument(tx)}
                                    title="Descargar ticket de compra"
                                    className="min-h-[30px] px-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download className="w-3 h-3 text-amber-300" />
                                    Ticket
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })()}

                {/* Facturas Oficiales Guardadas del Socio (Acceso Dirección) */}
                {(() => {
                  const memberSavedInvoices = filterInvoicesForMember(memberInvoices, {
                    memberId: activeDirectoryMember.id,
                    uid: activeDirectoryMember.uid,
                    memberCode: activeDirectoryMember.memberCode,
                    memberName: activeDirectoryMember.name,
                  });
                  return (
                    <section
                      aria-label={`Facturas oficiales de ${activeDirectoryMember.name}`}
                      className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            Facturas Oficiales Guardadas
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Accesibles desde Dirección y descargables por el socio en Mi Perfil
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-amber-200">
                          {memberSavedInvoices.length}{' '}
                          {memberSavedInvoices.length === 1 ? 'factura' : 'facturas'}
                        </span>
                      </div>

                      {memberInvoiceNotice && (
                        <p className="text-xs text-amber-200 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2">
                          {memberInvoiceNotice}
                        </p>
                      )}

                      {memberSavedInvoices.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 border-t border-white/8">
                          Sin facturas emitidas todavía para {activeDirectoryMember.name}. Puedes
                          generar una factura oficial desde Gestión → TPV → botón Factura.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/8 border-t border-white/8 max-h-60 overflow-y-auto">
                          {memberSavedInvoices.map((inv) => {
                            const targetEmail = inv.memberEmail || activeDirectoryMember.email || '';
                            const isSending = resendingInvoiceId === inv.id;
                            return (
                              <div
                                key={inv.id}
                                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">
                                    <span className="font-mono text-amber-300 mr-1.5">
                                      {inv.invoiceNumber}
                                    </span>
                                    {inv.concept}
                                  </p>
                                  <p className="text-[11px] text-slate-400 font-mono">
                                    {inv.dateIso} · Base {formatEur(inv.subtotalBaseEur)} + IVA{' '}
                                    {inv.taxRatePct}% ={' '}
                                    <strong className="text-white">{formatEur(inv.totalEur)}</strong>
                                    {inv.sentToEmail ? ` · Email: ${inv.sentToEmail}` : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => printHtmlDocument(buildInvoiceHtmlDocument(inv))}
                                    className="min-h-[30px] px-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                                  >
                                    <Printer className="w-3 h-3" />
                                    Imprimir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => downloadInvoiceDocument(inv)}
                                    className="min-h-[30px] px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                    Descargar
                                  </button>
                                  {targetEmail && (
                                    <button
                                      type="button"
                                      disabled={isSending}
                                      onClick={async () => {
                                        setResendingInvoiceId(inv.id);
                                        setMemberInvoiceNotice(null);
                                        try {
                                          await sendMemberInvoiceEmail({
                                            recipientEmail: targetEmail,
                                            invoice: inv,
                                            loginHintEmail: authUser?.email ?? undefined,
                                          });
                                          await onMarkMemberInvoiceEmailSent?.(
                                            inv.id,
                                            targetEmail,
                                            new Date().toISOString()
                                          );
                                          setMemberInvoiceNotice(
                                            `Factura ${inv.invoiceNumber} enviada por email a ${targetEmail}.`
                                          );
                                        } catch (err) {
                                          setMemberInvoiceNotice(
                                            err instanceof Error
                                              ? err.message
                                              : 'No se pudo enviar la factura por correo.'
                                          );
                                        } finally {
                                          setResendingInvoiceId(null);
                                        }
                                      }}
                                      className="min-h-[30px] px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-[10px] font-bold text-sky-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      <Mail className="w-3 h-3" />
                                      {isSending ? 'Enviando...' : 'Email'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })()}

                {/* Chat General de Gestión y Recepción (Solo gestión — NO entrenamientos) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Chat de Gestión y Recepción con {activeDirectoryMember.name}
                    </p>
                    <span className="text-[11px] text-slate-400">
                      Solo gestión, cuotas, taquillas y avisos (entrenamientos solo desde App Coach)
                    </span>
                  </div>

                  <CoachMessageThread
                    viewerRole="coach"
                    chatContext="reception"
                    coach={RECEPTION_CHAT_PROFILE}
                    memberId={activeDirectoryMember.id}
                    memberName={activeDirectoryMember.name}
                    memberAvatar={activeMemberDossier.avatarUrl ?? undefined}
                    messages={directMessages}
                    onSendMessage={onSendDirectMessage}
                    isCloudConnected={Boolean(authUser && isLiveAdmin)}
                    cloudStatusHint={
                      authUser && isLiveAdmin
                        ? `Conectado como ${authUser.email} · Chat de gestión sincronizado.`
                        : `Conecta ${primaryGymEmail} para chatear en vivo con socios.`
                    }
                    onConnectGoogle={onSignInGoogle}
                    notificationPermission={notificationPermission}
                    onRequestNotificationPermission={onRequestNotificationPermission}
                    onTestNotification={onTestNotification}
                  />
                </div>
              </>
            ) : (
              <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-8 text-center text-sm text-slate-400">
                Selecciona un socio en el listado para ver su ficha completa y abrir el chat de
                recepción.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONTROL HORARIO LEGAL OBLIGATORIO — FICHAJE DE EMPLEADOS */}
      {subtab === 'fichajes' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-[#0D121B] border border-cyan-500/35 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-cyan-300">
                  Apps Independientes de Coaches de Sala · Icono con Foto Uniformada
                </p>
                <h3 className="text-base font-bold text-white">
                  Enlaces de instalación para Javi Busta, Joel y Miguel
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pásale a cada entrenador su enlace directo para instalar su app en el móvil. Recuerda autorizar su correo Gmail en Recepción → Correos autorizados (rol Coach).
                </p>
              </div>
              <button
                type="button"
                onClick={handleJumpToAuthorizedEmails}
                className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black whitespace-nowrap cursor-pointer shrink-0"
              >
                Abrir Correos autorizados →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {COACH_TEAM.map((coach) => {
                const coachAppId = coach.id as 'coach-javi' | 'coach-joel' | 'coach-miguel';
                const installUrl = buildStandaloneInstallUrl(coachAppId);
                return (
                  <div
                    key={coach.id}
                    className="rounded-xl bg-[#07090F] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={coach.avatarUrl}
                        alt={`Coach ${coach.name} con uniforme FitnessDreams`}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover object-top border border-cyan-400/60 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">Coach {coach.name}</p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          {installUrl}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyExternalCoachLink(coachAppId)}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedCoachLink === coachAppId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Enlace copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar enlace de instalación
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-[#0D121B] border border-red-500/35 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-red-400">
                  Apps Externas Independientes · Sin acceso a Dirección
                </p>
                <h3 className="text-base font-bold text-white">
                  Enlaces de instalación para Sensei Pepe (Jiu-Jitsu) y Coach Diego (Boxeo)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pásales su enlace directo para que se instalen su app en el móvil. Solo ven sus clases, reservas, gráfica de aforo, chat con sus alumnos y su QR de entrada.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#07090F] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={PEPE_SENSEI_AVATAR}
                    alt="Sensei Pepe con kimono blanco · SIN EGO Jiu-Jitsu"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover object-top border border-red-500/60 shrink-0"
                  />
                  <img
                    src={SINEGO_LOGO_URL}
                    alt="Logo SIN EGO BJJ"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-white border border-red-500/50 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">Sensei Pepe · Jiu-Jitsu</p>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {buildStandaloneInstallUrl('coach-jiujitsu')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyExternalCoachLink('coach-jiujitsu')}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copiedCoachLink === 'coach-jiujitsu' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar enlace
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDisciplineCoachApp?.('coach-jiujitsu')}
                    className="min-h-[40px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Vista previa
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#07090F] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={COACH_BOXEO_AVATAR}
                    alt="Coach Diego Morales · Boxeo"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover object-top border border-red-500/60 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">Coach Diego · Boxeo</p>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {buildStandaloneInstallUrl('coach-boxeo')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyExternalCoachLink('coach-boxeo')}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copiedCoachLink === 'coach-boxeo' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar enlace
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDisciplineCoachApp?.('coach-boxeo')}
                    className="min-h-[40px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Vista previa
                  </button>
                </div>
              </div>
            </div>
          </section>

          <StaffTimeClockPanel
            employees={staffEmployees}
            timeLogs={staffTimeLogs}
            onClockToggle={onStaffClockToggle}
            onAddEmployee={onAddStaffEmployee}
            onOpenScanner={onOpenTurnstileScanner}
          />
        </div>
      )}

      {/* TAB 4: TABLÓN DIGITAL & BUZÓN DE SUGERENCIAS (COMPARTIDO CON COACHES) */}
      {subtab === 'tablon' && (
        <ClubBulletinBoardPanel
          announcements={clubAnnouncements}
          suggestions={memberSuggestions}
          staffAuthorName="Dirección FitnessDreams"
          accentTheme="gold"
          onCreateAnnouncement={async (payload) => {
            if (onPublishAnnouncement) await onPublishAnnouncement(payload);
          }}
          onUpdateAnnouncement={async (id, updates) => {
            if (onUpdateAnnouncement) await onUpdateAnnouncement(id, updates);
          }}
          onDeleteAnnouncement={async (id) => {
            if (onDeleteAnnouncement) await onDeleteAnnouncement(id);
          }}
          onReplySuggestion={async (id, replyText, repliedByName) => {
            if (onReplySuggestion) await onReplySuggestion(id, replyText, repliedByName);
          }}
        />
      )}

      {/* TAB 5: ESTADÍSTICAS, AFORO EN DIRECTO, HORAS CRÍTICAS, REGISTRO DEL TORNO Y CLASES */}
      {subtab === 'estadisticas' && (
        <div className="space-y-6">
          {/* PANEL EJECUTIVO DE ESTADÍSTICAS E INFORMACIÓN EN DIRECTO (ESTILO CORBEL CORPORATIVO) */}
          <ClubCorbelAnalyticsDashboard
            members={members}
            liveMembers={liveMembers}
            accountingTransactions={accountingTransactions}
            liveAccessLogs={liveAccessLogs}
            classes={classes}
            liveClassBookings={liveClassBookings}
            onOpenTurnstileScanner={onOpenTurnstileScanner}
            onJumpToBilling={() => setSubtab('gestion')}
            onJumpToUsers={() => setSubtab('usuarios')}
          />

          {/* AFORO ACTUAL EN SALA, HORAS CRÍTICAS DE PERSONAL Y REGISTRO DEL TORNO EN DIRECTO */}
          <GymOccupancyAnalyticsPanel
            liveAccessLogs={liveAccessLogs}
            onManualMemberExit={onManualMemberExit}
          />

          {/* SHARED LIVE CLASS ATTENDANCE ANALYTICS (Same real-time data as Jiu-Jitsu & Boxeo coach apps) */}
          <ClassAttendanceAnalyticsPanel
            classes={classes}
            liveBookings={liveClassBookings}
            accentTheme="blue"
            title="Asistencia Real y Aforo de Clases (Día · Semana · Mes)"
            subtitle="Exactamente los mismos datos en directo que ven Sensei Pepe (Jiu-Jitsu) y Coach Diego (Boxeo), más Jumping Fitness."
          />

          {/* REAL CONFIRMED BOOKINGS REGISTER */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  Reservas reales confirmadas en clases dirigidas
                </h3>
                <p className="text-xs text-slate-400">
                  Solo aparecen reservas reales realizadas por socios (0 alumnos ficticios).
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/35 text-xs font-mono font-bold text-[#33C1FF]">
                {liveClassBookings.filter((b) => b.status === 'confirmada').length} activas
              </span>
            </div>
            {liveClassBookings.filter((b) => b.status === 'confirmada').length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                Aún no hay socios apuntados en clases. En cuanto un socio reserve desde su App Socio aparecerá aquí y en la app de su profesor.
              </p>
            ) : (
              <div className="divide-y divide-white/8 text-xs max-h-64 overflow-y-auto">
                {liveClassBookings
                  .filter((b) => b.status === 'confirmada')
                  .slice(0, 30)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {b.memberName}{' '}
                          <span className="font-mono text-slate-400 font-normal">
                            ({b.memberCode})
                          </span>
                        </p>
                        <p className="text-slate-400">
                          {b.discipline} · {b.classTitle}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-emerald-300">
                        {b.day} · {b.time}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* ALERT CARD: CLASES CON BAJA DEMANDA (<20% OCUPACIÓN) */}
          <div className="rounded-2xl bg-gradient-to-r from-rose-950/45 via-[#0D121B] to-[#0D121B] border-2 border-rose-500/50 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Alerta de Clases por Debajo del 20% de Ocupación
                </p>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  Clases con baja asistencia para cambiar de horario o sustituir
                </h2>
              </div>
              <span className="px-3 py-1 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs font-mono font-bold text-rose-200">
                {lowDemandClasses.length}{' '}
                {lowDemandClasses.length === 1 ? 'clase <20%' : 'clases <20%'}
              </span>
            </div>

            {lowDemandClasses.length === 0 ? (
              <p className="text-xs text-emerald-300">
                Todas las clases dirigidas superan el 20% de ocupación esta semana.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {lowDemandClasses.map(({ session, occupancyPct }) => (
                  <div
                    key={session.id}
                    className="rounded-xl bg-[#06080D] border border-rose-500/40 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{session.title}</p>
                        <p className="text-xs text-slate-400">
                          {session.day} {session.time} · {session.discipline} · {session.instructor}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 text-xs font-mono font-black shrink-0">
                        {session.bookedCount}/{session.capacity} ({occupancyPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${Math.max(4, occupancyPct)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-rose-200/90">
                      Recomendación: mover a franja 18:00–20:00 o sustituir por una sesión extra de
                      la disciplina más demandada.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TOP DEMANDED CLASSES & HOURLY SATURATION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 6 cols: Clases Más Demandadas */}
            <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-amber-300">Ranking semanal de demanda</p>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  Clases más demandadas y ocupación total
                </h2>
              </div>

              <div className="space-y-3">
                {topDemandedClasses.map(({ session, occupancyPct }, index) => (
                  <div
                    key={session.id}
                    className="rounded-xl bg-[#06080D] border border-white/8 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0">
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{session.title}</p>
                          <p className="text-xs text-slate-400">
                            {session.day} {session.time} · {session.discipline}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-300 shrink-0">
                        {session.bookedCount}/{session.capacity} ({occupancyPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          occupancyPct >= 90 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/8 text-xs text-slate-400">
                Total sesiones monitorizadas:{' '}
                <strong className="text-white font-mono">{classMetrics.length}</strong> clases
                semanales.
              </div>
            </div>

            {/* Right 6 cols: Horas que se saturan */}
            <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-amber-300" />
                    Horas que se saturan (Aforo máx. 140)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Media semanal por franja medida desde el torno QR
                  </p>
                </div>
                <img
                  src={TELJU_LOGO_URL}
                  alt="Telju Fitness"
                  referrerPolicy="no-referrer"
                  className="hidden sm:block h-8 w-auto object-contain rounded"
                />
              </div>

              <div className="space-y-2.5">
                {INITIAL_HOURLY_OCCUPANCY.map((slot) => {
                  const { pct, status } = classifyHourlySaturation(
                    slot.avgAttendance,
                    slot.maxCapacity
                  );
                  const barColor =
                    status === 'Saturada'
                      ? 'bg-red-500'
                      : status === 'Alta'
                        ? 'bg-amber-400'
                        : 'bg-[#00A8FF]';
                  return (
                    <div
                      key={slot.hour}
                      className="grid grid-cols-12 items-center gap-2.5 text-xs py-0.5"
                    >
                      <span className="col-span-2 font-mono font-semibold text-white">
                        {slot.hour}
                      </span>
                      <div className="col-span-5 h-2.5 rounded-full bg-[#06080D] overflow-hidden border border-white/5">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="col-span-2 font-mono text-right text-slate-200">
                        {slot.avgAttendance}/{slot.maxCapacity}
                      </span>
                      <span className="col-span-3 text-right text-slate-300 truncate">
                        {pct}% · {status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RETENCIÓN DE SOCIOS (+10 DÍAS) */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-300">Seguimiento de asistencia</p>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  Socios en riesgo (+10 días sin pasar por el torno)
                </h2>
              </div>
              <span className="text-xs font-mono text-amber-200">
                {uncontactedRiskCount} sin avisar · {atRiskMembers.length} totales
              </span>
            </div>

            {retentionNotice && (
              <div
                role="status"
                className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{retentionNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 divide-y divide-white/8 border-t border-white/8">
                {atRiskMembers.map((member) => (
                  <div
                    key={member.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        {member.name}{' '}
                        <span className="font-mono text-xs text-slate-400">
                          · {member.memberTag}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400">
                        <strong className="text-rose-300">
                          {member.daysSinceLastVisit} días sin venir
                        </strong>{' '}
                        · Tel. {member.phone} ·{' '}
                        {member.outreachStatus === 'contactado'
                          ? 'Contactado'
                          : member.outreachStatus === 'reactivado'
                            ? 'Reactivado'
                            : 'Sin avisar'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {member.outreachStatus !== 'reactivado' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRiskMemberId(member.id);
                            setOutreachDraft(
                              `Hola ${member.name.split(' ')[0]}, te escribimos desde FitnessDreams Benidorm. Llevas ${member.daysSinceLastVisit} días sin pasarte y te echamos de menos. ¿Te guardamos plaza esta semana en ${member.preferredActivity}?`
                            );
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold cursor-pointer"
                        >
                          Enviar aviso
                        </button>
                      )}
                      {member.outreachStatus === 'contactado' && (
                        <button
                          type="button"
                          onClick={() => onMarkReactivated(member.id)}
                          className="min-h-[34px] px-3 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
                        >
                          Volvió hoy
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
                {selectedRiskMember ? (
                  <form onSubmit={handleConfirmOutreach} className="space-y-3">
                    <p className="text-xs font-bold text-amber-300">
                      Mensaje para {selectedRiskMember.name}
                    </p>
                    <textarea
                      rows={4}
                      value={outreachDraft}
                      onChange={(e) => setOutreachDraft(e.target.value)}
                      className="w-full rounded-xl bg-[#0D121B] border border-white/12 p-3 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Confirmar aviso
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRiskMemberId(null)}
                        className="min-h-[38px] px-3 rounded-xl bg-white/10 text-xs text-slate-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Pulsa <strong className="text-white">Enviar aviso</strong> en cualquier socio
                    con +10 días de ausencia para mandarle un recordatorio cercano desde recepción.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* QUIÉN CUMPLE RETOS */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-300" />
                Socios que cumplen los retos del club
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pedestal 70 kg ({mancuernaLeaderboard.length} marcas) · Press Banca / Sentadilla (
                {strengthLeaderboard.length} registros)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-2 pr-4 font-medium">Socio</th>
                    <th className="py-2 px-4 font-medium">Actividad</th>
                    <th className="py-2 px-4 font-medium text-right">Racha</th>
                    <th className="py-2 pl-4 font-medium text-right">Retos cumplidos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-sm">
                  {challengeLeaders.map((member) => (
                    <tr key={member.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-white">{member.name}</p>
                        <p className="text-xs font-mono text-slate-400">{member.memberTag}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-300">
                        {member.preferredActivity}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-amber-300">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Flame className="w-3.5 h-3.5" />
                          {member.streakDays}d
                        </span>
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono font-bold text-white">
                        {member.challengesCompleted} retos
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: RETOS Y PREMIOS DEL MES */}
      {subtab === 'retos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitChallenge}
            className="lg:col-span-5 rounded-2xl bg-[#0D121B] border border-amber-400/30 p-5 sm:p-6 space-y-4"
          >
            <div>
              <p className="text-xs font-bold text-amber-300">
                Publicación directa en la app de socios
              </p>
              <h2 className="text-2xl font-bold text-white mt-0.5">Crear reto del mes y premio</h2>
            </div>

            {challengeError && (
              <div
                role="alert"
                className="rounded-xl bg-red-600/15 border border-red-500/40 px-4 py-3 text-xs text-red-200"
              >
                {challengeError}
              </div>
            )}

            {challengeSuccess && (
              <div
                role="status"
                className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 px-4 py-3 text-xs text-emerald-100 space-y-2"
              >
                <p>{challengeSuccess}</p>
                <button
                  type="button"
                  onClick={onPreviewInMemberView}
                  className="inline-flex items-center gap-1.5 text-amber-300 font-semibold hover:underline cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Ver en App Socio
                </button>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Título del reto</span>
              <input
                type="text"
                placeholder="Ej. Reto Constancia: 12 entradas este mes"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Categoría</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MonthlyChallengeCategory)}
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm text-white"
                >
                  {CHALLENGE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Fecha límite</span>
                <input
                  type="text"
                  value={endDateLabel}
                  onChange={(e) => setEndDateLabel(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm text-white"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Objetivo para completarlo</span>
              <input
                type="text"
                placeholder="Ej. 12 entradas QR verificadas"
                value={targetDescription}
                onChange={(e) => setTargetDescription(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Premio oficial</span>
              <input
                type="text"
                placeholder="Ej. 2 Batidos Fit Café + Camiseta Oficial"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white"
              />
            </label>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Publicar reto del mes
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
            <h2 className="text-2xl font-bold text-white">Retos y premios publicados</h2>
            <div className="divide-y divide-white/8 border-t border-white/8">
              {monthlyChallenges.map((item) => (
                <div key={item.id} className="py-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-amber-300 font-semibold">
                      {item.category} · Hasta {item.endDateLabel} ·{' '}
                      <span className={item.active ? 'text-emerald-400' : 'text-slate-500'}>
                        {item.active ? 'Activo' : 'Pausado'}
                      </span>
                    </p>
                    <h3 className="text-base font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300">{item.targetDescription}</p>
                    <p className="text-xs text-amber-200 font-semibold">Premio: {item.prize}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleChallengeActive(item.id)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#131B28] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      {item.active ? 'Pausar' : 'Activar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteChallenge(item.id)}
                      aria-label={`Eliminar reto ${item.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#131B28] hover:bg-red-600/20 border border-white/10 text-slate-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* QR Preview Modal for Member from Usuarios Tab */}
      {qrPreviewMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pase QR de ${qrPreviewMember.name}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#0D121B] border border-amber-400/50 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-amber-300">Pase QR del socio</p>
                <h3 className="text-xl font-bold text-white">{qrPreviewMember.name}</h3>
                <p className="text-xs font-mono text-slate-400">
                  Nº {qrPreviewMember.memberCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrPreviewMember(null)}
                aria-label="Cerrar QR"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrPreviewMember.qrBlocked && (
              <div className="rounded-xl bg-rose-950/65 border border-rose-500/70 px-3.5 py-2.5 text-xs text-rose-100">
                <p className="font-black text-rose-200">
                  QR BLOQUEADO · DERECHO DE ADMISIÓN
                </p>
                {qrPreviewMember.qrBlockedReason && (
                  <p className="text-[11px] mt-0.5 opacity-90">{qrPreviewMember.qrBlockedReason}</p>
                )}
              </div>
            )}
            <div
              className={`rounded-2xl bg-white p-4 flex flex-col items-center border-4 ${
                qrPreviewMember.qrBlocked
                  ? 'border-rose-500'
                  : resolveEffectiveFeeStatus(
                        qrPreviewMember.feeStatus,
                        qrPreviewMember.paidUntilDateIso
                      ) === 'al-dia'
                    ? 'border-emerald-500'
                    : 'border-rose-500'
              }`}
            >
              <RealQrCode
                value={buildMemberQrPayload(qrPreviewMember.id, qrPreviewMember.memberCode)}
                size={200}
                label={`Pase QR de ${qrPreviewMember.name}`}
              />
              <p
                className={`mt-2 text-xs font-mono font-bold ${
                  qrPreviewMember.qrBlocked ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {qrPreviewMember.memberCode}
                {qrPreviewMember.qrBlocked ? ' · BLOQUEADO (ADMISIÓN)' : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: VINILOS DE ZONA, MAPA GIGANTE DE PARED Y VÍDEO PROMO DEL TORO */}
      {subtab === 'vinilos' && <GymSignageAndPromoPanel />}

      {/* Full-size Photo Lightbox when clicking any member's avatar */}
      <MemberPhotoLightbox
        isOpen={Boolean(lightboxMember)}
        name={lightboxMember?.name ?? ''}
        alias={lightboxMember?.alias}
        memberCode={lightboxMember?.memberCode}
        subtitle={
          lightboxMember
            ? formatMembershipDisplay(lightboxMember.tier, lightboxMember.monthlyFee).planLabel
            : undefined
        }
        avatarUrl={lightboxMember?.avatarUrl}
        onClose={() => setLightboxMember(null)}
        onRequestChangePhoto={
          lightboxMember
            ? () => {
                const target = lightboxMember;
                setLightboxMember(null);
                setPhotoCaptureMember(target);
              }
            : undefined
        }
      />

      {/* Camera / Mobile QR Photo Capture Modal for updating any member's portrait */}
      <MemberPhotoCaptureModal
        isOpen={Boolean(photoCaptureMember)}
        memberName={photoCaptureMember?.name ?? ''}
        currentPhotoUrl={photoCaptureMember?.avatarUrl}
        staffUid={authUser?.uid}
        isCloudAdmin={Boolean(authUser && isLiveAdmin)}
        onConfirmPhoto={async (dataUrl) => {
          if (!photoCaptureMember || !onUpdateMemberFullProfile) return;
          const target = photoCaptureMember;
          setBusyUserAction(true);
          try {
            await onUpdateMemberFullProfile(target.id, { avatarUrl: dataUrl });
            setUserActionNotice(
              `Foto de ${target.name} guardada. Ya se ve en Dirección, App Coach y Chats.`
            );
            window.setTimeout(() => setUserActionNotice(null), 4000);
          } catch (err) {
            setUserActionNotice(
              err instanceof Error ? err.message : 'No se pudo guardar la foto del socio.'
            );
          } finally {
            setBusyUserAction(false);
          }
        }}
        onClose={() => setPhotoCaptureMember(null)}
      />

      {/* Mobile Floating Liquid Glass Bottom Dock for Dirección y Recepción */}
      <LiquidGlassBottomTabBar
        tone="gold"
        scrollable
        ariaLabel="Navegación inferior App Dirección"
        activeId={subtab}
        onSelect={(id) => setSubtab(id)}
        items={(
          [
            { id: 'recepcion', label: 'Recepción y Altas', shortLabel: 'Recepción', icon: BicepsFlexed },
            { id: 'gestion', label: 'MEMBRESIAS y TPV', shortLabel: 'TPV', icon: Dumbbell },
            {
              id: 'usuarios',
              label: `Usuarios y Chat (${directoryMembers.length})`,
              shortLabel: 'Usuarios',
              icon: HeartPulse,
              badge: receptionUnreadCount > 0 ? receptionUnreadCount : undefined,
            },
            { id: 'fichajes', label: 'Fichaje Empleados', shortLabel: 'Fichajes', icon: Timer },
            {
              id: 'tablon',
              label: `Tablón y Buzón (${memberSuggestions.length})`,
              shortLabel: 'Tablón',
              icon: Flame,
            },
            {
              id: 'estadisticas',
              label: 'Estadísticas y Aforo',
              shortLabel: 'Stats',
              icon: Activity,
              badge: lowDemandClasses.length > 0 ? lowDemandClasses.length : undefined,
            },
            { id: 'retos', label: `Retos y Premios (${activeChallenges.length})`, shortLabel: 'Retos', icon: Trophy },
            { id: 'vinilos', label: 'Dossiers, Logo, Vinilos y Vídeo', shortLabel: 'Dossiers', icon: ImageIcon },
          ] as LiquidGlassNavItem<DireccionSubtab>[]
        )}
      />
    </div>
  );
};
