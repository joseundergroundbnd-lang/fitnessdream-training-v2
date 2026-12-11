import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  BellOff,
  BicepsFlexed,
  Camera,
  Dumbbell,
  FileText,
  Flame,
  Lock,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Swords,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { AccessPassModal } from './components/AccessPassModal';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AppTutorialModal, type TutorialModalTab } from './components/AppTutorialModal';
import { BrandLogo } from './components/BrandLogo';
import { ClassesView } from './components/ClassesView';
import { ClubView } from './components/ClubView';
import type { SendDirectMessageResult } from './components/CoachMessageThread';
import { CoachRoutineBuilder } from './components/CoachRoutineBuilder';
import { DisciplineCoachAppView } from './components/DisciplineCoachAppView';
import { ExecutiveLaunchDossierPanel } from './components/ExecutiveLaunchDossierPanel';
import { GymMapView } from './components/GymMapView';
import { HomeView } from './components/HomeView';
import { MemberProfileModal } from './components/MemberProfileModal';
import { PhotoCaptureMobileView } from './components/PhotoCaptureMobileView';
import {
  PresentationKitModal,
  type PresentationKitTab,
} from './components/PresentationKitModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { PWAEntryManager, PWAInstallButton } from './components/PWAInstallPrompt';
import { RegistrationView } from './components/RegistrationView';
import {
  TurnstileScannerView,
  type StaffQrClockResult,
} from './components/TurnstileScannerView';
import type { WalkInMemberCreateInput } from './components/ReceptionLivePanel';
import { WorkoutView } from './components/WorkoutView';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  OFFICIAL_GYM_EMAIL,
  auth,
  isOwnerEmail,
  signInWithGoogleAccount,
  signOutGoogleAccount,
} from './firebase';
import {
  addAuthorizedStaffEmail,
  cancelLiveClassBooking,
  checkIsLiveAdmin,
  claimReceptionMemberWithGoogle,
  createWalkInPilotMember,
  deleteLiveClubAnnouncement,
  consumeLiveGuestPassManuallyInCloud,
  convertLiveGuestPassAndAwardPointsInCloud,
  createLiveGuestPassInCloud,
  deleteLiveMember,
  fetchAccountingTransactionsFromServer,
  fetchAllLiveMembersFromServer,
  fetchClubOperationsConfigFromServer,
  fetchDailyCashClosuresFromServer,
  fetchLiveMemberInvoicesFromServer,
  fetchLiveMemberPrivateContact,
  fetchLiveMemberSelfFromServer,
  fetchLiveMessagesFromServer,
  fetchMemberOwnPaymentsFromServer,
  logLiveWorkoutSession,
  lookupReceptionMemberByGoogleEmail,
  markLiveClosureEmailSent,
  markLiveGuestPassEmailSentInCloud,
  markLiveMemberInvoiceEmailSent,
  migratePilotAccountingTransactionsToClaimedUid,
  publishClubAnnouncement,
  publishLiveRoutine,
  reassignLiveAccountingTransactionToMember,
  reconcileClaimedReceptionMember,
  recordLiveAccountingTransaction,
  recordLiveStaffClockEvent,
  recordManualMemberExit,
  releaseGymLockerInCloud,
  removeAuthorizedStaffEmail,
  rentGymLockerInCloud,
  replyToLiveMemberSuggestion,
  saveClubOperationsConfig,
  saveLiveDailyCashClosure,
  saveLiveMemberInvoice,
  createLiveGymBroChallenge,
  sendLiveGymBroMessage,
  sendLiveMessage,
  setLiveMemberFeeStatus,
  setLiveMemberQrBlock,
  submitLiveMemberSuggestion,
  submitPrivacyArcoRequestInCloud,
  subscribeAccountingTransactions,
  subscribeAllLiveMembers,
  subscribeAuthorizedStaff,
  subscribeClubAnnouncements,
  subscribeClubOperationsConfig,
  subscribeDailyCashClosures,
  subscribeGymLockers,
  subscribeLiveAccessLogs,
  subscribeLiveClassBookings,
  subscribeLiveGuestPasses,
  subscribeLiveGymBroChallenges,
  subscribeLiveGymBroMessages,
  subscribeLiveMemberInvoices,
  subscribeLiveMemberSelf,
  subscribeLiveMessages,
  subscribeLiveRoutines,
  subscribeLiveWorkoutLogs,
  subscribeMemberOwnPayments,
  subscribeMemberSuggestions,
  subscribeOwnMemberEmailLink,
  subscribePrivacyArcoRequests,
  subscribeStaffTimeLogs,
  syncExistingMemberDocFromReceptionLink,
  syncLiveClassBooking,
  syncRealRosterMembersToCloud,
  updateLiveClubAnnouncement,
  updateLiveGymBroChallengeStatus,
  updateLiveMemberFullProfile,
  updateLiveMemberReceptionSettings,
  updateMemberPrivacyConsentsInCloud,
  updatePrivacyArcoRequestStatusInCloud,
  upsertLiveMemberRecord,
  upsertSignedInMemberProfile,
  verifyAndLogTurnstileScan,
  voidLiveAccountingTransaction,
  type LiveAccessLog,
  type LiveClassBookingDoc,
  type LiveCoachRoutineDoc,
  type LiveDirectMessageDoc,
  type LiveGymBroMessageDoc,
  type LiveGymMember,
  type LiveWorkoutLogDoc,
  type MemberFullProfileUpdateInput,
  type PurchasePointsQrOutcome,
  type TurnstileScanOutcome,
} from './services/liveGymService';
import {
  dispatchBackgroundPush,
  registerDeviceForBackgroundPush,
} from './services/webPushService';
import { isIosBrowserNotInstalled } from './utils/webPushValidation';
import { generateMemberCodeFromUid, sanitizeMemberCode } from './utils/qrPass';
import type { AccessGateMode, InsideMemberPresence } from './utils/gymOccupancyAnalytics';
import {
  REFERRAL_CONVERSION_POINTS,
  buildGuestPassQrPayload,
  buildReceptionGuestPassAutoReply,
  buildReferralPointsAwardedReply,
  countGuestPassesInMonth,
  findMatchingReferralGuestPass,
  generateGuestPassCode,
  getGuestPassMonthKey,
} from './utils/guestPassLogic';
import {
  emailToStaffDocId,
  isValidStaffEmail,
  normalizeStaffEmail,
  resolvePrimaryGymEmail,
  type AuthorizedStaffRecord,
  type AuthorizedStaffRole,
} from './utils/staffAuth';
import {
  formatIncomingMessageNotification,
  formatIncomingRoutineNotification,
  formatNewMemberNotification,
  getNotificationPermissionState,
  loadSeenNotificationIds,
  playNotificationChime,
  requestGymNotificationPermission,
  saveSeenNotificationIds,
  setAppNotificationBadge,
  shouldNotifyIncomingMessage,
  shouldNotifyNewMember,
  showGymNotification,
  vibrateIncomingAlert,
  type NotificationPermissionState,
} from './utils/notifications';
import {
  BULL_AVATAR_URL,
  COACH_BOXEO_AVATAR,
  COACH_TEAM,
  INITIAL_ACTIVE_WORKOUT,
  INITIAL_CHALLENGE_LEADERBOARD,
  INITIAL_CLASSES,
  INITIAL_CLUB_ANNOUNCEMENTS,
  INITIAL_CLUB_FRIENDS,
  INITIAL_CLUB_MEMBERS,
  INITIAL_COACH_ROUTINES,
  INITIAL_COMPLETED_WORKOUTS,
  INITIAL_DIRECT_MESSAGES,
  INITIAL_GUEST_PASSES,
  DISCIPLINE_COACH_PROFILES,
  INITIAL_GYM_BRO_MESSAGES,
  INITIAL_HABITS,
  INITIAL_MEMBER_PROFILE,
  INITIAL_MEMBER_SUGGESTIONS,
  INITIAL_MONTHLY_CHALLENGES,
  INITIAL_PEER_CHALLENGES,
  INITIAL_SHARED_WORKOUTS,
  INITIAL_STAFF_EMPLOYEES,
  INITIAL_STAFF_TIME_LOGS,
  INITIAL_STRENGTH_LEADERBOARD,
  PEPE_SENSEI_AVATAR,
} from './data/seedData';
import {
  buildCoachAutoReplyMessage,
  buildStudentBookingMartialMessage,
  getDisciplineCoachId,
  loadDisciplineCoachSettings,
  reconcileRealClassBookings,
} from './utils/disciplineCoachLogic';
import { getMachineByCode } from './data/teljuCatalog';
import type {
  AccountingTransaction,
  ActiveExercise,
  ActivityPack,
  AppWorkspaceMode,
  ChallengeAttempt,
  ClassCancellationRecord,
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubAnnouncementMediaType,
  ClubFriendProfile,
  ClubMemberRecord,
  ClubOperationsConfig,
  CoachRoutine,
  CompletedWorkout,
  DailyCashClosure,
  DirectMessage,
  FeeStatus,
  GuestPass,
  GymBroMessage,
  GymClassSession,
  GymLocker,
  HabitItem,
  LoyaltyReward,
  MainTab,
  MemberEmailLink,
  MemberInvoice,
  MemberPrivacyConsents,
  MemberProfile,
  MembershipTier,
  MemberSuggestion,
  MemberSuggestionCategory,
  MonthlyChallengeCategory,
  MonthlyClubChallenge,
  MuscleGroup,
  OnDutyCoachId,
  PeerChallengeMode,
  PeerWorkoutChallenge,
  PrivacyArcoRequest,
  PrivacyArcoRightType,
  SharedWorkoutPost,
  StaffEmployee,
  StaffTimeLog,
  StrengthLiftAttempt,
  TeljuMachine,
} from './types/gym';
import {
  DEFAULT_LOCKER_PRICE_EUR,
  findMemberRentedLockers,
  formatLockerId,
  normalizeMemberEmailKey,
} from './utils/lockerLogic';
import {
  computeDefaultPaidUntilDateIso,
  getMembershipExpirationAlert,
  isMembershipExpiredByDate,
  resolveEffectiveFeeStatus,
  transitionFriendshipStatus,
  transitionPeerChallengeStatus,
} from './utils/gymLogic';
import {
  buildToroActivityPack,
  computeCorrelativeMemberRenumbering,
  computeNextMemberNumber,
  computeShiftMinutes,
  extractNumberFromMemberCode,
  formatSequentialMemberCode,
  getOnDutyCoachDisplayLabel,
} from './utils/direccionLogic';
import {
  buildExerciseSnapshotsFromActive,
  formatLocalDateIso,
  getDisplayAlias,
  getMondayBasedDayIndex,
  incrementConstancyCounters,
  mergeMemberWorkoutsWithCloudLogs,
  redeemLoyaltyPoints,
  WEEK_FULL_LABELS,
} from './utils/memberExperience';
import {
  buildActiveExercisesFromCoachRoutine,
  filterRoutinesForMember,
} from './utils/routineBuilder';
import { isPendingLocalWalkIn, resolveGoogleSyncMemberName } from './utils/memberSync';
import {
  applyStandaloneAppHeadMetadata,
  getStandaloneAppConfig,
  resolveStandaloneAppId,
  type StandaloneAppId,
} from './utils/appIdentity';
import {
  FIXED_CASH_FLOAT_EUR,
  buildInvoiceNoticeMessageText,
  buildNextReceiptNumber,
  buildPurchaseTicketMessageText,
  consumeGymAccessToroToken,
  evaluateMemberClassDisciplineAccess,
  extractPaidUntilDateIsoFromTransaction,
  filterInvoicesForMember,
  filterTransactionsForMember,
  findCanonicalMemberForId,
  formatTimeHHmm,
  getLocalDateIso,
  getTierBasePriceEur,
  isAccessGrantingTransaction,
  isMultiWordFullName,
  isTemporaryPilotMemberId,
  mapTierToSaleCategory,
  mergeOrAddGymAccessToroPack,
  mergeOrAddToroClassPacks,
  normalizeComparableMemberCode,
  normalizeIdentityText,
  reconcileMemberPaymentQrState,
  resolvePaidUntilDateForSale,
  type MemberSaleMembershipUpdate,
} from './utils/accountingLogic';
import { parseMobilePhotoCaptureParams } from './utils/photoUtils';
import { formatFriendlyGoogleAuthError } from './utils/mobileBrowserAuth';

const DEFAULT_CLUB_OPERATIONS_CONFIG: ClubOperationsConfig = {
  configId: 'operations',
  onDutyCoachId: 'coach-javi',
  onDutyCoachLabel: getOnDutyCoachDisplayLabel('coach-javi'),
  shiftNote: 'Turno de mañana y tarde en sala Telju',
  nextMemberNumber: 7,
};

function getDefaultMonthlyFeeForTier(tier: MembershipTier): number {
  return getTierBasePriceEur(tier);
}

function getTodayIsoDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

const STORAGE_KEY = 'fitnessdreams_app_state_v7';
const PREVIOUS_STORAGE_KEY_V6 = 'fitnessdreams_app_state_v6';
const PREVIOUS_STORAGE_KEY_V5 = 'fitnessdreams_app_state_v5';
const PREVIOUS_STORAGE_KEY_V4 = 'fitnessdreams_app_state_v4';
const PREVIOUS_STORAGE_KEY_V3 = 'fitnessdreams_app_state_v3';

interface PersistedState {
  activeCoachId: string;
  profile: MemberProfile;
  habits: HabitItem[];
  coachRoutines: CoachRoutine[];
  activeWorkoutTitle: string;
  activeExercises: ActiveExercise[];
  completedWorkouts: CompletedWorkout[];
  classes: GymClassSession[];
  classCancellations: ClassCancellationRecord[];
  leaderboard: ChallengeAttempt[];
  strengthLeaderboard: StrengthLiftAttempt[];
  guestPasses: GuestPass[];
  clubMembers: ClubMemberRecord[];
  monthlyChallenges: MonthlyClubChallenge[];
  directMessages: DirectMessage[];
  clubFriends: ClubFriendProfile[];
  peerChallenges: PeerWorkoutChallenge[];
  gymBroMessages: GymBroMessage[];
  sharedWorkouts: SharedWorkoutPost[];
  clubAnnouncements: ClubAnnouncement[];
  memberSuggestions: MemberSuggestion[];
  walkInMembers: LiveGymMember[];
  localAuthorizedStaff: AuthorizedStaffRecord[];
  clubOperationsConfig: ClubOperationsConfig;
  staffEmployees: StaffEmployee[];
  staffTimeLogs: StaffTimeLog[];
  accountingTransactions: AccountingTransaction[];
  dailyCashClosures: DailyCashClosure[];
  memberInvoices: MemberInvoice[];
  accountingEmailRecipients: string[];
}

function getInitialWorkspaceMode(): AppWorkspaceMode {
  if (typeof window === 'undefined') return 'socio';
  const mode = new URLSearchParams(window.location.search).get('mode');
  if (mode === 'lector') return 'lector';
  if (mode === 'direccion') return 'direccion';
  if (mode === 'coach-jiujitsu' || mode === 'jiujitsu' || mode === 'pepe') {
    return 'coach-jiujitsu';
  }
  if (mode === 'coach-boxeo' || mode === 'boxeo') {
    return 'coach-boxeo';
  }
  if (
    mode === 'coach' ||
    mode === 'coach-javi' ||
    mode === 'coach-joel' ||
    mode === 'coach-miguel' ||
    mode === 'miguel'
  ) {
    return 'coach';
  }
  return 'socio';
}

function getInitialCoachIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const mode = new URLSearchParams(window.location.search).get('mode');
  if (mode === 'coach-javi') return 'coach-javi';
  if (mode === 'coach-joel') return 'coach-joel';
  if (mode === 'coach-miguel' || mode === 'miguel') return 'coach-miguel';
  const coachParam = new URLSearchParams(window.location.search).get('coach');
  if (coachParam === 'javi' || coachParam === 'coach-javi') return 'coach-javi';
  if (coachParam === 'joel' || coachParam === 'coach-joel') return 'coach-joel';
  if (coachParam === 'miguel' || coachParam === 'coach-miguel') return 'coach-miguel';
  return null;
}

function loadInitialState(): PersistedState {
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const modeParam = params?.get('mode');
  const cleanPath =
    typeof window !== 'undefined'
      ? window.location.pathname.replace(/\/+$/, '').toLowerCase()
      : '';
  const urlCoachId = getInitialCoachIdFromUrl();
  const autostart =
    params?.get('autostart') === '1' ||
    modeParam === 'direccion' ||
    modeParam === 'lector' ||
    modeParam === 'coach' ||
    modeParam === 'coach-javi' ||
    modeParam === 'coach-joel' ||
    modeParam === 'coach-miguel' ||
    modeParam === 'miguel' ||
    modeParam === 'coach-jiujitsu' ||
    modeParam === 'coach-boxeo' ||
    cleanPath === '/coach-miguel' ||
    cleanPath === '/jiujitsu' ||
    cleanPath === '/coach-jiujitsu' ||
    cleanPath === '/boxeo' ||
    cleanPath === '/coach-boxeo';

  const defaults: PersistedState = {
    activeCoachId: urlCoachId ?? COACH_TEAM[0].id,
    profile: {
      ...INITIAL_MEMBER_PROFILE,
      isRegistered: autostart ? true : INITIAL_MEMBER_PROFILE.isRegistered,
    },
    habits: INITIAL_HABITS,
    coachRoutines: INITIAL_COACH_ROUTINES,
    activeWorkoutTitle: INITIAL_COACH_ROUTINES[0].title,
    activeExercises: INITIAL_ACTIVE_WORKOUT,
    completedWorkouts: INITIAL_COMPLETED_WORKOUTS,
    classes: INITIAL_CLASSES,
    classCancellations: [],
    leaderboard: INITIAL_CHALLENGE_LEADERBOARD,
    strengthLeaderboard: INITIAL_STRENGTH_LEADERBOARD,
    guestPasses: INITIAL_GUEST_PASSES,
    clubMembers: INITIAL_CLUB_MEMBERS,
    monthlyChallenges: INITIAL_MONTHLY_CHALLENGES,
    directMessages: INITIAL_DIRECT_MESSAGES,
    clubFriends: INITIAL_CLUB_FRIENDS,
    peerChallenges: INITIAL_PEER_CHALLENGES,
    gymBroMessages: INITIAL_GYM_BRO_MESSAGES,
    sharedWorkouts: INITIAL_SHARED_WORKOUTS,
    clubAnnouncements: INITIAL_CLUB_ANNOUNCEMENTS,
    memberSuggestions: INITIAL_MEMBER_SUGGESTIONS,
    walkInMembers: [],
    localAuthorizedStaff: [],
    clubOperationsConfig: DEFAULT_CLUB_OPERATIONS_CONFIG,
    staffEmployees: INITIAL_STAFF_EMPLOYEES,
    staffTimeLogs: INITIAL_STAFF_TIME_LOGS,
    accountingTransactions: [],
    dailyCashClosures: [],
    memberInvoices: [],
    accountingEmailRecipients: [OFFICIAL_GYM_EMAIL, BOOTSTRAPPED_OWNER_EMAIL],
  };

  try {
    const rawV7 = window.localStorage.getItem(STORAGE_KEY);
    const raw =
      rawV7 ??
      window.localStorage.getItem(PREVIOUS_STORAGE_KEY_V6) ??
      window.localStorage.getItem(PREVIOUS_STORAGE_KEY_V5) ??
      window.localStorage.getItem(PREVIOUS_STORAGE_KEY_V4) ??
      window.localStorage.getItem(PREVIOUS_STORAGE_KEY_V3);
    if (!raw) return defaults;
    const isFreshMigrationToV7 = !rawV7;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const rawProfile = parsed.profile ?? ({} as Partial<MemberProfile>);
    const mergedProfile: MemberProfile = {
      ...defaults.profile,
      ...rawProfile,
      alias:
        typeof rawProfile.alias === 'string' && rawProfile.alias.trim()
          ? rawProfile.alias.trim()
          : getDisplayAlias(undefined, rawProfile.name || defaults.profile.name),
      billingDay:
        typeof rawProfile.billingDay === 'number' && rawProfile.billingDay >= 1
          ? rawProfile.billingDay
          : defaults.profile.billingDay,
      monthlyGoalSessions: rawProfile.monthlyGoalSessions ?? defaults.profile.monthlyGoalSessions,
      monthlyCompletedSessions:
        rawProfile.monthlyCompletedSessions ?? defaults.profile.monthlyCompletedSessions,
      annualGoalSessions: rawProfile.annualGoalSessions ?? defaults.profile.annualGoalSessions,
      annualCompletedSessions:
        rawProfile.annualCompletedSessions ?? defaults.profile.annualCompletedSessions,
      activityPacks:
        Array.isArray(rawProfile.activityPacks) && rawProfile.activityPacks.length > 0
          ? rawProfile.activityPacks
          : defaults.profile.activityPacks,
      loyaltyPoints:
        typeof rawProfile.loyaltyPoints === 'number'
          ? rawProfile.loyaltyPoints
          : defaults.profile.loyaltyPoints,
      pointsHistory: Array.isArray(rawProfile.pointsHistory)
        ? rawProfile.pointsHistory
        : defaults.profile.pointsHistory,
      redeemedVouchers: Array.isArray(rawProfile.redeemedVouchers)
        ? rawProfile.redeemedVouchers
        : defaults.profile.redeemedVouchers,
      isRegistered: autostart ? true : Boolean(rawProfile.isRegistered),
    };
    const existingRoutines = parsed.coachRoutines ?? defaults.coachRoutines;
    const joelSeedRoutine = INITIAL_COACH_ROUTINES.find((r) => r.coachId === 'coach-joel');
    const mergedRoutines =
      joelSeedRoutine && !existingRoutines.some((r) => r.coachId === 'coach-joel')
        ? [existingRoutines[0], joelSeedRoutine, ...existingRoutines.slice(1)].filter(Boolean)
        : existingRoutines;

    return {
      ...defaults,
      ...parsed,
      activeCoachId: urlCoachId ?? parsed.activeCoachId ?? defaults.activeCoachId,
      coachRoutines: mergedRoutines,
      profile: mergedProfile,
      classes:
        Array.isArray(parsed.classes) &&
        parsed.classes.length >= 150 &&
        parsed.classes.some((c) => c.instructor.includes('Sensei Pepe'))
          ? parsed.classes.map((c) => ({ ...c, bookedCount: 0 }))
          : defaults.classes,
      classCancellations: Array.isArray(parsed.classCancellations)
        ? parsed.classCancellations
        : [],
      clubFriends:
        Array.isArray(parsed.clubFriends) &&
        parsed.clubFriends.every((f) => typeof f.alias === 'string' && typeof f.qrCode === 'string')
          ? parsed.clubFriends
          : defaults.clubFriends,
      peerChallenges:
        Array.isArray(parsed.peerChallenges) &&
        parsed.peerChallenges.every((c) => typeof c.exerciseName === 'string')
          ? parsed.peerChallenges
          : defaults.peerChallenges,
      gymBroMessages: Array.isArray(parsed.gymBroMessages)
        ? parsed.gymBroMessages
        : defaults.gymBroMessages,
      sharedWorkouts: parsed.sharedWorkouts ?? defaults.sharedWorkouts,
      clubAnnouncements:
        Array.isArray(parsed.clubAnnouncements) && parsed.clubAnnouncements.length > 0
          ? parsed.clubAnnouncements
          : defaults.clubAnnouncements,
      memberSuggestions: Array.isArray(parsed.memberSuggestions)
        ? parsed.memberSuggestions
        : defaults.memberSuggestions,
      walkInMembers: Array.isArray(parsed.walkInMembers) ? parsed.walkInMembers : [],
      localAuthorizedStaff: Array.isArray(parsed.localAuthorizedStaff)
        ? parsed.localAuthorizedStaff
        : [],
      clubOperationsConfig:
        parsed.clubOperationsConfig && typeof parsed.clubOperationsConfig.onDutyCoachId === 'string'
          ? { ...defaults.clubOperationsConfig, ...parsed.clubOperationsConfig }
          : defaults.clubOperationsConfig,
      staffEmployees:
        Array.isArray(parsed.staffEmployees) && parsed.staffEmployees.length > 0
          ? parsed.staffEmployees.map((emp) =>
              emp.id === 'emp-tiago'
                ? {
                    id: 'emp-pepe',
                    name: 'Sensei Pepe',
                    role: 'Instructor SIN EGO Jiu-Jitsu',
                    avatarUrl: PEPE_SENSEI_AVATAR,
                    defaultShiftLabel: '09:00 - 13:00 / 16:00 - 22:00',
                  }
                : emp
            )
          : defaults.staffEmployees,
      staffTimeLogs:
        Array.isArray(parsed.staffTimeLogs) && parsed.staffTimeLogs.length > 0
          ? parsed.staffTimeLogs
          : defaults.staffTimeLogs,
      accountingTransactions: Array.isArray(parsed.accountingTransactions)
        ? parsed.accountingTransactions.filter((tx) => !String(tx.id || '').startsWith('seed_tx_'))
        : [],
      clubMembers: isFreshMigrationToV7
        ? defaults.clubMembers
        : Array.isArray(parsed.clubMembers)
          ? parsed.clubMembers
          : defaults.clubMembers,
      directMessages: isFreshMigrationToV7
        ? []
        : Array.isArray(parsed.directMessages)
          ? parsed.directMessages
          : [],
      dailyCashClosures: Array.isArray(parsed.dailyCashClosures)
        ? parsed.dailyCashClosures
        : defaults.dailyCashClosures,
      memberInvoices: Array.isArray(parsed.memberInvoices)
        ? parsed.memberInvoices
        : defaults.memberInvoices,
      accountingEmailRecipients:
        Array.isArray(parsed.accountingEmailRecipients) && parsed.accountingEmailRecipients.length > 0
          ? parsed.accountingEmailRecipients
          : defaults.accountingEmailRecipients,
    };
  } catch {
    return defaults;
  }
}

const NAV_ITEMS: { id: MainTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Inicio', icon: Flame },
  { id: 'entreno', label: 'Entreno', icon: BicepsFlexed },
  { id: 'clases', label: 'Clases', icon: Swords },
  { id: 'mapa', label: 'Mapa', icon: Dumbbell },
  { id: 'club', label: 'Club', icon: Trophy },
];

export default function App() {
  const mobilePhotoParams = useMemo(
    () =>
      parseMobilePhotoCaptureParams(
        typeof window === 'undefined' ? '' : window.location.search
      ),
    []
  );
  const [standaloneAppId] = useState<StandaloneAppId>(() =>
    typeof window === 'undefined' ? 'socio' : resolveStandaloneAppId(window.location.search)
  );
  const appConfig = useMemo(() => getStandaloneAppConfig(standaloneAppId), [standaloneAppId]);
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [workspaceMode, setWorkspaceMode] = useState<AppWorkspaceMode>(() =>
    mobilePhotoParams.isPhotoMode ? 'foto' : appConfig.workspaceMode
  );
  const [activeTab, setActiveTab] = useState<MainTab>('inicio');
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPrivacyPolicyModalOpen, setIsPrivacyPolicyModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [presentationKitTab, setPresentationKitTab] = useState<PresentationKitTab | null>(null);
  const [appTutorialModal, setAppTutorialModal] = useState<{
    appKey: 'socio' | 'coach' | 'direccion' | 'gestion' | 'lector-qr';
    tab: TutorialModalTab;
  } | null>(null);

  // Firebase Auth & Real-Time Cloud Pilot State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isLiveAdmin, setIsLiveAdmin] = useState(false);
  const [isRefreshingMembers, setIsRefreshingMembers] = useState(false);
  const [liveMembers, setLiveMembers] = useState<LiveGymMember[]>([]);
  const [liveAccessLogs, setLiveAccessLogs] = useState<LiveAccessLog[]>([]);
  const [liveClassBookings, setLiveClassBookings] = useState<LiveClassBookingDoc[]>([]);
  const [liveWorkoutLogs, setLiveWorkoutLogs] = useState<LiveWorkoutLogDoc[]>([]);
  const [liveMemberSelfReadyId, setLiveMemberSelfReadyId] = useState<string | null>(null);
  const [liveRoutines, setLiveRoutines] = useState<LiveCoachRoutineDoc[]>([]);
  const [liveMessages, setLiveMessages] = useState<LiveDirectMessageDoc[]>([]);
  const [liveAuthorizedStaff, setLiveAuthorizedStaff] = useState<AuthorizedStaffRecord[]>([]);
  const [liveAnnouncements, setLiveAnnouncements] = useState<ClubAnnouncement[]>([]);
  const [liveSuggestions, setLiveSuggestions] = useState<MemberSuggestion[]>([]);
  const [liveOperationsConfig, setLiveOperationsConfig] = useState<ClubOperationsConfig | null>(
    null
  );
  const [liveStaffTimeLogs, setLiveStaffTimeLogs] = useState<StaffTimeLog[]>([]);
  const [liveAccountingTransactions, setLiveAccountingTransactions] = useState<
    AccountingTransaction[]
  >([]);
  const [liveMemberOwnPayments, setLiveMemberOwnPayments] = useState<AccountingTransaction[]>([]);
  const [liveDailyCashClosures, setLiveDailyCashClosures] = useState<DailyCashClosure[]>([]);
  const [liveMemberInvoices, setLiveMemberInvoices] = useState<MemberInvoice[]>([]);
  const [liveGymLockers, setLiveGymLockers] = useState<GymLocker[]>([]);
  const [livePrivacyRequests, setLivePrivacyRequests] = useState<PrivacyArcoRequest[]>([]);
  const [localPrivacyRequests, setLocalPrivacyRequests] = useState<PrivacyArcoRequest[]>([]);
  const [liveGuestPasses, setLiveGuestPasses] = useState<GuestPass[]>([]);
  const [liveGymBroChallenges, setLiveGymBroChallenges] = useState<PeerWorkoutChallenge[]>([]);
  const [liveGymBroMessages, setLiveGymBroMessages] = useState<LiveGymBroMessageDoc[]>([]);
  const [localGymLockers, setLocalGymLockers] = useState<GymLocker[]>(() => {
    try {
      const raw = localStorage.getItem('fd_local_lockers_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as GymLocker[]) : [];
    } catch {
      return [];
    }
  });
  const [receptionEmailLink, setReceptionEmailLink] = useState<MemberEmailLink | null>(null);
  const [checkingReceptionLink, setCheckingReceptionLink] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNeedsBrowserHelp, setAuthNeedsBrowserHelp] = useState(false);
  const [authNotice, setAuthNotice] = useState<{
    tone: 'success' | 'warning' | 'info';
    message: string;
  } | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(getNotificationPermissionState);
  const [incomingAlert, setIncomingAlert] = useState<{
    id: string;
    title: string;
    body: string;
    actionLabel: string;
    target:
      | 'socio-chat'
      | 'socio-rutinas'
      | 'coach-chat'
      | 'admin-nuevo-socio'
      | 'socio-club'
      | 'socio-perfil';
    coachId?: string;
  } | null>(null);
  const [requestedWorkoutSubtab, setRequestedWorkoutSubtab] = useState<
    'activo' | 'coach' | 'mensajes' | 'catalogo' | null
  >(null);
  const [requestedRingDateIso, setRequestedRingDateIso] = useState<string | null>(null);
  const [isPrivateJoseDossierOpen, setIsPrivateJoseDossierOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('privado') === 'dossier-jose';
  });
  const workspaceModeRef = useRef<AppWorkspaceMode>(workspaceMode);
  const seenLiveMsgIdsRef = useRef<Set<string>>(new Set());
  const messagesHydratedRef = useRef<boolean>(false);
  const seenLiveRoutineIdsRef = useRef<Set<string>>(new Set());
  const routinesHydratedRef = useRef<boolean>(false);
  const seenLiveMemberIdsRef = useRef<Set<string>>(new Set());
  const membersHydratedRef = useRef<boolean>(false);
  const autoCreatedSelfUidRef = useRef<string | null>(null);
  const reconciledPilotIdsRef = useRef<Set<string>>(new Set());
  const syncingWalkInIdsRef = useRef<Set<string>>(new Set());
  const syncingTxIdsRef = useRef<Set<string>>(new Set());
  const syncingClosureIdsRef = useRef<Set<string>>(new Set());
  const lastFocusSyncMsRef = useRef<number>(0);
  const profileRef = useRef<MemberProfile>(state.profile);
  const [localDemoFeeOverrides, setLocalDemoFeeOverrides] = useState<Record<string, FeeStatus>>({});
  const [localDemoSettingsOverrides, setLocalDemoSettingsOverrides] = useState<
    Record<
      string,
      {
        tier?: MembershipTier;
        monthlyFee?: number;
        billingDay?: number;
        paidUntilDateIso?: string;
        loyaltyPoints?: number;
        activityPacks?: ActivityPack[];
      }
    >
  >({});

  useEffect(() => {
    profileRef.current = state.profile;
  }, [state.profile]);

  useEffect(() => {
    workspaceModeRef.current = workspaceMode;
  }, [workspaceMode]);

  useEffect(() => {
    applyStandaloneAppHeadMetadata(appConfig);
  }, [appConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }, [state]);

  // Sync walk-in members, routines & messages instantly across tabs on the same PC (e.g., Dirección tab <-> Coach Javi tab)
  useEffect(() => {
    const handleStorageSync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const incoming = JSON.parse(event.newValue) as Partial<PersistedState>;
        setState((prev) => ({
          ...prev,
          walkInMembers: Array.isArray(incoming.walkInMembers)
            ? incoming.walkInMembers
            : prev.walkInMembers,
          localAuthorizedStaff: Array.isArray(incoming.localAuthorizedStaff)
            ? incoming.localAuthorizedStaff
            : prev.localAuthorizedStaff,
          coachRoutines: Array.isArray(incoming.coachRoutines)
            ? incoming.coachRoutines
            : prev.coachRoutines,
          directMessages: Array.isArray(incoming.directMessages)
            ? incoming.directMessages
            : prev.directMessages,
          clubOperationsConfig: incoming.clubOperationsConfig
            ? { ...prev.clubOperationsConfig, ...incoming.clubOperationsConfig }
            : prev.clubOperationsConfig,
          staffEmployees: Array.isArray(incoming.staffEmployees)
            ? incoming.staffEmployees
            : prev.staffEmployees,
          staffTimeLogs: Array.isArray(incoming.staffTimeLogs)
            ? incoming.staffTimeLogs
            : prev.staffTimeLogs,
          clubAnnouncements: Array.isArray(incoming.clubAnnouncements)
            ? incoming.clubAnnouncements
            : prev.clubAnnouncements,
          memberSuggestions: Array.isArray(incoming.memberSuggestions)
            ? incoming.memberSuggestions
            : prev.memberSuggestions,
          accountingTransactions: Array.isArray(incoming.accountingTransactions)
            ? incoming.accountingTransactions
            : prev.accountingTransactions,
          dailyCashClosures: Array.isArray(incoming.dailyCashClosures)
            ? incoming.dailyCashClosures
            : prev.dailyCashClosures,
          accountingEmailRecipients: Array.isArray(incoming.accountingEmailRecipients)
            ? incoming.accountingEmailRecipients
            : prev.accountingEmailRecipients,
        }));
      } catch {
        // Ignore malformed external storage payloads
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Listen to Firebase Auth state (no getRedirectResult call so no hidden firebaseapp.com iframe is loaded)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setIsLiveAdmin(false);
        setLiveMembers([]);
        setLiveAccessLogs([]);
        setLiveClassBookings([]);
        setLiveWorkoutLogs([]);
        setLiveMemberSelfReadyId(null);
        setLiveRoutines([]);
        setLiveMessages([]);
        setLiveAuthorizedStaff([]);
        setLiveAccountingTransactions([]);
        setLiveMemberOwnPayments([]);
        setLiveMemberInvoices([]);
        setLiveDailyCashClosures([]);
        setLiveGymLockers([]);
        setReceptionEmailLink(null);
        setCheckingReceptionLink(false);
        autoCreatedSelfUidRef.current = null;
        return;
      }
      setAuthError(null);
      if (user.emailVerified && isOwnerEmail(user.email)) {
        setIsLiveAdmin(true);
      }
      void checkIsLiveAdmin(user).then((adminFlag) => {
        setIsLiveAdmin(adminFlag);
      });
    });
    return unsub;
  }, []);

  // Attach real-time Firestore listeners ONLY when authenticated
  useEffect(() => {
    if (!authUser) return;

    const unsubs: Array<() => void> = [];

    // 1. Sync current member's live fee status & memberCode (and check Gmail Reception pre-registration first)
    const isStaleForeignLocalProfile = (
      profile: MemberProfile,
      user: User,
      admin: boolean
    ): boolean => {
      if (admin) return false;
      if (profile.memberId && profile.memberId !== 'current-user' && profile.memberId !== user.uid) {
        return true;
      }
      const pEmail = (profile.email || '').trim().toLowerCase();
      const uEmail = (user.email || '').trim().toLowerCase();
      if (profile.isRegistered && pEmail && uEmail && pEmail !== uEmail) {
        return true;
      }
      return false;
    };

    let emailLinkEffectActive = true;
    let latestSelfDoc: LiveGymMember | null = null;
    let hadLiveSelfDoc = false;
    let lastSyncedLinkSignature = '';

    const applySyncedMemberToProfile = (synced: LiveGymMember) => {
      setAuthError(null);
      setLiveMemberSelfReadyId(synced.id);
      setReceptionEmailLink(null);
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          isRegistered: true,
          memberId: synced.id,
          name: synced.name || prev.profile.name,
          alias: synced.alias || prev.profile.alias,
          email: authUser.email || synced.email || prev.profile.email,
          phone: synced.phone || prev.profile.phone,
          avatarUrl: synced.avatarUrl || prev.profile.avatarUrl,
          founderNumber: synced.memberCode,
          memberNumber: synced.memberNumber ?? prev.profile.memberNumber,
          feeStatus: synced.feeStatus,
          tier: synced.tier,
          goal: synced.goal || prev.profile.goal,
          monthlyFee: synced.monthlyFee,
          billingDay: synced.billingDay ?? prev.profile.billingDay,
          paidUntilDateIso: synced.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
          lockerNumber: synced.lockerNumber ?? prev.profile.lockerNumber,
          qrBlocked: Boolean(synced.qrBlocked),
          qrBlockedReason: synced.qrBlockedReason,
          qrBlockedAtIso: synced.qrBlockedAtIso,
          qrBlockedBy: synced.qrBlockedBy,
          loyaltyPoints:
            typeof synced.loyaltyPoints === 'number'
              ? synced.loyaltyPoints
              : prev.profile.loyaltyPoints,
          activityPacks:
            Array.isArray(synced.activityPacks) && synced.activityPacks.length > 0
              ? synced.activityPacks
              : prev.profile.activityPacks,
          registeredByReception:
            synced.registeredByReception ?? prev.profile.registeredByReception,
          receptionSourceId: synced.receptionSourceId ?? prev.profile.receptionSourceId,
          linkedEmailKey: synced.linkedEmailKey ?? prev.profile.linkedEmailKey,
          privacyConsents: synced.privacyConsents ?? prev.profile.privacyConsents,
        },
      }));
    };

    unsubs.push(() => {
      emailLinkEffectActive = false;
    });

    // Real-time Reception Gmail link listener:
    // - For regular members: auto-claims / syncs /members/{uid}, turns QR green/red, and fetches tickets.
    // - For admins (e.g. Jose testing App Socio with his own Gmail): mirrors live qrBlocked status immediately!
    if (authUser.email) {
      unsubs.push(
        subscribeOwnMemberEmailLink(authUser.email, (link) => {
          if (!emailLinkEffectActive || !link) return;
          if (isLiveAdmin) {
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                qrBlocked: Boolean(link.qrBlocked),
                qrBlockedReason: link.qrBlocked ? link.qrBlockedReason : undefined,
                qrBlockedAtIso: link.qrBlocked ? link.qrBlockedAtIso : undefined,
                qrBlockedBy: link.qrBlocked ? link.qrBlockedBy : undefined,
              },
            }));
            return;
          }
          const sig = `${link.memberId}|${link.claimedByUid ?? ''}|${link.memberCode}|${link.feeStatus}|${link.paidUntilDateIso ?? ''}|${link.tier}|${link.monthlyFee}|${link.qrBlocked ? '1' : '0'}|${link.lockerNumber ?? ''}`;
          if (sig === lastSyncedLinkSignature) return;

          const currentDoc = latestSelfDoc;
          const needsSync =
            !currentDoc ||
            currentDoc.registeredByReception !== true ||
            currentDoc.linkedEmailKey !== link.emailKey ||
            currentDoc.memberCode !== link.memberCode ||
            currentDoc.feeStatus !== link.feeStatus ||
            (Boolean(link.paidUntilDateIso) &&
              currentDoc.paidUntilDateIso !== link.paidUntilDateIso) ||
            Boolean(link.qrBlocked) !== Boolean(currentDoc.qrBlocked) ||
            link.claimedByUid !== authUser.uid ||
            (link.memberId.startsWith('pilot_') &&
              currentDoc.receptionSourceId !== link.memberId);

          if (!needsSync) {
            lastSyncedLinkSignature = sig;
            return;
          }

          lastSyncedLinkSignature = sig;
          const syncPromise = currentDoc
            ? syncExistingMemberDocFromReceptionLink(authUser, link)
            : claimReceptionMemberWithGoogle(authUser, link);

          void syncPromise
            .then((synced) => {
              if (!emailLinkEffectActive) return;
              latestSelfDoc = synced;
              hadLiveSelfDoc = true;
              applySyncedMemberToProfile(synced);
              void fetchMemberOwnPaymentsFromServer(authUser.uid, {
                receptionSourceId: synced.receptionSourceId,
                memberCode: synced.memberCode,
              })
                .then((txs) => {
                  if (emailLinkEffectActive && txs.length > 0) {
                    setLiveMemberOwnPayments(txs);
                  }
                })
                .catch(() => {});
            })
            .catch(() => {
              lastSyncedLinkSignature = '';
            });
        })
      );
    }

    unsubs.push(
      subscribeLiveMemberSelf(authUser.uid, (selfDoc) => {
        if (!selfDoc) {
          latestSelfDoc = null;
          // If the member previously had a live doc during this session (e.g. Dirección just deleted
          // and is re-creating them with the same Gmail), do NOT auto-recreate a blank self-doc —
          // let subscribeOwnMemberEmailLink claim the new Reception profile cleanly!
          if (hadLiveSelfDoc) {
            if (authUser.email) {
              void lookupReceptionMemberByGoogleEmail(authUser.email)
                .then((foundLink) => {
                  if (!emailLinkEffectActive || !foundLink) return;
                  return claimReceptionMemberWithGoogle(authUser, foundLink).then((claimed) => {
                    if (!emailLinkEffectActive) return;
                    latestSelfDoc = claimed;
                    hadLiveSelfDoc = true;
                    applySyncedMemberToProfile(claimed);
                  });
                })
                .catch(() => {});
            }
            return;
          }

          if (autoCreatedSelfUidRef.current === authUser.uid) return;
          const currentProfile = profileRef.current;
          const staleForeignProfile = isStaleForeignLocalProfile(
            currentProfile,
            authUser,
            isLiveAdmin
          );
          autoCreatedSelfUidRef.current = authUser.uid;
          const resolvedName = resolveGoogleSyncMemberName({
            profileName: staleForeignProfile ? '' : currentProfile.name,
            isRegistered: staleForeignProfile ? false : currentProfile.isRegistered,
            googleDisplayName: authUser.displayName,
            googleEmail: authUser.email,
          });
          void upsertSignedInMemberProfile(authUser, {
            name: resolvedName,
            email: authUser.email || (staleForeignProfile ? '' : currentProfile.email) || '',
            phone: staleForeignProfile ? '' : currentProfile.phone || '',
            goal: staleForeignProfile
              ? 'Hipertrofia y Fuerza'
              : currentProfile.goal || 'Hipertrofia y Fuerza',
            tier: staleForeignProfile ? 'Normal' : currentProfile.tier || 'Normal',
            avatarUrl:
              (staleForeignProfile ? undefined : currentProfile.avatarUrl) ||
              authUser.photoURL ||
              undefined,
            passiveSync: true,
          })
            .then((created) => {
              if (!emailLinkEffectActive) return;
              latestSelfDoc = created;
              hadLiveSelfDoc = true;
              applySyncedMemberToProfile(created);
              void fetchMemberOwnPaymentsFromServer(authUser.uid, {
                receptionSourceId: created.receptionSourceId,
                memberCode: created.memberCode,
              })
                .then((txs) => {
                  if (emailLinkEffectActive && txs.length > 0) {
                    setLiveMemberOwnPayments(txs);
                  }
                })
                .catch(() => {});
            })
            .catch((err) => {
              autoCreatedSelfUidRef.current = null;
              if (emailLinkEffectActive && !latestSelfDoc) {
                setAuthError(
                  err instanceof Error
                    ? err.message
                    : 'No se pudo registrar tu ficha de socio en la nube.'
                );
              }
            });
          return;
        }
        latestSelfDoc = selfDoc;
        hadLiveSelfDoc = true;
        setAuthError(null);
        setLiveMemberSelfReadyId(selfDoc.id);
        setReceptionEmailLink(null);
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            isRegistered: true,
            memberId: selfDoc.id,
            name: selfDoc.name || prev.profile.name,
            alias: selfDoc.alias || prev.profile.alias,
            email: authUser.email || prev.profile.email,
            avatarUrl: selfDoc.avatarUrl || prev.profile.avatarUrl,
            tier: selfDoc.tier,
            goal: selfDoc.goal || prev.profile.goal,
            feeStatus: selfDoc.feeStatus,
            monthlyFee: selfDoc.monthlyFee,
            billingDay: selfDoc.billingDay ?? prev.profile.billingDay,
            paidUntilDateIso: selfDoc.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
            qrBlocked: Boolean(selfDoc.qrBlocked),
            qrBlockedReason: selfDoc.qrBlockedReason,
            qrBlockedAtIso: selfDoc.qrBlockedAtIso,
            qrBlockedBy: selfDoc.qrBlockedBy,
            loyaltyPoints:
              typeof selfDoc.loyaltyPoints === 'number'
                ? selfDoc.loyaltyPoints
                : prev.profile.loyaltyPoints,
            memberNumber: selfDoc.memberNumber ?? prev.profile.memberNumber,
            lockerNumber: selfDoc.lockerNumber,
            activityPacks:
              Array.isArray(selfDoc.activityPacks) && selfDoc.activityPacks.length > 0
                ? selfDoc.activityPacks
                : prev.profile.activityPacks,
            founderNumber: selfDoc.memberCode,
            streakDays: Math.max(prev.profile.streakDays, selfDoc.streakDays),
            registeredByReception:
              selfDoc.registeredByReception ?? prev.profile.registeredByReception,
            receptionSourceId: selfDoc.receptionSourceId ?? prev.profile.receptionSourceId,
            linkedEmailKey: selfDoc.linkedEmailKey ?? prev.profile.linkedEmailKey,
            privacyConsents: selfDoc.privacyConsents ?? prev.profile.privacyConsents,
          },
        }));
        void fetchLiveMemberPrivateContact(authUser.uid)
          .then((contact) => {
            if (!contact) return;
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                email: contact.email || prev.profile.email,
                phone: contact.phone || prev.profile.phone,
              },
            }));
          })
          .catch(() => {
            // Optional private contact hydration
          });
      })
    );

    unsubs.push(
      subscribePrivacyArcoRequests({
        isAdmin: isLiveAdmin,
        memberUid: authUser.uid,
        onData: (reqs) => setLivePrivacyRequests(reqs),
      })
    );

    unsubs.push(
      subscribeLiveGuestPasses({
        isAdmin: isLiveAdmin,
        memberUid: authUser.uid,
        onData: (passes) => setLiveGuestPasses(passes),
      })
    );

    // 1c. Live gym lockers (1-50): full board for admin, own rented lockers for signed-in member
    unsubs.push(subscribeGymLockers(isLiveAdmin, authUser.uid, setLiveGymLockers));

    membersHydratedRef.current = false;
    seenLiveMemberIdsRef.current = new Set();

    unsubs.push(subscribeLiveAccessLogs(isLiveAdmin, authUser.uid, setLiveAccessLogs));
    unsubs.push(subscribeLiveClassBookings(isLiveAdmin, authUser.uid, setLiveClassBookings));
    unsubs.push(subscribeLiveWorkoutLogs(isLiveAdmin, authUser.uid, setLiveWorkoutLogs));
    unsubs.push(subscribeClubAnnouncements(isLiveAdmin, setLiveAnnouncements));
    unsubs.push(subscribeMemberSuggestions(isLiveAdmin, authUser.uid, setLiveSuggestions));
    unsubs.push(subscribeClubOperationsConfig(setLiveOperationsConfig));

    // 3. Admin-only real members directory & authorized gym/coach accounts
    if (isLiveAdmin) {
      let activeEffect = true;
      const triggerSupersededPilotReconciliation = (
        pairs: Array<{ pilotId: string; claimedUid: string }>
      ) => {
        for (const pair of pairs) {
          if (
            pair.pilotId &&
            pair.claimedUid &&
            pair.pilotId !== pair.claimedUid &&
            pair.pilotId.startsWith('pilot_') &&
            !reconciledPilotIdsRef.current.has(pair.pilotId)
          ) {
            reconciledPilotIdsRef.current.add(pair.pilotId);
            void reconcileClaimedReceptionMember(pair.pilotId, pair.claimedUid);
          }
        }
      };
      void fetchAllLiveMembersFromServer(triggerSupersededPilotReconciliation)
        .then((serverMembers) => {
          if (activeEffect) {
            if (!membersHydratedRef.current) {
              serverMembers.forEach((m) => seenLiveMemberIdsRef.current.add(m.id));
              membersHydratedRef.current = true;
            }
            setLiveMembers(serverMembers);
          }
        })
        .catch((err) => {
          if (activeEffect) {
            setAuthNotice({
              tone: 'warning',
              message: `Aviso al consultar socios en el servidor: ${
                err instanceof Error ? err.message : 'revisa tu conexión'
              }`,
            });
          }
        });
      unsubs.push(() => {
        activeEffect = false;
      });
      unsubs.push(
        subscribeAllLiveMembers(
          (members) => {
            setLiveMembers(members);
            // Automatically clean up superseded pilot_* placeholders once the member claimed via Google Gmail
            members.forEach((m) => {
              if (
                m.receptionSourceId &&
                m.receptionSourceId.startsWith('pilot_') &&
                m.receptionSourceId !== m.id &&
                !reconciledPilotIdsRef.current.has(m.receptionSourceId)
              ) {
                reconciledPilotIdsRef.current.add(m.receptionSourceId);
                void reconcileClaimedReceptionMember(m.receptionSourceId, m.id);
              }
            });
            if (!membersHydratedRef.current) {
              members.forEach((m) => seenLiveMemberIdsRef.current.add(m.id));
              membersHydratedRef.current = true;
              return;
            }
            const newlyRegistered = members.filter((m) =>
              shouldNotifyNewMember({
                viewerMode: workspaceModeRef.current,
                member: m,
                currentUid: authUser.uid,
                seenIds: seenLiveMemberIdsRef.current,
              })
            );
            members.forEach((m) => seenLiveMemberIdsRef.current.add(m.id));
            if (newlyRegistered.length > 0) {
              const newest = newlyRegistered[0];
              const payload = formatNewMemberNotification(newest);
              setIncomingAlert({
                id: newest.id,
                title: payload.title,
                body: payload.body,
                actionLabel: 'Ver socio',
                target: 'admin-nuevo-socio',
              });
              playNotificationChime();
              vibrateIncomingAlert();
              void showGymNotification({
                ...payload,
                icon: appConfig.icon192Href,
                requireInteraction: true,
              });
            }
          },
          (membersErr) => {
            setAuthNotice({
              tone: 'warning',
              message: `Aviso al cargar socios de la nube: ${membersErr}`,
            });
          },
          triggerSupersededPilotReconciliation
        )
      );
      unsubs.push(subscribeAuthorizedStaff(setLiveAuthorizedStaff));
      unsubs.push(subscribeStaffTimeLogs(setLiveStaffTimeLogs));
      unsubs.push(
        subscribeAccountingTransactions(setLiveAccountingTransactions, (accErr) => {
          setAuthNotice({
            tone: 'warning',
            message: `Aviso al sincronizar cobros de caja: ${accErr}`,
          });
        })
      );
      unsubs.push(
        subscribeDailyCashClosures(setLiveDailyCashClosures, (closureErr) => {
          setAuthNotice({
            tone: 'warning',
            message: `Aviso al sincronizar cierres de caja Z: ${closureErr}`,
          });
        })
      );

      // Immediate server-direct pull so opening PC B immediately gets the freshest cloud records
      void Promise.allSettled([
        fetchAllLiveMembersFromServer(triggerSupersededPilotReconciliation).then(setLiveMembers),
        fetchAccountingTransactionsFromServer().then(setLiveAccountingTransactions),
        fetchDailyCashClosuresFromServer().then(setLiveDailyCashClosures),
        fetchClubOperationsConfigFromServer().then((cfg) => {
          if (cfg) setLiveOperationsConfig(cfg);
        }),
      ]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authUser, isLiveAdmin]);

  // Dedicated real-time subscriptions for routines & direct messages so once the member's
  // Reception link (`receptionSourceId`) and `memberCode` hydrate from Firestore, any routine
  // or message sent by Javi/Joel/Miguel before or after claiming arrives automatically.
  useEffect(() => {
    if (!authUser) return;
    const msgSeenKey = `fd_seen_msgs_v1_${authUser.uid}`;
    const routineSeenKey = `fd_seen_routines_v1_${authUser.uid}`;
    const loadedMsgs = loadSeenNotificationIds(msgSeenKey);
    const loadedRoutines = loadSeenNotificationIds(routineSeenKey);

    messagesHydratedRef.current = loadedMsgs.hydrated;
    seenLiveMsgIdsRef.current = loadedMsgs.ids;
    routinesHydratedRef.current = loadedRoutines.hydrated;
    seenLiveRoutineIdsRef.current = loadedRoutines.ids;

    const canUseMemberMatchers = !isLiveAdmin && Boolean(liveMemberSelfReadyId);
    const activeReceptionSourceId = canUseMemberMatchers
      ? state.profile.receptionSourceId ?? null
      : null;
    const activeMemberCode = canUseMemberMatchers
      ? sanitizeMemberCode(state.profile.founderNumber)
      : null;

    const unsubRoutines = subscribeLiveRoutines(
      isLiveAdmin,
      authUser.uid,
      (routines) => {
        setLiveRoutines(routines);
        if (!routinesHydratedRef.current) {
          routines.forEach((r) => seenLiveRoutineIdsRef.current.add(r.id));
          routinesHydratedRef.current = true;
          saveSeenNotificationIds(routineSeenKey, seenLiveRoutineIdsRef.current);
          return;
        }
        const newlyArrived = routines.filter((r) => !seenLiveRoutineIdsRef.current.has(r.id));
        if (newlyArrived.length > 0) {
          newlyArrived.forEach((r) => seenLiveRoutineIdsRef.current.add(r.id));
          saveSeenNotificationIds(routineSeenKey, seenLiveRoutineIdsRef.current);
        }
        if (workspaceModeRef.current === 'socio' && newlyArrived.length > 0) {
          const latest = newlyArrived[0];
          const payload = formatIncomingRoutineNotification(latest);
          setIncomingAlert({
            id: latest.id,
            title: payload.title,
            body: payload.body,
            actionLabel: 'Ver rutina',
            target: 'socio-rutinas',
            coachId: latest.coachId,
          });
          setAppNotificationBadge(newlyArrived.length);
          playNotificationChime();
          vibrateIncomingAlert();
          void showGymNotification({
            ...payload,
            icon: appConfig.icon192Href,
          });
        }
      },
      canUseMemberMatchers
        ? {
            receptionSourceId: activeReceptionSourceId,
            memberCode: activeMemberCode,
          }
        : undefined
    );

    const unsubMessages = subscribeLiveMessages(
      isLiveAdmin,
      authUser.uid,
      (messages) => {
        setLiveMessages(messages);
        if (!messagesHydratedRef.current) {
          messages.forEach((m) => seenLiveMsgIdsRef.current.add(m.id));
          messagesHydratedRef.current = true;
          saveSeenNotificationIds(msgSeenKey, seenLiveMsgIdsRef.current);
          return;
        }
        const notifyCandidates = messages.filter((m) =>
          shouldNotifyIncomingMessage({
            viewerMode: workspaceModeRef.current,
            message: m,
            currentUid: authUser.uid,
            seenIds: seenLiveMsgIdsRef.current,
          })
        );
        let addedAny = false;
        messages.forEach((m) => {
          if (!seenLiveMsgIdsRef.current.has(m.id)) {
            seenLiveMsgIdsRef.current.add(m.id);
            addedAny = true;
          }
        });
        if (addedAny) {
          saveSeenNotificationIds(msgSeenKey, seenLiveMsgIdsRef.current);
        }
        if (notifyCandidates.length > 0) {
          const latest = notifyCandidates[notifyCandidates.length - 1];
          const payload = formatIncomingMessageNotification(latest);
          setIncomingAlert({
            id: latest.id,
            title: payload.title,
            body: payload.body,
            actionLabel: 'Abrir chat',
            target: workspaceModeRef.current === 'socio' ? 'socio-chat' : 'coach-chat',
            coachId: latest.coachId,
          });
          setAppNotificationBadge(notifyCandidates.length);
          playNotificationChime();
          vibrateIncomingAlert();
          void showGymNotification({
            ...payload,
            icon: appConfig.icon192Href,
            requireInteraction: workspaceModeRef.current !== 'socio',
          });
        }
      },
      (msgErr) => {
        setAuthNotice({
          tone: 'warning',
          message: `Aviso de sincronización de mensajes: ${msgErr}`,
        });
      },
      activeReceptionSourceId
    );

    const memberTicketMatchers = canUseMemberMatchers
      ? {
          receptionSourceId: activeReceptionSourceId,
          memberCode: activeMemberCode,
        }
      : undefined;

    const unsubOwnPayments = subscribeMemberOwnPayments(
      authUser.uid,
      setLiveMemberOwnPayments,
      memberTicketMatchers
    );

    const unsubInvoices = subscribeLiveMemberInvoices(
      isLiveAdmin,
      authUser.uid,
      setLiveMemberInvoices,
      memberTicketMatchers
    );

    return () => {
      unsubRoutines();
      unsubMessages();
      unsubOwnPayments();
      unsubInvoices();
    };
  }, [
    authUser,
    isLiveAdmin,
    liveMemberSelfReadyId,
    state.profile.receptionSourceId,
    state.profile.founderNumber,
  ]);

  // Real-time Gym Bro peer challenges & chat synced across phones via Firestore
  useEffect(() => {
    if (!authUser) {
      setLiveGymBroChallenges([]);
      setLiveGymBroMessages([]);
      return;
    }

    const myCode =
      liveMemberSelfReadyId && state.profile.founderNumber
        ? sanitizeMemberCode(state.profile.founderNumber).toUpperCase()
        : undefined;

    const ensureGymBroInFriends = (peerCodeRaw: string | undefined, peerAlias: string, peerName?: string) => {
      if (!peerCodeRaw) return;
      const cleanPeerCode = sanitizeMemberCode(peerCodeRaw).toUpperCase();
      if (!cleanPeerCode || (myCode && cleanPeerCode === myCode)) return;
      const cleanAlias = (peerAlias || peerName || cleanPeerCode).replace(/^@/, '').trim() || cleanPeerCode;

      setState((prev) => {
        const existsIdx = prev.clubFriends.findIndex(
          (f) => sanitizeMemberCode(f.memberTag).toUpperCase() === cleanPeerCode
        );
        if (existsIdx >= 0) {
          if (prev.clubFriends[existsIdx].status === 'amigo') return prev;
          return {
            ...prev,
            clubFriends: prev.clubFriends.map((f, i) =>
              i === existsIdx ? { ...f, status: 'amigo' as const } : f
            ),
          };
        }
        const added: ClubFriendProfile = {
          id: `bro-code-${cleanPeerCode}`,
          name: (peerName || cleanAlias).trim() || cleanAlias,
          alias: cleanAlias,
          memberTag: cleanPeerCode,
          qrCode: `FD-BRO:${cleanPeerCode}:${cleanAlias}`,
          specialty: 'Gym Bro conectado en la nube',
          streakDays: 1,
          status: 'amigo',
        };
        return {
          ...prev,
          clubFriends: [added, ...prev.clubFriends],
        };
      });
    };

    const unsubChallenges = subscribeLiveGymBroChallenges({
      memberUid: authUser.uid,
      memberCode: myCode,
      onData: (challenges) => {
        setLiveGymBroChallenges(challenges);
        challenges.forEach((c) => {
          if (c.direction === 'recibido' && c.challengerCode) {
            ensureGymBroInFriends(
              c.challengerCode,
              c.challengerAlias || c.challengerName,
              c.challengerName
            );
          } else if (c.direction === 'enviado' && c.opponentCode) {
            ensureGymBroInFriends(
              c.opponentCode,
              c.opponentAlias || c.opponentName,
              c.opponentName
            );
          }
        });
      },
    });

    const unsubMessages = subscribeLiveGymBroMessages({
      memberUid: authUser.uid,
      memberCode: myCode,
      onData: (messages) => {
        setLiveGymBroMessages(messages);
        messages.forEach((m) => {
          const isSelf =
            m.senderUid === authUser.uid ||
            (Boolean(myCode) && sanitizeMemberCode(m.senderCode).toUpperCase() === myCode);
          if (!isSelf && m.senderCode) {
            ensureGymBroInFriends(m.senderCode, m.senderAlias);
          }
        });
      },
    });

    return () => {
      unsubChallenges();
      unsubMessages();
    };
  }, [authUser, liveMemberSelfReadyId, state.profile.founderNumber]);

  // Refresh from Firestore server when returning to the app/tab (fixes idle WebChannel lag across PCs & closed-app mobile chat wakeups)
  useEffect(() => {
    if (!authUser) return;
    const effectiveAdmin = Boolean(
      isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email))
    );

    const runVisibilityRefresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSyncMsRef.current < 10_000) return;
      lastFocusSyncMsRef.current = now;

      void fetchLiveMessagesFromServer(
        effectiveAdmin,
        authUser.uid,
        effectiveAdmin ? null : profileRef.current.receptionSourceId
      )
        .then((freshMsgs) => {
          setLiveMessages(freshMsgs);
        })
        .catch(() => {});

      if (notificationPermission === 'granted') {
        void registerDeviceForBackgroundPush({ user: authUser, isLiveAdmin: effectiveAdmin });
      }

      if (effectiveAdmin) {
        void Promise.allSettled([
          fetchAllLiveMembersFromServer().then(setLiveMembers),
          fetchAccountingTransactionsFromServer().then(setLiveAccountingTransactions),
          fetchDailyCashClosuresFromServer().then(setLiveDailyCashClosures),
          fetchClubOperationsConfigFromServer().then((cfg) => {
            if (cfg) setLiveOperationsConfig(cfg);
          }),
        ]);
      } else {
        void fetchLiveMemberSelfFromServer(authUser.uid)
          .then((freshSelf) => {
            if (!freshSelf) return;
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                feeStatus: freshSelf.feeStatus,
                paidUntilDateIso: freshSelf.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
                tier: freshSelf.tier,
                monthlyFee: freshSelf.monthlyFee,
                qrBlocked: Boolean(freshSelf.qrBlocked),
                qrBlockedReason: freshSelf.qrBlockedReason,
                qrBlockedAtIso: freshSelf.qrBlockedAtIso,
                qrBlockedBy: freshSelf.qrBlockedBy,
              },
            }));
          })
          .catch(() => {});
        void fetchMemberOwnPaymentsFromServer(authUser.uid, {
          receptionSourceId: profileRef.current.receptionSourceId,
          memberCode: profileRef.current.founderNumber,
        })
          .then((freshPayments) => {
            if (freshPayments.length > 0) {
              setLiveMemberOwnPayments(freshPayments);
            }
          })
          .catch(() => {});
      }
    };

    window.addEventListener('focus', runVisibilityRefresh);
    document.addEventListener('visibilitychange', runVisibilityRefresh);
    return () => {
      window.removeEventListener('focus', runVisibilityRefresh);
      document.removeEventListener('visibilitychange', runVisibilityRefresh);
    };
  }, [authUser, isLiveAdmin, notificationPermission]);

  const handleRefreshMemberPayments = useCallback(() => {
    if (!authUser) return;
    const effectiveAdmin = Boolean(
      isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email))
    );
    if (effectiveAdmin) {
      void fetchAccountingTransactionsFromServer()
        .then(setLiveAccountingTransactions)
        .catch(() => {});
      return;
    }
    void fetchMemberOwnPaymentsFromServer(authUser.uid, {
      receptionSourceId: profileRef.current.receptionSourceId,
      memberCode: profileRef.current.founderNumber,
    })
      .then((freshPayments) => {
        setLiveMemberOwnPayments(freshPayments);
      })
      .catch(() => {});
  }, [authUser, isLiveAdmin]);

  // Whenever a signed-in member opens their QR Pass or Profile modal, verify live qrBlocked, fee status,
  // and latest payment tickets directly from Firestore server (bypasses any stale mobile cache).
  useEffect(() => {
    if ((!isAccessModalOpen && !isProfileModalOpen) || !authUser) return;
    void fetchLiveMemberSelfFromServer(authUser.uid)
      .then((freshSelf) => {
        if (!freshSelf) return;
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            founderNumber: freshSelf.memberCode || prev.profile.founderNumber,
            memberNumber: freshSelf.memberNumber ?? prev.profile.memberNumber,
            receptionSourceId: freshSelf.receptionSourceId ?? prev.profile.receptionSourceId,
            feeStatus: freshSelf.feeStatus,
            paidUntilDateIso: freshSelf.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
            tier: freshSelf.tier,
            monthlyFee: freshSelf.monthlyFee,
            qrBlocked: Boolean(freshSelf.qrBlocked),
            qrBlockedReason: freshSelf.qrBlockedReason,
            qrBlockedAtIso: freshSelf.qrBlockedAtIso,
            qrBlockedBy: freshSelf.qrBlockedBy,
          },
        }));
        void fetchMemberOwnPaymentsFromServer(authUser.uid, {
          receptionSourceId: freshSelf.receptionSourceId ?? profileRef.current.receptionSourceId,
          memberCode: freshSelf.memberCode || profileRef.current.founderNumber,
        })
          .then((freshPayments) => {
            if (freshPayments.length > 0) {
              setLiveMemberOwnPayments(freshPayments);
            }
          })
          .catch(() => {});
      })
      .catch(() => {});
  }, [isAccessModalOpen, isProfileModalOpen, authUser]);

  // Auto-upload any locally created walk-in members (local_pilot_*) WITH THEIR PHOTO & SETTINGS to Firestore once an authorized gym/coach account connects
  useEffect(() => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (!authUser || !effectiveAdmin) return;
    const pendingWalkIns = state.walkInMembers.filter(
      (m) => isPendingLocalWalkIn(m) && !syncingWalkInIdsRef.current.has(m.id)
    );
    if (pendingWalkIns.length === 0) return;

    pendingWalkIns.forEach((m) => syncingWalkInIdsRef.current.add(m.id));
    let cancelled = false;

    void (async () => {
      const syncedIds: string[] = [];
      for (const localMember of pendingWalkIns) {
        try {
          const uploaded = await createWalkInPilotMember({
            name: localMember.name,
            alias: localMember.alias,
            avatarUrl: localMember.avatarUrl,
            phone: localMember.phone || '600 000 000',
            email: localMember.email || '',
            tier: localMember.tier,
            monthlyFee: localMember.monthlyFee,
            billingDay: localMember.billingDay,
            feeStatus: localMember.feeStatus,
            assignedCoach: localMember.assignedCoach || 'Javi Busta',
            activityPacks: localMember.activityPacks,
            memberNumber: localMember.memberNumber,
          });
          if (!cancelled) {
            setLiveMembers((prev) => [uploaded, ...prev.filter((m) => m.id !== uploaded.id)]);
          }
          syncedIds.push(localMember.id);
        } catch (err) {
          syncingWalkInIdsRef.current.delete(localMember.id);
          if (!cancelled) {
            setAuthNotice({
              tone: 'warning',
              message: `No se pudo subir automáticamente a «${localMember.name}»: ${
                err instanceof Error ? err.message : 'revisa tu conexión'
              }`,
            });
          }
        }
      }
      if (!cancelled && syncedIds.length > 0) {
        const syncedSet = new Set(syncedIds);
        setState((prev) => ({
          ...prev,
          walkInMembers: prev.walkInMembers.filter((m) => !syncedSet.has(m.id)),
        }));
        setAuthNotice({
          tone: 'success',
          message:
            syncedIds.length === 1
              ? 'Se ha sincronizado 1 socio local (con su foto) en la nube. Ya aparece en todos los ordenadores.'
              : `Se han sincronizado ${syncedIds.length} socios locales en la nube. Ya aparecen en todos los ordenadores.`,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser, isLiveAdmin, state.walkInMembers]);

  // Auto-upload any locally recorded accounting transactions & Z closures once an authorized admin connects
  useEffect(() => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (!authUser || !effectiveAdmin) return;

    const liveTxIds = new Set(liveAccountingTransactions.map((t) => t.id));
    const pendingTxs = state.accountingTransactions.filter(
      (t) =>
        !t.id.startsWith('seed_tx_') &&
        !liveTxIds.has(t.id) &&
        !syncingTxIdsRef.current.has(t.id)
    );

    if (pendingTxs.length > 0) {
      pendingTxs.forEach((t) => syncingTxIdsRef.current.add(t.id));
      void (async () => {
        for (const tx of pendingTxs) {
          try {
            await recordLiveAccountingTransaction({
              tx,
              recordedByUid: authUser.uid,
            });
            if (tx.status === 'anulada') {
              await voidLiveAccountingTransaction(tx.id, tx.notes || 'Anulada');
            }
          } catch (err) {
            syncingTxIdsRef.current.delete(tx.id);
            console.warn('[FitnessDreams] Aviso subiendo cobro local pendiente:', err);
          }
        }
      })();
    }

    const liveClosureIds = new Set(liveDailyCashClosures.map((c) => c.id));
    const pendingClosures = state.dailyCashClosures.filter(
      (c) => !liveClosureIds.has(c.id) && !syncingClosureIdsRef.current.has(c.id)
    );
    if (pendingClosures.length > 0) {
      pendingClosures.forEach((c) => syncingClosureIdsRef.current.add(c.id));
      void (async () => {
        for (const closure of pendingClosures) {
          try {
            await saveLiveDailyCashClosure({
              closure,
              closedByUid: authUser.uid,
            });
          } catch (err) {
            syncingClosureIdsRef.current.delete(closure.id);
            console.warn('[FitnessDreams] Aviso subiendo cierre Z local pendiente:', err);
          }
        }
      })();
    }
  }, [
    authUser,
    isLiveAdmin,
    liveAccountingTransactions,
    liveDailyCashClosures,
    state.accountingTransactions,
    state.dailyCashClosures,
  ]);

  // Real club members list (ONLY the 6 real club members + walk-ins added in Reception, zero filler demo profiles)
  const localDemoMembers = useMemo<LiveGymMember[]>(() => {
    const seeded: LiveGymMember[] = state.clubMembers.map((m, idx) => {
      const ov = localDemoSettingsOverrides[m.id];
      return {
        id: m.id,
        uid: m.id,
        memberNumber: m.memberNumber ?? idx + 1,
        memberCode: sanitizeMemberCode(m.memberTag),
        name: m.name,
        alias: m.alias || getDisplayAlias(undefined, m.name),
        avatarUrl: m.avatarUrl,
        phone: m.phone,
        email: m.email,
        tier: ov?.tier ?? m.plan,
        goal: m.preferredActivity,
        feeStatus: localDemoFeeOverrides[m.id] ?? m.feeStatus ?? 'pendiente',
        monthlyFee: ov?.monthlyFee ?? m.monthlyFee,
        billingDay: ov?.billingDay ?? m.billingDay ?? 1,
        paidUntilDateIso: ov?.paidUntilDateIso ?? m.paidUntilDateIso,
        loyaltyPoints: ov?.loyaltyPoints ?? 0,
        activityPacks: ov?.activityPacks ?? [],
        streakDays: m.streakDays,
        totalCheckIns: Math.max(0, m.streakDays),
        lastCheckInLabel: m.lastVisitLabel,
        daysSinceLastVisit: m.daysSinceLastVisit,
        outreachStatus: m.outreachStatus,
        assignedCoach: m.assignedCoach,
        isRealMember: true,
      };
    });

    return [...state.walkInMembers, ...seeded];
  }, [
    localDemoFeeOverrides,
    localDemoSettingsOverrides,
    state.clubMembers,
    state.walkInMembers,
  ]);

  const effectiveOperationsConfig = useMemo<ClubOperationsConfig>(
    () => liveOperationsConfig ?? state.clubOperationsConfig,
    [liveOperationsConfig, state.clubOperationsConfig]
  );

  const mergedStaffTimeLogs = useMemo<StaffTimeLog[]>(() => {
    if (liveStaffTimeLogs.length === 0) return state.staffTimeLogs;
    const liveIds = new Set(liveStaffTimeLogs.map((l) => l.id));
    return [...liveStaffTimeLogs, ...state.staffTimeLogs.filter((l) => !liveIds.has(l.id))];
  }, [liveStaffTimeLogs, state.staffTimeLogs]);

  const mergedClubAnnouncements = useMemo<ClubAnnouncement[]>(() => {
    if (liveAnnouncements.length === 0) return state.clubAnnouncements;
    const liveIds = new Set(liveAnnouncements.map((a) => a.id));
    return [...liveAnnouncements, ...state.clubAnnouncements.filter((a) => !liveIds.has(a.id))];
  }, [liveAnnouncements, state.clubAnnouncements]);

  const mergedMemberSuggestions = useMemo<MemberSuggestion[]>(() => {
    if (liveSuggestions.length === 0) return state.memberSuggestions;
    const liveIds = new Set(liveSuggestions.map((s) => s.id));
    return [...liveSuggestions, ...state.memberSuggestions.filter((s) => !liveIds.has(s.id))];
  }, [liveSuggestions, state.memberSuggestions]);

  const mergedAccountingTransactions = useMemo<AccountingTransaction[]>(() => {
    if (liveAccountingTransactions.length === 0) return state.accountingTransactions;
    const liveIds = new Set(liveAccountingTransactions.map((tx) => tx.id));
    const localOnly = state.accountingTransactions.filter((tx) => !liveIds.has(tx.id));
    return [...liveAccountingTransactions, ...localOnly].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
  }, [liveAccountingTransactions, state.accountingTransactions]);

  const mergedDailyCashClosures = useMemo<DailyCashClosure[]>(() => {
    if (liveDailyCashClosures.length === 0) return state.dailyCashClosures;
    const liveIds = new Set(liveDailyCashClosures.map((c) => c.id));
    const localOnly = state.dailyCashClosures.filter((c) => !liveIds.has(c.id));
    return [...liveDailyCashClosures, ...localOnly].sort((a, b) =>
      b.closedAtIso.localeCompare(a.closedAtIso)
    );
  }, [liveDailyCashClosures, state.dailyCashClosures]);

  const mergedMemberInvoices = useMemo<MemberInvoice[]>(() => {
    if (liveMemberInvoices.length === 0) return state.memberInvoices;
    const liveIds = new Set(liveMemberInvoices.map((inv) => inv.id));
    const localOnly = state.memberInvoices.filter((inv) => !liveIds.has(inv.id));
    return [...liveMemberInvoices, ...localOnly].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [liveMemberInvoices, state.memberInvoices]);

  const memberOwnInvoices = useMemo<MemberInvoice[]>(
    () =>
      filterInvoicesForMember(mergedMemberInvoices, {
        memberId: state.profile.memberId,
        uid: authUser?.uid,
        receptionSourceId: state.profile.receptionSourceId,
        memberCode: state.profile.founderNumber,
        memberName: state.profile.name,
      }),
    [
      authUser?.uid,
      mergedMemberInvoices,
      state.profile.founderNumber,
      state.profile.memberId,
      state.profile.name,
      state.profile.receptionSourceId,
    ]
  );

  const memberPaymentHistory = useMemo<AccountingTransaction[]>(() => {
    const matchedFromAll = filterTransactionsForMember(mergedAccountingTransactions, {
      memberId: state.profile.memberId,
      uid: authUser?.uid,
      receptionSourceId: state.profile.receptionSourceId,
      memberCode: state.profile.founderNumber,
      memberName: state.profile.name,
    });
    if (liveMemberOwnPayments.length === 0) return matchedFromAll;
    const seen = new Set(liveMemberOwnPayments.map((tx) => tx.id));
    return [
      ...liveMemberOwnPayments,
      ...matchedFromAll.filter((tx) => !seen.has(tx.id)),
    ].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [
    authUser?.uid,
    liveMemberOwnPayments,
    mergedAccountingTransactions,
    state.profile.founderNumber,
    state.profile.memberId,
    state.profile.name,
    state.profile.receptionSourceId,
  ]);

  // Single source of truth: QR status & paid-until date always stay synchronized with real payments
  const reconciledLiveMembers = useMemo<LiveGymMember[]>(
    () =>
      liveMembers.map((m) => {
        const reconciled = reconcileMemberPaymentQrState(m, mergedAccountingTransactions);
        if (
          reconciled.feeStatus === m.feeStatus &&
          reconciled.paidUntilDateIso === m.paidUntilDateIso
        ) {
          return m;
        }
        return {
          ...m,
          feeStatus: reconciled.feeStatus,
          paidUntilDateIso: reconciled.paidUntilDateIso,
        };
      }),
    [liveMembers, mergedAccountingTransactions]
  );

  const reconciledLocalDemoMembers = useMemo<LiveGymMember[]>(
    () =>
      localDemoMembers.map((m) => {
        const reconciled = reconcileMemberPaymentQrState(m, mergedAccountingTransactions);
        if (
          reconciled.feeStatus === m.feeStatus &&
          reconciled.paidUntilDateIso === m.paidUntilDateIso
        ) {
          return m;
        }
        return {
          ...m,
          feeStatus: reconciled.feeStatus,
          paidUntilDateIso: reconciled.paidUntilDateIso,
        };
      }),
    [localDemoMembers, mergedAccountingTransactions]
  );

  const reconciledMemberProfile = useMemo<MemberProfile>(() => {
    const reconciled = reconcileMemberPaymentQrState(
      {
        id: state.profile.memberId || authUser?.uid,
        uid: authUser?.uid,
        receptionSourceId: state.profile.receptionSourceId,
        memberCode: state.profile.founderNumber,
        name: state.profile.name,
        billingDay: state.profile.billingDay,
        feeStatus: state.profile.feeStatus,
        paidUntilDateIso: state.profile.paidUntilDateIso,
        activityPacks: state.profile.activityPacks,
      },
      memberPaymentHistory
    );

    // Cross-check liveMembers so if ANY sibling/reception doc for this member's UID, memberCode,
    // or Gmail is blocked in Dirección (including when an owner/admin tests App Socio with their own Gmail),
    // the App de Socio immediately switches to SOLID RED (qrBlocked: true).
    const profileEmail = (authUser?.email || state.profile.email || '').trim().toLowerCase();
    const profileEmailKey =
      state.profile.linkedEmailKey ||
      (profileEmail && isValidStaffEmail(profileEmail) ? normalizeMemberEmailKey(profileEmail) : '');
    const profileCode = state.profile.founderNumber
      ? sanitizeMemberCode(state.profile.founderNumber)
      : '';
    const matchedBlockedLiveDoc =
      !state.profile.qrBlocked && liveMembers.length > 0
        ? liveMembers.find((m) => {
            if (!m.qrBlocked) return false;
            if (authUser?.uid && (m.id === authUser.uid || m.uid === authUser.uid)) return true;
            if (state.profile.memberId && m.id === state.profile.memberId) return true;
            if (state.profile.receptionSourceId && m.id === state.profile.receptionSourceId) return true;
            if (profileCode && m.memberCode && sanitizeMemberCode(m.memberCode) === profileCode) return true;
            const mEmail = (m.email || '').trim().toLowerCase();
            const mEmailKey =
              m.linkedEmailKey ||
              (mEmail && isValidStaffEmail(mEmail) ? normalizeMemberEmailKey(mEmail) : '');
            if (profileEmailKey && mEmailKey && mEmailKey === profileEmailKey) return true;
            if (profileEmail && mEmail && mEmail === profileEmail) return true;
            return false;
          })
        : undefined;

    const effectiveQrBlocked = Boolean(state.profile.qrBlocked || matchedBlockedLiveDoc?.qrBlocked);
    const effectiveQrBlockedReason =
      state.profile.qrBlockedReason ?? matchedBlockedLiveDoc?.qrBlockedReason;
    const effectiveQrBlockedAtIso =
      state.profile.qrBlockedAtIso ?? matchedBlockedLiveDoc?.qrBlockedAtIso;
    const effectiveQrBlockedBy =
      state.profile.qrBlockedBy ?? matchedBlockedLiveDoc?.qrBlockedBy;

    if (
      reconciled.feeStatus === state.profile.feeStatus &&
      reconciled.paidUntilDateIso === state.profile.paidUntilDateIso &&
      effectiveQrBlocked === Boolean(state.profile.qrBlocked)
    ) {
      return state.profile;
    }
    return {
      ...state.profile,
      feeStatus: reconciled.feeStatus,
      paidUntilDateIso: reconciled.paidUntilDateIso,
      qrBlocked: effectiveQrBlocked,
      qrBlockedReason: effectiveQrBlockedReason,
      qrBlockedAtIso: effectiveQrBlockedAtIso,
      qrBlockedBy: effectiveQrBlockedBy,
    };
  }, [authUser?.email, authUser?.uid, liveMembers, memberPaymentHistory, state.profile]);

  // Proactive 3-day membership expiration warning for ALL memberships on App Socio (once per day)
  const expiryAlertShownKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (workspaceMode !== 'socio') return;
    const alert = getMembershipExpirationAlert(
      reconciledMemberProfile.feeStatus,
      reconciledMemberProfile.paidUntilDateIso
    );
    if (alert.kind !== 'expiring-soon' || !alert.paidUntilDateIso) return;
    const todayKey = `${formatLocalDateIso()}|${alert.paidUntilDateIso}`;
    if (expiryAlertShownKeyRef.current === todayKey) return;
    expiryAlertShownKeyRef.current = todayKey;
    setIncomingAlert({
      id: `expiry-warn-${todayKey}`,
      title: `${alert.title} (${reconciledMemberProfile.tier})`,
      body: alert.message,
      actionLabel: 'Ver Mi Perfil',
      target: 'socio-perfil',
    });
    void showGymNotification({
      title: `${alert.title} · FitnessDreams`,
      body: alert.message,
      tag: `fd-expiry-${alert.paidUntilDateIso}`,
    });
  }, [
    workspaceMode,
    reconciledMemberProfile.feeStatus,
    reconciledMemberProfile.paidUntilDateIso,
    reconciledMemberProfile.tier,
  ]);

  // Guarded one-shot cloud self-healing: when Dirección is connected, repair any member doc whose
  // stored feeStatus / paidUntilDateIso disagrees with their real payments (e.g. advance payments
  // or payments originally recorded under a pilot_* ID before the member claimed on their phone)
  const paymentQrRepairSentRef = useRef<Set<string>>(new Set());
  const migratedPilotTxKeysRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (!effectiveAdmin || liveMembers.length === 0 || mergedAccountingTransactions.length === 0) {
      return;
    }

    // 1. Migrate any orphaned pilot_* or unlinked TPV transactions to the member's real claimed Google UID
    const realUidMembers = liveMembers.filter(
      (m) => !isTemporaryPilotMemberId(m.id) && m.id !== 'current-user'
    );
    for (const member of realUidMembers) {
      if (
        member.receptionSourceId &&
        member.receptionSourceId !== member.id &&
        mergedAccountingTransactions.some((tx) => tx.memberId === member.receptionSourceId)
      ) {
        const migKey = `${member.receptionSourceId}->${member.id}`;
        if (!migratedPilotTxKeysRef.current.has(migKey)) {
          migratedPilotTxKeysRef.current.add(migKey);
          void migratePilotAccountingTransactionsToClaimedUid(
            member.receptionSourceId,
            member.id,
            { claimedMemberCode: member.memberCode }
          );
        }
      }
    }

    // 1b. Also heal orphaned active transactions recorded on a pilot_* ID or without memberId
    // when they uniquely match a real Google UID member by memberCode or accent-insensitive full name
    for (const tx of mergedAccountingTransactions) {
      if (tx.status !== 'cobrada') continue;
      const txMid = tx.memberId?.trim() || '';
      if (txMid && !isTemporaryPilotMemberId(txMid)) continue;

      let matchedReal: LiveGymMember | null = null;
      const txCode = normalizeComparableMemberCode(tx.memberCode);
      if (txCode && txCode.length >= 4) {
        const byCode = realUidMembers.filter(
          (m) => normalizeComparableMemberCode(m.memberCode) === txCode
        );
        if (byCode.length === 1) matchedReal = byCode[0];
      }
      if (!matchedReal) {
        const txName = normalizeIdentityText(tx.memberName);
        if (isMultiWordFullName(txName)) {
          const byName = realUidMembers.filter((m) => normalizeIdentityText(m.name) === txName);
          if (byName.length === 1) matchedReal = byName[0];
        }
      }
      if (matchedReal) {
        const txMigKey = `tx:${tx.id}->${matchedReal.id}`;
        if (!migratedPilotTxKeysRef.current.has(txMigKey)) {
          migratedPilotTxKeysRef.current.add(txMigKey);
          void reassignLiveAccountingTransactionToMember({
            txId: tx.id,
            targetMemberId: matchedReal.id,
            targetMemberCode: matchedReal.memberCode,
            previousPilotMemberId: txMid.startsWith('pilot_') ? txMid : undefined,
          }).catch(() => {});
        }
      }
    }

    // 2. Sync feeStatus & paidUntilDateIso whenever real payments disagree with stored member doc
    const candidates = liveMembers
      .map((m) => ({
        member: m,
        reconciled: reconcileMemberPaymentQrState(m, mergedAccountingTransactions),
      }))
      .filter(({ member, reconciled }) => {
        if (!reconciled.syncedFromPayments) return false;
        // Always self-heal when an active payment grants green QR or extends paidUntilDateIso,
        // or when an existing stored paidUntilDateIso has reached its automatic expiration date.
        return (
          reconciled.hasActivePaymentRecord ||
          (reconciled.feeStatus === 'pendiente' &&
            member.feeStatus === 'al-dia' &&
            (Boolean(member.paidUntilDateIso) || member.monthlyFee === 0))
        );
      });

    if (candidates.length === 0) return;

    for (const { member, reconciled } of candidates) {
      const repairKey = `${member.id}|${reconciled.feeStatus}|${reconciled.paidUntilDateIso ?? ''}`;
      if (paymentQrRepairSentRef.current.has(repairKey)) continue;
      paymentQrRepairSentRef.current.add(repairKey);
      void updateLiveMemberReceptionSettings(member.id, {
        feeStatus: reconciled.feeStatus,
        ...(reconciled.paidUntilDateIso
          ? { paidUntilDateIso: reconciled.paidUntilDateIso }
          : {}),
      }).catch((err) => {
        console.warn('[FitnessDreams] Aviso sincronizando QR con pagos en la nube:', err);
      });
    }
  }, [authUser, isLiveAdmin, liveMembers, mergedAccountingTransactions]);

  // Unified list of authorized gym & coach Google accounts (Official Gym + Bootstrapped Owner + Firestore cloud + local fallback)
  const mergedAuthorizedStaff = useMemo<AuthorizedStaffRecord[]>(() => {
    const map = new Map<string, AuthorizedStaffRecord>();
    const gymMainId = emailToStaffDocId(OFFICIAL_GYM_EMAIL);
    const ownerId = emailToStaffDocId(BOOTSTRAPPED_OWNER_EMAIL);
    map.set(gymMainId, {
      staffId: gymMainId,
      email: OFFICIAL_GYM_EMAIL,
      label: 'Correo oficial Gimnasio FitnessDreams (acceso permanente)',
      role: 'gym-main',
      addedByUid: 'bootstrap',
      isBootstrappedOwner: true,
      isCloudSynced: true,
    });
    map.set(ownerId, {
      staffId: ownerId,
      email: BOOTSTRAPPED_OWNER_EMAIL,
      label: 'Propietario fundador (acceso permanente)',
      role: 'owner',
      addedByUid: 'bootstrap',
      isBootstrappedOwner: true,
      isCloudSynced: true,
    });
    for (const item of state.localAuthorizedStaff) {
      if (!map.has(item.staffId)) {
        map.set(item.staffId, item);
      }
    }
    for (const item of liveAuthorizedStaff) {
      map.set(item.staffId, {
        ...item,
        isBootstrappedOwner: item.staffId === ownerId || item.staffId === gymMainId,
        isCloudSynced: true,
      });
    }
    return Array.from(map.values());
  }, [liveAuthorizedStaff, state.localAuthorizedStaff]);

  const primaryGymEmail = useMemo(
    () => resolvePrimaryGymEmail(mergedAuthorizedStaff, OFFICIAL_GYM_EMAIL),
    [mergedAuthorizedStaff]
  );

  // Merge live Firestore routines with local seed items (preserving full exercises, pyramids, cardio & exclusive recipient)
  const mergedCoachRoutines = useMemo<CoachRoutine[]>(() => {
    if (liveRoutines.length === 0) return state.coachRoutines;
    const mappedLive: CoachRoutine[] = liveRoutines.map((lr) => {
      const matchedCoach = COACH_TEAM.find((c) => c.id === lr.coachId) ?? COACH_TEAM[0];
      const hydratedExercises =
        lr.exercises && lr.exercises.length > 0
          ? lr.exercises
          : lr.machineCodes.map((code) => {
              const machine = getMachineByCode(code);
              const isCardio = machine?.trackingMode === 'cardio';
              return {
                machineCode: code,
                exerciseName: machine?.name ?? code,
                muscleGroup: machine?.muscleGroup,
                equipmentType: machine?.category,
                targetSets: isCardio ? 1 : 4,
                targetReps: isCardio ? '15 min' : '10-12',
                repScheme: 'fijas' as const,
                suggestedWeightKg: isCardio
                  ? 8
                  : machine?.category === 'Mancuernas y Barra'
                    ? 18
                    : 55,
                restSeconds: isCardio ? 60 : 90,
              };
            });

      return {
        id: lr.id,
        title: lr.title,
        frequency: lr.frequency,
        dayLabel: `${lr.dayLabel} · En vivo`,
        coachId: lr.coachId,
        coachName: lr.coachName,
        coachRole: lr.coachRole,
        coachAvatar: matchedCoach.avatarUrl,
        targetMemberId: lr.targetMemberId,
        targetMemberName: lr.targetMemberName,
        targetMemberCode: lr.targetMemberCode,
        goal: lr.goal,
        sentAt: lr.createdAtLabel,
        isNew: true,
        coachMessage: lr.coachMessage,
        exercises: hydratedExercises,
        cardioBlock: lr.cardioBlock,
      };
    });
    const liveIds = new Set(mappedLive.map((r) => r.id));
    return [...mappedLive, ...state.coachRoutines.filter((r) => !liveIds.has(r.id))];
  }, [liveRoutines, state.coachRoutines]);

  // Routines exclusively visible to the active member (only general 'all' + routines addressed specifically to this member)
  const memberVisibleCoachRoutines = useMemo(
    () =>
      filterRoutinesForMember(mergedCoachRoutines, {
        uid: authUser?.uid ?? null,
        memberId: state.profile.memberId || 'current-user',
        receptionSourceId: state.profile.receptionSourceId ?? null,
        memberCode: sanitizeMemberCode(state.profile.founderNumber),
        memberName: state.profile.name,
      }),
    [
      authUser?.uid,
      mergedCoachRoutines,
      state.profile.founderNumber,
      state.profile.memberId,
      state.profile.name,
      state.profile.receptionSourceId,
    ]
  );

  const mergedDirectMessages = useMemo<DirectMessage[]>(() => {
    if (liveMessages.length === 0) return state.directMessages;
    const mappedLive: DirectMessage[] = liveMessages.map((lm) => ({
      id: lm.id,
      coachId: lm.coachId,
      memberId:
        authUser &&
        (lm.memberId === authUser.uid ||
          (state.profile.receptionSourceId && lm.memberId === state.profile.receptionSourceId))
          ? 'current-user'
          : lm.memberId,
      senderRole: lm.senderRole === 'coach' ? 'coach' : 'member',
      senderName: lm.senderName,
      kind: lm.kind,
      text: lm.text,
      audioUrl: lm.audioDataUrl,
      audioDurationSec: lm.audioDurationSec,
      audioLabel: lm.kind === 'audio' ? lm.text : undefined,
      timestampLabel: lm.timestampLabel,
    }));
    const liveIds = new Set(mappedLive.map((m) => m.id));
    return [...state.directMessages.filter((m) => !liveIds.has(m.id)), ...mappedLive];
  }, [authUser, liveMessages, state.directMessages, state.profile.receptionSourceId]);

  // Silently keep closed-app iOS/Android/Desktop Push subscription synced once user & /members/{uid} are ready
  useEffect(() => {
    if (!authUser || notificationPermission !== 'granted') return;
    void registerDeviceForBackgroundPush({ user: authUser, isLiveAdmin });
  }, [authUser, isLiveAdmin, notificationPermission, liveMemberSelfReadyId]);

  const handleRequestNotificationPermission = async () => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);

    if (isIosBrowserNotInstalled(ua, isStandalone)) {
      setAuthNotice({
        tone: 'info',
        message:
          'En iPhone, para recibir notificaciones con la app cerrada: pulsa el botón Compartir (□↑) abajo en Safari → "Añadir a pantalla de inicio", abre la app desde el nuevo icono y pulsa "Activar avisos".',
      });
      return;
    }

    const nextPerm = await requestGymNotificationPermission();
    setNotificationPermission(nextPerm);
    if (nextPerm === 'granted') {
      playNotificationChime();
      vibrateIncomingAlert();
      let pushNote = '';
      if (authUser) {
        const pushRes = await registerDeviceForBackgroundPush({
          user: authUser,
          isLiveAdmin,
        });
        if (pushRes.status === 'subscribed') {
          pushNote = ' Notificaciones en segundo plano (con la app cerrada) ACTIVAS en este dispositivo.';
        } else if (pushRes.status === 'ios_install_required') {
          pushNote =
            ' En iPhone, añade la app a tu Pantalla de inicio para recibir avisos también con la app cerrada.';
        } else if (pushRes.status === 'server_not_configured') {
          pushNote =
            ' Aviso local activo (Web Push en segundo plano requiere desplegar las claves VAPID en el servidor).';
        }
      }
      await showGymNotification({
        title: 'Notificaciones activadas · FitnessDreams',
        body:
          workspaceMode === 'socio'
            ? 'Te avisaremos al instante cuando tu Coach te envíe mensajes, audios o rutinas.'
            : 'Te avisaremos al instante cuando un socio se registre o envíe un mensaje.',
        tag: 'fd-permission-granted',
        icon: appConfig.icon192Href,
        requireInteraction: workspaceMode !== 'socio',
      });
      setAuthNotice({
        tone: 'success',
        message: `Notificaciones activadas.${pushNote || ' A partir de ahora recibirás avisos al instante.'}`,
      });
    } else if (nextPerm === 'denied') {
      setAuthNotice({
        tone: 'warning',
        message:
          'Has bloqueado las notificaciones en el navegador. Puedes activarlas desde el icono de candado junto a la dirección web o en los ajustes del móvil.',
      });
    }
  };

  const handleTestNotification = async () => {
    playNotificationChime();
    vibrateIncomingAlert();
    let pushSummaryNote = '';
    if (authUser) {
      const reg = await registerDeviceForBackgroundPush({ user: authUser, isLiveAdmin });
      if (reg.status === 'subscribed') {
        const dispatchRes = await dispatchBackgroundPush({
          user: authUser,
          targetType: workspaceMode === 'socio' ? 'member' : 'staff',
          targetMemberId: workspaceMode === 'socio' ? authUser.uid : undefined,
          title: 'Prueba Push en segundo plano · FitnessDreams',
          body:
            workspaceMode === 'socio'
              ? '¡Confirmado! Recibirás mensajes y rutinas de tu Coach aunque la app esté cerrada.'
              : '¡Confirmado! Recibirás avisos de socios en este ordenador/móvil incluso con la pestaña en segundo plano.',
          url: workspaceMode === 'socio' ? '/' : window.location.pathname + window.location.search,
          icon: appConfig.icon192Href,
          tag: `fd-push-test-${Date.now()}`,
        });
        if (dispatchRes.ok && (dispatchRes.sent ?? 0) > 0) {
          pushSummaryNote = ` Web Push en segundo plano enviado a ${dispatchRes.sent} dispositivo(s).`;
        } else if (dispatchRes.configured === false) {
          pushSummaryNote = ' (Web Push en servidor pendiente de configurar VAPID).';
        }
      }
    }
    const sent = await showGymNotification({
      title: 'Prueba de aviso · FitnessDreams Benidorm',
      body:
        workspaceMode === 'socio'
          ? 'Así te avisaremos cuando Coach Javi o Joel te envíen un mensaje, audio o rutina.'
          : 'Así te avisaremos cuando un socio se registre o envíe un mensaje.',
      tag: `fd-test-${Date.now()}`,
      icon: appConfig.icon192Href,
      requireInteraction: workspaceMode !== 'socio',
    });
    setAuthNotice({
      tone: sent ? 'success' : 'warning',
      message: sent
        ? `Notificación de prueba enviada.${pushSummaryNote} Si no la ves en pantalla, revisa que el modo No Molestar no esté activado.`
        : 'Permite primero las notificaciones en tu navegador para ver avisos del sistema.',
    });
  };

  const finishGoogleSignedInUser = async (user: User) => {
    setAuthError(null);
    setAuthNeedsBrowserHelp(false);
    // Prevent subscribeLiveMemberSelf from racing before checkIsLiveAdmin & claimReception finish!
    autoCreatedSelfUidRef.current = user.uid;
    setAuthUser(user);
    const adminFlag = await checkIsLiveAdmin(user);
    setIsLiveAdmin(adminFlag);
    const currentProfile = profileRef.current;
    const staleForeignProfile =
      !adminFlag &&
      ((Boolean(currentProfile.memberId) &&
        currentProfile.memberId !== 'current-user' &&
        currentProfile.memberId !== user.uid) ||
        (currentProfile.isRegistered &&
          Boolean(currentProfile.email?.trim()) &&
          Boolean(user.email?.trim()) &&
          currentProfile.email.trim().toLowerCase() !== user.email!.trim().toLowerCase()));

    const effectiveIsRegistered = staleForeignProfile ? false : currentProfile.isRegistered;

    let synced: LiveGymMember | null = null;

    // 1. Always check Gmail pre-registration from Reception first and claim/sync straight into the app!
    if (!adminFlag && user.email) {
      setCheckingReceptionLink(true);
      const foundLink = await lookupReceptionMemberByGoogleEmail(user.email).catch(() => null);
      setCheckingReceptionLink(false);
      if (foundLink) {
        synced = await claimReceptionMemberWithGoogle(
          user,
          foundLink,
          user.photoURL || undefined
        );
      }
    }

    // 2. Otherwise create/hydrate the member's real Google UID doc directly and pass straight into the app!
    if (!synced) {
      const resolvedName = resolveGoogleSyncMemberName({
        profileName: staleForeignProfile ? '' : currentProfile.name,
        isRegistered: effectiveIsRegistered,
        googleDisplayName: user.displayName,
        googleEmail: user.email,
      });
      synced = await upsertSignedInMemberProfile(user, {
        name: resolvedName,
        email: user.email || (staleForeignProfile ? '' : currentProfile.email),
        phone: staleForeignProfile ? '' : currentProfile.phone,
        goal: staleForeignProfile
          ? 'Hipertrofia y Fuerza'
          : currentProfile.goal || 'Hipertrofia y Fuerza',
        tier: staleForeignProfile ? 'Normal' : currentProfile.tier || 'Normal',
        avatarUrl:
          (staleForeignProfile ? undefined : currentProfile.avatarUrl) ||
          user.photoURL ||
          undefined,
        passiveSync: true,
      });
    }

    setLiveMemberSelfReadyId(synced.id);
    setReceptionEmailLink(null);
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isRegistered: true,
        memberId: synced.id,
        name: synced.name,
        alias: synced.alias || prev.profile.alias,
        email: user.email || synced.email || prev.profile.email,
        phone: synced.phone || prev.profile.phone,
        avatarUrl: synced.avatarUrl || prev.profile.avatarUrl,
        founderNumber: synced.memberCode,
        memberNumber: synced.memberNumber ?? prev.profile.memberNumber,
        feeStatus: synced.feeStatus,
        paidUntilDateIso: synced.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
        lockerNumber: synced.lockerNumber ?? prev.profile.lockerNumber,
        qrBlocked: Boolean(synced.qrBlocked),
        qrBlockedReason: synced.qrBlockedReason,
        qrBlockedAtIso: synced.qrBlockedAtIso,
        qrBlockedBy: synced.qrBlockedBy,
        tier: synced.tier,
        goal: synced.goal || prev.profile.goal,
        monthlyFee: synced.monthlyFee,
        billingDay: synced.billingDay ?? prev.profile.billingDay,
        registeredByReception:
          synced.registeredByReception ?? prev.profile.registeredByReception,
        receptionSourceId: synced.receptionSourceId ?? prev.profile.receptionSourceId,
        linkedEmailKey: synced.linkedEmailKey ?? prev.profile.linkedEmailKey,
      },
    }));

    if (!adminFlag) {
      void fetchMemberOwnPaymentsFromServer(synced.id, {
        receptionSourceId: synced.receptionSourceId,
        memberCode: synced.memberCode,
      })
        .then((txs) => {
          if (txs.length > 0) setLiveMemberOwnPayments(txs);
        })
        .catch(() => {});
    }

    if (adminFlag) {
      setAuthNotice({
        tone: 'success',
        message: `Conectado con Google como ${user.email}. Acceso total de Dirección y Coaches ACTIVO en la nube (compartido entre ${OFFICIAL_GYM_EMAIL} y ${BOOTSTRAPPED_OWNER_EMAIL}).`,
      });
    }
  };

  const handleSignInGoogle = async (loginHintEmail?: string) => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    setAuthNeedsBrowserHelp(false);
    setAuthNotice(null);
    try {
      const user = await signInWithGoogleAccount(loginHintEmail);
      if (!user) {
        return;
      }
      try {
        await finishGoogleSignedInUser(user);
      } catch (syncErr) {
        console.warn('[FitnessDreams] Aviso sincronizando ficha al entrar con Google:', syncErr);
        // Never trap an already-authenticated Google user on the login screen:
        // enter the app immediately and let live listeners finish syncing in real time.
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            isRegistered: true,
            memberId: user.uid,
            name: user.displayName || prev.profile.name || 'Socio FitnessDreams',
            alias:
              (user.displayName || prev.profile.alias || 'Socio').trim().split(' ')[0] || 'Socio',
            email: user.email || prev.profile.email,
            avatarUrl: user.photoURL || prev.profile.avatarUrl,
          },
        }));
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const friendly = formatFriendlyGoogleAuthError(code);
      if (friendly.tone === 'info') {
        setAuthNotice({
          tone: 'info',
          message: friendly.message,
        });
        return;
      }
      setAuthNeedsBrowserHelp(friendly.needsExternalBrowserHelp);
      setAuthError(friendly.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOutGoogle = async () => {
    setAuthError(null);
    autoCreatedSelfUidRef.current = null;
    setLiveMemberSelfReadyId(null);
    setReceptionEmailLink(null);
    setLiveMemberOwnPayments([]);
    setLiveMemberInvoices([]);
    setLiveRoutines([]);
    setLiveMessages([]);
    if (workspaceModeRef.current === 'socio') {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          isRegistered: false,
          memberId: 'current-user',
          name: '',
          alias: '',
          email: '',
          phone: '',
          avatarUrl: BULL_AVATAR_URL,
          registeredByReception: undefined,
          receptionSourceId: undefined,
          linkedEmailKey: undefined,
          feeStatus: 'pendiente',
          monthlyFee: 0,
          paidUntilDateIso: undefined,
          qrBlocked: undefined,
          qrBlockedReason: undefined,
          qrBlockedAtIso: undefined,
          qrBlockedBy: undefined,
        },
      }));
    }
    await signOutGoogleAccount();
    setAuthNotice({
      tone: 'info',
      message: 'Sesión de Google cerrada. Ahora puedes entrar con otra cuenta.',
    });
  };

  const handleAddAuthorizedStaff = async (input: {
    email: string;
    label: string;
    role: AuthorizedStaffRole;
  }): Promise<{ savedToCloud: boolean; record: AuthorizedStaffRecord }> => {
    const cleanEmail = normalizeStaffEmail(input.email);
    if (!isValidStaffEmail(cleanEmail)) {
      throw new Error('Escribe un correo de Google válido (ej. fitnessdream@gmail.com).');
    }
    if (isLiveAdmin && authUser) {
      const record = await addAuthorizedStaffEmail({
        email: cleanEmail,
        label: input.label.trim() || 'Cuenta del Gimnasio',
        role: input.role,
        addedByUid: authUser.uid,
      });
      return { savedToCloud: true, record };
    }
    const staffId = emailToStaffDocId(cleanEmail);
    const localRecord: AuthorizedStaffRecord = {
      staffId,
      email: cleanEmail,
      label: input.label.trim() || 'Cuenta del Gimnasio',
      role: input.role,
      addedByUid: 'local',
      isCloudSynced: false,
    };
    setState((prev) => ({
      ...prev,
      localAuthorizedStaff: [
        localRecord,
        ...prev.localAuthorizedStaff.filter((item) => item.staffId !== staffId),
      ],
    }));
    return { savedToCloud: false, record: localRecord };
  };

  const handleRemoveAuthorizedStaff = async (staffId: string): Promise<void> => {
    const ownerId = emailToStaffDocId(BOOTSTRAPPED_OWNER_EMAIL);
    const gymMainId = emailToStaffDocId(OFFICIAL_GYM_EMAIL);
    if (staffId === ownerId || staffId === gymMainId) return;
    if (isLiveAdmin && authUser) {
      await removeAuthorizedStaffEmail(staffId);
    }
    setState((prev) => ({
      ...prev,
      localAuthorizedStaff: prev.localAuthorizedStaff.filter((item) => item.staffId !== staffId),
    }));
  };

  const handleSetMemberQrBlock = async (
    memberId: string,
    params: { blocked: boolean; reason?: string }
  ) => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const blockedByName =
      authUser?.displayName?.trim() || authUser?.email?.trim() || 'Dirección FitnessDreams';
    const nowIso = new Date().toISOString();
    const cleanReason = params.blocked ? (params.reason?.trim() || undefined) : undefined;

    const targetSnapshot =
      liveMembers.find((m) => m.id === memberId) ??
      localDemoMembers.find((m) => m.id === memberId);
    const targetEmail = (targetSnapshot?.email || '').trim().toLowerCase();
    const targetEmailKey =
      targetSnapshot?.linkedEmailKey ||
      (targetEmail && isValidStaffEmail(targetEmail) ? normalizeMemberEmailKey(targetEmail) : '');

    if (effectiveAdmin) {
      const result = await setLiveMemberQrBlock(memberId, {
        blocked: params.blocked,
        reason: cleanReason,
        blockedByName,
        memberCode: targetSnapshot?.memberCode,
        memberName: targetSnapshot?.name,
        linkedEmailKey: targetEmailKey || undefined,
        memberEmail: targetEmail || undefined,
      });
      const normTargetName = targetSnapshot?.name?.trim().toLowerCase() || '';
      setLiveMembers((prev) =>
        prev.map((m) =>
          m.id === memberId ||
          m.id === result.resolvedMemberId ||
          m.receptionSourceId === memberId ||
          (targetSnapshot?.memberCode && m.memberCode === targetSnapshot.memberCode) ||
          (targetEmailKey && m.linkedEmailKey === targetEmailKey) ||
          (targetEmail && (m.email || '').trim().toLowerCase() === targetEmail) ||
          (normTargetName.includes(' ') && m.name.trim().toLowerCase() === normTargetName)
            ? {
                ...m,
                qrBlocked: params.blocked,
                qrBlockedReason: cleanReason,
                qrBlockedAtIso: params.blocked ? nowIso : undefined,
                qrBlockedBy: params.blocked ? blockedByName : undefined,
              }
            : m
        )
      );
    }

    setState((prev) => {
      const prevEmail = (authUser?.email || prev.profile.email || '').trim().toLowerCase();
      const prevEmailKey =
        prev.profile.linkedEmailKey ||
        (prevEmail && isValidStaffEmail(prevEmail) ? normalizeMemberEmailKey(prevEmail) : '');
      const matchesOwnProfile =
        prev.profile.memberId === memberId ||
        prev.profile.receptionSourceId === memberId ||
        (Boolean(targetSnapshot?.memberCode) &&
          Boolean(prev.profile.founderNumber) &&
          sanitizeMemberCode(prev.profile.founderNumber) ===
            sanitizeMemberCode(targetSnapshot!.memberCode)) ||
        (Boolean(targetEmailKey) && Boolean(prevEmailKey) && targetEmailKey === prevEmailKey) ||
        (Boolean(targetEmail) && Boolean(prevEmail) && targetEmail === prevEmail);

      return {
        ...prev,
        walkInMembers: prev.walkInMembers.map((m) =>
          m.id === memberId
            ? {
                ...m,
                qrBlocked: params.blocked,
                qrBlockedReason: cleanReason,
                qrBlockedAtIso: params.blocked ? nowIso : undefined,
                qrBlockedBy: params.blocked ? blockedByName : undefined,
              }
            : m
        ),
        profile: matchesOwnProfile
          ? {
              ...prev.profile,
              qrBlocked: params.blocked,
              qrBlockedReason: cleanReason,
              qrBlockedAtIso: params.blocked ? nowIso : undefined,
              qrBlockedBy: params.blocked ? blockedByName : undefined,
            }
          : prev.profile,
      };
    });
  };

  const handleToggleLiveMemberFee = async (memberId: string, nextStatus: FeeStatus) => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const currentMemberSnapshot =
      liveMembers.find((m) => m.id === memberId) ??
      localDemoMembers.find((m) => m.id === memberId);
    const renewedPaidUntilIso =
      nextStatus === 'al-dia' &&
      isMembershipExpiredByDate(currentMemberSnapshot?.paidUntilDateIso)
        ? computeDefaultPaidUntilDateIso('mensualidad')
        : undefined;

    if (effectiveAdmin) {
      const existingLive = liveMembers.find((m) => m.id === memberId);
      if (existingLive) {
        await setLiveMemberFeeStatus(memberId, nextStatus, renewedPaidUntilIso);
        setLiveMembers((prev) =>
          prev.map((m) =>
            m.id === memberId
              ? {
                  ...m,
                  feeStatus: nextStatus,
                  ...(renewedPaidUntilIso ? { paidUntilDateIso: renewedPaidUntilIso } : {}),
                }
              : m
          )
        );
        return;
      }
      const seededOrLocal = localDemoMembers.find((m) => m.id === memberId);
      if (seededOrLocal && memberId !== 'current-user') {
        const synced = await upsertLiveMemberRecord({
          ...seededOrLocal,
          feeStatus: nextStatus,
          ...(renewedPaidUntilIso ? { paidUntilDateIso: renewedPaidUntilIso } : {}),
        });
        setLiveMembers((prev) => [synced, ...prev.filter((m) => m.id !== synced.id)]);
        return;
      }
    }
    if (memberId === (state.profile.memberId || 'current-user')) {
      handleSetFeeStatus(nextStatus);
      return;
    }
    setState((prev) => ({
      ...prev,
      walkInMembers: prev.walkInMembers.map((m) =>
        m.id === memberId
          ? {
              ...m,
              feeStatus: nextStatus,
              ...(renewedPaidUntilIso ? { paidUntilDateIso: renewedPaidUntilIso } : {}),
            }
          : m
      ),
    }));
    setLocalDemoFeeOverrides((prev) => ({ ...prev, [memberId]: nextStatus }));
    if (renewedPaidUntilIso) {
      setLocalDemoSettingsOverrides((prev) => ({
        ...prev,
        [memberId]: {
          ...prev[memberId],
          paidUntilDateIso: renewedPaidUntilIso,
        },
      }));
    }
  };

  const handleUpdateMemberReceptionSettings = async (
    memberId: string,
    updates: {
      tier?: MembershipTier;
      feeStatus?: FeeStatus;
      monthlyFee?: number;
      billingDay?: number;
      paidUntilDateIso?: string;
      loyaltyPoints?: number;
      activityPacks?: ActivityPack[];
    },
    hints?: {
      memberCode?: string;
      memberName?: string;
      linkedEmailKey?: string;
    }
  ) => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const nextMonthlyFee =
      typeof updates.monthlyFee === 'number'
        ? updates.monthlyFee
        : updates.tier !== undefined
          ? getDefaultMonthlyFeeForTier(updates.tier)
          : undefined;
    if (effectiveAdmin) {
      const canonicalLive = findCanonicalMemberForId(memberId, liveMembers, hints);
      const resolvedCloudMemberId = canonicalLive?.id ?? memberId;
      const isLocalOnlyDemo =
        resolvedCloudMemberId === 'current-user' ||
        resolvedCloudMemberId.startsWith('local_pilot_') ||
        (!canonicalLive && localDemoMembers.some((m) => m.id === resolvedCloudMemberId));

      if (!isLocalOnlyDemo) {
        const updateRes = await updateLiveMemberReceptionSettings(
          resolvedCloudMemberId,
          {
            ...updates,
            monthlyFee: nextMonthlyFee,
          },
          {
            memberCode: hints?.memberCode ?? canonicalLive?.memberCode,
            memberName: hints?.memberName ?? canonicalLive?.name,
            linkedEmailKey: hints?.linkedEmailKey ?? canonicalLive?.linkedEmailKey,
          }
        );
        const finalUpdatedId = updateRes?.resolvedMemberId || resolvedCloudMemberId;
        setLiveMembers((prev) =>
          prev.map((m) =>
            m.id === finalUpdatedId ||
            m.id === resolvedCloudMemberId ||
            m.receptionSourceId === memberId
              ? {
                  ...m,
                  tier: updates.tier ?? m.tier,
                  feeStatus: updates.feeStatus ?? m.feeStatus,
                  monthlyFee: nextMonthlyFee ?? m.monthlyFee,
                  billingDay: updates.billingDay ?? m.billingDay,
                  paidUntilDateIso: updates.paidUntilDateIso ?? m.paidUntilDateIso,
                  loyaltyPoints:
                    typeof updates.loyaltyPoints === 'number'
                      ? updates.loyaltyPoints
                      : m.loyaltyPoints,
                  activityPacks: updates.activityPacks ?? m.activityPacks,
                }
              : m
          )
        );
        return;
      }
      const seededOrLocal = localDemoMembers.find((m) => m.id === memberId);
      if (seededOrLocal && memberId !== 'current-user') {
        const synced = await upsertLiveMemberRecord({
          ...seededOrLocal,
          tier: updates.tier ?? seededOrLocal.tier,
          feeStatus: updates.feeStatus ?? seededOrLocal.feeStatus,
          monthlyFee: nextMonthlyFee ?? seededOrLocal.monthlyFee,
          billingDay: updates.billingDay ?? seededOrLocal.billingDay,
          paidUntilDateIso: updates.paidUntilDateIso ?? seededOrLocal.paidUntilDateIso,
          loyaltyPoints:
            typeof updates.loyaltyPoints === 'number'
              ? updates.loyaltyPoints
              : seededOrLocal.loyaltyPoints,
          activityPacks: updates.activityPacks ?? seededOrLocal.activityPacks,
        });
        setLiveMembers((prev) => [synced, ...prev.filter((m) => m.id !== synced.id)]);
        return;
      }
    }
    if (memberId === (state.profile.memberId || 'current-user')) {
      setState((prev) => {
        const addedPts =
          typeof updates.loyaltyPoints === 'number'
            ? updates.loyaltyPoints - prev.profile.loyaltyPoints
            : 0;
        const nextHistory =
          addedPts > 0
            ? [
                {
                  id: `pts-${Date.now()}`,
                  label: 'Compra verificada con QR en recepción',
                  category: 'Suplementación' as const,
                  pointsDelta: addedPts,
                  dateLabel: 'Hoy',
                },
                ...prev.profile.pointsHistory,
              ]
            : prev.profile.pointsHistory;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            tier: updates.tier ?? prev.profile.tier,
            feeStatus: updates.feeStatus ?? prev.profile.feeStatus,
            monthlyFee: nextMonthlyFee ?? prev.profile.monthlyFee,
            billingDay: updates.billingDay ?? prev.profile.billingDay,
            paidUntilDateIso: updates.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
            loyaltyPoints:
              typeof updates.loyaltyPoints === 'number'
                ? updates.loyaltyPoints
                : prev.profile.loyaltyPoints,
            activityPacks: updates.activityPacks ?? prev.profile.activityPacks,
            pointsHistory: nextHistory,
          },
        };
      });
      return;
    }
    const isWalkIn = state.walkInMembers.some((m) => m.id === memberId);
    if (isWalkIn) {
      setState((prev) => ({
        ...prev,
        walkInMembers: prev.walkInMembers.map((m) =>
          m.id === memberId
            ? {
                ...m,
                tier: updates.tier ?? m.tier,
                feeStatus: updates.feeStatus ?? m.feeStatus,
                monthlyFee: nextMonthlyFee ?? m.monthlyFee,
                billingDay: updates.billingDay ?? m.billingDay,
                paidUntilDateIso: updates.paidUntilDateIso ?? m.paidUntilDateIso,
                loyaltyPoints:
                  typeof updates.loyaltyPoints === 'number'
                    ? updates.loyaltyPoints
                    : m.loyaltyPoints,
                activityPacks: updates.activityPacks ?? m.activityPacks,
              }
            : m
        ),
      }));
      return;
    }
    if (updates.feeStatus) {
      setLocalDemoFeeOverrides((prev) => ({ ...prev, [memberId]: updates.feeStatus! }));
    }
    setLocalDemoSettingsOverrides((prev) => ({
      ...prev,
      [memberId]: {
        ...(prev[memberId] ?? {}),
        ...(updates.tier !== undefined ? { tier: updates.tier, monthlyFee: nextMonthlyFee } : {}),
        ...(updates.billingDay !== undefined ? { billingDay: updates.billingDay } : {}),
        ...(updates.paidUntilDateIso !== undefined
          ? { paidUntilDateIso: updates.paidUntilDateIso }
          : {}),
        ...(updates.loyaltyPoints !== undefined ? { loyaltyPoints: updates.loyaltyPoints } : {}),
        ...(updates.activityPacks !== undefined ? { activityPacks: updates.activityPacks } : {}),
      },
    }));
  };

  const handleUpdateMemberFullProfile = async (
    memberId: string,
    updates: MemberFullProfileUpdateInput
  ): Promise<void> => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const resolvedMemberNumber =
      typeof updates.memberNumber === 'number' &&
      Number.isFinite(updates.memberNumber) &&
      updates.memberNumber >= 1
        ? Math.min(999999, Math.max(1, Math.floor(updates.memberNumber)))
        : undefined;
    const resolvedMemberCode =
      typeof updates.memberCode === 'string' && updates.memberCode.trim()
        ? sanitizeMemberCode(updates.memberCode)
        : resolvedMemberNumber !== undefined
          ? formatSequentialMemberCode(resolvedMemberNumber)
          : undefined;

    const isCloudMember = effectiveAdmin && liveMembers.some((m) => m.id === memberId);
    if (isCloudMember) {
      await updateLiveMemberFullProfile(memberId, {
        ...updates,
        ...(resolvedMemberNumber !== undefined ? { memberNumber: resolvedMemberNumber } : {}),
        ...(resolvedMemberCode !== undefined ? { memberCode: resolvedMemberCode } : {}),
      });
      setLiveMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                name: updates.name ?? m.name,
                alias: updates.alias !== undefined ? updates.alias : m.alias,
                memberNumber: resolvedMemberNumber ?? m.memberNumber,
                memberCode: resolvedMemberCode ?? m.memberCode,
                avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : m.avatarUrl,
                phone: updates.phone !== undefined ? updates.phone : m.phone,
                email: updates.email !== undefined ? updates.email : m.email,
                goal: updates.goal ?? m.goal,
                assignedCoach: updates.assignedCoach ?? m.assignedCoach,
                tier: updates.tier ?? m.tier,
                monthlyFee:
                  typeof updates.monthlyFee === 'number'
                    ? updates.monthlyFee
                    : updates.tier
                      ? getDefaultMonthlyFeeForTier(updates.tier)
                      : m.monthlyFee,
                billingDay: updates.billingDay ?? m.billingDay,
                feeStatus: updates.feeStatus ?? m.feeStatus,
              }
            : m
        )
      );
    } else if (effectiveAdmin && memberId !== 'current-user') {
      const seededOrLocal = localDemoMembers.find((m) => m.id === memberId);
      if (seededOrLocal) {
        const mergedRecord: LiveGymMember = {
          ...seededOrLocal,
          name: updates.name ?? seededOrLocal.name,
          alias: updates.alias !== undefined ? updates.alias : seededOrLocal.alias,
          memberNumber: resolvedMemberNumber ?? seededOrLocal.memberNumber,
          memberCode: resolvedMemberCode ?? seededOrLocal.memberCode,
          avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : seededOrLocal.avatarUrl,
          phone: updates.phone !== undefined ? updates.phone : seededOrLocal.phone,
          email: updates.email !== undefined ? updates.email : seededOrLocal.email,
          goal: updates.goal ?? seededOrLocal.goal,
          assignedCoach: updates.assignedCoach ?? seededOrLocal.assignedCoach,
          tier: updates.tier ?? seededOrLocal.tier,
          monthlyFee:
            typeof updates.monthlyFee === 'number'
              ? updates.monthlyFee
              : updates.tier
                ? getDefaultMonthlyFeeForTier(updates.tier)
                : seededOrLocal.monthlyFee,
          billingDay: updates.billingDay ?? seededOrLocal.billingDay,
          feeStatus: updates.feeStatus ?? seededOrLocal.feeStatus,
        };
        const synced = await upsertLiveMemberRecord(mergedRecord);
        setLiveMembers((prev) => [synced, ...prev.filter((m) => m.id !== synced.id)]);
      }
    }

    const nextFee =
      typeof updates.monthlyFee === 'number'
        ? updates.monthlyFee
        : updates.tier
          ? getDefaultMonthlyFeeForTier(updates.tier)
          : undefined;

    setState((prev) => ({
      ...prev,
      walkInMembers: prev.walkInMembers.map((m) =>
        m.id === memberId
          ? {
              ...m,
              name: updates.name ?? m.name,
              alias: updates.alias !== undefined ? updates.alias : m.alias,
              memberNumber: resolvedMemberNumber ?? m.memberNumber,
              memberCode: resolvedMemberCode ?? m.memberCode,
              avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : m.avatarUrl,
              phone: updates.phone !== undefined ? updates.phone : m.phone,
              email: updates.email !== undefined ? updates.email : m.email,
              goal: updates.goal ?? m.goal,
              assignedCoach: updates.assignedCoach ?? m.assignedCoach,
              tier: updates.tier ?? m.tier,
              monthlyFee: nextFee ?? m.monthlyFee,
              billingDay: updates.billingDay ?? m.billingDay,
              feeStatus: updates.feeStatus ?? m.feeStatus,
            }
          : m
      ),
      clubMembers: prev.clubMembers.map((m) =>
        m.id === memberId
          ? {
              ...m,
              name: updates.name ?? m.name,
              alias: updates.alias !== undefined ? updates.alias : m.alias,
              memberNumber: resolvedMemberNumber ?? m.memberNumber,
              memberTag: resolvedMemberCode ?? m.memberTag,
              avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : m.avatarUrl,
              phone: updates.phone !== undefined ? updates.phone : m.phone,
              email: updates.email !== undefined ? updates.email : m.email,
              preferredActivity: updates.goal ?? m.preferredActivity,
              assignedCoach: updates.assignedCoach ?? m.assignedCoach,
              plan: updates.tier ?? m.plan,
              monthlyFee: nextFee ?? m.monthlyFee,
              billingDay: updates.billingDay ?? m.billingDay,
              feeStatus: updates.feeStatus ?? m.feeStatus,
            }
          : m
      ),
    }));

    if (updates.feeStatus) {
      setLocalDemoFeeOverrides((prev) => ({ ...prev, [memberId]: updates.feeStatus! }));
    }
    if (
      updates.tier ||
      typeof updates.monthlyFee === 'number' ||
      typeof updates.billingDay === 'number'
    ) {
      setLocalDemoSettingsOverrides((prev) => ({
        ...prev,
        [memberId]: {
          ...(prev[memberId] ?? {}),
          tier: updates.tier ?? prev[memberId]?.tier,
          monthlyFee: nextFee ?? prev[memberId]?.monthlyFee,
          billingDay: updates.billingDay ?? prev[memberId]?.billingDay,
        },
      }));
    }
  };

  const handleDeleteMember = async (memberId: string): Promise<void> => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const shouldDeleteInCloud =
      effectiveAdmin &&
      memberId !== 'current-user' &&
      (liveMembers.some((m) => m.id === memberId) || !memberId.startsWith('local_pilot_'));

    if (shouldDeleteInCloud) {
      await deleteLiveMember(memberId);
      setLiveMembers((prev) => prev.filter((m) => m.id !== memberId));
    }

    const remainingLive = liveMembers.filter((m) => m.id !== memberId);
    const remainingLocal = localDemoMembers.filter((m) => m.id !== memberId);
    const nextCorrelative = computeNextMemberNumber(
      effectiveAdmin && remainingLive.length > 0 ? remainingLive : remainingLocal,
      1
    );

    setState((prev) => ({
      ...prev,
      walkInMembers: prev.walkInMembers.filter((m) => m.id !== memberId),
      clubMembers: prev.clubMembers.filter((m) => m.id !== memberId),
      clubOperationsConfig: {
        ...prev.clubOperationsConfig,
        nextMemberNumber: nextCorrelative,
      },
    }));

    setLocalDemoFeeOverrides((prev) => {
      if (!(memberId in prev)) return prev;
      const copy = { ...prev };
      delete copy[memberId];
      return copy;
    });
    setLocalDemoSettingsOverrides((prev) => {
      if (!(memberId in prev)) return prev;
      const copy = { ...prev };
      delete copy[memberId];
      return copy;
    });

    if (effectiveAdmin && authUser) {
      await saveClubOperationsConfig({
        onDutyCoachId: effectiveOperationsConfig.onDutyCoachId,
        shiftNote: effectiveOperationsConfig.shiftNote,
        nextMemberNumber: nextCorrelative,
        cashOpeningDateIso: effectiveOperationsConfig.cashOpeningDateIso,
        cashOpeningAtMs: effectiveOperationsConfig.cashOpeningAtMs,
        cashOpeningByName: effectiveOperationsConfig.cashOpeningByName,
        cashFloatEur: effectiveOperationsConfig.cashFloatEur,
        issuerCif: effectiveOperationsConfig.issuerCif,
        updatedByUid: authUser.uid,
      }).catch(() => {});
    }
  };

  const handleRenumberMembersCorrelatively = async (): Promise<{
    updatedCount: number;
    nextMemberNumber: number;
    savedToCloud: boolean;
  }> => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    const sourceList = effectiveAdmin && liveMembers.length > 0 ? liveMembers : localDemoMembers;
    const { assignments, nextMemberNumber } = computeCorrelativeMemberRenumbering(sourceList);
    const assignmentMap = new Map(assignments.map((a) => [a.id, a]));
    const changed = assignments.filter((a) => a.changed);

    let savedToCloud = false;
    if (effectiveAdmin && authUser) {
      for (const item of changed) {
        if (liveMembers.some((m) => m.id === item.id)) {
          await updateLiveMemberFullProfile(item.id, {
            memberNumber: item.memberNumber,
            memberCode: item.memberCode,
          });
        }
      }
      await saveClubOperationsConfig({
        onDutyCoachId: effectiveOperationsConfig.onDutyCoachId,
        shiftNote: effectiveOperationsConfig.shiftNote,
        nextMemberNumber,
        cashOpeningDateIso: effectiveOperationsConfig.cashOpeningDateIso,
        cashOpeningAtMs: effectiveOperationsConfig.cashOpeningAtMs,
        cashOpeningByName: effectiveOperationsConfig.cashOpeningByName,
        cashFloatEur: effectiveOperationsConfig.cashFloatEur,
        issuerCif: effectiveOperationsConfig.issuerCif,
        updatedByUid: authUser.uid,
      });
      savedToCloud = true;
    }

    setLiveMembers((prev) =>
      prev.map((m) => {
        const hit = assignmentMap.get(m.id);
        return hit ? { ...m, memberNumber: hit.memberNumber, memberCode: hit.memberCode } : m;
      })
    );
    setState((prev) => ({
      ...prev,
      walkInMembers: prev.walkInMembers.map((m) => {
        const hit = assignmentMap.get(m.id);
        return hit ? { ...m, memberNumber: hit.memberNumber, memberCode: hit.memberCode } : m;
      }),
      clubMembers: prev.clubMembers.map((m) => {
        const hit = assignmentMap.get(m.id);
        return hit ? { ...m, memberNumber: hit.memberNumber, memberTag: hit.memberCode } : m;
      }),
      clubOperationsConfig: {
        ...prev.clubOperationsConfig,
        nextMemberNumber,
      },
    }));

    return {
      updatedCount: changed.length,
      nextMemberNumber,
      savedToCloud,
    };
  };

  const handleSyncRealRosterToCloud = async (
    deleteOthers: boolean
  ): Promise<{ createdOrUpdated: number; deletedCount: number; savedToCloud: boolean }> => {
    const cleanSixLive: LiveGymMember[] = INITIAL_CLUB_MEMBERS.map((m, idx) => ({
      id: m.id,
      uid: m.id,
      memberNumber: m.memberNumber ?? idx + 1,
      memberCode: sanitizeMemberCode(m.memberTag),
      name: m.name,
      alias: m.alias,
      avatarUrl: m.avatarUrl,
      phone: m.phone,
      email: m.email,
      tier: m.plan,
      goal: m.preferredActivity,
      feeStatus: 'pendiente',
      monthlyFee: m.monthlyFee,
      billingDay: m.billingDay ?? 1,
      loyaltyPoints: 0,
      activityPacks: [],
      streakDays: 0,
      totalCheckIns: 0,
      lastCheckInLabel: 'Listo para editar',
      daysSinceLastVisit: 0,
      outreachStatus: 'pendiente',
      assignedCoach: m.assignedCoach,
      isRealMember: true,
    }));

    setState((prev) => ({
      ...prev,
      clubMembers: INITIAL_CLUB_MEMBERS,
      walkInMembers: deleteOthers ? [] : prev.walkInMembers,
    }));
    setLocalDemoFeeOverrides({});
    setLocalDemoSettingsOverrides({});

    if (authUser && isLiveAdmin) {
      const res = await syncRealRosterMembersToCloud(cleanSixLive, {
        deleteOthersNotInRoster: deleteOthers,
      });
      const fresh = await fetchAllLiveMembersFromServer().catch(() => cleanSixLive);
      setLiveMembers(fresh);
      return { ...res, savedToCloud: true };
    }
    return { createdOrUpdated: cleanSixLive.length, deletedCount: 0, savedToCloud: false };
  };

  const handleSelectOnDutyCoach = async (
    onDutyCoachId: OnDutyCoachId,
    shiftNote?: string
  ) => {
    const label = getOnDutyCoachDisplayLabel(onDutyCoachId);
    const nextConfig: ClubOperationsConfig = {
      ...effectiveOperationsConfig,
      configId: 'operations',
      onDutyCoachId,
      onDutyCoachLabel: label,
      shiftNote: shiftNote ?? effectiveOperationsConfig.shiftNote,
      updatedAtLabel: `Hoy, ${new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      })}`,
    };
    setState((prev) => ({
      ...prev,
      clubOperationsConfig: nextConfig,
    }));
    if (authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))) {
      try {
        await saveClubOperationsConfig({
          onDutyCoachId,
          shiftNote,
          nextMemberNumber: nextConfig.nextMemberNumber,
          cashOpeningDateIso: nextConfig.cashOpeningDateIso,
          cashOpeningAtMs: nextConfig.cashOpeningAtMs,
          cashOpeningByName: nextConfig.cashOpeningByName,
          cashFloatEur: nextConfig.cashFloatEur,
          updatedByUid: authUser.uid,
        });
      } catch {
        // Keep local update smoothly
      }
    }
  };

  const handleOpenMorningCashRegister = async (): Promise<{
    savedToCloud: boolean;
    openedAtLabel: string;
    dateIso: string;
    error?: string;
  }> => {
    const now = new Date();
    const dateIso = getLocalDateIso(now);
    const openedAtLabel = formatTimeHHmm(now);
    const openedAtMs = now.getTime();
    const openedByName =
      authUser?.displayName || authUser?.email || 'Dirección FitnessDreams';

    const nextConfig: ClubOperationsConfig = {
      ...effectiveOperationsConfig,
      configId: 'operations',
      cashOpeningDateIso: dateIso,
      cashOpeningAtMs: openedAtMs,
      cashOpeningByName: openedByName,
      cashFloatEur: FIXED_CASH_FLOAT_EUR,
      updatedAtLabel: openedAtLabel,
    };

    setState((prev) => ({
      ...prev,
      clubOperationsConfig: nextConfig,
    }));
    setLiveOperationsConfig(nextConfig);

    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin && authUser) {
      try {
        await saveClubOperationsConfig({
          onDutyCoachId: nextConfig.onDutyCoachId,
          shiftNote: nextConfig.shiftNote,
          nextMemberNumber: nextConfig.nextMemberNumber,
          cashOpeningDateIso: dateIso,
          cashOpeningAtMs: openedAtMs,
          cashOpeningByName: openedByName,
          cashFloatEur: FIXED_CASH_FLOAT_EUR,
          updatedByUid: authUser.uid,
        });
        return { savedToCloud: true, openedAtLabel, dateIso };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo sincronizar la apertura de caja en la nube.';
        setAuthError(msg);
        return { savedToCloud: false, openedAtLabel, dateIso, error: msg };
      }
    }

    return { savedToCloud: false, openedAtLabel, dateIso };
  };

  const handleStaffClockToggle = async (
    employee: StaffEmployee,
    source: 'qr' | 'manual'
  ): Promise<void> => {
    const now = new Date();
    const todayIso = getTodayIsoDate(now);
    const nowIso = now.toISOString();
    const nowLabel = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const openLog = mergedStaffTimeLogs.find(
      (log) => log.employeeId === employee.id && log.dateIso === todayIso && !log.clockOutIso
    );

    const updatedLog: StaffTimeLog = openLog
      ? {
          ...openLog,
          clockOutIso: nowIso,
          clockOutLabel: nowLabel,
          workedMinutes: Math.max(1, computeShiftMinutes(openLog.clockInIso, nowIso)),
          source,
        }
      : {
          id: `stl_${employee.id}_${Date.now()}`,
          employeeId: employee.id,
          employeeName: employee.name,
          employeeRole: employee.role,
          dateIso: todayIso,
          clockInIso: nowIso,
          clockInLabel: nowLabel,
          workedMinutes: 0,
          source,
        };

    setState((prev) => ({
      ...prev,
      staffTimeLogs: openLog
        ? prev.staffTimeLogs.map((l) => (l.id === openLog.id ? updatedLog : l))
        : [updatedLog, ...prev.staffTimeLogs],
    }));

    if (authUser && isLiveAdmin) {
      try {
        await recordLiveStaffClockEvent({
          employeeId: employee.id,
          employeeName: employee.name,
          employeeRole: employee.role,
          source,
          recordedByUid: authUser.uid,
          existingLogs: mergedStaffTimeLogs,
        });
      } catch {
        // Keep local log smoothly
      }
    }
  };

  const handleStaffQrClock = async (
    employeeId: string,
    employeeName: string
  ): Promise<StaffQrClockResult | null> => {
    const found: StaffEmployee =
      state.staffEmployees.find(
        (e) => e.id.toLowerCase() === employeeId.trim().toLowerCase()
      ) ?? {
        id: employeeId.trim(),
        name: employeeName.trim() || employeeId.trim(),
        role: 'Recepción',
        defaultShiftLabel: '09:00 - 17:00',
      };
    const now = new Date();
    const todayIso = getTodayIsoDate(now);
    const nowIso = now.toISOString();
    const nowLabel = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const openLog = mergedStaffTimeLogs.find(
      (log) => log.employeeId === found.id && log.dateIso === todayIso && !log.clockOutIso
    );
    await handleStaffClockToggle(found, 'qr');
    return {
      action: openLog ? 'salida' : 'entrada',
      employeeId: found.id,
      employeeName: found.name,
      timeLabel: nowLabel,
      workedMinutes: openLog ? Math.max(1, computeShiftMinutes(openLog.clockInIso, nowIso)) : 0,
    };
  };

  const handleAddStaffEmployee = (emp: StaffEmployee) => {
    setState((prev) => ({
      ...prev,
      staffEmployees: [...prev.staffEmployees, emp],
    }));
  };

  const handlePurchasePointsAwarded = (outcome: PurchasePointsQrOutcome) => {
    if (!outcome.memberId) return;
    void handleUpdateMemberReceptionSettings(outcome.memberId, {
      loyaltyPoints: outcome.newBalance,
    });
  };

  const handleUpdateAccountingEmailRecipients = (next: string[]) => {
    setState((prev) => ({
      ...prev,
      accountingEmailRecipients: next,
    }));
  };

  const handleRecordAccountingSale = async (
    tx: AccountingTransaction,
    grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' },
    memberUpdate?: MemberSaleMembershipUpdate
  ): Promise<{ savedToCloud: boolean; error?: string }> => {
    let savedToCloud = false;
    let cloudError: string | undefined;

    // Resolve canonical member ID (if a temporary pilot_* alta was already claimed or self-registered
    // on the member's iPhone/Android with Google, route BOTH the receipt AND the QR green activation
    // AND the chat ticket directly to their real Google UID!)
    const rawTargetMemberId = memberUpdate?.memberId || grantGymPass?.memberId || tx.memberId;
    const allKnownMembers = [...liveMembers, ...localDemoMembers];
    const resolutionHints = {
      memberCode: tx.memberCode,
      memberName: tx.memberName,
    };
    const canonicalMember =
      findCanonicalMemberForId(rawTargetMemberId, liveMembers, resolutionHints) ??
      findCanonicalMemberForId(rawTargetMemberId, allKnownMembers, resolutionHints);
    let targetMemberId = canonicalMember?.id ?? rawTargetMemberId;

    let enrichedTx: AccountingTransaction = {
      ...tx,
      memberId: targetMemberId ?? tx.memberId,
      memberCode: canonicalMember?.memberCode ?? tx.memberCode,
      recordedByName:
        authUser?.displayName || authUser?.email || tx.recordedByName || 'Dirección FitnessDreams',
      createdAtMs: tx.createdAtMs || Date.now(),
    };

    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin && authUser) {
      if (!isLiveAdmin) {
        setIsLiveAdmin(true);
      }
      try {
        const cloudRecordRes = await recordLiveAccountingTransaction({
          tx: enrichedTx,
          recordedByUid: authUser.uid,
        });
        if (cloudRecordRes.resolvedMemberId) {
          targetMemberId = cloudRecordRes.resolvedMemberId;
          enrichedTx = {
            ...enrichedTx,
            memberId: cloudRecordRes.resolvedMemberId,
            memberCode: cloudRecordRes.resolvedMemberCode || enrichedTx.memberCode,
          };
        }
        savedToCloud = true;
        setLiveAccountingTransactions((prev) => [
          enrichedTx,
          ...prev.filter((item) => item.id !== enrichedTx.id),
        ]);
      } catch (err) {
        savedToCloud = false;
        cloudError =
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el cobro en la nube de Firebase.';
        console.error('[FitnessDreams] Error guardando cobro en la nube:', err);
        setAuthError(`Error guardando cobro en la nube: ${cloudError}`);
      }
    }

    setState((prev) => ({
      ...prev,
      accountingTransactions: [
        enrichedTx,
        ...prev.accountingTransactions.filter((item) => item.id !== enrichedTx.id),
      ],
    }));

    if (targetMemberId) {
      const memberRecord =
        findCanonicalMemberForId(targetMemberId, liveMembers, {
          memberCode: enrichedTx.memberCode,
          memberName: enrichedTx.memberName,
        }) ?? canonicalMember;
      let nextPacks = memberRecord?.activityPacks ?? [];
      let packsChanged = false;

      if (grantGymPass) {
        nextPacks = mergeOrAddGymAccessToroPack(nextPacks, grantGymPass.passType);
        packsChanged = true;
      }
      if (memberUpdate?.addToroPacks && memberUpdate.addToroPacks.length > 0) {
        nextPacks = mergeOrAddToroClassPacks(nextPacks, memberUpdate.addToroPacks);
        packsChanged = true;
      }

      const resolvedTier: MembershipTier | undefined =
        memberUpdate?.tier ??
        (grantGymPass
          ? grantGymPass.passType === 'pase-dia'
            ? 'Pase 1 Día'
            : 'Pase 1 Semana'
          : enrichedTx.category === 'trimestral'
            ? 'Trimestral'
            : enrichedTx.category === 'semestral'
              ? 'Semestral'
              : enrichedTx.category === 'anual'
                ? 'Anual'
                : enrichedTx.category === 'jiu-jitsu'
                  ? 'Jiu-Jitsu'
                  : enrichedTx.category === 'boxeo'
                    ? 'Boxeo'
                    : enrichedTx.category === 'premium'
                      ? 'Premium'
                      : enrichedTx.category === 'mensualidad'
                        ? 'Normal'
                        : undefined);

      const shouldActivateQr =
        Boolean(grantGymPass) ||
        Boolean(memberUpdate?.activateFeeStatus) ||
        isAccessGrantingTransaction(enrichedTx);

      const effectiveBillingDay = memberUpdate?.billingDay ?? memberRecord?.billingDay ?? 5;
      const derivedFromTxIso = extractPaidUntilDateIsoFromTransaction(
        enrichedTx,
        effectiveBillingDay
      );
      const resolvedPaidUntilIso = resolvePaidUntilDateForSale({
        explicitPaidUntilIso: memberUpdate?.paidUntilDateIso,
        derivedFromTxIso,
        existingPaidUntilIso: memberRecord?.paidUntilDateIso,
        categoryOrTier:
          enrichedTx.category !== 'otro' &&
          enrichedTx.category !== 'taquilla' &&
          enrichedTx.category !== 'fit-cafe-tienda'
            ? enrichedTx.category
            : resolvedTier ?? memberRecord?.tier ?? 'Normal',
        shouldActivateQr,
      });

      const settingsPayload: {
        tier?: MembershipTier;
        feeStatus?: FeeStatus;
        monthlyFee?: number;
        billingDay?: number;
        paidUntilDateIso?: string;
        activityPacks?: ActivityPack[];
      } = {};
      if (resolvedTier !== undefined) settingsPayload.tier = resolvedTier;
      if (shouldActivateQr) settingsPayload.feeStatus = 'al-dia';
      if (typeof memberUpdate?.monthlyFee === 'number') {
        settingsPayload.monthlyFee = memberUpdate.monthlyFee;
      }
      if (typeof memberUpdate?.billingDay === 'number') {
        settingsPayload.billingDay = memberUpdate.billingDay;
      }
      if (resolvedPaidUntilIso) {
        settingsPayload.paidUntilDateIso = resolvedPaidUntilIso;
      }
      if (packsChanged) {
        settingsPayload.activityPacks = nextPacks;
      }

      // Single atomic update (ensures QR turns GREEN immediately in Firestore & on the member's phone)
      if (Object.keys(settingsPayload).length > 0) {
        try {
          await handleUpdateMemberReceptionSettings(targetMemberId, settingsPayload, {
            memberCode: enrichedTx.memberCode,
            memberName: enrichedTx.memberName,
            linkedEmailKey: memberRecord?.linkedEmailKey,
          });
        } catch (memberErr) {
          const memberErrMsg =
            memberErr instanceof Error
              ? memberErr.message
              : 'No se pudo activar el QR en la nube.';
          console.error('[FitnessDreams] Error activando QR del socio tras cobro:', memberErr);
          if (!cloudError) cloudError = memberErrMsg;
          setAuthError(`Aviso activando QR del socio: ${memberErrMsg}`);
        }
      }
    }

    // Automatically deliver purchase receipt ticket message to the member's App Socio chat (+ push)
    if (enrichedTx.memberId) {
      try {
        await handleSendDirectMessage({
          coachId: 'recepcion',
          memberId: enrichedTx.memberId,
          memberCode: enrichedTx.memberCode,
          memberName: enrichedTx.memberName,
          senderRole: 'coach',
          senderName: 'Recepción FitnessDreams',
          kind: 'text',
          text: buildPurchaseTicketMessageText(enrichedTx),
        });
      } catch (ticketErr) {
        console.warn('[FitnessDreams] Aviso enviando ticket de compra al socio:', ticketErr);
      }
    }

    return { savedToCloud, error: cloudError };
  };

  const handleLinkTransactionToMember = async (
    tx: AccountingTransaction,
    member: LiveGymMember
  ): Promise<{ ok: boolean; message: string }> => {
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (!effectiveAdmin || !authUser) {
      return {
        ok: false,
        message: 'Conecta una cuenta de Dirección autorizada para vincular cobros en la nube.',
      };
    }
    const previousPilotId =
      tx.memberId && tx.memberId.startsWith('pilot_') && tx.memberId !== member.id
        ? tx.memberId
        : undefined;
    const reassignedTx: AccountingTransaction = {
      ...tx,
      memberId: member.id,
      memberCode: member.memberCode || tx.memberCode,
      memberName: member.name || tx.memberName,
    };

    try {
      // 1. Reassign the receipt directly to the member's real UID & memberCode in Firestore
      await reassignLiveAccountingTransactionToMember({
        txId: tx.id,
        targetMemberId: member.id,
        targetMemberCode: member.memberCode,
        previousPilotMemberId: previousPilotId,
      });

      setLiveAccountingTransactions((prev) =>
        prev.map((item) => (item.id === tx.id ? reassignedTx : item))
      );
      setState((prev) => ({
        ...prev,
        accountingTransactions: prev.accountingTransactions.map((item) =>
          item.id === tx.id ? reassignedTx : item
        ),
      }));

      // 2. Activate green QR + paidUntilDateIso immediately on their real UID doc
      const shouldActivateQr = isAccessGrantingTransaction(reassignedTx);
      const effectiveBillingDay = member.billingDay ?? 5;
      const derivedFromTxIso = extractPaidUntilDateIsoFromTransaction(
        reassignedTx,
        effectiveBillingDay
      );
      const resolvedPaidUntilIso = resolvePaidUntilDateForSale({
        derivedFromTxIso,
        existingPaidUntilIso: member.paidUntilDateIso,
        categoryOrTier:
          reassignedTx.category !== 'otro' &&
          reassignedTx.category !== 'taquilla' &&
          reassignedTx.category !== 'fit-cafe-tienda'
            ? reassignedTx.category
            : member.tier || 'Normal',
        shouldActivateQr,
      });
      if (shouldActivateQr) {
        await handleUpdateMemberReceptionSettings(
          member.id,
          {
            feeStatus: 'al-dia',
            ...(resolvedPaidUntilIso ? { paidUntilDateIso: resolvedPaidUntilIso } : {}),
            ...(reassignedTx.finalAmountEur > 0 && member.monthlyFee === 0
              ? { monthlyFee: reassignedTx.finalAmountEur }
              : {}),
          },
          {
            memberCode: member.memberCode,
            memberName: member.name,
            linkedEmailKey: member.linkedEmailKey,
          }
        );
      }

      // 3. Deliver the receipt ticket to the member's App Socio chat (+ push notification)
      await handleSendDirectMessage({
        coachId: 'recepcion',
        memberId: member.id,
        memberCode: member.memberCode,
        memberName: member.name,
        senderRole: 'coach',
        senderName: 'Recepción FitnessDreams',
        kind: 'text',
        text: buildPurchaseTicketMessageText(reassignedTx),
      }).catch(() => {});

      return {
        ok: true,
        message: shouldActivateQr
          ? `¡Listo! Ticket ${tx.receiptNumber} vinculado a ${member.name} (${member.memberCode}). Su QR ya está EN VERDE y el ticket aparece en su móvil.`
          : `¡Listo! Ticket ${tx.receiptNumber} vinculado y enviado al móvil de ${member.name} (${member.memberCode}).`,
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo vincular el cobro con la cuenta del socio.',
      };
    }
  };

  const handleRecordGroupAccountingSales = async (
    items: Array<{
      tx: AccountingTransaction;
      grantGymPass?: { memberId: string; passType: 'pase-dia' | 'pase-semana' };
      memberUpdate?: MemberSaleMembershipUpdate;
    }>
  ): Promise<{ savedCount: number; cloudSyncedCount: number; error?: string }> => {
    let savedCount = 0;
    let cloudSyncedCount = 0;
    let firstError: string | undefined;
    for (const item of items) {
      const res = await handleRecordAccountingSale(item.tx, item.grantGymPass, item.memberUpdate);
      savedCount += 1;
      if (res.savedToCloud) cloudSyncedCount += 1;
      if (res.error && !firstError) firstError = res.error;
    }
    return { savedCount, cloudSyncedCount, error: firstError };
  };

  const handleSaveMemberInvoice = async (
    invoice: MemberInvoice
  ): Promise<{ savedToCloud: boolean; error?: string }> => {
    let savedToCloud = false;
    let cloudError: string | undefined;
    const enriched: MemberInvoice = {
      ...invoice,
      createdByName:
        authUser?.displayName || authUser?.email || invoice.createdByName || 'Dirección FitnessDreams',
      createdAtMs: invoice.createdAtMs || Date.now(),
    };

    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );

    if (effectiveAdmin && authUser) {
      try {
        await saveLiveMemberInvoice({
          invoice: enriched,
          createdByUid: authUser.uid,
        });
        savedToCloud = true;
        setLiveMemberInvoices((prev) => [
          enriched,
          ...prev.filter((item) => item.id !== enriched.id),
        ]);
      } catch (err) {
        savedToCloud = false;
        cloudError =
          err instanceof Error ? err.message : 'No se pudo guardar la factura en la nube.';
        console.error('[FitnessDreams] Error guardando factura en la nube:', err);
      }

      // Persist company CIF into ClubOperationsConfig if Dirección filled it in
      const cleanCif = enriched.issuerCif.trim();
      if (cleanCif && cleanCif !== (effectiveOperationsConfig.issuerCif ?? '').trim()) {
        const nextCfg: ClubOperationsConfig = {
          ...effectiveOperationsConfig,
          issuerCif: cleanCif,
        };
        setState((prev) => ({ ...prev, clubOperationsConfig: nextCfg }));
        setLiveOperationsConfig(nextCfg);
        void saveClubOperationsConfig({
          onDutyCoachId: nextCfg.onDutyCoachId,
          shiftNote: nextCfg.shiftNote,
          nextMemberNumber: nextCfg.nextMemberNumber,
          cashOpeningDateIso: nextCfg.cashOpeningDateIso,
          cashOpeningAtMs: nextCfg.cashOpeningAtMs,
          cashOpeningByName: nextCfg.cashOpeningByName,
          cashFloatEur: nextCfg.cashFloatEur,
          issuerCif: cleanCif,
          updatedByUid: authUser.uid,
        }).catch(() => {});
      }
    } else if (enriched.issuerCif.trim()) {
      const cleanCif = enriched.issuerCif.trim();
      setState((prev) => ({
        ...prev,
        clubOperationsConfig: {
          ...prev.clubOperationsConfig,
          issuerCif: cleanCif,
        },
      }));
    }

    setState((prev) => ({
      ...prev,
      memberInvoices: [enriched, ...prev.memberInvoices.filter((item) => item.id !== enriched.id)],
    }));

    // Notify the member in their App Socio chat that their official invoice is ready in Mi Perfil
    if (enriched.memberId) {
      try {
        await handleSendDirectMessage({
          coachId: 'recepcion',
          memberId: enriched.memberId,
          senderRole: 'coach',
          senderName: 'Recepción FitnessDreams',
          kind: 'text',
          text: buildInvoiceNoticeMessageText(enriched),
        });
      } catch (invMsgErr) {
        console.warn('[FitnessDreams] Aviso enviando notificación de factura al socio:', invMsgErr);
      }
    }

    return { savedToCloud, error: cloudError };
  };

  const handleMarkMemberInvoiceEmailSent = async (
    invoiceId: string,
    recipientEmail: string,
    sentAtIso: string
  ): Promise<void> => {
    setState((prev) => ({
      ...prev,
      memberInvoices: prev.memberInvoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, sentToEmail: recipientEmail, sentToEmailAtIso: sentAtIso }
          : inv
      ),
    }));
    setLiveMemberInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, sentToEmail: recipientEmail, sentToEmailAtIso: sentAtIso }
          : inv
      )
    );
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin) {
      await markLiveMemberInvoiceEmailSent({ invoiceId, recipientEmail, sentAtIso });
    }
  };

  const handleVoidAccountingSale = async (txId: string, reason: string): Promise<void> => {
    const cleanReason = reason.trim() || 'Anulada desde caja';
    const voidedTx = mergedAccountingTransactions.find((tx) => tx.id === txId);
    const updatedMergedTxs = mergedAccountingTransactions.map((tx) =>
      tx.id === txId ? { ...tx, status: 'anulada' as const, notes: cleanReason } : tx
    );

    setState((prev) => ({
      ...prev,
      accountingTransactions: prev.accountingTransactions.map((tx) =>
        tx.id === txId ? { ...tx, status: 'anulada', notes: cleanReason } : tx
      ),
    }));
    setLiveAccountingTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId ? { ...tx, status: 'anulada', notes: cleanReason } : tx
      )
    );
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin) {
      try {
        await voidLiveAccountingTransaction(txId, cleanReason);
      } catch (err) {
        console.warn('[FitnessDreams] Aviso anulando ticket en la nube:', err);
      }
    }

    // Re-sync member QR status immediately from their remaining active payments
    if (voidedTx && isAccessGrantingTransaction(voidedTx)) {
      const candidatePool = liveMembers.length > 0 ? liveMembers : localDemoMembers;
      const matchedMember = candidatePool.find(
        (m) =>
          filterTransactionsForMember([voidedTx], {
            memberId: m.id,
            uid: m.uid,
            memberCode: m.memberCode,
            memberName: m.name,
          }).length > 0
      );
      if (matchedMember) {
        const nextQr = reconcileMemberPaymentQrState(matchedMember, updatedMergedTxs);
        try {
          await handleUpdateMemberReceptionSettings(matchedMember.id, {
            feeStatus: nextQr.feeStatus,
            ...(nextQr.paidUntilDateIso ? { paidUntilDateIso: nextQr.paidUntilDateIso } : {}),
          });
        } catch (syncErr) {
          console.warn('[FitnessDreams] Aviso actualizando QR tras anular cobro:', syncErr);
        }
      }
    }
  };

  const handleSaveDailyCashClosure = async (
    closure: DailyCashClosure
  ): Promise<{ savedToCloud: boolean; error?: string }> => {
    let savedToCloud = false;
    let cloudError: string | undefined;
    const enriched: DailyCashClosure = {
      ...closure,
      closedByName:
        authUser?.displayName || authUser?.email || closure.closedByName || 'Dirección FitnessDreams',
    };
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin && authUser) {
      try {
        await saveLiveDailyCashClosure({
          closure: enriched,
          closedByUid: authUser.uid,
        });
        savedToCloud = true;
        setLiveDailyCashClosures((prev) => [
          enriched,
          ...prev.filter((item) => item.id !== enriched.id),
        ]);
      } catch (err) {
        savedToCloud = false;
        cloudError =
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el Cierre Z en la nube.';
        console.error('[FitnessDreams] Error guardando Cierre Z en la nube:', err);
        setAuthError(`Error guardando Cierre Z en la nube: ${cloudError}`);
      }
    }
    setState((prev) => ({
      ...prev,
      dailyCashClosures: [
        enriched,
        ...prev.dailyCashClosures.filter((item) => item.id !== enriched.id),
      ],
    }));
    return { savedToCloud, error: cloudError };
  };

  const handleMarkClosureEmailSent = async (
    closureId: string,
    recipients: string[],
    sentAtIso: string
  ): Promise<void> => {
    setState((prev) => ({
      ...prev,
      dailyCashClosures: prev.dailyCashClosures.map((c) =>
        c.id === closureId
          ? { ...c, emailSent: true, emailSentAtIso: sentAtIso, emailRecipients: recipients }
          : c
      ),
    }));
    setLiveDailyCashClosures((prev) =>
      prev.map((c) =>
        c.id === closureId
          ? { ...c, emailSent: true, emailSentAtIso: sentAtIso, emailRecipients: recipients }
          : c
      )
    );
    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin) {
      try {
        await markLiveClosureEmailSent({
          closureId,
          recipients,
          sentAtIso,
        });
      } catch {
        // Keep local emailSent flag if offline
      }
    }
  };

  const handleRefreshLiveMembers = async (): Promise<{ count: number; error?: string }> => {
    if (!authUser) {
      return {
        count: 0,
        error: `Primero conecta con Google (${OFFICIAL_GYM_EMAIL} o ${BOOTSTRAPPED_OWNER_EMAIL}).`,
      };
    }
    const effectiveAdmin = Boolean(
      isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email))
    );
    if (!effectiveAdmin) {
      return {
        count: 0,
        error: `La cuenta ${authUser.email} no tiene permisos de Dirección/Coach para ver todos los socios.`,
      };
    }
    setIsRefreshingMembers(true);
    setAuthError(null);
    try {
      const [freshMembers, freshTxs, freshClosures, freshConfig, freshMsgs, freshInvoices] =
        await Promise.all([
          fetchAllLiveMembersFromServer(),
          fetchAccountingTransactionsFromServer().catch(() => liveAccountingTransactions),
          fetchDailyCashClosuresFromServer().catch(() => liveDailyCashClosures),
          fetchClubOperationsConfigFromServer().catch(() => null),
          fetchLiveMessagesFromServer(true, authUser.uid).catch(() => liveMessages),
          fetchLiveMemberInvoicesFromServer(true, authUser.uid).catch(() => liveMemberInvoices),
        ]);
      setLiveMemberInvoices(freshInvoices);
      setLiveMembers(freshMembers);
      setLiveAccountingTransactions(freshTxs);
      setLiveDailyCashClosures(freshClosures);
      if (freshConfig) setLiveOperationsConfig(freshConfig);
      setLiveMessages(freshMsgs);
      setAuthNotice({
        tone: 'success',
        message: `Nube sincronizada (${authUser.email}): ${freshMembers.length} socios, ${freshTxs.length} cobros y ${freshClosures.length} cierres Z actualizados.`,
      });
      return { count: freshMembers.length };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo consultar la nube de Firebase.';
      setAuthError(msg);
      return { count: liveMembers.length, error: msg };
    } finally {
      setIsRefreshingMembers(false);
    }
  };

  const handleCreateWalkInMember = async (
    input: WalkInMemberCreateInput
  ): Promise<{ savedToCloud: boolean; member: LiveGymMember }> => {
    const assignedNumber =
      input.memberNumber ??
      computeNextMemberNumber(
        [...liveMembers, ...localDemoMembers],
        effectiveOperationsConfig.nextMemberNumber
      );
    const enrichedInput: WalkInMemberCreateInput = {
      ...input,
      memberNumber: assignedNumber,
    };

    const advanceCounter = async () => {
      const nextCounter = assignedNumber + 1;
      setState((prev) => ({
        ...prev,
        clubOperationsConfig: {
          ...prev.clubOperationsConfig,
          nextMemberNumber: nextCounter,
        },
      }));
      if (authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))) {
        try {
          await saveClubOperationsConfig({
            onDutyCoachId: effectiveOperationsConfig.onDutyCoachId,
            shiftNote: effectiveOperationsConfig.shiftNote,
            nextMemberNumber: nextCounter,
            cashOpeningDateIso: effectiveOperationsConfig.cashOpeningDateIso,
            cashOpeningAtMs: effectiveOperationsConfig.cashOpeningAtMs,
            cashOpeningByName: effectiveOperationsConfig.cashOpeningByName,
            cashFloatEur: effectiveOperationsConfig.cashFloatEur,
            updatedByUid: authUser.uid,
          });
        } catch {
          // Ignore counter cloud sync failure
        }
      }
    };

    const recordAutoAccountingSaleForAlta = (createdMember: LiveGymMember) => {
      if (input.feeStatus !== 'al-dia') return;
      const baseAmount =
        typeof input.monthlyFee === 'number' && input.monthlyFee > 0
          ? input.monthlyFee
          : getDefaultMonthlyFeeForTier(input.tier);
      const finalAmount =
        typeof input.initialPaidAmountEur === 'number' && input.initialPaidAmountEur > 0
          ? input.initialPaidAmountEur
          : baseAmount;
      if (finalAmount <= 0) return;

      const now = new Date();
      const dateIso = getLocalDateIso(now);
      const discountPct = input.isFamilyOrCouple ? 10 : 0;
      const packsCount = (input.activityPacks ?? []).filter(
        (p) => p.discipline !== 'Acceso Sala'
      ).length;
      const conceptLabel =
        packsCount > 0
          ? `Alta ${input.tier} + ${packsCount} Bono(s) Toro`
          : `Alta socio · ${input.tier}${input.isFamilyOrCouple ? ' (-10% Pareja/Familia)' : ''}`;

      const autoTx: AccountingTransaction = {
        id: `tx_alta_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        receiptNumber: buildNextReceiptNumber(dateIso, mergedAccountingTransactions),
        dateIso,
        timeLabel: formatTimeHHmm(now),
        memberId: createdMember.id,
        memberCode: createdMember.memberCode,
        memberName: createdMember.name,
        category: mapTierToSaleCategory(input.tier),
        concept: conceptLabel,
        paymentMethod: input.paymentMethod ?? 'tarjeta',
        baseAmountEur: baseAmount > 0 ? baseAmount : finalAmount,
        discountPct,
        discountLabel: input.isFamilyOrCouple ? 'Pareja / Familia -10%' : undefined,
        finalAmountEur: finalAmount,
        status: 'cobrada',
        source: 'alta',
        recordedByName:
          authUser?.displayName || authUser?.email || 'Dirección FitnessDreams',
        notes: `Cobro automático al dar de alta socio #${String(assignedNumber).padStart(3, '0')}`,
        createdAtMs: now.getTime(),
      };
      void handleRecordAccountingSale(autoTx);
    };

    const effectiveAdmin = Boolean(
      authUser && (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email)))
    );
    if (effectiveAdmin && authUser) {
      if (!isLiveAdmin) {
        setIsLiveAdmin(true);
      }
      setAuthError(null);
      try {
        const created = await createWalkInPilotMember(enrichedInput);
        await advanceCounter();
        // Optimistically prepend so Reception PC and Coach Javi show the new member immediately
        setLiveMembers((prev) => [created, ...prev.filter((m) => m.id !== created.id)]);
        // Auto-sync Alta payment straight into Gestión accounting ledger
        recordAutoAccountingSaleForAlta(created);
        // Auto-detect if this new member came from a Courtesy Guest Pass and credit +150 referral points
        const matchedReferralPass = findMatchingReferralGuestPass(mergedGuestPasses, {
          email: input.email,
          name: input.name,
        });
        if (matchedReferralPass) {
          void handleConvertGuestPassToMember(matchedReferralPass, {
            id: created.id,
            name: created.name,
          });
          setAuthNotice({
            tone: 'success',
            message: `🎁 Referido detectado: ${created.name} vino invitado por ${matchedReferralPass.inviterName || 'un socio'}. Se han sumado +${REFERRAL_CONVERSION_POINTS} puntos canjeables automáticamente.`,
          });
        }
        // Verify full list from Firebase server in background
        void fetchAllLiveMembersFromServer()
          .then((serverMembers) => {
            const hasCreated = serverMembers.some((m) => m.id === created.id);
            setLiveMembers(hasCreated ? serverMembers : [created, ...serverMembers]);
          })
          .catch(() => {
            // Keep optimistic created member visible
          });
        return { savedToCloud: true, member: created };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo guardar el socio en la nube de Firebase.';
        setAuthError(msg);
        throw err;
      }
    }
    const localId = `local_pilot_${Date.now()}`;
    const resolvedFee =
      typeof input.initialPaidAmountEur === 'number' && input.initialPaidAmountEur > 0
        ? input.initialPaidAmountEur
        : typeof input.monthlyFee === 'number' && input.monthlyFee > 0
          ? input.monthlyFee
          : getDefaultMonthlyFeeForTier(input.tier);
    const created: LiveGymMember = {
      id: localId,
      uid: localId,
      memberNumber: assignedNumber,
      memberCode: formatSequentialMemberCode(assignedNumber) || generateMemberCodeFromUid(localId),
      name: input.name,
      alias: input.alias?.trim() || getDisplayAlias(undefined, input.name),
      avatarUrl: input.avatarUrl,
      tier: input.tier,
      goal: 'Alta en recepción',
      feeStatus: input.feeStatus,
      monthlyFee: resolvedFee,
      billingDay: input.billingDay ?? 5,
      loyaltyPoints: 0,
      activityPacks: input.activityPacks ?? [],
      streakDays: 0,
      totalCheckIns: 0,
      lastCheckInLabel: 'Alta en mostrador (local)',
      daysSinceLastVisit: 0,
      outreachStatus: 'pendiente',
      assignedCoach: input.assignedCoach,
      isRealMember: true,
      privacyConsents: input.privacyConsents,
      phone: input.phone,
      email: input.email,
    };
    setState((prev) => ({
      ...prev,
      walkInMembers: [created, ...prev.walkInMembers],
      clubOperationsConfig: {
        ...prev.clubOperationsConfig,
        nextMemberNumber: assignedNumber + 1,
      },
    }));
    recordAutoAccountingSaleForAlta(created);
    const localReferralMatch = findMatchingReferralGuestPass(mergedGuestPasses, {
      email: input.email,
      name: input.name,
    });
    if (localReferralMatch) {
      void handleConvertGuestPassToMember(localReferralMatch, {
        id: created.id,
        name: created.name,
      });
    }
    return { savedToCloud: false, member: created };
  };

  const effectiveCoachId = appConfig.lockedCoachId ?? state.activeCoachId;
  const activeCoach =
    COACH_TEAM.find((c) => c.id === effectiveCoachId) ?? COACH_TEAM[0];

  const handleSelectCoach = (coachId: string) => {
    if (appConfig.lockedCoachId) return;
    setState((prev) => ({
      ...prev,
      activeCoachId: coachId,
    }));
  };

  const handleCompleteRegistration = async (data: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
    receptionEmailLink?: MemberEmailLink | null;
    privacyConsents: MemberPrivacyConsents;
  }) => {
    const matchedLink = data.receptionEmailLink ?? receptionEmailLink;
    const cleanAlias = matchedLink
      ? getDisplayAlias(matchedLink.alias || data.alias, matchedLink.name)
      : getDisplayAlias(data.alias, data.name);
    const assignedTier = matchedLink?.tier || state.profile.tier || 'Socio Club';
    const rawNum = data.memberNumberInput?.trim() || '';
    const explicitNum = matchedLink?.memberNumber
      ? matchedLink.memberNumber
      : rawNum
        ? extractNumberFromMemberCode(rawNum) ?? undefined
        : undefined;
    const explicitCode = matchedLink?.memberCode
      ? matchedLink.memberCode
      : explicitNum
        ? formatSequentialMemberCode(explicitNum)
        : rawNum
          ? sanitizeMemberCode(rawNum)
          : undefined;
    const finalName = matchedLink?.name || data.name;
    const finalEmail = matchedLink?.email || data.email;
    const finalPhone = matchedLink?.phone || data.phone;
    const finalGoal = matchedLink?.goal || data.goal;

    setState((prev) => {
      const nextProfile: MemberProfile = {
        ...prev.profile,
        isRegistered: true,
        name: finalName,
        alias: cleanAlias,
        email: finalEmail,
        phone: finalPhone,
        goal: finalGoal,
        avatarUrl: data.avatarUrl,
        privacyConsents: data.privacyConsents,
        ...(explicitNum ? { memberNumber: explicitNum } : {}),
        ...(explicitCode ? { founderNumber: explicitCode } : {}),
        ...(matchedLink
          ? {
              tier: matchedLink.tier,
              feeStatus: matchedLink.feeStatus,
              monthlyFee: matchedLink.monthlyFee,
              billingDay: matchedLink.billingDay ?? prev.profile.billingDay,
              paidUntilDateIso: matchedLink.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
              lockerNumber: matchedLink.lockerNumber ?? prev.profile.lockerNumber,
              activityPacks:
                Array.isArray(matchedLink.activityPacks) &&
                matchedLink.activityPacks.length > 0
                  ? matchedLink.activityPacks
                  : prev.profile.activityPacks,
              registeredByReception: true,
              receptionSourceId: matchedLink.memberId,
              linkedEmailKey: matchedLink.emailKey,
            }
          : {
              feeStatus: 'pendiente' as FeeStatus,
              monthlyFee: 0,
              paidUntilDateIso: undefined,
            }),
      };
      return {
        ...prev,
        profile: nextProfile,
        leaderboard: prev.leaderboard.map((entry) =>
          entry.isCurrentUser
            ? {
                ...entry,
                memberName: finalName,
                memberAlias: cleanAlias,
                avatarUrl: data.avatarUrl,
              }
            : entry
        ),
        strengthLeaderboard: prev.strengthLeaderboard.map((entry) =>
          entry.isCurrentUser
            ? {
                ...entry,
                memberName: finalName,
                memberAlias: cleanAlias,
                avatarUrl: data.avatarUrl,
              }
            : entry
        ),
      };
    });
    setEditingProfile(false);
    setWorkspaceMode('socio');
    setActiveTab('inicio');

    // Keep member notifications ON by default without manual toggle chrome
    if (getNotificationPermissionState() === 'default') {
      void requestGymNotificationPermission().then((perm) => {
        setNotificationPermission(perm);
        if (perm === 'granted' && authUser) {
          void registerDeviceForBackgroundPush({ user: authUser, isLiveAdmin });
        }
      });
    }

    if (authUser) {
      autoCreatedSelfUidRef.current = authUser.uid;
      try {
        const synced = matchedLink
          ? await claimReceptionMemberWithGoogle(
              authUser,
              matchedLink,
              data.avatarUrl || authUser.photoURL || undefined,
              data.privacyConsents
            )
          : await upsertSignedInMemberProfile(authUser, {
              name: finalName,
              alias: cleanAlias,
              email: finalEmail,
              phone: finalPhone,
              goal: finalGoal,
              tier: assignedTier,
              avatarUrl: data.avatarUrl || authUser.photoURL || undefined,
              memberNumber: explicitNum,
              memberCode: explicitCode,
              privacyConsents: data.privacyConsents,
            });
        setReceptionEmailLink(null);
        setLiveMemberSelfReadyId(synced.id);
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            memberId: synced.id,
            name: synced.name,
            alias: synced.alias || cleanAlias,
            email: synced.email || finalEmail,
            phone: synced.phone || finalPhone,
            goal: synced.goal,
            avatarUrl: synced.avatarUrl || data.avatarUrl,
            memberNumber: synced.memberNumber ?? prev.profile.memberNumber,
            founderNumber: synced.memberCode,
            feeStatus: synced.feeStatus,
            tier: synced.tier,
            monthlyFee: synced.monthlyFee,
            billingDay: synced.billingDay ?? prev.profile.billingDay,
            paidUntilDateIso: synced.paidUntilDateIso ?? prev.profile.paidUntilDateIso,
            lockerNumber: synced.lockerNumber ?? prev.profile.lockerNumber,
            qrBlocked: Boolean(synced.qrBlocked),
            qrBlockedReason: synced.qrBlockedReason,
            qrBlockedAtIso: synced.qrBlockedAtIso,
            qrBlockedBy: synced.qrBlockedBy,
            registeredByReception:
              synced.registeredByReception ?? prev.profile.registeredByReception,
            receptionSourceId: synced.receptionSourceId ?? prev.profile.receptionSourceId,
            linkedEmailKey: synced.linkedEmailKey ?? prev.profile.linkedEmailKey,
            privacyConsents: synced.privacyConsents ?? data.privacyConsents,
          },
        }));
        if (isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email))) {
          setLiveMembers((prev) => [synced, ...prev.filter((m) => m.id !== synced.id)]);
        } else {
          void dispatchBackgroundPush({
            user: authUser,
            targetType: 'staff',
            title: matchedLink
              ? `Socio de recepción activó su App · ${synced.name}`
              : `Nuevo socio registrado · ${synced.name}`,
            body: `${synced.name} (@${cleanAlias} · ${synced.memberCode}) ya está activo en la App de Socio.`,
            url: '/?mode=direccion',
            icon: '/icon-direccion-192.png',
            tag: `fd-member-${synced.id}`,
          });
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Tu perfil se guardó en este dispositivo, pero falló la sincronización con la nube.'
        );
      }
    }
  };

  const handleUpdatePrivacyConsents = async (params: {
    consents: MemberPrivacyConsents;
    clearRealPhoto?: boolean;
  }): Promise<{ savedToCloud: boolean; error?: string }> => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        privacyConsents: params.consents,
        avatarUrl: params.clearRealPhoto ? BULL_AVATAR_URL : prev.profile.avatarUrl,
      },
      ...(params.clearRealPhoto
        ? {
            leaderboard: prev.leaderboard.map((entry) =>
              entry.isCurrentUser ? { ...entry, avatarUrl: BULL_AVATAR_URL } : entry
            ),
            strengthLeaderboard: prev.strengthLeaderboard.map((entry) =>
              entry.isCurrentUser ? { ...entry, avatarUrl: BULL_AVATAR_URL } : entry
            ),
          }
        : {}),
    }));

    if (authUser) {
      try {
        await updateMemberPrivacyConsentsInCloud({
          memberId: authUser.uid,
          privacyConsents: params.consents,
          clearRealPhoto: params.clearRealPhoto,
          linkedEmailKey: state.profile.linkedEmailKey,
        });
        return { savedToCloud: true };
      } catch (err) {
        return {
          savedToCloud: false,
          error: err instanceof Error ? err.message : 'No se pudo sincronizar en la nube.',
        };
      }
    }
    return { savedToCloud: false };
  };

  const handleSubmitArcoRequest = async (params: {
    rightType: PrivacyArcoRightType;
    details: string;
  }): Promise<{ savedToCloud: boolean; request?: PrivacyArcoRequest; error?: string }> => {
    const memberId = authUser?.uid || state.profile.memberId || 'local-member';
    const memberCode = state.profile.founderNumber || 'FD-0001';
    const memberName = state.profile.name || 'Socio FitnessDreams';
    const memberEmail = authUser?.email || state.profile.email;

    if (authUser) {
      try {
        const created = await submitPrivacyArcoRequestInCloud({
          memberId: authUser.uid,
          memberCode,
          memberName,
          memberEmail,
          rightType: params.rightType,
          details: params.details,
        });
        setLivePrivacyRequests((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
        return { savedToCloud: true, request: created };
      } catch (err) {
        return {
          savedToCloud: false,
          error: err instanceof Error ? err.message : 'Error enviando solicitud RGPD.',
        };
      }
    }

    const now = new Date();
    const deadline = new Date(now.getTime());
    deadline.setDate(deadline.getDate() + 30);
    const localReq: PrivacyArcoRequest = {
      id: `local_arco_${Date.now()}`,
      memberId,
      memberCode,
      memberName,
      memberEmail,
      rightType: params.rightType,
      details: params.details,
      status: 'pendiente',
      createdAtIso: now.toISOString(),
      deadlineDateIso: deadline.toISOString().slice(0, 10),
    };
    setLocalPrivacyRequests((prev) => [localReq, ...prev]);
    return { savedToCloud: false, request: localReq };
  };

  const handleUpdatePrivacyRequestStatus = async (params: {
    requestId: string;
    status: 'pendiente' | 'en-proceso' | 'completada';
    resolutionNote?: string;
  }): Promise<void> => {
    const resolvedByName = authUser?.displayName || authUser?.email || 'Dirección FitnessDreams';
    const resolvedAtIso = params.status === 'completada' ? new Date().toISOString() : undefined;
    setLivePrivacyRequests((prev) =>
      prev.map((r) =>
        r.id === params.requestId
          ? {
              ...r,
              status: params.status,
              resolutionNote: params.resolutionNote ?? r.resolutionNote,
              resolvedByName,
              resolvedAtIso: resolvedAtIso ?? r.resolvedAtIso,
            }
          : r
      )
    );
    setLocalPrivacyRequests((prev) =>
      prev.map((r) =>
        r.id === params.requestId
          ? {
              ...r,
              status: params.status,
              resolutionNote: params.resolutionNote ?? r.resolutionNote,
              resolvedByName,
              resolvedAtIso: resolvedAtIso ?? r.resolvedAtIso,
            }
          : r
      )
    );
    if (authUser && isLiveAdmin && !params.requestId.startsWith('local_arco_')) {
      await updatePrivacyArcoRequestStatusInCloud({
        requestId: params.requestId,
        status: params.status,
        resolutionNote: params.resolutionNote,
        resolvedByName,
      });
    }
  };

  const handleSaveProfileFromModal = async (updates: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
  }): Promise<{ savedToCloud: boolean; memberCode?: string; error?: string }> => {
    const isReceptionLocked = Boolean(state.profile.registeredByReception);
    const cleanAlias = isReceptionLocked
      ? state.profile.alias
      : getDisplayAlias(updates.alias, updates.name);
    const cleanEmail = isReceptionLocked
      ? state.profile.email
      : updates.email.trim() || state.profile.email || authUser?.email || '';
    const rawNum = updates.memberNumberInput?.trim() || '';
    const explicitNum = isReceptionLocked
      ? state.profile.memberNumber
      : rawNum
        ? extractNumberFromMemberCode(rawNum) ?? undefined
        : undefined;
    const explicitCode = isReceptionLocked
      ? state.profile.founderNumber
      : explicitNum
        ? formatSequentialMemberCode(explicitNum)
        : rawNum
          ? sanitizeMemberCode(rawNum)
          : undefined;
    const nextFounderNumber = explicitCode || state.profile.founderNumber;

    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isRegistered: true,
        ...(isReceptionLocked
          ? { avatarUrl: updates.avatarUrl }
          : {
              name: updates.name,
              alias: cleanAlias,
              email: cleanEmail,
              phone: updates.phone,
              goal: updates.goal,
              avatarUrl: updates.avatarUrl,
              ...(explicitNum ? { memberNumber: explicitNum } : {}),
              founderNumber: nextFounderNumber,
            }),
      },
      leaderboard: prev.leaderboard.map((entry) =>
        entry.isCurrentUser
          ? {
              ...entry,
              memberName: isReceptionLocked ? prev.profile.name : updates.name,
              memberAlias: cleanAlias,
              avatarUrl: updates.avatarUrl,
            }
          : entry
      ),
      strengthLeaderboard: prev.strengthLeaderboard.map((entry) =>
        entry.isCurrentUser
          ? {
              ...entry,
              memberName: isReceptionLocked ? prev.profile.name : updates.name,
              memberAlias: cleanAlias,
              avatarUrl: updates.avatarUrl,
            }
          : entry
      ),
    }));

    if (!authUser) {
      return {
        savedToCloud: false,
        memberCode: nextFounderNumber,
        error: 'Conecta tu cuenta Google arriba para sincronizar estos cambios con Dirección.',
      };
    }

    try {
      const synced = await upsertSignedInMemberProfile(authUser, {
        name: isReceptionLocked ? state.profile.name : updates.name,
        alias: cleanAlias,
        email: cleanEmail,
        phone: isReceptionLocked ? state.profile.phone : updates.phone,
        goal: isReceptionLocked ? state.profile.goal : updates.goal,
        tier: state.profile.tier,
        avatarUrl: updates.avatarUrl || authUser.photoURL || undefined,
        memberNumber: explicitNum,
        memberCode: explicitCode,
      });
      setLiveMemberSelfReadyId(synced.id);
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          memberId: synced.id,
          name: synced.name,
          alias: synced.alias || cleanAlias,
          email: synced.email || cleanEmail,
          phone: synced.phone || (isReceptionLocked ? prev.profile.phone : updates.phone),
          goal: synced.goal,
          avatarUrl: synced.avatarUrl || updates.avatarUrl,
          memberNumber: synced.memberNumber ?? prev.profile.memberNumber,
          founderNumber: synced.memberCode,
          feeStatus: synced.feeStatus,
          tier: synced.tier,
          monthlyFee: synced.monthlyFee,
          billingDay: synced.billingDay ?? prev.profile.billingDay,
          registeredByReception:
            synced.registeredByReception ?? prev.profile.registeredByReception,
        },
      }));
      setLiveMembers((prev) =>
        prev.some((m) => m.id === synced.id)
          ? prev.map((m) => (m.id === synced.id ? { ...m, ...synced } : m))
          : prev
      );
      return { savedToCloud: true, memberCode: synced.memberCode };
    } catch (err) {
      return {
        savedToCloud: false,
        memberCode: nextFounderNumber,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo de nuevo.',
      };
    }
  };

  // Persist offline gym locker fallback when cloud is not connected
  useEffect(() => {
    try {
      localStorage.setItem('fd_local_lockers_v1', JSON.stringify(localGymLockers));
    } catch {
      // Ignore storage quota issues
    }
  }, [localGymLockers]);

  const effectiveGymLockers = useMemo<GymLocker[]>(() => {
    const map = new Map<number, GymLocker>();
    localGymLockers.forEach((l) => map.set(l.lockerNumber, l));
    liveGymLockers.forEach((l) => map.set(l.lockerNumber, l));
    return Array.from(map.values()).sort((a, b) => a.lockerNumber - b.lockerNumber);
  }, [localGymLockers, liveGymLockers]);

  const memberOwnRentedLockers = useMemo<GymLocker[]>(() => {
    return findMemberRentedLockers(effectiveGymLockers, {
      id: authUser?.uid || state.profile.memberId,
      uid: authUser?.uid,
      memberCode: state.profile.founderNumber,
      memberNumber: state.profile.memberNumber,
      lockerNumber: state.profile.lockerNumber,
    });
  }, [
    effectiveGymLockers,
    authUser?.uid,
    state.profile.memberId,
    state.profile.founderNumber,
    state.profile.memberNumber,
    state.profile.lockerNumber,
  ]);

  const handleRentGymLocker = async (params: {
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
  }): Promise<{ savedToCloud: boolean; locker: GymLocker }> => {
    const optimistic: GymLocker = {
      lockerId: formatLockerId(params.lockerNumber),
      lockerNumber: params.lockerNumber,
      status: 'alquilada',
      memberId: params.memberId,
      memberCode: params.memberCode,
      memberNumber: params.memberNumber,
      memberName: params.memberName,
      monthlyPriceEur: params.monthlyPriceEur,
      billingMonthKey: params.billingMonthKey,
      rentedSinceIso: params.rentedSinceIso,
      lastReceiptNumber: params.lastReceiptNumber,
      notes: params.notes,
      updatedAtLabel: new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setLocalGymLockers((prev) => [
      ...prev.filter((l) => l.lockerNumber !== params.lockerNumber),
      optimistic,
    ]);
    if (
      params.memberId &&
      (params.memberId === authUser?.uid || params.memberId === state.profile.memberId)
    ) {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          lockerNumber: params.lockerNumber,
        },
      }));
    }
    if (authUser && isLiveAdmin) {
      const saved = await rentGymLockerInCloud({
        ...params,
        updatedByUid: authUser.uid,
      });
      setLiveGymLockers((prev) => [
        ...prev.filter((l) => l.lockerNumber !== saved.lockerNumber),
        saved,
      ]);
      return { savedToCloud: true, locker: saved };
    }
    return { savedToCloud: false, locker: optimistic };
  };

  const handleReleaseGymLocker = async (
    lockerNumber: number
  ): Promise<{ savedToCloud: boolean; locker: GymLocker }> => {
    const previousLocker = effectiveGymLockers.find((l) => l.lockerNumber === lockerNumber);
    const releasedLocal: GymLocker = {
      lockerId: formatLockerId(lockerNumber),
      lockerNumber,
      status: 'disponible',
      monthlyPriceEur: DEFAULT_LOCKER_PRICE_EUR,
      updatedAtLabel: new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setLocalGymLockers((prev) => [
      ...prev.filter((l) => l.lockerNumber !== lockerNumber),
      releasedLocal,
    ]);
    if (state.profile.lockerNumber === lockerNumber) {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          lockerNumber: undefined,
        },
      }));
    }
    if (authUser && isLiveAdmin) {
      const saved = await releaseGymLockerInCloud({
        lockerNumber,
        previousMemberId: previousLocker?.memberId,
        updatedByUid: authUser.uid,
      });
      setLiveGymLockers((prev) => [
        ...prev.filter((l) => l.lockerNumber !== saved.lockerNumber),
        saved,
      ]);
      return { savedToCloud: true, locker: saved };
    }
    return { savedToCloud: false, locker: releasedLocal };
  };

  const handleRedeemLoyaltyReward = (
    reward: LoyaltyReward
  ): { success: boolean; message: string } => {
    const result = redeemLoyaltyPoints(state.profile.loyaltyPoints, reward.pointsCost);
    if (!result.success) {
      return {
        success: false,
        message: `Te faltan ${reward.pointsCost - state.profile.loyaltyPoints} pts para canjear «${reward.title}». Presenta tu QR en cada compra para acumular puntos.`,
      };
    }
    const voucherCode = `FD-CANJE-${Math.floor(1000 + Math.random() * 8999)}`;
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        loyaltyPoints: result.remainingPoints,
        pointsHistory: [
          {
            id: `pts-red-${Date.now()}`,
            label: `Canjeado: ${reward.title}`,
            category: 'Canje',
            pointsDelta: -reward.pointsCost,
            dateLabel: 'Hoy',
          },
          ...prev.profile.pointsHistory,
        ],
        redeemedVouchers: [
          {
            id: `vch-${Date.now()}`,
            code: voucherCode,
            title: reward.title,
            pointsSpent: reward.pointsCost,
            createdAt: 'Hoy',
          },
          ...prev.profile.redeemedVouchers,
        ],
      },
    }));
    return {
      success: true,
      message: `Canje confirmado (${voucherCode}). Enseña este código en Fit Café o Recepción para recoger tu premio.`,
    };
  };

  const handleQuickDemoEnter = () => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isRegistered: true,
      },
    }));
    setEditingProfile(false);
    setWorkspaceMode('socio');
  };

  const handleEnterOwnerPanelFromStart = () => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isRegistered: true,
      },
    }));
    setEditingProfile(false);
    setWorkspaceMode('direccion');
  };

  const handleSetFeeStatus = (status: FeeStatus) => {
    setState((prev) => {
      const renewedPaidUntil =
        status === 'al-dia' && isMembershipExpiredByDate(prev.profile.paidUntilDateIso)
          ? computeDefaultPaidUntilDateIso('mensualidad')
          : prev.profile.paidUntilDateIso;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          feeStatus: status,
          paidUntilDateIso: renewedPaidUntil,
        },
      };
    });
  };

  const handleToggleHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId ? { ...h, completed: !h.completed } : h
      ),
    }));
  };

  const handleCheckIn = () => {
    if (
      resolveEffectiveFeeStatus(
        reconciledMemberProfile.feeStatus,
        reconciledMemberProfile.paidUntilDateIso
      ) === 'pendiente'
    ) {
      return;
    }
    const now = new Date();
    const formatted = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const todayDayIdx = getMondayBasedDayIndex(now);

    setState((prev) => {
      if (prev.profile.checkedInToday) return prev;
      const nextDays = [...prev.profile.weeklyDaysDone];
      nextDays[todayDayIdx] = true;
      const incremented = incrementConstancyCounters(prev.profile);
      const toroAccessRes = consumeGymAccessToroToken(prev.profile.activityPacks);

      return {
        ...prev,
        profile: {
          ...incremented,
          activityPacks: toroAccessRes.consumed ? toroAccessRes.updated : prev.profile.activityPacks,
          checkedInToday: true,
          lastCheckInTime: formatted,
          streakDays: prev.profile.streakDays + 1,
          weeklyDaysDone: nextDays,
        },
        habits: prev.habits.map((h) =>
          h.id === 'hab-1' ? { ...h, completed: true } : h
        ),
      };
    });
  };

  const handleLoadCoachRoutine = (routine: CoachRoutine) => {
    const mappedExercises = buildActiveExercisesFromCoachRoutine(routine, getMachineByCode);

    setState((prev) => ({
      ...prev,
      activeWorkoutTitle: routine.title,
      activeExercises: mappedExercises,
    }));
    setWorkspaceMode('socio');
    setActiveTab('entreno');
  };

  const handleSendCoachRoutine = (routine: CoachRoutine) => {
    setState((prev) => ({
      ...prev,
      coachRoutines: [routine, ...prev.coachRoutines],
    }));

    if (authUser && isLiveAdmin) {
      void publishLiveRoutine({
        authorUid: authUser.uid,
        targetMemberId: routine.targetMemberId ?? 'all',
        targetMemberName: routine.targetMemberName,
        targetMemberCode: routine.targetMemberCode,
        title: routine.title,
        frequency: routine.frequency,
        dayLabel: routine.dayLabel,
        coachId: routine.coachId,
        coachName: routine.coachName,
        coachRole: routine.coachRole,
        goal: routine.goal,
        coachMessage: routine.coachMessage,
        machineCodes: routine.exercises.map((e) => e.machineCode),
        exercises: routine.exercises,
        cardioBlock: routine.cardioBlock,
      }).then(() => {
        const targetId = routine.targetMemberId ?? 'all';
        void dispatchBackgroundPush({
          user: authUser,
          targetType: targetId === 'all' ? 'all-members' : 'member',
          targetMemberId: targetId === 'all' ? undefined : targetId,
          title: `Nueva rutina de Coach ${routine.coachName}`,
          body: `${routine.frequency}: ${routine.title}. Pulsa para abrirla en Entreno.`,
          url: '/',
          icon: '/icon-pedestal-192.png',
          tag: `fd-routine-${routine.id}`,
        });
      });
    }
  };

  const handleAddMachineToWorkout = (machine: TeljuMachine) => {
    const isCardio = machine.trackingMode === 'cardio';
    const newExercise: ActiveExercise = {
      id: `ex-${machine.code}-${Date.now()}`,
      machineCode: machine.code,
      machineName: machine.name,
      category: machine.category,
      trackingMode: machine.trackingMode,
      muscleGroup: machine.muscleGroup,
      restSeconds: isCardio ? 60 : 90,
      coachNote: machine.tip,
      sets: isCardio
        ? [
            {
              id: `s1-${Date.now()}`,
              weightKg: 8,
              reps: 15,
              rir: 2,
              completed: false,
              previous: 'Primera vez',
            },
          ]
        : [
            {
              id: `s1-${Date.now()}`,
              weightKg: machine.category === 'Mancuernas y Barra' ? 16 : machine.isPlateLoaded ? 40 : 30,
              reps: 12,
              rir: 2,
              completed: false,
              previous: 'Primera vez',
            },
            {
              id: `s2-${Date.now() + 1}`,
              weightKg: machine.category === 'Mancuernas y Barra' ? 16 : machine.isPlateLoaded ? 40 : 30,
              reps: 10,
              rir: 1,
              completed: false,
              previous: 'Primera vez',
            },
          ],
    };

    setState((prev) => ({
      ...prev,
      activeExercises: [...prev.activeExercises, newExercise],
    }));
  };

  const handleFinishWorkout = (summary: {
    title: string;
    totalVolumeKg: number;
    totalSets: number;
    durationMin: number;
  }) => {
    const now = new Date();
    const dateIso = formatLocalDateIso(now);
    const dayOfWeekIndex = getMondayBasedDayIndex(now);
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const dateLabel = `${WEEK_FULL_LABELS[dayOfWeekIndex]} ${dd}/${mm}`;

    const built = buildExerciseSnapshotsFromActive(state.activeExercises);
    const resolvedTitle =
      summary.title.trim() ||
      (built.muscleGroups.length > 0
        ? `Entreno ${built.muscleGroups.slice(0, 2).join(' + ')}`
        : 'Entrenamiento del día');
    const finalTotalSets = summary.totalSets > 0 ? summary.totalSets : built.effectiveCompletedSets;
    const finalTotalVolume =
      summary.totalVolumeKg > 0 ? summary.totalVolumeKg : built.effectiveVolumeKg;
    const finalDurationMin =
      summary.durationMin > 0
        ? summary.durationMin
        : Math.max(25, finalTotalSets * 4 + built.effectiveCardioMin);

    const trainedMuscleGroups: MuscleGroup[] =
      built.muscleGroups.length > 0 ? built.muscleGroups : ['Core / Funcional'];
    const trainedExerciseNames = built.snapshots
      .map((ex) => ex.machineName)
      .filter(Boolean)
      .slice(0, 14);

    const completed: CompletedWorkout = {
      id: `cw-${Date.now()}`,
      title: resolvedTitle,
      dateLabel,
      dateIso,
      timeLabel,
      dayOfWeekIndex,
      muscleGroups: trainedMuscleGroups,
      exercises: built.snapshots,
      exerciseSummaries: built.summaries,
      totalVolumeKg: finalTotalVolume,
      totalSets: finalTotalSets,
      durationMin: finalDurationMin,
    };

    setState((prev) => {
      const nextDays = [...prev.profile.weeklyDaysDone];
      nextDays[dayOfWeekIndex] = true;
      const alreadyLoggedToday = prev.completedWorkouts.some((w) => w.dateIso === dateIso);
      const updatedProfile = alreadyLoggedToday
        ? prev.profile
        : incrementConstancyCounters(prev.profile);

      return {
        ...prev,
        completedWorkouts: [completed, ...prev.completedWorkouts],
        profile: {
          ...updatedProfile,
          weeklyDaysDone: nextDays,
        },
        habits: prev.habits.map((h) =>
          h.id === 'hab-1' ? { ...h, completed: true } : h
        ),
        activeWorkoutTitle: '',
        activeExercises: [],
      };
    });

    setRequestedRingDateIso(dateIso);
    setActiveTab('inicio');

    if (authUser) {
      void logLiveWorkoutSession({
        memberId: authUser.uid,
        memberName: state.profile.name,
        title: resolvedTitle,
        dateIso,
        timeLabel,
        muscleGroups: trainedMuscleGroups,
        exerciseNames: trainedExerciseNames,
        exerciseSummaries: built.summaries,
        totalSets: finalTotalSets,
        totalVolumeKg: finalTotalVolume,
        durationMin: finalDurationMin,
      }).catch(() => {
        // Keep local workout log intact if offline
      });
    }
  };

  const handleRepeatCompletedWorkout = (workout: CompletedWorkout) => {
    if (!workout.exercises || workout.exercises.length === 0) return;
    const restoredExercises: ActiveExercise[] = workout.exercises.map((ex, idx) => {
      const machine = getMachineByCode(ex.machineCode);
      const isCardio = ex.trackingMode === 'cardio';
      return {
        id: `rep-${ex.machineCode}-${Date.now()}-${idx}`,
        machineCode: ex.machineCode,
        machineName: ex.machineName,
        category: machine?.category ?? (isCardio ? 'Cardio' : 'Máquinas Telju'),
        trackingMode: ex.trackingMode,
        muscleGroup: ex.muscleGroup,
        restSeconds: isCardio ? 60 : 90,
        coachNote: machine?.tip,
        sets: ex.sets.map((s, sIdx) => ({
          id: `rep-set-${Date.now()}-${idx}-${sIdx}`,
          weightKg: s.weightKg,
          reps: s.reps,
          rir: 2,
          completed: false,
          previous: isCardio ? `Nivel ${s.weightKg} · ${s.reps} min` : `${s.weightKg} kg × ${s.reps}`,
        })),
      };
    });

    setState((prev) => ({
      ...prev,
      activeWorkoutTitle: workout.title,
      activeExercises: restoredExercises,
    }));
    setWorkspaceMode('socio');
    setActiveTab('entreno');
  };

  // 100% real reconciled class attendance (ZERO fictitious enrolled counts)
  const reconciledClasses = useMemo(
    () => reconcileRealClassBookings(state.classes, liveClassBookings, authUser?.uid),
    [state.classes, liveClassBookings, authUser?.uid]
  );

  const handleBookClass = (classId: string): string | null => {
    const target = reconciledClasses.find((c) => c.id === classId);
    if (!target) return 'Clase no encontrada.';
    if (target.isBookedByUser) return null;
    if (target.bookedCount >= target.capacity) {
      return 'Esta clase está completa. Elige otro horario de la semana.';
    }
    const accessCheck = evaluateMemberClassDisciplineAccess({
      profile: reconciledMemberProfile,
      discipline: target.discipline,
      paymentHistory: memberPaymentHistory,
    });
    if (!accessCheck.allowed) {
      return accessCheck.reason;
    }
    setState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, isBookedByUser: true } : c
      ),
    }));

    if (authUser) {
      void syncLiveClassBooking({
        memberId: authUser.uid,
        memberName: state.profile.name,
        memberAlias: getDisplayAlias(state.profile.alias, state.profile.name),
        memberCode: sanitizeMemberCode(state.profile.founderNumber),
        classId: target.id,
        classTitle: target.title,
        discipline: target.discipline,
        day: target.day,
        time: target.time,
      }).catch(() => {
        // Keep local booking intact if offline
      });
    }

    // Automatic martial-arts booking message to Sensei Pepe / Coach Diego + instant "OK, let's fight!!!" reply
    const disciplineCoachId = getDisciplineCoachId(target.discipline);
    if (
      disciplineCoachId &&
      (target.discipline === 'Jiu-Jitsu' || target.discipline === 'Boxeo')
    ) {
      const martialDiscipline = target.discipline;
      const coachProfile = DISCIPLINE_COACH_PROFILES[disciplineCoachId];
      const coachSettings = loadDisciplineCoachSettings(martialDiscipline);
      const studentBookingMsg = buildStudentBookingMartialMessage(martialDiscipline, target);
      const autoReplyMsg = buildCoachAutoReplyMessage(
        martialDiscipline,
        state.profile.name,
        coachSettings.autoReplyText
      );

      void handleSendDirectMessage({
        coachId: disciplineCoachId,
        memberId: 'current-user',
        senderRole: 'member',
        senderName: state.profile.name,
        senderAvatar: state.profile.avatarUrl,
        kind: 'text',
        text: studentBookingMsg,
        topicTag: 'Seguimiento',
      }).then(() => {
        if (!coachSettings.autoReplyEnabled) return;
        const now = new Date();
        const timeLabel = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        const replyPayload: Omit<DirectMessage, 'id' | 'timestampLabel'> = {
          coachId: disciplineCoachId,
          memberId: 'current-user',
          senderRole: 'coach',
          senderName: coachProfile.name,
          senderAvatar:
            disciplineCoachId === 'coach-jiujitsu' ? PEPE_SENSEI_AVATAR : COACH_BOXEO_AVATAR,
          kind: 'text',
          text: autoReplyMsg,
          topicTag: 'Seguimiento',
        };
        if (authUser && isLiveAdmin) {
          void handleSendDirectMessage(replyPayload);
        } else {
          setState((prev) => ({
            ...prev,
            directMessages: [
              ...prev.directMessages,
              {
                ...replyPayload,
                id: `auto_reply_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                timestampLabel: timeLabel,
              },
            ],
          }));
        }
      });
    }

    return null;
  };

  const handleCancelClass = (classId: string, reason: string): string | null => {
    const target = reconciledClasses.find((c) => c.id === classId);
    if (!target || !target.isBookedByUser) return 'No tienes reserva activa en esta clase.';
    const cleanReason = reason.trim();
    if (cleanReason.length < 3) return 'Indica el motivo para anular tu plaza.';
    const now = new Date();
    const record: ClassCancellationRecord = {
      id: `can-${Date.now()}`,
      classId: target.id,
      classTitle: target.title,
      discipline: target.discipline,
      dayTime: `${target.day} · ${target.time}`,
      reason: cleanReason,
      cancelledAt: `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`,
    };
    setState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, isBookedByUser: false } : c
      ),
      classCancellations: [record, ...prev.classCancellations].slice(0, 12),
    }));

    if (authUser) {
      void cancelLiveClassBooking({
        memberId: authUser.uid,
        classId: target.id,
        cancelReason: cleanReason,
      }).catch(() => {
        // Keep local cancellation intact if offline
      });
    }
    return null;
  };

  const handleNewClubLeaderAlert = (title: string, body: string) => {
    setIncomingAlert({
      id: `leader-${Date.now()}`,
      title,
      body,
      actionLabel: 'Ver Ranking',
      target: 'socio-club',
    });
    playNotificationChime();
    vibrateIncomingAlert();
    void showGymNotification({
      title,
      body,
      tag: `fd-leader-${Date.now()}`,
    });
    if (authUser && isLiveAdmin) {
      void dispatchBackgroundPush({
        user: authUser,
        targetType: 'all-members',
        title,
        body,
        url: '/',
        tag: `fd-leader-${Date.now()}`,
      });
    }
  };

  const handleLogChallengeAttempt = (
    weightKg: number,
    durationSec: number,
    judgeCoachName: string
  ) => {
    setState((prev) => {
      const displayAlias = getDisplayAlias(prev.profile.alias, prev.profile.name);
      const existing = prev.leaderboard.find((e) => e.isCurrentUser);
      const newScore = weightKg * durationSec;
      const existingScore = existing ? existing.weightKg * existing.durationSec : 0;

      if (existing && newScore <= existingScore) {
        return {
          ...prev,
          leaderboard: prev.leaderboard.map((e) =>
            e.isCurrentUser
              ? {
                  ...e,
                  memberName: prev.profile.name,
                  memberAlias: displayAlias,
                  avatarUrl: prev.profile.avatarUrl,
                  verifiedByCoach: judgeCoachName,
                  dateLabel: 'Hoy (mejor conservada)',
                }
              : e
          ),
        };
      }

      const withoutMine = prev.leaderboard.filter((e) => !e.isCurrentUser);
      const updatedMine: ChallengeAttempt = {
        id: `ch-user-${Date.now()}`,
        memberName: prev.profile.name,
        memberAlias: displayAlias,
        memberTag: prev.profile.founderNumber,
        avatarUrl: prev.profile.avatarUrl,
        weightKg,
        durationSec,
        verifiedByCoach: judgeCoachName,
        dateLabel: 'Hoy',
        isCurrentUser: true,
      };
      return {
        ...prev,
        leaderboard: [...withoutMine, updatedMine],
      };
    });
  };

  const handleLogStrengthLift = (
    exercise: 'press-banca' | 'sentadilla',
    weightKg: number,
    reps: number,
    judgeCoachName: string
  ) => {
    setState((prev) => {
      const displayAlias = getDisplayAlias(prev.profile.alias, prev.profile.name);
      const withoutMine = prev.strengthLeaderboard.filter(
        (e) => !(e.isCurrentUser && e.exercise === exercise)
      );
      const updatedMine: StrengthLiftAttempt = {
        id: `${exercise}-user-${Date.now()}`,
        exercise,
        memberName: prev.profile.name,
        memberAlias: displayAlias,
        memberTag: prev.profile.founderNumber,
        avatarUrl: prev.profile.avatarUrl,
        weightKg,
        reps,
        verifiedByCoach: judgeCoachName,
        dateLabel: 'Hoy',
        isCurrentUser: true,
      };
      return {
        ...prev,
        strengthLeaderboard: [...withoutMine, updatedMine],
      };
    });
  };

  const mergedGuestPasses = useMemo<GuestPass[]>(() => {
    const byKey = new Map<string, GuestPass>();
    for (const p of liveGuestPasses) {
      byKey.set(p.id, p);
    }
    for (const p of state.guestPasses) {
      const exists =
        byKey.has(p.id) ||
        Array.from(byKey.values()).some((item) => item.code === p.code);
      if (!exists) {
        byKey.set(p.id, p);
      }
    }
    return Array.from(byKey.values()).sort((a, b) =>
      (b.createdAtIso || '').localeCompare(a.createdAtIso || '')
    );
  }, [liveGuestPasses, state.guestPasses]);

  const memberVisibleGuestPasses = useMemo<GuestPass[]>(() => {
    const myUid = authUser?.uid || reconciledMemberProfile.memberId;
    if (!myUid) return mergedGuestPasses;
    return mergedGuestPasses.filter(
      (p) => !p.inviterUid || p.inviterUid === myUid || p.inviterUid === 'current-user'
    );
  }, [authUser?.uid, mergedGuestPasses, reconciledMemberProfile.memberId]);

  const handleLocalGuestPassConsumed = (passId: string, usedAtIso: string) => {
    setLiveGuestPasses((prev) =>
      prev.map((p) => (p.id === passId ? { ...p, status: 'usado', usedAtIso } : p))
    );
    setState((prev) => ({
      ...prev,
      guestPasses: prev.guestPasses.map((p) =>
        p.id === passId ? { ...p, status: 'usado', usedAtIso } : p
      ),
    }));
  };

  const handleMarkGuestPassEmailSent = async (passId: string) => {
    const sentAtIso = new Date().toISOString();
    if (authUser && isLiveAdmin) {
      try {
        await markLiveGuestPassEmailSentInCloud(passId);
      } catch (err) {
        console.warn('[FitnessDreams] Aviso actualizando envío email pase cortesía:', err);
      }
    }
    setLiveGuestPasses((prev) =>
      prev.map((p) => (p.id === passId ? { ...p, emailSent: true, emailSentAtIso: sentAtIso } : p))
    );
    setState((prev) => ({
      ...prev,
      guestPasses: prev.guestPasses.map((p) =>
        p.id === passId ? { ...p, emailSent: true, emailSentAtIso: sentAtIso } : p
      ),
    }));
  };

  const handleConsumeGuestPassOnce = async (passId: string) => {
    const usedAtIso = new Date().toISOString();
    if (authUser && isLiveAdmin) {
      try {
        await consumeLiveGuestPassManuallyInCloud({
          passId,
          staffUid: authUser.uid,
        });
      } catch (err) {
        console.warn('[FitnessDreams] Aviso consumiendo pase cortesía manualmente:', err);
      }
    }
    handleLocalGuestPassConsumed(passId, usedAtIso);
  };

  const handleConvertGuestPassToMember = async (
    pass: GuestPass,
    convertedMember?: { id: string; name: string }
  ): Promise<{ awardedPoints: number }> => {
    const points = REFERRAL_CONVERSION_POINTS;
    const convertedAtIso = new Date().toISOString();

    if (authUser && isLiveAdmin) {
      try {
        await convertLiveGuestPassAndAwardPointsInCloud({
          pass,
          convertedMemberId: convertedMember?.id,
          convertedMemberName: convertedMember?.name || pass.guestName,
          pointsToAward: points,
        });
      } catch (err) {
        console.warn('[FitnessDreams] Aviso convirtiendo referido en Firestore:', err);
      }
    }

    const patchPass = (p: GuestPass): GuestPass =>
      p.id === pass.id
        ? {
            ...p,
            status: 'convertido',
            convertedMemberId: convertedMember?.id,
            convertedMemberName: convertedMember?.name || pass.guestName,
            convertedAtIso,
            pointsAwarded: true,
            pointsAwardedAmount: points,
          }
        : p;

    setLiveGuestPasses((prev) => prev.map(patchPass));
    setState((prev) => {
      const isMyPass =
        !pass.inviterUid ||
        pass.inviterUid === 'current-user' ||
        pass.inviterUid === authUser?.uid ||
        pass.inviterUid === prev.profile.memberId;

      return {
        ...prev,
        guestPasses: prev.guestPasses.map(patchPass),
        profile: isMyPass
          ? {
              ...prev.profile,
              loyaltyPoints: prev.profile.loyaltyPoints + points,
              pointsHistory: [
                {
                  id: `pts_ref_${Date.now()}`,
                  label: `Invitación convertida: ${pass.guestName} se hizo socio`,
                  category: 'Invitación',
                  pointsDelta: points,
                  dateLabel: 'Hoy',
                },
                ...prev.profile.pointsHistory,
              ],
            }
          : prev.profile,
      };
    });

    // Update inviter balance optimistically in liveMembers list
    if (pass.inviterUid) {
      setLiveMembers((prev) =>
        prev.map((m) =>
          m.id === pass.inviterUid || m.uid === pass.inviterUid
            ? { ...m, loyaltyPoints: (m.loyaltyPoints ?? 0) + points }
            : m
        )
      );
    }

    // Send automatic congratulatory message from Reception in chat
    const congratsText = buildReferralPointsAwardedReply({
      memberName: pass.inviterName || reconciledMemberProfile.name,
      guestName: convertedMember?.name || pass.guestName,
      points,
    });
    const targetMemberId = pass.inviterUid || authUser?.uid || 'current-user';
    if (authUser && isLiveAdmin) {
      void handleSendDirectMessage({
        coachId: 'recepcion',
        memberId: targetMemberId,
        senderRole: 'coach',
        senderName: 'Recepción y Dirección',
        senderAvatar: '/icon-direccion-192.png',
        kind: 'text',
        text: congratsText,
        topicTag: 'Gestión / Cuotas',
      });
    } else {
      const now = new Date();
      const timeLabel = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setState((prev) => ({
        ...prev,
        directMessages: [
          ...prev.directMessages,
          {
            id: `auto_ref_${Date.now()}`,
            coachId: 'recepcion',
            memberId: targetMemberId,
            senderRole: 'coach',
            senderName: 'Recepción y Dirección',
            senderAvatar: '/icon-direccion-192.png',
            kind: 'text',
            text: congratsText,
            timestampLabel: timeLabel,
            topicTag: 'Gestión / Cuotas',
          },
        ],
      }));
    }

    return { awardedPoints: points };
  };

  const handleCreateGuestPass = async (input: {
    guestName: string;
    guestEmail: string;
  }) => {
    const cleanGuest = input.guestName.trim().replace(/\s+/g, ' ');
    const cleanEmail = input.guestEmail.trim().toLowerCase();
    const passId = `gp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const passCode = generateGuestPassCode();
    const qrPayload = buildGuestPassQrPayload(passCode);
    const nowIso = new Date().toISOString();
    const monthKey = getGuestPassMonthKey();
    const memberUid = authUser?.uid || reconciledMemberProfile.memberId || 'current-user';
    const memberCode = sanitizeMemberCode(reconciledMemberProfile.founderNumber);

    const newPass: GuestPass = {
      id: passId,
      code: passCode,
      qrPayload,
      guestName: cleanGuest,
      guestEmail: cleanEmail,
      inviterUid: memberUid,
      inviterName: reconciledMemberProfile.name,
      inviterCode: memberCode,
      createdAt: 'Hoy',
      createdAtIso: nowIso,
      monthKey,
      status: 'activo',
      emailSent: false,
      pointsAwarded: false,
      pointsAwardedAmount: 0,
    };

    setState((prev) => ({
      ...prev,
      guestPasses: [newPass, ...prev.guestPasses],
    }));

    let savedToCloud = false;
    if (authUser) {
      try {
        await createLiveGuestPassInCloud({
          passId,
          code: passCode,
          guestName: cleanGuest,
          guestEmail: cleanEmail,
          inviterUid: authUser.uid,
          inviterName: reconciledMemberProfile.name,
          inviterCode: memberCode,
          monthKey,
        });
        savedToCloud = true;
      } catch (err) {
        console.warn('[FitnessDreams] Aviso guardando pase cortesía en Firestore:', err);
      }
    }

    const usedCount = countGuestPassesInMonth(memberVisibleGuestPasses, monthKey) + 1;
    const requestMessageText = `🎟️ SOLICITUD PASE CORTESÍA (${usedCount}/2 este mes)\nInvitado (nombre completo): ${cleanGuest}\nCorreo del invitado: ${cleanEmail}\nSocio que invita: ${reconciledMemberProfile.name} (${memberCode})\nCódigo QR 1 uso: ${passCode}\nSolicito enviar el QR de 1 día (un solo uso) al correo del invitado y registrar control de aforo.`;

    const autoReplyText = buildReceptionGuestPassAutoReply({
      memberName: reconciledMemberProfile.name,
      guestName: cleanGuest,
      guestEmail: cleanEmail,
      passCode,
      referralPoints: REFERRAL_CONVERSION_POINTS,
    });

    try {
      await handleSendDirectMessage({
        coachId: 'recepcion',
        memberId: memberUid,
        senderRole: 'member',
        senderName: reconciledMemberProfile.name,
        kind: 'text',
        text: requestMessageText,
        topicTag: 'Gestión / Cuotas',
      });

      // Automatic Reception thank-you reply confirming the 1-use QR pass & referral points program
      const now = new Date();
      const timeLabel = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const autoReplyMsg: Omit<DirectMessage, 'id' | 'timestampLabel'> = {
        coachId: 'recepcion',
        memberId: memberUid,
        senderRole: 'coach',
        senderName: 'Recepción y Dirección',
        senderAvatar: '/icon-direccion-192.png',
        kind: 'text',
        text: autoReplyText,
        topicTag: 'Gestión / Cuotas',
      };
      if (authUser && isLiveAdmin) {
        await handleSendDirectMessage(autoReplyMsg);
      } else {
        setState((prev) => ({
          ...prev,
          directMessages: [
            ...prev.directMessages,
            {
              ...autoReplyMsg,
              id: `auto_rec_gp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestampLabel: timeLabel,
            },
          ],
        }));
      }

      return { sentToReception: true, savedToCloud, pass: newPass };
    } catch (err) {
      console.warn('[FitnessDreams] Aviso enviando pase de cortesía a Dirección:', err);
      return { sentToReception: false, savedToCloud, pass: newPass };
    }
  };

  // Owner & Coach Panel handlers
  const handleSendOutreach = (memberId: string, note: string) => {
    const now = new Date();
    const timeStr = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      clubMembers: prev.clubMembers.map((m) =>
        m.id === memberId
          ? {
              ...m,
              outreachStatus: 'contactado',
              lastOutreachNote: note,
              lastOutreachTime: timeStr,
            }
          : m
      ),
    }));
  };

  const handleMarkReactivated = (memberId: string) => {
    setState((prev) => ({
      ...prev,
      clubMembers: prev.clubMembers.map((m) =>
        m.id === memberId
          ? {
              ...m,
              outreachStatus: 'reactivado',
              daysSinceLastVisit: 0,
              lastVisitLabel: 'Hoy · Reactivado',
              streakDays: Math.max(1, m.streakDays),
            }
          : m
      ),
    }));
  };

  const handleCreateMonthlyChallenge = (data: {
    title: string;
    category: MonthlyChallengeCategory;
    targetDescription: string;
    prize: string;
    endDateLabel: string;
  }) => {
    const created: MonthlyClubChallenge = {
      id: `mc-${Date.now()}`,
      title: data.title,
      category: data.category,
      targetDescription: data.targetDescription,
      prize: data.prize,
      endDateLabel: data.endDateLabel,
      active: true,
      participantsCount: 1,
      completedCount: 0,
      joinedByUser: false,
    };
    setState((prev) => ({
      ...prev,
      monthlyChallenges: [created, ...prev.monthlyChallenges],
    }));
  };

  const handleToggleChallengeActive = (challengeId: string) => {
    setState((prev) => ({
      ...prev,
      monthlyChallenges: prev.monthlyChallenges.map((c) =>
        c.id === challengeId ? { ...c, active: !c.active } : c
      ),
    }));
  };

  const handleDeleteChallenge = (challengeId: string) => {
    setState((prev) => ({
      ...prev,
      monthlyChallenges: prev.monthlyChallenges.filter((c) => c.id !== challengeId),
    }));
  };

  const handleToggleJoinMonthlyChallenge = (challengeId: string) => {
    setState((prev) => ({
      ...prev,
      monthlyChallenges: prev.monthlyChallenges.map((c) =>
        c.id === challengeId
          ? {
              ...c,
              joinedByUser: !c.joinedByUser,
              participantsCount: c.joinedByUser
                ? Math.max(0, c.participantsCount - 1)
                : c.participantsCount + 1,
            }
          : c
      ),
    }));
  };

  // Bidirectional Member <-> Coach Messaging & Voice Audio Handler (never silently drops cloud errors)
  const handleSendDirectMessage = async (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'> & {
      memberCode?: string;
      memberName?: string;
    }
  ): Promise<SendDirectMessageResult> => {
    const now = new Date();
    const timeLabel = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const { memberCode: hintMemberCode, memberName: hintMemberName, ...baseMsg } = msg;
    const created: DirectMessage = {
      ...baseMsg,
      id: msgId,
      timestampLabel: timeLabel,
    };

    // Guard: if not signed in with Google yet, save locally and clearly tell the user
    if (!authUser) {
      setState((prev) => ({
        ...prev,
        directMessages: [...prev.directMessages, created],
      }));
      return {
        savedToCloud: false,
      };
    }

    // Guard: coach replies to other members require an authorized gym/coach Google account
    const effectiveAdmin = Boolean(
      isLiveAdmin || (authUser.emailVerified && isOwnerEmail(authUser.email))
    );
    if (msg.senderRole === 'coach' && !effectiveAdmin) {
      setState((prev) => ({
        ...prev,
        directMessages: [...prev.directMessages, created],
      }));
      return {
        savedToCloud: false,
        error: `Tu cuenta (${authUser.email}) tiene perfil de socio. Para responder como Coach a otros socios, conecta ${primaryGymEmail} o autoriza este correo en Dirección.`,
      };
    }

    setState((prev) => ({
      ...prev,
      directMessages: [...prev.directMessages, created],
    }));

    const targetMemberUid =
      msg.memberId === 'current-user' ? authUser.uid : msg.memberId;

    try {
      await sendLiveMessage({
        id: msgId,
        authorUid: authUser.uid,
        coachId: msg.coachId,
        memberId: targetMemberUid,
        memberCode: hintMemberCode,
        memberName: hintMemberName,
        senderRole: msg.senderRole === 'coach' ? 'coach' : 'socio',
        senderName: msg.senderName,
        kind: msg.kind,
        text: msg.kind === 'audio' ? msg.audioLabel || msg.text : msg.text,
        audioDataUrl:
          msg.audioUrl && msg.audioUrl.startsWith('data:') ? msg.audioUrl : undefined,
        audioDurationSec: msg.audioDurationSec,
      });

      // Ensure sender device stays subscribed for replies if permission is already granted
      if (notificationPermission === 'granted') {
        void registerDeviceForBackgroundPush({ user: authUser, isLiveAdmin });
      }

      // Dispatch closed-app background Web Push (iOS Home Screen PWA + Android + Desktop)
      const isCoachSender = msg.senderRole === 'coach';
      const isReceptionThread = msg.coachId === 'recepcion';
      const senderLabel = isCoachSender
        ? isReceptionThread
          ? 'Recepción FitnessDreams'
          : `Coach ${msg.senderName}`
        : msg.senderName || 'Socio FitnessDreams';
      const pushBody =
        msg.kind === 'audio'
          ? `Nota de voz (${Math.max(1, Math.round(msg.audioDurationSec ?? 5))}s). Pulsa para escucharla.`
          : (msg.text || 'Nuevo mensaje en FitnessDreams').slice(0, 140);
      const targetUrl = isCoachSender
        ? '/'
        : isReceptionThread
          ? '/?mode=direccion'
          : msg.coachId === 'coach-jiujitsu'
            ? '/?mode=coach-jiujitsu'
            : msg.coachId === 'coach-boxeo'
              ? '/?mode=coach-boxeo'
              : msg.coachId === 'coach-joel'
                ? '/?mode=coach-joel'
                : msg.coachId === 'coach-miguel'
                  ? '/?mode=coach-miguel'
                  : '/?mode=coach-javi';
      const targetIcon = isCoachSender
        ? '/icon-pedestal-192.png'
        : isReceptionThread
          ? '/icon-direccion-192.png'
          : msg.coachId === 'coach-jiujitsu'
            ? '/icon-coach-jiujitsu-192.png'
            : msg.coachId === 'coach-boxeo'
              ? '/icon-coach-boxeo-192.png'
              : msg.coachId === 'coach-joel'
                ? '/icon-coach-joel-192.png'
                : msg.coachId === 'coach-miguel'
                  ? '/icon-coach-miguel-192.png'
                  : '/icon-coach-javi-192.png';

      void dispatchBackgroundPush({
        user: authUser,
        targetType: isCoachSender ? 'member' : 'staff',
        targetMemberId: isCoachSender ? targetMemberUid : undefined,
        title:
          msg.kind === 'audio'
            ? `Nueva nota de voz de ${senderLabel}`
            : `Nuevo mensaje de ${senderLabel}`,
        body: pushBody,
        url: targetUrl,
        icon: targetIcon,
        tag: `fd-msg-${msgId}`,
      });

      return { savedToCloud: true };
    } catch (error) {
      const errorMsg =
        error instanceof Error
          ? error.message
          : 'No se pudo enviar el mensaje a la nube. Revisa tu conexión.';
      return {
        savedToCloud: false,
        error: errorMsg,
      };
    }
  };

  // Community Friends, QR Gym Bro, Detailed Challenges, Gym Bro Chat & Workout Sharing
  const handleFriendAction = (friendId: string, action: 'send-request' | 'accept' | 'remove') => {
    setState((prev) => ({
      ...prev,
      clubFriends: prev.clubFriends.map((f) =>
        f.id === friendId
          ? { ...f, status: transitionFriendshipStatus(f.status, action) }
          : f
      ),
    }));
  };

  const handleAddGymBroByQr = (
    memberCode: string,
    alias: string
  ): { ok: boolean; message: string } => {
    const cleanCode = sanitizeMemberCode(memberCode);
    const cleanAlias = alias.trim() || cleanCode;
    const existing = state.clubFriends.find(
      (f) => f.memberTag.toUpperCase() === cleanCode || f.alias.toLowerCase() === cleanAlias.toLowerCase()
    );
    if (existing) {
      setState((prev) => ({
        ...prev,
        clubFriends: prev.clubFriends.map((f) =>
          f.id === existing.id ? { ...f, status: 'amigo' } : f
        ),
      }));
      return {
        ok: true,
        message: `@${existing.alias} (${existing.memberTag}) ya está conectado como tu Gym Bro. ¡Ya puedes lanzarle retos y hablar por chat/audio!`,
      };
    }

    const newFriend: ClubFriendProfile = {
      id: `bro-${Date.now()}`,
      name: cleanAlias,
      alias: cleanAlias,
      memberTag: cleanCode,
      qrCode: `FD-BRO:${cleanCode}:${cleanAlias}`,
      specialty: 'Conectado por QR en sala',
      streakDays: 1,
      status: 'amigo',
    };
    setState((prev) => ({
      ...prev,
      clubFriends: [newFriend, ...prev.clubFriends],
    }));
    return {
      ok: true,
      message: `¡Conexión QR completada! @${cleanAlias} (${cleanCode}) ya es tu Gym Bro.`,
    };
  };

  const handleCreatePeerChallenge = (payload: {
    opponentId: string;
    opponentCode?: string;
    opponentName: string;
    opponentAlias: string;
    exerciseName: string;
    challengeMode: PeerChallengeMode;
    weightKg?: number;
    sets?: number;
    reps?: number;
    durationSec?: number;
    scheduledForToday: boolean;
    workoutTitle: string;
    targetGoal: string;
    stakeNote: string;
  }) => {
    const myAlias = getDisplayAlias(state.profile.alias, state.profile.name);
    const myCode = sanitizeMemberCode(
      state.profile.founderNumber ||
        (authUser ? generateMemberCodeFromUid(authUser.uid) : 'FD-0001')
    ).toUpperCase();
    const matchedFriend = state.clubFriends.find((f) => f.id === payload.opponentId);
    const resolvedOpponentCode = sanitizeMemberCode(
      payload.opponentCode || matchedFriend?.memberTag || ''
    ).toUpperCase();
    const challengeId = `gbc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const created: PeerWorkoutChallenge = {
      id: challengeId,
      challengerUid: authUser?.uid,
      challengerCode: myCode,
      challengerName: state.profile.name,
      challengerAlias: myAlias,
      opponentCode: resolvedOpponentCode || undefined,
      opponentId: payload.opponentId,
      opponentName: payload.opponentName,
      opponentAlias: payload.opponentAlias,
      direction: 'enviado',
      exerciseName: payload.exerciseName,
      challengeMode: payload.challengeMode,
      weightKg: payload.weightKg,
      sets: payload.sets,
      reps: payload.reps,
      durationSec: payload.durationSec,
      scheduledForToday: payload.scheduledForToday,
      workoutTitle: payload.workoutTitle,
      targetGoal: payload.targetGoal,
      stakeNote: payload.stakeNote,
      status: 'pendiente',
      createdAt: 'Ahora mismo',
    };
    setState((prev) => ({
      ...prev,
      peerChallenges: [created, ...prev.peerChallenges],
    }));

    if (authUser && resolvedOpponentCode) {
      void createLiveGymBroChallenge({
        challengeId,
        challengerUid: authUser.uid,
        challengerCode: myCode,
        challengerName: state.profile.name,
        challengerAlias: myAlias,
        opponentCode: resolvedOpponentCode,
        opponentName: payload.opponentName,
        opponentAlias: payload.opponentAlias,
        exerciseName: payload.exerciseName,
        challengeMode: payload.challengeMode,
        weightKg: payload.weightKg,
        sets: payload.sets,
        reps: payload.reps,
        durationSec: payload.durationSec,
        scheduledForToday: payload.scheduledForToday,
        workoutTitle: payload.workoutTitle,
        targetGoal: payload.targetGoal,
        stakeNote: payload.stakeNote,
      }).catch((err) => {
        console.warn('[FitnessDreams] Aviso enviando reto Gym Bro a la nube:', err);
      });
    }
  };

  const handlePeerChallengeAction = (
    challengeId: string,
    action: 'accept' | 'complete' | 'decline'
  ) => {
    const myAlias = getDisplayAlias(state.profile.alias, state.profile.name);
    const liveMatch = liveGymBroChallenges.find((c) => c.id === challengeId);
    const localMatch = state.peerChallenges.find((c) => c.id === challengeId);
    const targetChallenge = liveMatch ?? localMatch;
    const nextStatus = targetChallenge
      ? transitionPeerChallengeStatus(targetChallenge.status, action)
      : action === 'accept'
        ? 'aceptado'
        : action === 'decline'
          ? 'rechazado'
          : 'completado';

    setState((prev) => ({
      ...prev,
      peerChallenges: prev.peerChallenges.map((c) => {
        if (c.id !== challengeId) return c;
        if (action === 'complete') {
          return {
            ...c,
            status: nextStatus,
            winnerAlias: myAlias,
            pointsAwarded: 100,
          };
        }
        return { ...c, status: nextStatus };
      }),
    }));

    if (authUser && (liveMatch || challengeId.startsWith('gbc_'))) {
      const isOpponent = targetChallenge ? targetChallenge.direction === 'recibido' : false;
      void updateLiveGymBroChallengeStatus({
        challengeId,
        nextStatus,
        actorUid: authUser.uid,
        isOpponent,
        winnerAlias: action === 'complete' ? myAlias : undefined,
        pointsAwarded: action === 'complete' ? 100 : undefined,
      }).catch((err) => {
        console.warn('[FitnessDreams] Aviso actualizando estado reto Gym Bro:', err);
      });
    }
  };

  const handleSendGymBroMessage = (msg: Omit<GymBroMessage, 'id' | 'timestampLabel'>) => {
    const now = new Date();
    const messageId = `gbm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const matchedFriend = state.clubFriends.find((f) => f.id === msg.friendId);
    const myCode = sanitizeMemberCode(
      state.profile.founderNumber ||
        (authUser ? generateMemberCodeFromUid(authUser.uid) : 'FD-0001')
    ).toUpperCase();
    const recipientCode = sanitizeMemberCode(
      msg.recipientCode || matchedFriend?.memberTag || ''
    ).toUpperCase();

    const created: GymBroMessage = {
      ...msg,
      id: messageId,
      senderCode: myCode,
      recipientCode: recipientCode || undefined,
      timestampLabel: `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`,
    };
    setState((prev) => ({
      ...prev,
      gymBroMessages: [...prev.gymBroMessages, created],
    }));

    if (authUser && recipientCode) {
      void sendLiveGymBroMessage({
        messageId,
        senderUid: authUser.uid,
        senderCode: myCode,
        senderAlias: msg.senderAlias || getDisplayAlias(state.profile.alias, state.profile.name),
        recipientCode,
        recipientAlias: matchedFriend?.alias || matchedFriend?.name || recipientCode,
        kind: msg.kind,
        text: msg.text,
        audioDataUrl: msg.audioUrl,
        audioDurationSec: msg.audioDurationSec,
      }).catch((err) => {
        console.warn('[FitnessDreams] Aviso enviando mensaje Gym Bro a la nube:', err);
      });
    }
  };

  const handlePublishAnnouncement = async (input: {
    category: ClubAnnouncementCategory;
    title: string;
    body: string;
    scheduleLabel: string;
    djName?: string;
    djStyle?: string;
    mediaType?: ClubAnnouncementMediaType;
    mediaUrl?: string;
  }) => {
    const now = new Date();
    const created: ClubAnnouncement = {
      id: `ann-${Date.now()}`,
      category: input.category,
      title: input.title,
      body: input.body,
      scheduleLabel: input.scheduleLabel,
      djName: input.djName,
      djStyle: input.djStyle,
      mediaType: input.mediaType ?? 'none',
      mediaUrl: input.mediaUrl,
      active: true,
      createdAtLabel: `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`,
    };
    setState((prev) => ({
      ...prev,
      clubAnnouncements: [created, ...prev.clubAnnouncements],
    }));
    if (authUser && isLiveAdmin) {
      try {
        await publishClubAnnouncement({
          authorUid: authUser.uid,
          category: input.category,
          title: input.title,
          body: input.body,
          scheduleLabel: input.scheduleLabel,
          djName: input.djName,
          djStyle: input.djStyle,
          mediaType: input.mediaType ?? 'none',
          mediaUrl: input.mediaUrl,
        });
      } catch {
        // Keep local item smoothly
      }
    }
  };

  const handleUpdateAnnouncement = async (
    announcementId: string,
    updates: {
      category?: ClubAnnouncementCategory;
      title?: string;
      body?: string;
      scheduleLabel?: string;
      djName?: string;
      djStyle?: string;
      mediaType?: ClubAnnouncementMediaType;
      mediaUrl?: string;
      active?: boolean;
    }
  ) => {
    setState((prev) => ({
      ...prev,
      clubAnnouncements: prev.clubAnnouncements.map((a) =>
        a.id === announcementId ? { ...a, ...updates } : a
      ),
    }));
    if (authUser && isLiveAdmin && liveAnnouncements.some((a) => a.id === announcementId)) {
      try {
        await updateLiveClubAnnouncement(announcementId, updates);
      } catch {
        // Keep local update smoothly
      }
    }
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    setState((prev) => ({
      ...prev,
      clubAnnouncements: prev.clubAnnouncements.filter((a) => a.id !== announcementId),
    }));
    if (authUser && isLiveAdmin && liveAnnouncements.some((a) => a.id === announcementId)) {
      try {
        await deleteLiveClubAnnouncement(announcementId);
      } catch {
        // Keep local deletion smoothly
      }
    }
  };

  const handleReplySuggestion = async (
    suggestionId: string,
    replyText: string,
    repliedByName: string
  ) => {
    const cleanReply = replyText.trim();
    if (!cleanReply) return;
    setState((prev) => ({
      ...prev,
      memberSuggestions: prev.memberSuggestions.map((s) =>
        s.id === suggestionId
          ? {
              ...s,
              status: 'revisada',
              adminReply: cleanReply,
              repliedByName,
            }
          : s
      ),
    }));
    if (authUser && isLiveAdmin && liveSuggestions.some((s) => s.id === suggestionId)) {
      try {
        await replyToLiveMemberSuggestion({
          suggestionId,
          replyText: cleanReply,
          repliedByName,
        });
      } catch {
        // Keep local reply smoothly
      }
    }
  };

  const handleSubmitMemberSuggestion = async (input: {
    category: MemberSuggestionCategory;
    message: string;
    anonymous: boolean;
  }) => {
    const now = new Date();
    const alias = getDisplayAlias(state.profile.alias, state.profile.name);
    const created: MemberSuggestion = {
      id: `sug-${Date.now()}`,
      authorUid: authUser?.uid || state.profile.memberId || 'current-user',
      category: input.category,
      message: input.message,
      authorAlias: input.anonymous ? 'Anónimo' : alias,
      anonymous: input.anonymous,
      status: 'nueva',
      createdAtLabel: `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`,
    };
    setState((prev) => ({
      ...prev,
      memberSuggestions: [created, ...prev.memberSuggestions],
    }));
    if (authUser) {
      try {
        await submitLiveMemberSuggestion({
          authorUid: authUser.uid,
          authorAlias: alias,
          category: input.category,
          message: input.message,
          anonymous: input.anonymous,
        });
      } catch {
        // Keep local item smoothly
      }
    }
  };

  const handleShareWorkout = (payload: {
    workoutTitle: string;
    summary: string;
    machineCodes: string[];
    sharedWithLabel: string;
  }) => {
    const now = new Date();
    const sharedAt = `Hoy, ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const myAlias = getDisplayAlias(state.profile.alias, state.profile.name);
    const created: SharedWorkoutPost = {
      id: `sw-${Date.now()}`,
      authorId: 'current-user',
      authorName: state.profile.name,
      authorAlias: myAlias,
      authorTag: state.profile.founderNumber,
      authorAvatar: state.profile.avatarUrl,
      workoutTitle: payload.workoutTitle,
      summary: payload.summary,
      machineCodes: payload.machineCodes,
      sharedWithLabel: payload.sharedWithLabel,
      sharedAt,
      cheersCount: 1,
      cheeredByUser: true,
    };
    setState((prev) => ({
      ...prev,
      sharedWorkouts: [created, ...prev.sharedWorkouts],
    }));
  };

  const handleToggleCheerSharedWorkout = (postId: string) => {
    setState((prev) => ({
      ...prev,
      sharedWorkouts: prev.sharedWorkouts.map((post) =>
        post.id === postId
          ? {
              ...post,
              cheeredByUser: !post.cheeredByUser,
              cheersCount: post.cheeredByUser
                ? Math.max(0, post.cheersCount - 1)
                : post.cheersCount + 1,
            }
          : post
      ),
    }));
  };

  const handleLoadSharedWorkout = (post: SharedWorkoutPost) => {
    const codes = post.machineCodes.length > 0 ? post.machineCodes : ['4SHP01/0', 'MANC-01'];
    const mappedExercises: ActiveExercise[] = codes.map((code, idx) => {
      const machine = getMachineByCode(code);
      const isCardio = machine?.trackingMode === 'cardio';
      return {
        id: `shared-${post.id}-${idx}-${Date.now()}`,
        machineCode: code,
        machineName: machine ? machine.name : code,
        category: machine ? machine.category : 'Máquinas Telju',
        trackingMode: isCardio ? 'cardio' : 'strength',
        muscleGroup: machine ? machine.muscleGroup : 'Pecho',
        restSeconds: isCardio ? 60 : 90,
        coachNote: `Entreno compartido por tu amigo ${post.authorName}`,
        sets: isCardio
          ? [
              {
                id: `sh-s-${idx}-0-${Date.now()}`,
                weightKg: 8,
                reps: 15,
                rir: 2,
                completed: false,
                previous: 'Nivel 8 · 15 min',
              },
            ]
          : Array.from({ length: 3 }, (_, sIdx) => ({
              id: `sh-s-${idx}-${sIdx}-${Date.now()}`,
              weightKg: machine?.category === 'Mancuernas y Barra' ? 18 : 50,
              reps: 10,
              rir: 2,
              completed: false,
              previous: `${machine?.category === 'Mancuernas y Barra' ? 18 : 50} kg × 10`,
            })),
      };
    });

    setState((prev) => ({
      ...prev,
      activeWorkoutTitle: `${post.workoutTitle} (de ${post.authorName})`,
      activeExercises: mappedExercises,
    }));
    setWorkspaceMode('socio');
    setActiveTab('entreno');
  };

  const isAiStudioPrivateDevHost =
    typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('ais-dev-') ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');
  const isStrictlyJoseOwnerEmail = Boolean(
    authUser?.emailVerified &&
      authUser.email?.trim().toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase(),
  );
  const canAccessPrivateJoseDossier = isAiStudioPrivateDevHost || isStrictlyJoseOwnerEmail;

  const closePrivateJoseDossier = () => {
    setIsPrivateJoseDossierOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('privado')) {
        url.searchParams.delete('privado');
        window.history.replaceState({}, '', url.toString());
      }
    }
  };

  const privateJoseDossierLauncher = canAccessPrivateJoseDossier ? (
    <button
      type="button"
      onClick={() => setIsPrivateJoseDossierOpen(true)}
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-[#06080D]/95 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg backdrop-blur-md transition hover:border-[#00A8FF] hover:text-white cursor-pointer"
      title="Borrador privado del Dossier Ejecutivo para Javi (oculto para el resto de usuarios)"
    >
      <Lock className="h-3.5 w-3.5 text-amber-300" />
      <span>Borrador Privado · Dossier Javi</span>
    </button>
  ) : null;

  if (isPrivateJoseDossierOpen) {
    if (!canAccessPrivateJoseDossier) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#06080D] p-6 text-center text-slate-100">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#0D121B] p-6">
            <Lock className="mx-auto h-8 w-8 text-amber-300" />
            <h1 className="text-lg font-bold text-white">Borrador Privado Restringido</h1>
            <p className="text-xs leading-relaxed text-slate-400">
              Este documento está en revisión privada y solo es accesible desde la cuenta personal
              del propietario.
            </p>
            <button
              type="button"
              onClick={closePrivateJoseDossier}
              className="inline-flex items-center justify-center rounded-lg bg-[#00A8FF] px-4 py-2 text-xs font-bold text-[#04070D] cursor-pointer"
            >
              Volver a FitnessDreams
            </button>
          </div>
        </div>
      );
    }

    return <ExecutiveLaunchDossierPanel onClose={closePrivateJoseDossier} />;
  }

  // Dedicated Mobile QR Camera Photo Capture Mode (?mode=foto&session=...)
  if (workspaceMode === 'foto') {
    return (
      <PhotoCaptureMobileView
        sessionId={mobilePhotoParams.sessionId}
        memberName={mobilePhotoParams.memberName}
        authUser={authUser}
        isLiveAdmin={isLiveAdmin}
        isSigningIn={isSigningIn}
        onSignInGoogle={handleSignInGoogle}
        onGoToDireccion={() => setWorkspaceMode('direccion')}
      />
    );
  }

  const prependRecordedAccessLog = (log: LiveAccessLog | undefined) => {
    if (!log) return;
    setLiveAccessLogs((prev) => {
      if (prev.some((existing) => existing.id === log.id)) return prev;
      return [log, ...prev];
    });
  };

  const handleHardwareAccessScan = async (
    rawQr: string,
    gateMode: AccessGateMode = 'auto'
  ): Promise<TurnstileScanOutcome | null> => {
    const trimmed = rawQr.trim();
    if (!trimmed) return null;
    const gateTag =
      gateMode === 'entrada'
        ? 'Puerta Entrada'
        : gateMode === 'salida'
          ? 'Puerta Salida'
          : 'Auto E/S';
    const outcome = await verifyAndLogTurnstileScan({
      rawQr: trimmed,
      scannerLabel: `Lector Tera HW0001 (${gateTag})`,
      scannerUser: authUser,
      isLiveAdmin,
      localFallbackMembers:
        reconciledLiveMembers.length > 0 ? reconciledLiveMembers : reconciledLocalDemoMembers,
      accountingTransactions: mergedAccountingTransactions,
      localGuestPasses: mergedGuestPasses,
      onLocalGuestPassConsumed: handleLocalGuestPassConsumed,
      gateMode,
      recentAccessLogs: liveAccessLogs,
    });
    prependRecordedAccessLog(outcome.recordedLog);
    return outcome;
  };

  const handleManualMemberExit = async (member: InsideMemberPresence): Promise<void> => {
    try {
      const log = await recordManualMemberExit({
        memberId: member.memberId,
        memberUid: member.memberUid,
        memberName: member.memberName,
        memberCode: member.memberCode,
        scannerUser: authUser,
        isLiveAdmin,
      });
      prependRecordedAccessLog(log);
    } catch (error) {
      console.error('[FitnessDreams] Error registrando salida manual:', error);
    }
  };

  // Full-screen Spare Phone / USB Hardware Turnstile QR Scanner Mode (?mode=lector)
  if (workspaceMode === 'lector') {
    return (
      <>
        <TurnstileScannerView
          authUser={authUser}
          isLiveAdmin={isLiveAdmin}
          isSigningIn={isSigningIn}
          authError={authError}
          authNotice={authNotice}
          onDismissAuthError={() => setAuthError(null)}
          onDismissAuthNotice={() => setAuthNotice(null)}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onRefreshLiveMembers={handleRefreshLiveMembers}
          isRefreshingMembers={isRefreshingMembers}
          liveMembers={reconciledLiveMembers}
          localFallbackMembers={reconciledLocalDemoMembers}
          liveAccessLogs={liveAccessLogs}
          accountingTransactions={mergedAccountingTransactions}
          localGuestPasses={mergedGuestPasses}
          onLocalGuestPassConsumed={handleLocalGuestPassConsumed}
          onLocalScanRecorded={(outcome) => prependRecordedAccessLog(outcome.recordedLog)}
          staffEmployees={state.staffEmployees}
          onStaffQrClock={handleStaffQrClock}
          onPurchasePointsAwarded={handlePurchasePointsAwarded}
          onOpenScannerVideoTutorial={() =>
            setAppTutorialModal({ appKey: 'lector-qr', tab: 'video' })
          }
          onExitScanner={() => setWorkspaceMode('direccion')}
        />
        <AppTutorialModal
          isOpen={appTutorialModal !== null}
          appKey={appTutorialModal?.appKey ?? 'lector-qr'}
          initialTab={appTutorialModal?.tab ?? 'video'}
          onClose={() => setAppTutorialModal(null)}
        />
      </>
    );
  }

  // Dedicated Independent External Discipline Coach Apps (?mode=coach-jiujitsu & ?mode=coach-boxeo)
  // External contractors: ZERO access to Dirección or gym staff switchers.
  if (workspaceMode === 'coach-jiujitsu' || workspaceMode === 'coach-boxeo') {
    const activeDiscipline = workspaceMode === 'coach-jiujitsu' ? 'Jiu-Jitsu' : 'Boxeo';
    return (
      <>
        <DisciplineCoachAppView
          discipline={activeDiscipline}
          classes={reconciledClasses}
          liveClassBookings={liveClassBookings}
          liveMembers={reconciledLiveMembers}
          currentMemberProfile={{
            id: authUser?.uid || state.profile.memberId || 'current-user',
            name: state.profile.name,
            avatarUrl: state.profile.avatarUrl,
            memberCode: sanitizeMemberCode(state.profile.founderNumber),
          }}
          directMessages={mergedDirectMessages}
          onSendDirectMessage={handleSendDirectMessage}
          staffEmployees={state.staffEmployees}
          staffTimeLogs={mergedStaffTimeLogs}
          onManualStaffClock={(emp) => handleStaffClockToggle(emp, 'manual')}
          authUser={authUser}
          isLiveAdmin={isLiveAdmin}
          isSigningIn={isSigningIn}
          onSignInGoogle={handleSignInGoogle}
        />
        <PWAEntryManager appId={workspaceMode} />
      </>
    );
  }

  // Strict isolation: ONLY Coach and Dirección standalone apps get staff workspace switching.
  // Regular members opening App Socio (/) NEVER see Coach or Dirección buttons.
  const isStartedFromCoachApp =
    standaloneAppId === 'coach-javi' ||
    standaloneAppId === 'coach-joel' ||
    standaloneAppId === 'coach-miguel';
  const isStartedFromDireccionApp = standaloneAppId === 'direccion';
  const canUseStaffWorkspaceSwitcher = isStartedFromCoachApp || isStartedFromDireccionApp;
  const staffCoachLabel = isStartedFromCoachApp ? appConfig.shortName : 'Coach';

  // App Socio: clean single-button Google login until signed in and synced
  const requiresSocioGoogleAccess =
    workspaceMode === 'socio' &&
    !canUseStaffWorkspaceSwitcher &&
    (!authReady || !authUser || !state.profile.isRegistered);

  if (requiresSocioGoogleAccess || !state.profile.isRegistered || editingProfile) {
    return (
      <>
        {canUseStaffWorkspaceSwitcher && (
          <div className="bg-[#0D1422] border-b border-amber-400/40 px-3 sm:px-6 py-2">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-amber-200">
                Acceso rápido Staff · {appConfig.shortName}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile(false);
                    setWorkspaceMode('coach');
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Volver a {staffCoachLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile(false);
                    setWorkspaceMode('direccion');
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  Ir a Dirección
                </button>
              </div>
            </div>
          </div>
        )}
        <RegistrationView
          initialProfile={state.profile}
          authUser={authUser}
          authReady={authReady}
          isSigningIn={isSigningIn}
          authError={authError}
          authNeedsBrowserHelp={authNeedsBrowserHelp}
          receptionEmailLink={receptionEmailLink}
          checkingReceptionLink={checkingReceptionLink}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onCompleteRegistration={handleCompleteRegistration}
          onQuickDemoEnter={handleQuickDemoEnter}
        />
        <PWAEntryManager appId="socio" />
        {privateJoseDossierLauncher}
      </>
    );
  }

  const bookedClasses = reconciledClasses.filter((c) => c.isBookedByUser);
  const mergedPeerChallenges: PeerWorkoutChallenge[] = (() => {
    const seen = new Set<string>();
    const combined: PeerWorkoutChallenge[] = [];
    for (const c of liveGymBroChallenges) {
      seen.add(c.id);
      combined.push(c);
    }
    for (const c of state.peerChallenges) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        combined.push(c);
      }
    }
    return combined;
  })();

  const mergedGymBroMessages: GymBroMessage[] = (() => {
    const myCode = sanitizeMemberCode(state.profile.founderNumber || '').toUpperCase();
    const seen = new Set<string>();
    const combined: GymBroMessage[] = [];
    for (const m of liveGymBroMessages) {
      const isSelf =
        (Boolean(authUser) && m.senderUid === authUser!.uid) ||
        (Boolean(myCode) && sanitizeMemberCode(m.senderCode).toUpperCase() === myCode);
      const peerCode = sanitizeMemberCode(isSelf ? m.recipientCode : m.senderCode).toUpperCase();
      const matchedFriend = state.clubFriends.find(
        (f) => sanitizeMemberCode(f.memberTag).toUpperCase() === peerCode
      );
      const friendId = matchedFriend?.id || (peerCode ? `bro-code-${peerCode}` : 'unknown-bro');
      seen.add(m.id);
      combined.push({
        id: m.id,
        friendId,
        senderCode: m.senderCode,
        recipientCode: m.recipientCode,
        senderRole: isSelf ? 'self' : 'bro',
        senderAlias: m.senderAlias,
        kind: m.kind,
        text: m.text,
        audioUrl: m.audioDataUrl,
        audioDurationSec: m.audioDurationSec,
        timestampLabel: m.timestampLabel,
      });
    }
    for (const m of state.gymBroMessages) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        combined.push(m);
      }
    }
    return combined;
  })();

  const todayPeerChallenges = mergedPeerChallenges.filter(
    (c) =>
      c.scheduledForToday &&
      (c.status === 'pendiente' || c.status === 'aceptado')
  );
  // Strict 4-app isolation: App Socio NEVER shows staff/reception/coach tools (even if an admin tests `/`).
  const showReceptionToolbar = workspaceMode === 'direccion';

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F1F5F9] flex flex-col">
      {/* 4-App Color-Coded Top Header: Blue (Socio) · Amber + Coach Photo (Javi / Joel) · Gold/Emerald (Dirección) */}
      <header
        className={`sticky top-0 z-30 h-14 md:h-16 bg-[#06080D]/95 backdrop-blur-md border-b-2 transition-colors ${
          workspaceMode === 'coach'
            ? 'border-amber-500/70'
            : workspaceMode === 'direccion'
              ? 'border-amber-400/70'
              : 'border-[#00A8FF]/35'
        }`}
      >
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Lockup + Unmistakable Per-App Identity Badge */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (workspaceMode === 'socio') {
                  setActiveTab('inicio');
                }
              }}
              aria-label="Ir a inicio de FitnessDreams"
              className="flex items-center whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="hidden sm:inline-flex">
                <BrandLogo variant="navbar" size={38} />
              </span>
              <span className="inline-flex sm:hidden">
                <BrandLogo variant="mark" size={34} />
              </span>
            </button>
            {workspaceMode === 'coach' && (
              <span className="inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2 sm:pr-2.5 py-1 rounded-xl bg-amber-500/18 border border-amber-500/50 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-200 whitespace-nowrap shrink-0">
                <img
                  src={isStartedFromCoachApp ? appConfig.icon192Href : '/icon-coach-javi-192.png'}
                  alt={staffCoachLabel}
                  className="w-6 h-6 rounded-lg object-cover object-top border border-amber-400/70 shrink-0"
                />
                <span>{staffCoachLabel}</span>
              </span>
            )}
            {workspaceMode === 'direccion' && (
              <span className="inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2 sm:pr-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/55 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-200 whitespace-nowrap shrink-0">
                <img
                  src="/icon-direccion-192.png"
                  alt="Dirección FitnessDreams"
                  className="w-6 h-6 rounded-lg object-cover border border-amber-400/70 shrink-0"
                />
                <span className="hidden md:inline">Recepción · Dirección</span>
                <span className="md:hidden">Dirección</span>
              </span>
            )}
          </div>

          {/* Zone 2: 5 concise single-line nav links (desktop >= 1024px, App Socio ONLY) */}
          {workspaceMode === 'socio' && (
            <nav
              aria-label="Navegación principal"
              className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium shrink-0"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-[#33C1FF] border-b-2 border-[#00A8FF]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: App-Specific Primary Action + Install / Video / PDF Cluster */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            {workspaceMode === 'socio' ? (
              <>
                <PWAInstallButton compact appId="socio" />
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'socio', tab: 'video' })}
                  aria-label="Ver vídeo tutorial App Socio"
                  title="Vídeo Tutorial App Socio (Voz Enceladus)"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-[#0D1624] hover:bg-[#00A8FF]/20 border border-[#00A8FF]/45 text-[#33C1FF] hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'socio', tab: 'pdf' })}
                  aria-label="Abrir guía PDF App Socio"
                  title="Guía Completa PDF App Socio"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-[#0D1624] hover:bg-white/10 border border-white/15 text-slate-200 hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAccessModalOpen(true)}
                  className={`min-h-[38px] px-2.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    reconciledMemberProfile.qrBlocked ||
                    resolveEffectiveFeeStatus(
                      reconciledMemberProfile.feeStatus,
                      reconciledMemberProfile.paidUntilDateIso
                    ) === 'pendiente'
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-[#04070D]'
                  }`}
                >
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Pase QR</span>
                  <span className="sm:hidden">QR</span>
                </button>
              </>
            ) : workspaceMode === 'coach' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceMode('socio');
                    setActiveTab('inicio');
                  }}
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="hidden sm:inline">App Socio</span>
                  <span className="sm:hidden">Socio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('direccion')}
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Dirección</span>
                </button>
                <PWAInstallButton compact appId={standaloneAppId} />
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'coach', tab: 'video' })}
                  aria-label="Ver vídeo tutorial App Coach"
                  title="Vídeo Tutorial App Coach (Voz Enceladus)"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-[#0D1624] hover:bg-[#00A8FF]/20 border border-[#00A8FF]/45 text-[#33C1FF] hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'coach', tab: 'pdf' })}
                  aria-label="Abrir guía PDF App Coach"
                  title="Guía Completa PDF App Coach"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-[#0D1624] hover:bg-white/10 border border-white/15 text-slate-200 hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </>
            ) : (
              <>
                {canUseStaffWorkspaceSwitcher && (
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('coach')}
                    className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="hidden sm:inline">
                      {isStartedFromCoachApp ? `Volver a ${appConfig.shortName}` : 'Ir a Coach'}
                    </span>
                    <span className="sm:hidden">Coach</span>
                  </button>
                )}
                {canUseStaffWorkspaceSwitcher && (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceMode('socio');
                      setActiveTab('inicio');
                    }}
                    className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl bg-[#00A8FF]/20 hover:bg-[#00A8FF]/35 border border-[#00A8FF]/55 text-[#33C1FF] hover:text-white text-[11px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">App Socio</span>
                    <span className="sm:hidden">Socio</span>
                  </button>
                )}
                <PWAInstallButton compact appId="direccion" />
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'direccion', tab: 'video' })}
                  aria-label="Ver vídeo tutorial App Dirección"
                  title="Vídeo Tutorial App Dirección (Voz Enceladus)"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-amber-500/12 hover:bg-amber-500/24 border border-amber-400/45 text-amber-200 hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAppTutorialModal({ appKey: 'direccion', tab: 'pdf' })}
                  aria-label="Abrir guía PDF App Dirección"
                  title="Guía Completa PDF App Dirección"
                  className="min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg bg-[#0D121B] hover:bg-white/10 border border-amber-400/30 text-amber-100 hover:text-white text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('lector')}
                  className="min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04070D] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Lector QR</span>
                  <span className="sm:hidden">QR</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Staff-only quick return bar when Coach/Dirección switches to App Socio (100% hidden for normal members) */}
      {canUseStaffWorkspaceSwitcher && workspaceMode === 'socio' && (
        <div
          role="region"
          aria-label="Cambio rápido de modo Staff"
          className="sticky top-14 md:top-16 z-20 bg-[#0D1422]/95 backdrop-blur-md border-b border-amber-400/45 px-3 sm:px-6 py-2"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                Viendo App Socio desde <strong className="text-white">{appConfig.shortName}</strong>
              </span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWorkspaceMode('coach')}
                className="min-h-[34px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a {staffCoachLabel}
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('direccion')}
                className="min-h-[34px] px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                Ir a Dirección
              </button>
            </div>
          </div>
        </div>
      )}

      {authError && (
        <div
          role="alert"
          className="bg-red-950/95 border-b border-red-500/50 px-4 py-3 text-xs text-red-100 flex items-center justify-between gap-3"
        >
          <span className="max-w-5xl mx-auto">{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {authNotice && (
        <div
          role="status"
          className={`border-b px-4 py-2.5 text-xs flex items-center justify-between gap-3 ${
            authNotice.tone === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/45 text-emerald-100'
              : authNotice.tone === 'warning'
                ? 'bg-amber-950/95 border-amber-500/45 text-amber-100'
                : 'bg-[#0D1A2B] border-[#00A8FF]/40 text-sky-100'
          }`}
        >
          <span className="max-w-5xl mx-auto font-medium">{authNotice.message}</span>
          <button
            type="button"
            onClick={() => setAuthNotice(null)}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Live Incoming Message / Audio / Routine / Club Leader Alert Banner */}
      {incomingAlert && (
        <div
          role="status"
          className="bg-[#00A8FF]/18 border-b border-[#00A8FF]/55 px-4 py-2.5 text-xs text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0 max-w-4xl">
            <Bell className="w-4 h-4 text-[#33C1FF] shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-white truncate">{incomingAlert.title}</p>
              <p className="text-slate-200 truncate">{incomingAlert.body}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (incomingAlert.coachId) {
                  handleSelectCoach(incomingAlert.coachId);
                }
                if (incomingAlert.target === 'socio-chat') {
                  setWorkspaceMode('socio');
                  setActiveTab('entreno');
                  setRequestedWorkoutSubtab('mensajes');
                } else if (incomingAlert.target === 'socio-rutinas') {
                  setWorkspaceMode('socio');
                  setActiveTab('entreno');
                  setRequestedWorkoutSubtab('coach');
                } else if (incomingAlert.target === 'socio-club') {
                  setWorkspaceMode('socio');
                  setActiveTab('club');
                } else if (incomingAlert.target === 'socio-perfil') {
                  setWorkspaceMode('socio');
                  setIsProfileModalOpen(true);
                } else if (incomingAlert.target === 'admin-nuevo-socio') {
                  setWorkspaceMode(workspaceModeRef.current === 'coach' ? 'coach' : 'direccion');
                } else {
                  setWorkspaceMode('coach');
                }
                setAppNotificationBadge(0);
                setIncomingAlert(null);
              }}
              className="min-h-[32px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold cursor-pointer"
            >
              {incomingAlert.actionLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                setAppNotificationBadge(0);
                setIncomingAlert(null);
              }}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 lg:pb-12 space-y-6">
        {/* Clean 1-tap notification activation for App Socio ONLY when browser permission isn't granted yet */}
        {workspaceMode === 'socio' &&
          notificationPermission !== 'granted' &&
          (notificationPermission === 'default' ||
            (typeof navigator !== 'undefined' &&
              typeof window !== 'undefined' &&
              isIosBrowserNotInstalled(
                navigator.userAgent || '',
                window.matchMedia('(display-mode: standalone)').matches ||
                  (window.navigator as unknown as { standalone?: boolean }).standalone === true
              ))) && (
            <div className="rounded-2xl bg-[#0D1624] border border-[#00A8FF]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-4 h-4 text-[#33C1FF] shrink-0" />
                <p className="text-xs text-slate-200 font-medium">
                  Activa las notificaciones para recibir mensajes y rutinas de tu Coach aunque la
                  app esté cerrada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRequestNotificationPermission()}
                className="min-h-[36px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                Activar avisos
              </button>
            </div>
          )}

        {/* CLEAN DIRECTION STATUS BAR (No Cartel A3, No Guías PDF, No Vídeos, No top Socios en riesgo) */}
        {showReceptionToolbar && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/8">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-400/35 text-xs font-bold text-amber-200">
              <UserCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Turno en sala: {effectiveOperationsConfig.onDutyCoachLabel}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(notificationPermission !== 'unsupported' ||
                (typeof navigator !== 'undefined' &&
                  typeof window !== 'undefined' &&
                  isIosBrowserNotInstalled(
                    navigator.userAgent || '',
                    window.matchMedia('(display-mode: standalone)').matches ||
                      (window.navigator as unknown as { standalone?: boolean }).standalone === true
                  ))) &&
                (notificationPermission === 'granted' ? (
                  <button
                    type="button"
                    onClick={() => void handleTestNotification()}
                    title="Notificaciones activas · Pulsa para probar"
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/45 text-emerald-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Avisos ON</span>
                  </button>
                ) : notificationPermission === 'denied' ? (
                  <span className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                    <BellOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>Avisos OFF</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRequestNotificationPermission()}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-500/18 hover:bg-amber-400 hover:text-[#04070D] border border-amber-500/55 text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>Activar avisos</span>
                  </button>
                ))}

              {authUser ? (
                <div
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border ${
                    isLiveAdmin
                      ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
                      : 'bg-amber-950/50 border-amber-500/45 text-amber-200'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isLiveAdmin ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span className="font-semibold truncate max-w-[180px] sm:max-w-[240px]">
                    {isLiveAdmin ? 'Dirección conectada' : 'Cuenta'}: {authUser.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSignOutGoogle()}
                    className="underline hover:text-white cursor-pointer shrink-0"
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => void handleSignInGoogle()}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0D121B] hover:border-emerald-400 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                  <span>
                    {isSigningIn
                      ? 'Conectando Google...'
                      : authReady
                        ? 'Conectar cuenta Dirección'
                        : 'Comprobando sesión...'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* DEDICATED COACH APPS (?mode=coach-javi, ?mode=coach-joel & ?mode=coach-miguel) */}
        {workspaceMode === 'coach' ? (
          <CoachRoutineBuilder
            isStandaloneCoachPortal
            lockedCoachId={
              appConfig.lockedCoachId === 'coach-javi' ||
              appConfig.lockedCoachId === 'coach-joel' ||
              appConfig.lockedCoachId === 'coach-miguel'
                ? appConfig.lockedCoachId
                : null
            }
            activeCoach={activeCoach}
            onSelectCoach={handleSelectCoach}
            authUser={authUser}
            isLiveAdmin={isLiveAdmin}
            isSigningIn={isSigningIn}
            primaryGymEmail={primaryGymEmail}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            liveMembers={reconciledLiveMembers}
            localDemoMembers={reconciledLocalDemoMembers}
            liveAccessLogs={liveAccessLogs}
            liveWorkoutLogs={liveWorkoutLogs}
            liveClassBookings={liveClassBookings}
            classes={reconciledClasses}
            gymLockers={effectiveGymLockers}
            currentMemberAvatarUrl={state.profile.avatarUrl}
            coachRoutines={mergedCoachRoutines}
            directMessages={mergedDirectMessages}
            onSendDirectMessage={handleSendDirectMessage}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onTestNotification={handleTestNotification}
            onSendCoachRoutine={handleSendCoachRoutine}
            onCreateWalkInMember={handleCreateWalkInMember}
            onRefreshLiveMembers={handleRefreshLiveMembers}
            isRefreshingMembers={isRefreshingMembers}
            onOpenPresentationKit={(tab) => {
              if (tab === 'coach-pdf') {
                setAppTutorialModal({ appKey: 'coach', tab: 'pdf' });
              } else if (tab === 'coach-video') {
                setAppTutorialModal({ appKey: 'coach', tab: 'video' });
              } else {
                setPresentationKitTab(tab);
              }
            }}
            clubAnnouncements={mergedClubAnnouncements}
            memberSuggestions={mergedMemberSuggestions}
            onPublishAnnouncement={handlePublishAnnouncement}
            onUpdateAnnouncement={handleUpdateAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onReplySuggestion={handleReplySuggestion}
          />
        ) : workspaceMode === 'direccion' ? (
          <AdminDashboardView
            members={state.clubMembers}
            classes={reconciledClasses}
            monthlyChallenges={state.monthlyChallenges}
            coachRoutines={mergedCoachRoutines}
            mancuernaLeaderboard={state.leaderboard}
            strengthLeaderboard={state.strengthLeaderboard}
            onSendOutreach={handleSendOutreach}
            onMarkReactivated={handleMarkReactivated}
            onCreateMonthlyChallenge={handleCreateMonthlyChallenge}
            onToggleChallengeActive={handleToggleChallengeActive}
            onDeleteChallenge={handleDeleteChallenge}
            onPreviewInMemberView={() => {
              setWorkspaceMode('socio');
              setActiveTab('club');
            }}
            memberProfile={reconciledMemberProfile}
            directMessages={mergedDirectMessages}
            onSendDirectMessage={handleSendDirectMessage}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onTestNotification={handleTestNotification}
            authUser={authUser}
            isLiveAdmin={isLiveAdmin}
            isSigningIn={isSigningIn}
            primaryGymEmail={primaryGymEmail}
            authorizedStaff={mergedAuthorizedStaff}
            onAddAuthorizedStaff={handleAddAuthorizedStaff}
            onRemoveAuthorizedStaff={handleRemoveAuthorizedStaff}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            liveMembers={reconciledLiveMembers}
            localDemoMembers={reconciledLocalDemoMembers}
            liveAccessLogs={liveAccessLogs}
            liveWorkoutLogs={liveWorkoutLogs}
            liveClassBookings={liveClassBookings}
            onToggleLiveMemberFee={handleToggleLiveMemberFee}
            onUpdateMemberReceptionSettings={handleUpdateMemberReceptionSettings}
            onUpdateMemberFullProfile={handleUpdateMemberFullProfile}
            onSetMemberQrBlock={handleSetMemberQrBlock}
            onDeleteMember={handleDeleteMember}
            onRenumberMembersCorrelatively={handleRenumberMembersCorrelatively}
            onSyncRealRosterToCloud={handleSyncRealRosterToCloud}
            onCreateWalkInMember={handleCreateWalkInMember}
            onRefreshLiveMembers={handleRefreshLiveMembers}
            isRefreshingMembers={isRefreshingMembers}
            onOpenTurnstileScanner={() => setWorkspaceMode('lector')}
            clubOperationsConfig={effectiveOperationsConfig}
            onSelectOnDutyCoach={handleSelectOnDutyCoach}
            staffEmployees={state.staffEmployees}
            staffTimeLogs={mergedStaffTimeLogs}
            onStaffClockToggle={handleStaffClockToggle}
            onAddStaffEmployee={handleAddStaffEmployee}
            onOpenDisciplineCoachApp={(mode) => setWorkspaceMode(mode)}
            clubAnnouncements={mergedClubAnnouncements}
            memberSuggestions={mergedMemberSuggestions}
            onPublishAnnouncement={handlePublishAnnouncement}
            onUpdateAnnouncement={handleUpdateAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onReplySuggestion={handleReplySuggestion}
            accountingTransactions={mergedAccountingTransactions}
            dailyCashClosures={mergedDailyCashClosures}
            memberInvoices={mergedMemberInvoices}
            cloudClosureIds={liveDailyCashClosures.map((c) => c.id)}
            accountingEmailRecipients={state.accountingEmailRecipients}
            onUpdateAccountingEmailRecipients={handleUpdateAccountingEmailRecipients}
            onRecordAccountingSale={handleRecordAccountingSale}
            onRecordGroupAccountingSales={handleRecordGroupAccountingSales}
            onLinkTransactionToMember={handleLinkTransactionToMember}
            onVoidAccountingSale={handleVoidAccountingSale}
            onSaveDailyCashClosure={handleSaveDailyCashClosure}
            onMarkClosureEmailSent={handleMarkClosureEmailSent}
            onSaveMemberInvoice={handleSaveMemberInvoice}
            onMarkMemberInvoiceEmailSent={handleMarkMemberInvoiceEmailSent}
            onOpenMorningCashRegister={handleOpenMorningCashRegister}
            gymLockers={effectiveGymLockers}
            onRentGymLocker={handleRentGymLocker}
            onReleaseGymLocker={handleReleaseGymLocker}
            onOpenGestionVideoTutorial={() =>
              setAppTutorialModal({ appKey: 'gestion', tab: 'video' })
            }
            onOpenScannerVideoTutorial={() =>
              setAppTutorialModal({ appKey: 'lector-qr', tab: 'video' })
            }
            onHardwareAccessScan={handleHardwareAccessScan}
            onManualMemberExit={handleManualMemberExit}
            privacyRequests={[...livePrivacyRequests, ...localPrivacyRequests]}
            onUpdatePrivacyRequestStatus={handleUpdatePrivacyRequestStatus}
            guestPasses={mergedGuestPasses}
            onMarkGuestPassEmailSent={handleMarkGuestPassEmailSent}
            onConsumeGuestPassOnce={handleConsumeGuestPassOnce}
            onConvertGuestPassToMember={(pass) => handleConvertGuestPassToMember(pass)}
          />
        ) : (
          <>
            {activeTab === 'inicio' && (
              <HomeView
                profile={reconciledMemberProfile}
                completedWorkouts={mergeMemberWorkoutsWithCloudLogs(
                  state.completedWorkouts,
                  liveWorkoutLogs,
                  authUser?.uid
                )}
                activeExercisesCount={state.activeExercises.length}
                latestCoachRoutine={memberVisibleCoachRoutines[0] ?? mergedCoachRoutines[0]}
                onStartCoachRoutine={handleLoadCoachRoutine}
                onRepeatCompletedWorkout={handleRepeatCompletedWorkout}
                requestedRingDateIso={requestedRingDateIso}
                onConsumeRequestedRingDateIso={() => setRequestedRingDateIso(null)}
                bookedClasses={bookedClasses}
                todayPeerChallenges={todayPeerChallenges}
                onNavigate={setActiveTab}
                onOpenAccessPass={() => setIsAccessModalOpen(true)}
                onOpenProfileModal={() => setIsProfileModalOpen(true)}
                rentedLockers={memberOwnRentedLockers}
              />
            )}

            {activeTab === 'entreno' && (
              <WorkoutView
                activeWorkoutTitle={state.activeWorkoutTitle}
                activeExercises={state.activeExercises}
                onUpdateExercises={(exercises) =>
                  setState((prev) => ({
                    ...prev,
                    activeWorkoutTitle:
                      exercises.length > 0 && !prev.activeWorkoutTitle.trim()
                        ? 'Entreno libre del día'
                        : prev.activeWorkoutTitle,
                    activeExercises: exercises,
                  }))
                }
                onFinishWorkout={handleFinishWorkout}
                todayCompletedWorkouts={mergeMemberWorkoutsWithCloudLogs(
                  state.completedWorkouts,
                  liveWorkoutLogs,
                  authUser?.uid
                ).filter((w) => w.dateIso === formatLocalDateIso())}
                onViewTodayInRing={() => {
                  setRequestedRingDateIso(formatLocalDateIso());
                  setActiveTab('inicio');
                }}
                activeCoach={activeCoach}
                onSelectCoach={handleSelectCoach}
                coachRoutines={memberVisibleCoachRoutines}
                onLoadCoachRoutine={handleLoadCoachRoutine}
                profile={reconciledMemberProfile}
                directMessages={mergedDirectMessages}
                onSendDirectMessage={handleSendDirectMessage}
                authUser={authUser}
                onSignInGoogle={handleSignInGoogle}
                notificationPermission={notificationPermission}
                onRequestNotificationPermission={handleRequestNotificationPermission}
                onTestNotification={handleTestNotification}
                requestedSubtab={requestedWorkoutSubtab}
                onConsumeRequestedSubtab={() => setRequestedWorkoutSubtab(null)}
                clubOperationsConfig={effectiveOperationsConfig}
              />
            )}

            {activeTab === 'clases' && (
              <ClassesView
                classes={reconciledClasses}
                profile={reconciledMemberProfile}
                paymentHistory={memberPaymentHistory}
                cancellationHistory={state.classCancellations}
                onBookClass={handleBookClass}
                onCancelClass={handleCancelClass}
                directMessages={mergedDirectMessages}
                onSendDirectMessage={handleSendDirectMessage}
                authUser={authUser}
                onSignInGoogle={handleSignInGoogle}
                notificationPermission={notificationPermission}
                onRequestNotificationPermission={handleRequestNotificationPermission}
                onTestNotification={handleTestNotification}
              />
            )}

            {activeTab === 'mapa' && (
              <GymMapView
                onAddMachineToWorkout={handleAddMachineToWorkout}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'club' && (
              <ClubView
                profile={reconciledMemberProfile}
                leaderboard={state.leaderboard}
                onLogChallengeAttempt={handleLogChallengeAttempt}
                strengthLeaderboard={state.strengthLeaderboard}
                onLogStrengthLift={handleLogStrengthLift}
                onNewClubLeaderAlert={handleNewClubLeaderAlert}
                monthlyChallenges={state.monthlyChallenges}
                onToggleJoinMonthlyChallenge={handleToggleJoinMonthlyChallenge}
                guestPasses={memberVisibleGuestPasses}
                onCreateGuestPass={handleCreateGuestPass}
                friends={state.clubFriends}
                peerChallenges={mergedPeerChallenges}
                gymBroMessages={mergedGymBroMessages}
                sharedWorkouts={state.sharedWorkouts}
                activeWorkoutTitle={state.activeWorkoutTitle}
                activeExercises={state.activeExercises}
                coachRoutines={state.coachRoutines}
                onFriendAction={handleFriendAction}
                onAddGymBroByQr={handleAddGymBroByQr}
                onCreatePeerChallenge={handleCreatePeerChallenge}
                onPeerChallengeAction={handlePeerChallengeAction}
                onSendGymBroMessage={handleSendGymBroMessage}
                onShareWorkout={handleShareWorkout}
                onToggleCheerSharedWorkout={handleToggleCheerSharedWorkout}
                onLoadSharedWorkout={handleLoadSharedWorkout}
                clubAnnouncements={mergedClubAnnouncements}
                memberSuggestions={mergedMemberSuggestions}
                authUid={authUser?.uid ?? null}
                onSubmitSuggestion={handleSubmitMemberSuggestion}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden lg:block border-t border-white/8 py-6">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4 text-xs text-slate-500">
          <span>FitnessDreams Benidorm · Work Your Dreams · Fuerza de voluntad y constancia</span>
          <div className="flex items-center gap-4">
            <span>Equipamiento oficial Telju Fitness · Fit Café Disco 20 kg</span>
            <button
              type="button"
              onClick={() => setIsPrivacyPolicyModalOpen(true)}
              className="text-emerald-400 hover:text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Privacidad y RGPD
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Ergonomic Bottom Navigation Bar (only on App Socio) */}
      {workspaceMode === 'socio' && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#06080D]/95 backdrop-blur-md border-t border-[#00A8FF]/25"
        >
          <div className="grid grid-cols-5 h-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                    isActive ? 'text-[#00A8FF]' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Gym Access QR / NFC Modal with Real Scannable QR & Red Overdue Fee Alarm */}
      <AccessPassModal
        isOpen={isAccessModalOpen}
        onClose={() => setIsAccessModalOpen(false)}
        profile={reconciledMemberProfile}
        authUserUid={authUser?.uid ?? null}
        onCheckIn={handleCheckIn}
        isCloudSynced={Boolean(authUser)}
      />

      {/* Member Profile Modal: Datos + Alias + Pagos + Bonos + Puntos + Privacidad RGPD */}
      <MemberProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        profile={reconciledMemberProfile}
        authUser={authUser}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        paymentHistory={memberPaymentHistory}
        invoices={memberOwnInvoices}
        issuerCif={effectiveOperationsConfig.issuerCif}
        onRefreshPayments={handleRefreshMemberPayments}
        rentedLockers={memberOwnRentedLockers}
        completedWorkouts={mergeMemberWorkoutsWithCloudLogs(
          state.completedWorkouts,
          liveWorkoutLogs,
          authUser?.uid
        )}
        classes={state.classes}
        privacyRequests={[...livePrivacyRequests, ...localPrivacyRequests]}
        onSaveProfile={handleSaveProfileFromModal}
        onUpdatePrivacyConsents={handleUpdatePrivacyConsents}
        onSubmitArcoRequest={handleSubmitArcoRequest}
        onRedeemReward={handleRedeemLoyaltyReward}
        onOpenQrPass={() => {
          setIsProfileModalOpen(false);
          setIsAccessModalOpen(true);
        }}
      />

      <PrivacyPolicyModal
        isOpen={isPrivacyPolicyModalOpen}
        onClose={() => setIsPrivacyPolicyModalOpen(false)}
        issuerCif={effectiveOperationsConfig.issuerCif}
      />

      {/* Global Opening Kit Modal (A3 Poster QR + PC Setup PDF/Video + Official App Guide/Spot) */}
      {presentationKitTab && (
        <PresentationKitModal
          initialTab={presentationKitTab}
          onClose={() => setPresentationKitTab(null)}
        />
      )}

      {/* Dedicated Per-App Tutorial Modal (Video Enceladus + Complete PDF Guide) */}
      <AppTutorialModal
        isOpen={appTutorialModal !== null}
        appKey={appTutorialModal?.appKey ?? 'socio'}
        initialTab={appTutorialModal?.tab ?? 'video'}
        onClose={() => setAppTutorialModal(null)}
      />
      {privateJoseDossierLauncher}
    </div>
  );
}
