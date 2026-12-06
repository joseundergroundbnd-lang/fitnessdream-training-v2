import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Banknote,
  BarChart3,
  BicepsFlexed,
  Camera,
  Check,
  Clock,
  CreditCard,
  Download,
  Dumbbell,
  Eye,
  FileText,
  Flame,
  Hash,
  HeartPulse,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  Pencil,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  Send,
  Ticket,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  INITIAL_HOURLY_OCCUPANCY,
  RECEPTION_CHAT_PROFILE,
  TELJU_LOGO_URL,
} from '../data/seedData';
import type {
  AccountingTransaction,
  ActivityPack,
  ChallengeAttempt,
  ClassDiscipline,
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubAnnouncementMediaType,
  ClubMemberRecord,
  ClubOperationsConfig,
  CoachRoutine,
  DailyCashClosure,
  DirectMessage,
  FeeStatus,
  GymClassSession,
  MemberInvoice,
  MemberProfile,
  MemberSuggestion,
  MembershipTier,
  MonthlyChallengeCategory,
  MonthlyClubChallenge,
  GymLocker,
  OnDutyCoachId,
  PaymentMethod,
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
  buildBillingPeriodConcept,
  buildBillingPeriodNote,
  buildNextReceiptNumber,
  computeMemberAdvanceCoverage,
  computeMemberPaymentSummary,
  computePaidUntilDateIsoForBillingPeriod,
  extractBillingPeriodKeyFromTransaction,
  filterInvoicesForMember,
  filterTransactionsForMember,
  formatEur,
  formatTimeHHmm,
  getBillingPeriodOptions,
  getLocalDateIso,
  getTierBasePriceEur,
  mapTierToSaleCategory,
  matchesMemberSearchQuery,
  mergeOrAddGymAccessToroPack,
  type BillingPeriodOption,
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
  buildToroActivityPack,
  extractNumberFromMemberCode,
  formatMembershipDisplay,
  formatSequentialMemberCode,
  getLowDemandClasses,
  getTopDemandedClasses,
  isLikelyNonGoogleEmail,
  TORO_PACK_CATALOG,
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
import { ReceptionLivePanel, type WalkInMemberCreateInput } from './ReceptionLivePanel';
import { StaffTimeClockPanel } from './StaffTimeClockPanel';

export type DireccionSubtab =
  | 'recepcion'
  | 'gestion'
  | 'usuarios'
  | 'fichajes'
  | 'tablon'
  | 'estadisticas'
  | 'retos';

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
  onHardwareAccessScan?: (rawQr: string) => Promise<TurnstileScanOutcome | null>;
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
}) => {
  const [subtab, setSubtab] = useState<DireccionSubtab>('recepcion');
  const [pendingPosMemberId, setPendingPosMemberId] = useState<string | null>(null);
  const [resendingInvoiceId, setResendingInvoiceId] = useState<string | null>(null);
  const [memberInvoiceNotice, setMemberInvoiceNotice] = useState<string | null>(null);

  // Users directory + 360 dossier + Reception Chat state
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'todos' | 'pendiente' | 'bonos'>('todos');
  const [selectedDirectoryMemberId, setSelectedDirectoryMemberId] = useState<string>('');
  const [busyUserAction, setBusyUserAction] = useState(false);
  const [userActionNotice, setUserActionNotice] = useState<string | null>(null);
  const [userActionTone, setUserActionTone] = useState<'ok' | 'warn'>('ok');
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
      if (userFilter === 'bonos' && (!m.activityPacks || m.activityPacks.length === 0)) {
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

  const activeMemberCoverage = useMemo(
    () =>
      activeDirectoryMember
        ? computeMemberAdvanceCoverage(accountingTransactions, {
            memberId: activeDirectoryMember.id,
            uid: activeDirectoryMember.uid,
            memberCode: activeDirectoryMember.memberCode,
            memberName: activeDirectoryMember.name,
            billingDay: activeDirectoryMember.billingDay,
          })
        : null,
    [accountingTransactions, activeDirectoryMember]
  );

  const nextAdvancePeriod = useMemo<BillingPeriodOption>(() => {
    const options = getBillingPeriodOptions(new Date(), 3);
    if (activeMemberCoverage?.nextUnpaidPeriod?.isAdvance) {
      return activeMemberCoverage.nextUnpaidPeriod;
    }
    return options[1] ?? options[0];
  }, [activeMemberCoverage]);

  // Detect if active member already has an active current-month fee payment today (double-charge lock)
  const activeTodayMemberFeeTx = useMemo<AccountingTransaction | null>(() => {
    if (!activeDirectoryMember) return null;
    const todayIso = getLocalDateIso();
    const currentMonthKey = todayIso.slice(0, 7);
    const memberTxs = filterTransactionsForMember(accountingTransactions, {
      memberId: activeDirectoryMember.id,
      uid: activeDirectoryMember.uid,
      memberCode: activeDirectoryMember.memberCode,
      memberName: activeDirectoryMember.name,
    });
    return (
      memberTxs.find(
        (tx) =>
          tx.status === 'cobrada' &&
          tx.dateIso === todayIso &&
          (tx.category === 'mensualidad' ||
            tx.category === 'trimestral' ||
            tx.source === 'renovacion') &&
          extractBillingPeriodKeyFromTransaction(tx) === currentMonthKey
      ) ?? null
    );
  }, [accountingTransactions, activeDirectoryMember]);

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

  // Manual QR / feeStatus toggling is intentionally disabled: QR status changes ONLY via recorded or voided payments.
  void onToggleLiveMemberFee;

  const handleUpdateActiveMemberSettings = async (updates: {
    tier?: MembershipTier;
    billingDay?: number;
    loyaltyPoints?: number;
    activityPacks?: ActivityPack[];
  }) => {
    if (!activeDirectoryMember || !onUpdateMemberReceptionSettings) return;
    setBusyUserAction(true);
    try {
      await onUpdateMemberReceptionSettings(activeDirectoryMember.id, updates);
      setUserActionNotice(`Ficha de ${activeDirectoryMember.name} actualizada correctamente.`);
      window.setTimeout(() => setUserActionNotice(null), 3200);
    } finally {
      setBusyUserAction(false);
    }
  };

  const handleAddToroPackToActiveMember = async (discipline: ClassDiscipline) => {
    if (!activeMemberDossier) return;
    const currentPacks = [...activeMemberDossier.activityPacks];
    const newPack = buildToroActivityPack(discipline, 8);
    const existingIdx = currentPacks.findIndex((p) => p.discipline === discipline);
    if (existingIdx >= 0) {
      currentPacks[existingIdx] = {
        ...currentPacks[existingIdx],
        totalClasses: currentPacks[existingIdx].totalClasses + 8,
        packName: `${TORO_PACK_CATALOG.find((t) => t.discipline === discipline)?.packTitle ?? 'Bono Toro'} (${
          currentPacks[existingIdx].totalClasses + 8
        } clases)`,
      };
    } else {
      currentPacks.push(newPack);
    }
    await handleUpdateActiveMemberSettings({ activityPacks: currentPacks });
    const now = new Date();
    const todayIso = getLocalDateIso(now);
    await onRecordAccountingSale({
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber: buildNextReceiptNumber(todayIso, accountingTransactions),
      dateIso: todayIso,
      timeLabel: formatTimeHHmm(now),
      memberId: activeDirectoryMember?.id,
      memberCode: activeDirectoryMember?.memberCode,
      memberName: activeDirectoryMember?.name ?? 'Socio',
      concept: `Bono Toro ${discipline} (+8 clases)`,
      category: 'bono-toro',
      paymentMethod: 'tarjeta',
      baseAmountEur: 45,
      discountPct: 0,
      finalAmountEur: 45,
      status: 'cobrada',
      source: 'bono',
      recordedByName: authUser?.displayName || 'Dirección FitnessDreams',
      createdAtMs: now.getTime(),
    });
  };

  const handleQuickCollectMemberFee = async (
    method: PaymentMethod,
    advancePeriod?: BillingPeriodOption
  ) => {
    if (!activeDirectoryMember) return;
    const now = new Date();
    const todayIso = getLocalDateIso(now);
    const defaultPeriod = getBillingPeriodOptions(now, 1)[0];
    const targetPeriod = advancePeriod ?? defaultPeriod;

    // Double-charge protection: block duplicate charge ONLY for the exact same period today
    if (!advancePeriod && activeTodayMemberFeeTx) {
      setUserActionTone('warn');
      setUserActionNotice(
        `¡AVISO: Cuota del mes actual ya cobrada hoy! ${activeDirectoryMember.name} ya tiene cobrada la cuota (${formatEur(
          activeTodayMemberFeeTx.finalAmountEur
        )} en ${
          activeTodayMemberFeeTx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'
        } · ${activeTodayMemberFeeTx.receiptNumber}). Si quiere dejar pagado el mes siguiente, usa los botones «Adelantar ${nextAdvancePeriod.monthLabel}».`
      );
      return;
    }

    setBusyUserAction(true);
    try {
      const amount =
        activeDirectoryMember.monthlyFee > 0
          ? activeDirectoryMember.monthlyFee
          : getTierBasePriceEur(activeDirectoryMember.tier) || 44;
      const saleCategory = mapTierToSaleCategory(activeDirectoryMember.tier);
      const paidUntilDateIso = computePaidUntilDateIsoForBillingPeriod(
        targetPeriod.key,
        saleCategory,
        activeDirectoryMember.billingDay ?? 5,
        todayIso
      );
      const baseConcept = `Cobro ${formatMembershipDisplay(activeDirectoryMember.tier, amount).planLabel}`;
      const res = await onRecordAccountingSale(
        {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          receiptNumber: buildNextReceiptNumber(todayIso, accountingTransactions),
          dateIso: todayIso,
          timeLabel: formatTimeHHmm(now),
          memberId: activeDirectoryMember.id,
          memberCode: activeDirectoryMember.memberCode,
          memberName: activeDirectoryMember.name,
          concept: buildBillingPeriodConcept(baseConcept, targetPeriod),
          category: saleCategory,
          paymentMethod: method,
          baseAmountEur: amount,
          discountPct: 0,
          finalAmountEur: amount,
          status: 'cobrada',
          source: 'renovacion',
          recordedByName: authUser?.displayName || 'Dirección FitnessDreams',
          notes: buildBillingPeriodNote(
            `${
              targetPeriod.isAdvance
                ? 'Pago adelantado antes de fecha de cobro · '
                : ''
            }Fin mes pagado / próximo pago: ${formatDateEsFromIso(paidUntilDateIso)}`,
            targetPeriod
          ),
          createdAtMs: now.getTime(),
        },
        undefined,
        {
          memberId: activeDirectoryMember.id,
          tier: activeDirectoryMember.tier,
          monthlyFee: amount,
          billingDay: activeDirectoryMember.billingDay ?? 5,
          paidUntilDateIso,
          activateFeeStatus: true,
        }
      );
      setUserActionTone(res.savedToCloud ? 'ok' : 'warn');
      setUserActionNotice(
        `${targetPeriod.isAdvance ? `PAGO ADELANTADO (${targetPeriod.monthLabel}) COBRADO` : 'COBRADO'} ${formatEur(amount)} (${
          method === 'efectivo' ? 'Metálico' : 'Tarjeta'
        }) para ${activeDirectoryMember.name} · QR Verde hasta ${formatDateEsFromIso(paidUntilDateIso)}.${
          res.savedToCloud
            ? ' Guardado en la nube y ticket enviado a su App Socio.'
            : ` Guardado local (${res.error || 'conecta Google para sincronizar'}).`
        }`
      );
    } finally {
      setBusyUserAction(false);
    }
  };

  const handleVoidActiveTodayFee = async () => {
    if (!activeDirectoryMember || !activeTodayMemberFeeTx) return;
    setBusyUserAction(true);
    try {
      await onVoidAccountingSale(
        activeTodayMemberFeeTx.id,
        'Borrado por error desde ficha de socio'
      );
      setUserActionTone('warn');
      setUserActionNotice(
        `Cobro ${activeTodayMemberFeeTx.receiptNumber} (${formatEur(
          activeTodayMemberFeeTx.finalAmountEur
        )}) borrado para ${activeDirectoryMember.name}. El QR se ha sincronizado automáticamente con los pagos activos.`
      );
    } finally {
      setBusyUserAction(false);
    }
  };

  const handleGrantToroMancuernasPass = async (
    passType: 'pase-dia' | 'pase-semana',
    method: PaymentMethod
  ) => {
    if (!activeDirectoryMember || !activeMemberDossier) return;
    setBusyUserAction(true);
    try {
      const updatedPacks = mergeOrAddGymAccessToroPack(activeMemberDossier.activityPacks, passType);
      await handleUpdateActiveMemberSettings({ activityPacks: updatedPacks });
      const amount = passType === 'pase-semana' ? 25 : 10;
      const now = new Date();
      const todayIso = getLocalDateIso(now);
      await onRecordAccountingSale({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNumber: buildNextReceiptNumber(todayIso, accountingTransactions),
        dateIso: todayIso,
        timeLabel: formatTimeHHmm(now),
        memberId: activeDirectoryMember.id,
        memberCode: activeDirectoryMember.memberCode,
        memberName: activeDirectoryMember.name,
        concept:
          passType === 'pase-semana'
            ? 'Pase 1 Semana · 7 fichas Toro con Mancuernas'
            : 'Pase 1 Día · 1 ficha Toro con Mancuernas',
        category: passType,
        paymentMethod: method,
        baseAmountEur: amount,
        discountPct: 0,
        finalAmountEur: amount,
        status: 'cobrada',
        source: 'bono',
        recordedByName: authUser?.displayName || 'Dirección FitnessDreams',
        createdAtMs: now.getTime(),
      });
      setUserActionNotice(
        `Añadido ${passType === 'pase-semana' ? 'Pase 1 Semana (7 Toros)' : 'Pase 1 Día (1 Toro)'} y cobrado ${formatEur(amount)} en Gestión.`
      );
      window.setTimeout(() => setUserActionNotice(null), 4000);
    } finally {
      setBusyUserAction(false);
    }
  };

  const handleAdjustActiveMemberPack = async (packIndex: number, deltaUsed: number) => {
    if (!activeMemberDossier) return;
    const updated = activeMemberDossier.activityPacks.map((pack, idx) => {
      if (idx !== packIndex) return pack;
      const nextUsed = Math.max(0, Math.min(pack.totalClasses, pack.usedClasses + deltaUsed));
      return { ...pack, usedClasses: nextUsed };
    });
    await handleUpdateActiveMemberSettings({ activityPacks: updated });
  };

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
            <p className="text-xs font-black uppercase tracking-wider text-amber-300">
              APP DIRECCIÓN Y RECEPCIÓN · FITNESSDREAMS BENIDORM
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
              Gestión del Club, Altas, Empleados y Estadísticas
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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

      {/* CLEAN 6-TAB NAVIGATION (NO Rutinas, NO Chat Coach, NO Cartel/PDF/Vídeo) */}
      <div
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#0D121B] border border-amber-400/25"
        role="tablist"
        aria-label="Secciones de la app de Dirección"
      >
        {(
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
              label: `Estadísticas y Aforo`,
              icon: Activity,
              badge: lowDemandClasses.length > 0 ? lowDemandClasses.length : undefined,
            },
            { id: 'retos', label: `Retos y Premios (${activeChallenges.length})`, icon: Trophy },
          ] as Array<{
            id: DireccionSubtab;
            label: string;
            icon: React.FC<{ className?: string }>;
            badge?: number;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subtab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubtab(tab.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? 'bg-amber-400 text-[#04070D]'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && !active ? (
                <span className="px-1.5 py-0.5 rounded-md bg-rose-500/25 text-rose-200 text-[10px] font-mono">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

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
                  { id: 'bonos', label: 'Con Bonos' },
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
                  const isOverdue = effectiveStatus === 'pendiente';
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
                          : isOverdue
                            ? 'bg-rose-950/25 border-rose-500/35 hover:border-rose-400'
                            : 'bg-[#06080D] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          size="sm"
                          accent={isOverdue ? 'gold' : 'emerald'}
                          onClick={() => setLightboxMember(m)}
                          title={`Ver foto de ${m.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryMemberId(m.id);
                            setConfirmDeleteMemberId(null);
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
                            <span
                              className={`font-bold ${
                                isOverdue ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              ·{' '}
                              {isOverdue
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
                  onAdjustPack={handleAdjustActiveMemberPack}
                  onRequestChangePhoto={() => setPhotoCaptureMember(activeDirectoryMember)}
                  receptionActions={
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {(() => {
                          const effectiveStatus = resolveEffectiveFeeStatus(
                            activeDirectoryMember.feeStatus,
                            activeDirectoryMember.paidUntilDateIso
                          );
                          const formattedUntil = formatDateEsFromIso(
                            activeDirectoryMember.paidUntilDateIso
                          );
                          return (
                            <>
                              <span
                                title="El QR solo se activa o bloquea automáticamente según los cobros registrados en TPV"
                                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                                  effectiveStatus === 'al-dia'
                                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                                    : 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                                }`}
                              >
                                {effectiveStatus === 'al-dia' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    {formattedUntil
                                      ? `QR Verde · Pagado hasta ${formattedUntil}`
                                      : 'QR Verde · Pago al día'}
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                    QR Rojo · Pendiente de pago (sincronizado con TPV)
                                  </>
                                )}
                              </span>
                              {effectiveStatus === 'pendiente' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingPosMemberId(activeDirectoryMember.id);
                                    setSubtab('gestion');
                                  }}
                                  className="min-h-[38px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  Cobrar en TPV
                                </button>
                              )}
                            </>
                          );
                        })()}

                        {onUpdateMemberReceptionSettings && (
                          <>
                            <select
                              aria-label="Cambiar plan de membresía"
                              value={activeDirectoryMember.tier}
                              disabled={busyUserAction}
                              onChange={(e) =>
                                void handleUpdateActiveMemberSettings({
                                  tier: e.target.value as MembershipTier,
                                })
                              }
                              className="min-h-[38px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs font-semibold text-white focus:outline-none focus:border-amber-400"
                            >
                              <option value="Normal">Cuota Mensual (44,00 €)</option>
                              <option value="Trimestral">Cuota Trimestral (115,00 €)</option>
                              <option value="Pase 1 Día">Pase 1 Día · 1 Toro Mancuernas (10 €)</option>
                              <option value="Pase 1 Semana">Pase 1 Semana · 7 Toros Mancuernas (25 €)</option>
                              <option value="Premium">Premium + 3 clases/sem</option>
                              <option value="Solo Bonos">Solo Bonos Toro</option>
                              <option value="Socio Fundador">Socio Fundador (34,90 €)</option>
                              <option value="Socio Club">Socio Club (46,90 €)</option>
                            </select>

                            <select
                              aria-label="Cambiar día de cobro"
                              value={activeDirectoryMember.billingDay ?? 5}
                              disabled={busyUserAction}
                              onChange={(e) =>
                                void handleUpdateActiveMemberSettings({
                                  billingDay: Number(e.target.value),
                                })
                              }
                              className="min-h-[38px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                            >
                              {[1, 5, 10, 15, 20, 25].map((d) => (
                                <option key={d} value={d}>
                                  Cobro día {d}
                                </option>
                              ))}
                            </select>
                          </>
                        )}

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
                                : 'Editar Ficha'}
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

                      {/* Full Member Editor From Scratch */}
                      {editingMemberId === activeDirectoryMember.id && onUpdateMemberFullProfile && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setBusyUserAction(true);
                            try {
                              const parsedFee = Number.parseFloat(
                                editDraft.monthlyFee.replace(',', '.')
                              );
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
                                tier: editDraft.tier,
                                monthlyFee: Number.isFinite(parsedFee) ? parsedFee : 44,
                                billingDay: editDraft.billingDay,
                              });
                              setEditingMemberId(null);
                              setUserActionTone('ok');
                              setUserActionNotice(
                                `Ficha actualizada para ${editDraft.name.trim() || activeDirectoryMember.name}${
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
                            Editar Ficha del Socio (Nombre, Nº de Socio, Correo, Tarifa…)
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
                              <span className="text-[11px] text-slate-400">Objetivo / Actividad</span>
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
                              </select>
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[11px] text-slate-400">Tarifa / Plan</span>
                              <select
                                value={editDraft.tier}
                                onChange={(e) => {
                                  const nextTier = e.target.value as MembershipTier;
                                  setEditDraft((d) => ({
                                    ...d,
                                    tier: nextTier,
                                    monthlyFee: String(getTierBasePriceEur(nextTier)),
                                  }));
                                }}
                                className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                              >
                                <option value="Normal">GYM Mensual (45,00 €)</option>
                                <option value="Trimestral">GYM Trimestral (115,00 €)</option>
                                <option value="Semestral">GYM Semestral (205,00 €)</option>
                                <option value="Anual">GYM Anual (350,00 €)</option>
                                <option value="Jiu-Jitsu">Jiu-Jitsu Mensual (45,00 €)</option>
                                <option value="Boxeo">Boxeo Mensual (45,00 €)</option>
                                <option value="Premium">PREMIUM · Gym + 1 Actividad (75,00 €)</option>
                                <option value="Pase 1 Día">Pase 1 Día (10,00 €)</option>
                                <option value="Pase 1 Semana">Pase 1 Semana (25,00 €)</option>
                                <option value="Socio Fundador">Socio Fundador (34,90 €)</option>
                                <option value="Socio Club">Socio Club (46,90 €)</option>
                              </select>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="block space-y-1">
                                <span className="text-[11px] text-slate-400">Cuota (€)</span>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  value={editDraft.monthlyFee}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({ ...d, monthlyFee: e.target.value }))
                                  }
                                  className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                                />
                              </label>
                              <label className="block space-y-1">
                                <span className="text-[11px] text-slate-400">Día cobro</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="28"
                                  value={editDraft.billingDay}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({
                                      ...d,
                                      billingDay: Math.max(1, Math.min(28, Number(e.target.value) || 1)),
                                    }))
                                  }
                                  className="w-full min-h-[38px] rounded-lg bg-[#0D121B] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                                />
                              </label>
                            </div>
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

                      {/* Quick Cobro -> Gestión (with darkened COBRADO lock + Undo button) */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                        <span className="text-[11px] font-semibold text-slate-400 mr-1">
                          {activeTodayMemberFeeTx ? 'Cuota cobrada hoy:' : 'Cobrar cuota en Gestión:'}
                        </span>
                        <button
                          type="button"
                          disabled={busyUserAction}
                          aria-disabled={Boolean(activeTodayMemberFeeTx)}
                          onClick={() => void handleQuickCollectMemberFee('efectivo')}
                          className={`min-h-[34px] px-3 rounded-lg border-2 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            activeTodayMemberFeeTx
                              ? activeTodayMemberFeeTx.paymentMethod === 'efectivo'
                                ? 'bg-[#090D14] border-emerald-900/90 text-emerald-500/80'
                                : 'bg-[#070A10] border-slate-800 text-slate-600'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-400/60 text-emerald-200'
                          }`}
                        >
                          {activeTodayMemberFeeTx ? (
                            activeTodayMemberFeeTx.paymentMethod === 'efectivo' ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Cobrado Metálico
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                Metálico
                              </>
                            )
                          ) : (
                            <>
                              <Banknote className="w-3.5 h-3.5" />
                              Cobrar Metálico
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyUserAction}
                          aria-disabled={Boolean(activeTodayMemberFeeTx)}
                          onClick={() => void handleQuickCollectMemberFee('tarjeta')}
                          className={`min-h-[34px] px-3 rounded-lg border-2 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            activeTodayMemberFeeTx
                              ? activeTodayMemberFeeTx.paymentMethod === 'tarjeta'
                                ? 'bg-[#090D14] border-sky-900/90 text-sky-400/80'
                                : 'bg-[#070A10] border-slate-800 text-slate-600'
                              : 'bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/60 text-sky-200'
                          }`}
                        >
                          {activeTodayMemberFeeTx ? (
                            activeTodayMemberFeeTx.paymentMethod === 'tarjeta' ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Cobrado Tarjeta
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                Tarjeta
                              </>
                            )
                          ) : (
                            <>
                              <CreditCard className="w-3.5 h-3.5" />
                              Cobrar Tarjeta
                            </>
                          )}
                        </button>

                        {activeTodayMemberFeeTx && (
                          <button
                            type="button"
                            disabled={busyUserAction}
                            onClick={() => void handleVoidActiveTodayFee()}
                            className="min-h-[34px] px-3 rounded-lg bg-rose-950/60 hover:bg-rose-900/75 border-2 border-rose-500/70 text-[11px] font-black text-rose-100 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Borrar cobro
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyUserAction}
                          onClick={() => void handleGrantToroMancuernasPass('pase-dia', 'efectivo')}
                          className="min-h-[34px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer"
                        >
                          + 1 Día (10 € · 1 Toro)
                        </button>
                        <button
                          type="button"
                          disabled={busyUserAction}
                          onClick={() =>
                            void handleGrantToroMancuernasPass('pase-semana', 'efectivo')
                          }
                          className="min-h-[34px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer"
                        >
                          + 1 Semana (25 € · 7 Toros)
                        </button>
                      </div>

                      {/* Pago Adelantado row: allows collecting next month before billingDay even if already al-dia */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/8 border border-amber-400/30 px-3 py-2">
                        <div className="text-[11px] space-y-0.5">
                          <p className="font-bold text-amber-200">
                            Pago adelantado ({nextAdvancePeriod.monthLabel})
                            {activeMemberCoverage?.hasAdvancePayment &&
                              activeMemberCoverage.latestCoveredMonthLabel && (
                                <span className="ml-2 text-emerald-300 font-semibold">
                                  · Ya cubierto hasta {activeMemberCoverage.latestCoveredMonthLabel}
                                </span>
                              )}
                          </p>
                          <p className="text-slate-400">
                            Si el socio paga antes de su día de cobro (día {activeDirectoryMember.billingDay ?? 5}), entra en la Caja Z de hoy e imputa al mes siguiente.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyUserAction}
                            onClick={() =>
                              void handleQuickCollectMemberFee('efectivo', nextAdvancePeriod)
                            }
                            className="min-h-[34px] px-3 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/60 text-[11px] font-bold text-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Banknote className="w-3.5 h-3.5 text-amber-300" />
                            Adelantar Metálico ({nextAdvancePeriod.monthLabel})
                          </button>
                          <button
                            type="button"
                            disabled={busyUserAction}
                            onClick={() =>
                              void handleQuickCollectMemberFee('tarjeta', nextAdvancePeriod)
                            }
                            className="min-h-[34px] px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-[11px] font-bold text-sky-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-sky-300" />
                            Adelantar Tarjeta ({nextAdvancePeriod.monthLabel})
                          </button>
                        </div>
                      </div>

                      {onUpdateMemberReceptionSettings && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-400 inline-flex items-center gap-1 mr-1">
                            <Ticket className="w-3.5 h-3.5 text-amber-300" />
                            Añadir bono (+8 clases):
                          </span>
                          {TORO_PACK_CATALOG.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              disabled={busyUserAction}
                              onClick={() => void handleAddToroPackToActiveMember(item.discipline)}
                              className="min-h-[30px] px-2.5 rounded-lg bg-amber-400/12 hover:bg-amber-400/25 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                            >
                              + {item.discipline}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  }
                />

                {/* Historial de Pagos del Socio seleccionado */}
                {(() => {
                  const memberPayments = filterTransactionsForMember(accountingTransactions, {
                    memberId: activeDirectoryMember.id,
                    uid: activeDirectoryMember.uid,
                    memberCode: activeDirectoryMember.memberCode,
                    memberName: activeDirectoryMember.name,
                  });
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
                            Control completo de cuotas, bonos y pases abonados por{' '}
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
                          Sin cobros registrados todavía para este socio. Al cobrarle en Gestión o
                          con los botones rápidos superiores aparecerá aquí y en su App Socio.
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

                {/* Chat General de Recepción (Dudas, cuotas, bonos — NO rutinas) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Chat Directo de Recepción con {activeDirectoryMember.name}
                    </p>
                    <span className="text-[11px] text-slate-400">
                      Solo dudas, cuotas, bonos y horarios (rutinas solo en App Coach)
                    </span>
                  </div>

                  <CoachMessageThread
                    viewerRole="coach"
                    coach={RECEPTION_CHAT_PROFILE}
                    memberId={activeDirectoryMember.id}
                    memberName={activeDirectoryMember.name}
                    memberAvatar={activeMemberDossier.avatarUrl ?? undefined}
                    messages={directMessages}
                    onSendMessage={onSendDirectMessage}
                    isCloudConnected={Boolean(authUser && isLiveAdmin)}
                    cloudStatusHint={
                      authUser && isLiveAdmin
                        ? `Conectado como ${authUser.email} · Chat de recepción sincronizado.`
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
        <StaffTimeClockPanel
          employees={staffEmployees}
          timeLogs={staffTimeLogs}
          onClockToggle={onStaffClockToggle}
          onAddEmployee={onAddStaffEmployee}
          onOpenScanner={onOpenTurnstileScanner}
        />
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

      {/* TAB 5: ESTADÍSTICAS, CLASES <20%, MÁS DEMANDADAS, HORAS PICO Y RETENCIÓN */}
      {subtab === 'estadisticas' && (
        <div className="space-y-6">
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
            <div className="rounded-2xl bg-white p-4 flex flex-col items-center">
              <RealQrCode
                value={buildMemberQrPayload(qrPreviewMember.id, qrPreviewMember.memberCode)}
                size={200}
                label={`Pase QR de ${qrPreviewMember.name}`}
              />
              <p className="mt-2 text-xs font-mono font-bold text-slate-900">
                {qrPreviewMember.memberCode}
              </p>
            </div>
          </div>
        </div>
      )}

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
    </div>
  );
};
