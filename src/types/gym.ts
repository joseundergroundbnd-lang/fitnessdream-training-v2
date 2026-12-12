export type MuscleGroup =
  | 'Pecho'
  | 'Espalda'
  | 'Hombro'
  | 'Brazos'
  | 'Cuádriceps'
  | 'Glúteo / Femoral'
  | 'Core / Funcional'
  | 'Cardio';

export type EquipmentCategory =
  | 'Máquinas Telju'
  | 'Mancuernas y Barra'
  | 'Polea'
  | 'Cardio'
  | 'Funcional';

export type RoutineFrequency = 'Diaria' | 'Semanal' | 'Mensual' | 'Trimestral';

export type RepSchemeMode = 'fijas' | 'piramide';

export type PyramidPreset = 'ascendente' | 'descendente' | 'doble' | 'personalizada';

export interface PyramidSetSpec {
  setNumber: number;
  reps: number;
  weightKg: number;
}

export interface CoachRoutineCardioBlock {
  enabled: boolean;
  machineCode: string;
  machineName: string;
  durationMin: number;
  intensityLabel: string;
  note?: string;
}

export type GymZoneId =
  | 'cardio'
  | 'fuerza-telju'
  | 'peso-libre'
  | 'funcional'
  | 'multifuncion'
  | 'cafeteria'
  | 'peke-gym'
  | 'recepcion'
  | 'vestuarios';

export interface TeljuMachine {
  code: string;
  name: string;
  line:
    | 'Telju Shock'
    | 'Telju Plate-Loaded'
    | 'Telju Cardio'
    | 'Telju Poleas'
    | 'Iron Captain'
    | 'Mancuernas y Barra';
  category: EquipmentCategory;
  trackingMode: 'strength' | 'cardio';
  muscleGroup: MuscleGroup;
  zoneId: GymZoneId;
  maxLoad?: string;
  tip: string;
  isPlateLoaded: boolean;
}

export interface GymZone {
  id: GymZoneId;
  name: string;
  shortName: string;
  description: string;
  schedule: string;
  highlights: string[];
  accentHex: string;
  mapRegion: {
    x: number;
    y: number;
    w: number;
    h: number;
    labelX: number;
    labelY: number;
  };
}

export interface WorkoutSet {
  id: string;
  weightKg: number; // for cardio: intensity level or speed km/h
  reps: number; // for cardio: duration in minutes
  rir: number;
  completed: boolean;
  previous?: string;
}

export interface ActiveExercise {
  id: string;
  machineCode: string;
  machineName: string;
  category: EquipmentCategory;
  trackingMode: 'strength' | 'cardio';
  muscleGroup: MuscleGroup;
  restSeconds: number;
  coachNote?: string;
  coachName?: string;
  coachAvatar?: string;
  intensityLabel?: string;
  repScheme?: RepSchemeMode;
  sets: WorkoutSet[];
}

export interface CoachProfile {
  id: string;
  name: string;
  role: string;
  specialty: string;
  avatarUrl: string;
  accessLevel: string;
}

export type PhilosophyPillar = 'Superación' | 'Fuerza de voluntad' | 'Perseverancia';

export interface DailyQuote {
  id: string;
  text: string;
  pillar: PhilosophyPillar;
  signature: string;
}

export interface CoachRoutineExercise {
  machineCode: string;
  exerciseName?: string;
  muscleGroup?: MuscleGroup;
  equipmentType?: EquipmentCategory;
  targetSets: number; // 1..10
  repScheme?: RepSchemeMode;
  targetReps: string;
  pyramidPreset?: PyramidPreset;
  pyramidSets?: PyramidSetSpec[];
  suggestedWeightKg: number;
  intensityLabel?: string;
  restSeconds: number;
  note?: string;
}

export interface CoachRoutine {
  id: string;
  title: string;
  frequency: RoutineFrequency;
  dayLabel: string;
  targetMemberId?: string; // 'all' or specific member uid/id
  targetMemberName?: string;
  targetMemberCode?: string;
  coachId: string;
  coachName: string;
  coachRole: string;
  coachAvatar: string;
  goal: string;
  sentAt: string;
  isNew?: boolean;
  coachMessage: string;
  exercises: CoachRoutineExercise[];
  cardioBlock?: CoachRoutineCardioBlock;
}

export type ClassDiscipline = 'Jiu-Jitsu' | 'Boxeo' | 'Jumping Fitness';

export type ActivityPackDiscipline = ClassDiscipline | 'Acceso Sala';

export interface GymClassSession {
  id: string;
  discipline: ClassDiscipline;
  title: string;
  instructor: string;
  day: 'Lun' | 'Mar' | 'Mié' | 'Jue' | 'Vie' | 'Sáb';
  time: string;
  durationMin: number;
  capacity: number;
  bookedCount: number;
  isBookedByUser: boolean;
  level: 'Todos los niveles' | 'Iniciación' | 'Intermedio / Avanzado';
  description: string;
}

export interface HabitItem {
  id: string;
  label: string;
  detail: string;
  completed: boolean;
}

export interface ChallengeAttempt {
  id: string;
  memberName: string;
  memberAlias?: string;
  memberTag: string;
  avatarUrl?: string;
  weightKg: number;
  durationSec: number;
  dateLabel: string;
  verifiedByCoach?: string;
  isCurrentUser?: boolean;
}

export interface StrengthLiftAttempt {
  id: string;
  exercise: 'press-banca' | 'sentadilla';
  memberName: string;
  memberAlias?: string;
  memberTag: string;
  avatarUrl?: string;
  weightKg: number;
  reps: number;
  dateLabel: string;
  verifiedByCoach?: string;
  isCurrentUser?: boolean;
}

export type CafeCategory =
  | 'Plancha & Sandwichera Fit'
  | 'Vitrina Fría & Bowls'
  | 'Café, Matcha & Batidos'
  | 'Dulces Fit de Vitrina';

export interface CafeItem {
  id: string;
  name: string;
  category: CafeCategory;
  description: string;
  prepTag: string;
  macros: string;
  standardPrice: number;
}

export type GuestPassStatus = 'activo' | 'usado' | 'convertido' | 'anulado';

export interface GuestPass {
  id: string;
  code: string;
  qrPayload?: string;
  guestName: string;
  guestEmail?: string;
  inviterUid?: string;
  inviterName?: string;
  inviterCode?: string;
  createdAt: string;
  createdAtIso?: string;
  monthKey?: string;
  status: 'Activo' | 'Canjeado' | GuestPassStatus;
  emailSent?: boolean;
  emailSentAtIso?: string;
  usedAtIso?: string;
  convertedMemberId?: string;
  convertedMemberName?: string;
  convertedAtIso?: string;
  pointsAwarded?: boolean;
  pointsAwardedAmount?: number;
}

export interface CompletedWorkoutExerciseSnapshot {
  machineCode: string;
  machineName: string;
  muscleGroup: MuscleGroup;
  trackingMode: 'strength' | 'cardio';
  completedSets: number;
  totalSets: number;
  bestWeightKg: number;
  summaryLine: string;
  sets: Array<{
    weightKg: number;
    reps: number;
    completed: boolean;
  }>;
}

export interface CompletedWorkout {
  id: string;
  title: string;
  dateLabel: string;
  dateIso?: string;
  timeLabel?: string;
  dayOfWeekIndex?: number; // 0 (Lun) .. 6 (Dom)
  muscleGroups?: MuscleGroup[];
  exercises?: CompletedWorkoutExerciseSnapshot[];
  exerciseSummaries?: string[];
  totalVolumeKg: number;
  totalSets: number;
  durationMin: number;
}

export type FeeStatus = 'al-dia' | 'pendiente';

export type ConstancyPeriod = 'semanal' | 'mensual' | 'anual';

export interface ActivityPack {
  discipline: ActivityPackDiscipline;
  packName: string;
  totalClasses: number;
  usedClasses: number;
  avatarUrl: string;
}

export interface LoyaltyPointEvent {
  id: string;
  label: string;
  category: 'Suplementación' | 'Fit Café' | 'Merchandising' | 'Invitación' | 'Canje';
  pointsDelta: number;
  dateLabel: string;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  category: 'Fit Café' | 'Suplementación' | 'Merchandising';
  pointsCost: number;
  detail: string;
}

export interface RedeemedRewardVoucher {
  id: string;
  code: string;
  title: string;
  pointsSpent: number;
  createdAt: string;
}

export interface ClassCancellationRecord {
  id: string;
  classId: string;
  classTitle: string;
  discipline: ClassDiscipline;
  dayTime: string;
  reason: string;
  cancelledAt: string;
}

export type MembershipTier =
  | 'Normal'
  | 'Trimestral'
  | 'Semestral'
  | 'Anual'
  | 'Jiu-Jitsu'
  | 'Boxeo'
  | 'Pase 1 Día'
  | 'Pase 1 Semana'
  | 'Premium'
  | 'Solo Bonos'
  | 'Socio Fundador'
  | 'Socio Club';

export type OnDutyCoachId = 'coach-javi' | 'coach-joel' | 'coach-miguel' | 'ambos' | 'ninguno';

export interface ClubOperationsConfig {
  configId: string;
  onDutyCoachId: OnDutyCoachId;
  onDutyCoachLabel: string;
  shiftNote?: string;
  nextMemberNumber: number;
  cashOpeningDateIso?: string;
  cashOpeningAtMs?: number;
  cashOpeningByName?: string;
  cashFloatEur?: number;
  issuerCif?: string;
  updatedAtLabel?: string;
}

export interface StaffEmployee {
  id: string;
  name: string;
  role: string;
  avatarUrl?: string;
  defaultShiftLabel: string;
}

export interface StaffTimeLog {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  dateIso: string; // YYYY-MM-DD
  clockInIso: string;
  clockInLabel: string; // HH:mm
  clockOutIso?: string;
  clockOutLabel?: string;
  workedMinutes: number;
  source: 'qr' | 'manual';
}

export type PurchasePointCategory = 'Suplementación' | 'Fit Café' | 'Merchandising';

export interface MemberProfile {
  memberId?: string;
  memberNumber?: number;
  isRegistered: boolean;
  registeredByReception?: boolean;
  receptionSourceId?: string;
  linkedEmailKey?: string;
  name: string;
  alias: string;
  email: string;
  phone: string;
  goal: string;
  avatarUrl: string;
  founderNumber: string;
  tier: MembershipTier;
  feeStatus: FeeStatus;
  billingDay: number;
  paidUntilDateIso?: string; // YYYY-MM-DD: day paid period ends & QR auto-locks until renewed
  lockerNumber?: number; // 1..50 assigned gym locker (0 or undefined = none)
  monthlyFee: number;
  standardFee: number;
  founderDiscountCafePct: number;
  founderDiscountMerchPct: number;
  streakDays: number;
  weeklyGoalSessions: number;
  weeklyCompletedSessions: number;
  monthlyGoalSessions: number;
  monthlyCompletedSessions: number;
  annualGoalSessions: number;
  annualCompletedSessions: number;
  checkedInToday: boolean;
  lastCheckInTime: string | null;
  weeklyDaysDone: boolean[]; // L M X J V S D
  activityPacks: ActivityPack[];
  loyaltyPoints: number;
  pointsHistory: LoyaltyPointEvent[];
  redeemedVouchers: RedeemedRewardVoucher[];
  privacyConsents?: MemberPrivacyConsents;
  qrBlocked?: boolean;
  qrBlockedReason?: string;
  qrBlockedAtIso?: string;
  qrBlockedBy?: string;
}

export type MainTab = 'inicio' | 'entreno' | 'clases' | 'mapa' | 'club';

export type AppWorkspaceMode =
  | 'socio'
  | 'coach'
  | 'coach-jiujitsu'
  | 'coach-boxeo'
  | 'direccion'
  | 'lector'
  | 'foto';

export interface ClubMemberRecord {
  id: string;
  name: string;
  alias?: string;
  avatarUrl?: string;
  email?: string;
  memberNumber?: number;
  memberTag: string;
  phone: string;
  plan: MembershipTier;
  monthlyFee: number;
  billingDay?: number;
  paidUntilDateIso?: string;
  lockerNumber?: number;
  feeStatus?: FeeStatus;
  daysSinceLastVisit: number;
  lastVisitLabel: string;
  assignedCoach: string;
  preferredActivity: string;
  challengesCompleted: number;
  streakDays: number;
  outreachStatus: 'pendiente' | 'contactado' | 'reactivado';
  lastOutreachNote?: string;
  lastOutreachTime?: string;
}

export interface HourlyOccupancySlot {
  hour: string;
  avgAttendance: number;
  maxCapacity: number;
  dominantZone: string;
}

export type MonthlyChallengeCategory =
  | 'Mancuerna 70 kg'
  | 'Fuerza'
  | 'Constancia'
  | 'Cardio'
  | 'Sala Multifunción';

export interface MonthlyClubChallenge {
  id: string;
  title: string;
  category: MonthlyChallengeCategory;
  targetDescription: string;
  prize: string;
  endDateLabel: string;
  active: boolean;
  participantsCount: number;
  completedCount: number;
  joinedByUser: boolean;
}

export type MessageTopicTag =
  | 'Solicitud de rutina'
  | 'Duda técnica'
  | 'Seguimiento'
  | 'Mensaje directo'
  | 'Gestión / Cuotas'
  | 'Taquilla / Acceso'
  | 'Horarios / Club';

export interface DirectMessage {
  id: string;
  coachId: string;
  memberId: string;
  senderRole: 'member' | 'coach';
  senderName: string;
  senderAvatar?: string;
  kind: 'text' | 'audio';
  text?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  audioLabel?: string;
  attachmentUrl?: string;
  createdAtMs?: number;
  timestampLabel: string;
  topicTag?: MessageTopicTag;
}

export type FriendshipStatus =
  | 'amigo'
  | 'solicitud-recibida'
  | 'solicitud-enviada'
  | 'ninguno';

export interface ClubFriendProfile {
  id: string;
  name: string;
  alias: string;
  memberTag: string;
  qrCode: string;
  specialty: string;
  streakDays: number;
  avatarUrl?: string;
  status: FriendshipStatus;
}

export type PeerChallengeStatus = 'pendiente' | 'aceptado' | 'completado' | 'rechazado';

export type PeerChallengeMode = 'fuerza' | 'tiempo';

export interface PeerWorkoutChallenge {
  id: string;
  challengerUid?: string;
  challengerCode?: string;
  challengerName: string;
  challengerAlias?: string;
  opponentUid?: string;
  opponentCode?: string;
  opponentId: string;
  opponentName: string;
  opponentAlias?: string;
  direction: 'enviado' | 'recibido';
  exerciseName: string;
  challengeMode: PeerChallengeMode;
  weightKg?: number;
  sets?: number;
  reps?: number;
  durationSec?: number;
  scheduledForToday?: boolean;
  workoutTitle: string;
  targetGoal: string;
  stakeNote: string;
  status: PeerChallengeStatus;
  winnerAlias?: string;
  pointsAwarded?: number;
  createdAt: string;
}

export interface GymBroMessage {
  id: string;
  friendId: string;
  challengeId?: string;
  senderCode?: string;
  recipientCode?: string;
  senderRole: 'self' | 'bro';
  senderAlias: string;
  kind: 'text' | 'audio';
  text?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  timestampLabel: string;
}

export interface SharedWorkoutPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAlias?: string;
  authorTag: string;
  authorAvatar?: string;
  workoutTitle: string;
  summary: string;
  machineCodes: string[];
  sharedWithLabel: string;
  sharedAt: string;
  cheersCount: number;
  cheeredByUser: boolean;
}

export type ClubAnnouncementCategory = 'dj' | 'horario' | 'aviso' | 'clases' | 'evento';

export type ClubAnnouncementMediaType = 'none' | 'image' | 'video';

export interface ClubAnnouncement {
  id: string;
  category: ClubAnnouncementCategory;
  title: string;
  body: string;
  djName?: string;
  djStyle?: string;
  mediaType?: ClubAnnouncementMediaType;
  mediaUrl?: string;
  scheduleLabel: string;
  active: boolean;
  createdAtLabel: string;
}

export type MemberSuggestionCategory =
  | 'Sala y Máquinas'
  | 'Clases'
  | 'Música / DJs'
  | 'Fit Café'
  | 'General';

export interface MemberSuggestion {
  id: string;
  category: MemberSuggestionCategory;
  message: string;
  authorUid?: string;
  authorAlias: string;
  anonymous: boolean;
  status: 'nueva' | 'revisada' | 'respondida';
  adminReply?: string;
  repliedByName?: string;
  repliedAtLabel?: string;
  createdAtLabel: string;
}

// ---------------------------------------------------------------------------
// Contabilidad, TPV y Cierre de Caja Z (App Dirección -> Gestión)
// ---------------------------------------------------------------------------

export type PaymentMethod = 'efectivo' | 'tarjeta';

export type AccountingSaleCategory =
  | 'mensualidad'
  | 'trimestral'
  | 'semestral'
  | 'anual'
  | 'jiu-jitsu'
  | 'boxeo'
  | 'premium'
  | 'pase-dia'
  | 'pase-semana'
  | 'bono-toro'
  | 'taquilla'
  | 'fit-cafe-tienda'
  | 'otro';

export interface AccountingTransaction {
  id: string;
  receiptNumber: string;
  dateIso: string; // YYYY-MM-DD
  timeLabel: string; // HH:mm
  memberId?: string;
  memberCode?: string;
  memberName: string;
  concept: string;
  category: AccountingSaleCategory;
  paymentMethod: PaymentMethod;
  baseAmountEur: number;
  discountPct: number;
  discountLabel?: string;
  finalAmountEur: number;
  status: 'cobrada' | 'anulada';
  source: 'alta' | 'renovacion' | 'bono' | 'tpv';
  recordedByName: string;
  notes?: string;
  createdAtMs: number;
}

export interface CashDenominationCounts {
  d50: number;
  d20: number;
  d10: number;
  d5: number;
  d2: number;
  d1: number;
  d050: number;
  d020: number;
  d010: number;
}

export interface DailyCashClosure {
  id: string;
  closureNumber: string; // Z-YYYYMMDD-01
  dateIso: string; // YYYY-MM-DD
  closedAtLabel: string; // HH:mm
  closedAtIso: string;
  closedByName: string;
  fixedFloatEur: number; // Always 100 € kept in drawer
  cashSalesEur: number;
  cardSalesEur: number;
  totalSalesEur: number; // Z = cash + card
  cashCount: number;
  cardCount: number;
  expectedDrawerCashEur: number; // 200 + cashSales
  countedDrawerCashEur: number; // Physical count
  varianceEur: number; // counted - expected
  cashToWithdrawEur: number; // max(0, counted - 200)
  paidMembersSummary: string[];
  emailRecipients: string[];
  emailSent: boolean;
  emailSentAtIso?: string;
  notes?: string;
}

export interface MemberInvoice {
  id: string;
  invoiceNumber: string; // FAC-YYYY-0001
  dateIso: string; // YYYY-MM-DD
  timeLabel: string; // HH:mm
  issuerName: string;
  issuerCif: string; // Blank by default until Dirección fills it
  issuerAddress: string;
  issuerEmail: string;
  memberId?: string;
  memberCode?: string;
  memberName: string;
  memberEmail?: string;
  memberNif?: string;
  memberAddress?: string;
  concept: string;
  paymentMethod: PaymentMethod;
  taxRatePct: number; // Standard 21% IVA in Spain
  subtotalBaseEur: number;
  taxAmountEur: number;
  totalEur: number;
  linkedTransactionId?: string;
  linkedReceiptNumber?: string;
  sentToEmail?: string;
  sentToEmailAtIso?: string;
  notes?: string;
  createdByName: string;
  createdAtMs: number;
}

export type GymLockerStatus = 'disponible' | 'alquilada';
export type LockerZone = 'chicos' | 'chicas';

export interface GymLocker {
  lockerId: string; // taquilla_01 .. taquilla_50
  lockerNumber: number; // 1 .. 50
  status: GymLockerStatus;
  memberId?: string;
  memberCode?: string;
  memberNumber?: number;
  memberName?: string;
  monthlyPriceEur: number;
  billingMonthKey?: string; // YYYY-MM
  rentedSinceIso?: string; // YYYY-MM-DD
  lastReceiptNumber?: string;
  notes?: string;
  updatedAtLabel?: string;
}

export interface MemberEmailLink {
  emailKey: string;
  email: string;
  memberId: string;
  memberCode: string;
  memberNumber?: number;
  name: string;
  alias?: string;
  phone: string;
  avatarUrl?: string;
  tier: MembershipTier;
  goal: string;
  feeStatus: FeeStatus;
  monthlyFee: number;
  billingDay?: number;
  paidUntilDateIso?: string;
  lockerNumber?: number;
  loyaltyPoints?: number;
  activityPacks?: ActivityPack[];
  assignedCoach: string;
  claimedByUid?: string;
  privacyConsents?: MemberPrivacyConsents;
  qrBlocked?: boolean;
  qrBlockedReason?: string;
  qrBlockedAtIso?: string;
  qrBlockedBy?: string;
}

export interface MemberPrivacyConsents {
  policyVersion: string;
  privacyPolicyAccepted: boolean;
  ageConfirmed14Plus: boolean;
  internalPhotoConsent: boolean;
  socialMediaImageConsent: boolean;
  marketingConsent: boolean;
  acceptedAtIso: string;
  updatedAtIso: string;
  source?: 'app-socio' | 'recepcion';
}

export type PrivacyArcoRightType =
  | 'acceso'
  | 'rectificacion'
  | 'supresion'
  | 'oposicion'
  | 'portabilidad'
  | 'limitacion';

export interface PrivacyArcoRequest {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  memberEmail?: string;
  rightType: PrivacyArcoRightType;
  details: string;
  status: 'pendiente' | 'en-proceso' | 'completada';
  createdAtIso: string;
  deadlineDateIso: string;
  resolutionNote?: string;
  resolvedByName?: string;
  resolvedAtIso?: string;
}





