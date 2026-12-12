import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Query,
  type QueryDocumentSnapshot,
  type DocumentData,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, isOwnerEmail, OperationType } from '../firebase';
import {
  resolveSmartScanDirection,
  type AccessDirection,
  type AccessGateMode,
} from '../utils/gymOccupancyAnalytics';
import type {
  AccountingSaleCategory,
  AccountingTransaction,
  ActivityPack,
  ActivityPackDiscipline,
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubAnnouncementMediaType,
  ClubOperationsConfig,
  DailyCashClosure,
  FeeStatus,
  GuestPass,
  GymLocker,
  MemberEmailLink,
  MemberInvoice,
  MemberPrivacyConsents,
  MembershipTier,
  MemberSuggestion,
  OnDutyCoachId,
  PaymentMethod,
  PeerChallengeMode,
  PeerChallengeStatus,
  PeerWorkoutChallenge,
  PrivacyArcoRequest,
  PrivacyArcoRightType,
  PurchasePointCategory,
  StaffTimeLog,
} from '../types/gym';
import {
  computeArcoDeadlineIso,
  isSafeImageUrl,
  parsePrivacyConsents,
} from '../utils/privacyCompliance';
import { BULL_AVATAR_URL } from '../data/seedData';
import {
  DEFAULT_LOCKER_PRICE_EUR,
  TOTAL_GYM_LOCKERS,
  formatLockerId,
  normalizeMemberEmailKey,
} from '../utils/lockerLogic';
import {
  evaluateTurnstileAccess,
  isMembershipExpiredByDate,
  isValidIsoDate,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import {
  REFERRAL_CONVERSION_POINTS,
  buildGuestPassQrPayload,
  evaluateGuestPassScan,
  getGuestPassMonthKey,
  normalizeGuestPassStatus,
  parseGuestPassQrPayload,
  sanitizeGuestPassCode,
} from '../utils/guestPassLogic';
import {
  TORO_MANCUERNAS_AVATAR_URL,
  consumeGymAccessToroToken,
  findUnlinkedPilotDuplicates,
  getTierBasePriceEur,
  isMultiWordFullName,
  normalizeComparableMemberCode,
  normalizeIdentityText,
  reconcileMemberPaymentQrState,
  roundEur,
} from '../utils/accountingLogic';
import {
  computeShiftMinutes,
  extractNumberFromMemberCode,
  formatSequentialMemberCode,
  getOnDutyCoachDisplayLabel,
} from '../utils/direccionLogic';
import {
  clampText,
  generateMemberCodeFromUid,
  matchMemberForQrPayload,
  normalizeFeeStatus,
  parseMemberQrPayload,
  sanitizeId,
  sanitizeMemberCode,
} from '../utils/qrPass';
import {
  emailToStaffDocId,
  isValidStaffEmail,
  normalizeStaffEmail,
  type AuthorizedStaffRecord,
  type AuthorizedStaffRole,
} from '../utils/staffAuth';

function normalizeMembershipTier(raw: unknown): MembershipTier {
  if (
    raw === 'Normal' ||
    raw === 'Trimestral' ||
    raw === 'Semestral' ||
    raw === 'Anual' ||
    raw === 'Jiu-Jitsu' ||
    raw === 'Boxeo' ||
    raw === 'Pase 1 Día' ||
    raw === 'Pase 1 Semana' ||
    raw === 'Premium' ||
    raw === 'Solo Bonos' ||
    raw === 'Socio Fundador' ||
    raw === 'Socio Club'
  ) {
    return raw;
  }
  return 'Normal';
}

function parseActivityPacksList(raw: unknown): ActivityPack[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const discipline: ActivityPackDiscipline =
        item.discipline === 'Boxeo' ||
        item.discipline === 'Jumping Fitness' ||
        item.discipline === 'Acceso Sala'
          ? item.discipline
          : 'Jiu-Jitsu';
      const fallbackAvatar =
        discipline === 'Acceso Sala'
          ? TORO_MANCUERNAS_AVATAR_URL
          : '/avatar-jiujitsu-kimono.png';
      return {
        discipline,
        packName: String(item.packName ?? 'Bono Toro'),
        totalClasses: Number(item.totalClasses ?? 8),
        usedClasses: Number(item.usedClasses ?? 0),
        avatarUrl: String(item.avatarUrl ?? fallbackAvatar),
      };
    });
}

export interface LiveGymMember {
  id: string;
  uid: string;
  memberCode: string;
  memberNumber?: number;
  name: string;
  alias?: string;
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
  completedChallengesCount?: number;
  streakDays: number;
  totalCheckIns: number;
  lastCheckInLabel: string;
  daysSinceLastVisit: number;
  outreachStatus: 'pendiente' | 'contactado' | 'reactivado';
  lastOutreachNote?: string;
  assignedCoach: string;
  isRealMember: boolean;
  registeredByReception?: boolean;
  receptionSourceId?: string;
  linkedEmailKey?: string;
  privacyConsents?: MemberPrivacyConsents;
  qrBlocked?: boolean;
  qrBlockedReason?: string;
  qrBlockedAtIso?: string;
  qrBlockedBy?: string;
  email?: string;
  phone?: string;
}

export interface LiveClassBookingDoc {
  id: string;
  classId: string;
  classTitle: string;
  discipline: import('../types/gym').ClassDiscipline;
  day: import('../types/gym').GymClassSession['day'];
  time: string;
  memberId: string;
  memberName: string;
  memberAlias?: string;
  memberCode: string;
  memberAvatarUrl?: string;
  status: 'confirmada' | 'anulada';
  cancelReason?: string;
  createdAtMs: number;
}

export interface LiveWorkoutLogDoc {
  id: string;
  memberId: string;
  memberName: string;
  title: string;
  dateIso: string;
  dayLabel: string;
  timeLabel?: string;
  muscleGroups: import('../types/gym').MuscleGroup[];
  exerciseNames: string[];
  exerciseSummaries?: string[];
  totalSets: number;
  totalVolumeKg: number;
  durationMin: number;
  createdAtMs: number;
}

export interface LiveAccessLog {
  id: string;
  memberId: string;
  memberUid: string;
  memberName: string;
  memberCode: string;
  feeStatus: FeeStatus;
  allowed: boolean;
  direction?: AccessDirection;
  reason: string;
  scannerLabel: string;
  scannedByUid: string;
  createdAtLabel: string;
  createdAtMs: number;
}

export interface LiveCoachRoutineDoc {
  id: string;
  targetMemberId: string;
  targetMemberName?: string;
  targetMemberCode?: string;
  title: string;
  frequency: 'Diaria' | 'Semanal' | 'Mensual' | 'Trimestral';
  dayLabel: string;
  coachId: string;
  coachName: string;
  coachRole: string;
  goal: string;
  coachMessage: string;
  machineCodes: string[];
  exercises?: import('../types/gym').CoachRoutineExercise[];
  cardioBlock?: import('../types/gym').CoachRoutineCardioBlock;
  createdByUid: string;
  createdAtLabel: string;
}

export interface LiveDirectMessageDoc {
  id: string;
  coachId: string;
  memberId: string;
  senderRole: 'socio' | 'coach';
  senderName: string;
  kind: 'text' | 'audio';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  authorUid: string;
  timestampLabel: string;
  createdAtMs: number;
}

export interface TurnstileScanOutcome {
  found: boolean;
  allowed: boolean;
  direction?: AccessDirection;
  status: 'granted' | 'blocked_fee_overdue' | 'blocked_admission' | 'scanner_not_connected' | 'unknown_qr';
  title: string;
  message: string;
  memberName: string;
  memberCode: string;
  tier?: string;
  feeStatus?: FeeStatus;
  streakDays?: number;
  scannedAtLabel: string;
  logSavedToCloud?: boolean;
  cloudError?: string;
  recordedLog?: LiveAccessLog;
}

/**
 * Generates a lexicographically descending document ID ("a_<9999999999999-now>_<rand>")
 * so Firestore's built-in __name__ ascending index ALWAYS returns the newest accessLogs
 * first with limit(500) — zero manual indexes required on Firestore Enterprise Edition.
 */
function buildDescendingAccessLogId(): string {
  const revTs = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 6);
  return sanitizeId(`a_${revTs}_${rand}`);
}

function formatTimestampLabel(ts: unknown): { label: string; ms: number } {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    const d = (ts as Timestamp).toDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return { label: `${hh}:${mm}:${ss}`, ms: d.getTime() };
  }
  const now = new Date();
  return {
    label: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    ms: now.getTime(),
  };
}

export async function checkIsLiveAdmin(user: User): Promise<boolean> {
  if (user.emailVerified && isOwnerEmail(user.email)) {
    return true;
  }
  if (user.emailVerified && user.email) {
    try {
      const staffSnap = await getDoc(doc(db, 'authorizedStaff', emailToStaffDocId(user.email)));
      if (staffSnap.exists()) return true;
    } catch {
      // Continue to legacy UID admin check
    }
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function extractFirestoreErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  return '';
}

const FIRESTORE_WRITE_TIMEOUT_MS = 9000;

async function withCloudWriteTimeout<T>(
  operation: Promise<T>,
  contextLabel: string,
  timeoutMs = FIRESTORE_WRITE_TIMEOUT_MS
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      reject(
        new Error(
          `Firebase no respondió a tiempo al ${contextLabel} [quota-or-network-timeout]. Si has superado la cuota diaria gratuita de escrituras de Firebase (Spark), las escrituras quedan pausadas hasta el reinicio diario o hasta ampliar el plan en Firebase Console.`
        )
      );
    }, timeoutMs);
  });
  try {
    return await Promise.race([operation, timeoutPromise]);
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

function formatFirestoreErrorMessage(error: unknown, contextLabel: string): string {
  const code = extractFirestoreErrorCode(error);
  const rawMsg = error instanceof Error ? error.message : String(error);
  const lower = `${code} ${rawMsg}`.toLowerCase();

  if (lower.includes('quota-or-network-timeout')) {
    return rawMsg;
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return `Cuota diaria gratuita de escrituras de Firebase alcanzada (${code || 'resource-exhausted'}). Se reinicia al día siguiente o puedes cambiar de base de datos / plan en Firebase Console.`;
  }
  if (lower.includes('permission')) {
    const isMemberSelfAction =
      contextLabel.includes('perfil de socio') ||
      contextLabel.includes('ficha de socio') ||
      contextLabel.includes('vincular tu ficha') ||
      contextLabel.includes('foto o privacidad');
    if (isMemberSelfAction) {
      return `No se pudo sincronizar tu ficha en la nube al ${contextLabel} (${code || 'permission-denied'}). Cierra sesión e inicia sesión de nuevo con tu cuenta Google (o confirma en recepción que tu correo coincide con tu alta).`;
    }
    return `Permiso denegado en la nube al ${contextLabel} (${code || 'permission-denied'}). Asegúrate de iniciar sesión con fitnessdreamsbenidorm@gmail.com o joseundergroundbnd@gmail.com.`;
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return `Sin conexión estable con Firebase al ${contextLabel} (${code || 'unavailable'}). Revisa Internet e inténtalo de nuevo.`;
  }
  return `Error en la nube al ${contextLabel}${code ? ` [${code}]` : ''}: ${rawMsg}`;
}

function mapMemberDocToLiveGymMember(
  snap: QueryDocumentSnapshot<DocumentData>
): { member: LiveGymMember; sortMs: number } {
  const d = snap.data();
  const updatedTs = d.updatedAt
    ? formatTimestampLabel(d.updatedAt).ms
    : d.createdAt
      ? formatTimestampLabel(d.createdAt).ms
      : 0;
  const parsedPacks = parseActivityPacksList(d.activityPacks);

  const member: LiveGymMember = {
    id: snap.id,
    uid: String(d.uid ?? snap.id),
    memberCode: String(d.memberCode ?? 'FD-0001'),
    memberNumber: typeof d.memberNumber === 'number' ? d.memberNumber : undefined,
    name: String(d.name ?? 'Socio'),
    alias: typeof d.alias === 'string' && d.alias.trim() ? d.alias.trim() : undefined,
    avatarUrl:
      typeof d.avatarUrl === 'string' && d.avatarUrl.trim() ? d.avatarUrl.trim() : undefined,
    tier: normalizeMembershipTier(d.tier),
    goal: String(d.goal ?? ''),
    feeStatus: normalizeFeeStatus(d.feeStatus),
    monthlyFee: Number(d.monthlyFee ?? 0),
    billingDay: typeof d.billingDay === 'number' ? d.billingDay : 5,
    paidUntilDateIso: isValidIsoDate(d.paidUntilDateIso) ? d.paidUntilDateIso.trim() : undefined,
    lockerNumber:
      typeof d.lockerNumber === 'number' && d.lockerNumber >= 1 && d.lockerNumber <= TOTAL_GYM_LOCKERS
        ? Math.floor(d.lockerNumber)
        : undefined,
    loyaltyPoints: typeof d.loyaltyPoints === 'number' ? d.loyaltyPoints : 0,
    activityPacks: parsedPacks,
    completedChallengesCount:
      typeof d.completedChallengesCount === 'number' ? d.completedChallengesCount : undefined,
    streakDays: Number(d.streakDays ?? 0),
    totalCheckIns: Number(d.totalCheckIns ?? 0),
    lastCheckInLabel: String(d.lastCheckInLabel ?? ''),
    daysSinceLastVisit: Number(d.daysSinceLastVisit ?? 0),
    outreachStatus: (d.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
    lastOutreachNote: typeof d.lastOutreachNote === 'string' ? d.lastOutreachNote : undefined,
    assignedCoach: String(d.assignedCoach ?? 'Javi Busta'),
    isRealMember: Boolean(d.isRealMember ?? true),
    registeredByReception: d.registeredByReception === true ? true : undefined,
    receptionSourceId:
      typeof d.receptionSourceId === 'string' && d.receptionSourceId.trim()
        ? d.receptionSourceId.trim()
        : undefined,
    linkedEmailKey:
      typeof d.linkedEmailKey === 'string' && d.linkedEmailKey.trim()
        ? d.linkedEmailKey.trim()
        : undefined,
    privacyConsents: parsePrivacyConsents(d.privacyConsents),
    qrBlocked: d.qrBlocked === true ? true : false,
    qrBlockedReason:
      typeof d.qrBlockedReason === 'string' && d.qrBlockedReason.trim()
        ? d.qrBlockedReason.trim()
        : undefined,
    qrBlockedAtIso:
      typeof d.qrBlockedAtIso === 'string' && d.qrBlockedAtIso.trim()
        ? d.qrBlockedAtIso.trim()
        : undefined,
    qrBlockedBy:
      typeof d.qrBlockedBy === 'string' && d.qrBlockedBy.trim()
        ? d.qrBlockedBy.trim()
        : undefined,
  };
  return { member, sortMs: updatedTs };
}

export function subscribeAuthorizedStaff(
  onData: (staff: AuthorizedStaffRecord[]) => void
): Unsubscribe {
  const path = 'authorizedStaff';
  const q = query(collection(db, path), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AuthorizedStaffRecord[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const role: AuthorizedStaffRole =
            d.role === 'gym-main' || d.role === 'owner' || d.role === 'scanner'
              ? d.role
              : 'coach';
          return {
            record: {
              staffId: snap.id,
              email: String(d.email ?? ''),
              label: String(d.label ?? 'Cuenta autorizada'),
              role,
              addedByUid: String(d.addedByUid ?? ''),
              isCloudSynced: true,
            },
            sortMs: d.updatedAt ? formatTimestampLabel(d.updatedAt).ms : 0,
          };
        })
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((entry) => entry.record);
      onData(list);
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción authorizedStaff:', error);
    }
  );
}

export async function addAuthorizedStaffEmail(params: {
  email: string;
  label: string;
  role: AuthorizedStaffRole;
  addedByUid: string;
}): Promise<AuthorizedStaffRecord> {
  const cleanEmail = normalizeStaffEmail(params.email);
  if (!isValidStaffEmail(cleanEmail)) {
    throw new Error('Escribe un correo electrónico válido (ej. fitnessdream@gmail.com).');
  }
  const staffId = emailToStaffDocId(cleanEmail);
  const cleanLabel = clampText(params.label, 80, 'Cuenta del Gimnasio');
  const cleanRole: AuthorizedStaffRole =
    params.role === 'gym-main' || params.role === 'owner' || params.role === 'scanner'
      ? params.role
      : 'coach';
  const ref = doc(db, 'authorizedStaff', staffId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await withCloudWriteTimeout(
        updateDoc(ref, {
          label: cleanLabel,
          role: cleanRole,
          updatedAt: serverTimestamp(),
        }),
        'actualizar el correo autorizado'
      );
    } else {
      await withCloudWriteTimeout(
        setDoc(ref, {
          staffId,
          email: cleanEmail,
          label: cleanLabel,
          role: cleanRole,
          addedByUid: sanitizeId(params.addedByUid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        'guardar el correo autorizado'
      );
    }
    return {
      staffId,
      email: cleanEmail,
      label: cleanLabel,
      role: cleanRole,
      addedByUid: sanitizeId(params.addedByUid),
      isCloudSynced: true,
    };
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'autorizar el correo en la nube'));
  }
}

export async function removeAuthorizedStaffEmail(staffId: string): Promise<void> {
  const cleanId = sanitizeId(staffId);
  try {
    await withCloudWriteTimeout(
      deleteDoc(doc(db, 'authorizedStaff', cleanId)),
      'quitar el correo autorizado'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'quitar el correo autorizado'));
  }
}

const inFlightMemberSyncByUid = new Map<string, Promise<LiveGymMember>>();

async function resolveClaimedUidForPilotMember(
  rawMemberId: string | undefined,
  rawHints?:
    | string
    | {
        memberCode?: string | undefined;
        memberName?: string | undefined;
        linkedEmailKey?: string | undefined;
      }
): Promise<string> {
  const cleanTargetId = rawMemberId?.trim() ? sanitizeId(rawMemberId.trim()) : '';
  if (!cleanTargetId || !cleanTargetId.startsWith('pilot_')) {
    return cleanTargetId;
  }

  const hintObj =
    typeof rawHints === 'string'
      ? { memberCode: rawHints }
      : rawHints ?? {};
  let normalizedCode = hintObj.memberCode?.trim()
    ? sanitizeMemberCode(hintObj.memberCode.trim())
    : '';
  let linkedEmailKey = hintObj.linkedEmailKey?.trim()
    ? sanitizeId(hintObj.linkedEmailKey.trim().toLowerCase())
    : '';
  let normalizedName = normalizeIdentityText(hintObj.memberName);

  try {
    // 1. Direct receptionSourceId link (fastest & authoritative)
    const claimedBySource = await getDocs(
      query(
        collection(db, 'members'),
        where('receptionSourceId', '==', cleanTargetId),
        limit(1)
      )
    );
    if (!claimedBySource.empty) {
      return sanitizeId(claimedBySource.docs[0].id);
    }

    // Read the pilot_* doc if any hint is missing so we can match by email key, code, or full name
    if (!normalizedCode || !linkedEmailKey || !normalizedName) {
      const pilotSnap = await getDoc(doc(db, 'members', cleanTargetId)).catch(() => null);
      if (pilotSnap && pilotSnap.exists()) {
        const pd = pilotSnap.data();
        if (!normalizedCode && typeof pd.memberCode === 'string' && pd.memberCode.trim()) {
          normalizedCode = sanitizeMemberCode(pd.memberCode.trim());
        }
        if (!linkedEmailKey && typeof pd.linkedEmailKey === 'string' && pd.linkedEmailKey.trim()) {
          linkedEmailKey = sanitizeId(pd.linkedEmailKey.trim().toLowerCase());
        }
        if (!normalizedName && typeof pd.name === 'string' && pd.name.trim()) {
          normalizedName = normalizeIdentityText(pd.name);
        }
      }
    }

    // 2. Match via /memberEmailLinks/{linkedEmailKey}.claimedByUid or /members.linkedEmailKey
    if (linkedEmailKey) {
      const linkSnap = await getDoc(doc(db, 'memberEmailLinks', linkedEmailKey)).catch(() => null);
      if (linkSnap && linkSnap.exists()) {
        const claimedByUid = linkSnap.data().claimedByUid;
        if (
          typeof claimedByUid === 'string' &&
          claimedByUid.trim() &&
          !claimedByUid.trim().startsWith('pilot_')
        ) {
          return sanitizeId(claimedByUid.trim());
        }
      }
      const claimedByEmail = await getDocs(
        query(collection(db, 'members'), where('linkedEmailKey', '==', linkedEmailKey), limit(5))
      );
      const emailDoc = claimedByEmail.docs.find((d) => !d.id.startsWith('pilot_'));
      if (emailDoc) {
        return sanitizeId(emailDoc.id);
      }
    }

    // 3. Match via exact memberCode (non-pilot UID doc)
    if (normalizedCode) {
      const claimedByCode = await getDocs(
        query(
          collection(db, 'members'),
          where('memberCode', '==', normalizedCode),
          limit(5)
        )
      );
      const claimedDoc = claimedByCode.docs.find((d) => !d.id.startsWith('pilot_'));
      if (claimedDoc) {
        return sanitizeId(claimedDoc.id);
      }
    }

    // 4. Fallback: unique accent-insensitive full-name match (e.g. "Maria Angeles Diaz" when
    // Reception didn't enter her Gmail or she used a different Gmail on her phone)
    if (isMultiWordFullName(normalizedName)) {
      const allSnap = await getDocs(query(collection(db, 'members'), limit(200)));
      const realMatches = allSnap.docs.filter((d) => {
        if (d.id.startsWith('pilot_') || d.id.startsWith('local_pilot_')) return false;
        const docName = normalizeIdentityText(String(d.data().name ?? ''));
        return docName === normalizedName;
      });
      if (realMatches.length === 1) {
        return sanitizeId(realMatches[0].id);
      }
    }
  } catch {
    // Fall back to original pilot_* ID; Firestore rules also match receptionSourceId & memberCode.
  }
  return cleanTargetId;
}

function hydrateLiveMemberFromSnapshot(
  uid: string,
  data: DocumentData,
  fallbackEmail: string,
  fallbackPhone: string
): LiveGymMember {
  const persistedTier: MembershipTier = normalizeMembershipTier(data.tier);
  return {
    id: uid,
    uid,
    memberNumber: typeof data.memberNumber === 'number' ? data.memberNumber : undefined,
    memberCode: String(data.memberCode ?? generateMemberCodeFromUid(uid)),
    name: String(data.name ?? 'Socio'),
    alias: typeof data.alias === 'string' && data.alias.trim() ? data.alias.trim() : undefined,
    avatarUrl:
      typeof data.avatarUrl === 'string' && data.avatarUrl.trim() ? data.avatarUrl.trim() : undefined,
    tier: persistedTier,
    goal: String(data.goal ?? 'Alta en recepción'),
    feeStatus: normalizeFeeStatus(data.feeStatus),
    monthlyFee: Number(data.monthlyFee ?? 0),
    billingDay: typeof data.billingDay === 'number' ? data.billingDay : 5,
    paidUntilDateIso: isValidIsoDate(data.paidUntilDateIso)
      ? data.paidUntilDateIso.trim()
      : undefined,
    lockerNumber:
      typeof data.lockerNumber === 'number' &&
      data.lockerNumber >= 1 &&
      data.lockerNumber <= TOTAL_GYM_LOCKERS
        ? Math.floor(data.lockerNumber)
        : undefined,
    loyaltyPoints: typeof data.loyaltyPoints === 'number' ? data.loyaltyPoints : 0,
    activityPacks: parseActivityPacksList(data.activityPacks),
    streakDays: Number(data.streakDays ?? 1),
    totalCheckIns: Number(data.totalCheckIns ?? 0),
    lastCheckInLabel: String(data.lastCheckInLabel ?? 'Activo'),
    daysSinceLastVisit: Number(data.daysSinceLastVisit ?? 0),
    outreachStatus: (data.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
    assignedCoach: String(data.assignedCoach ?? 'Javi Busta'),
    isRealMember: Boolean(data.isRealMember ?? true),
    registeredByReception: data.registeredByReception === true ? true : undefined,
    receptionSourceId:
      typeof data.receptionSourceId === 'string' ? data.receptionSourceId : undefined,
    linkedEmailKey:
      typeof data.linkedEmailKey === 'string' ? data.linkedEmailKey : undefined,
    privacyConsents: parsePrivacyConsents(data.privacyConsents),
    qrBlocked: data.qrBlocked === true ? true : false,
    qrBlockedReason:
      typeof data.qrBlockedReason === 'string' && data.qrBlockedReason.trim()
        ? data.qrBlockedReason.trim()
        : undefined,
    qrBlockedAtIso:
      typeof data.qrBlockedAtIso === 'string' && data.qrBlockedAtIso.trim()
        ? data.qrBlockedAtIso.trim()
        : undefined,
    qrBlockedBy:
      typeof data.qrBlockedBy === 'string' && data.qrBlockedBy.trim()
        ? data.qrBlockedBy.trim()
        : undefined,
    email: fallbackEmail,
    phone: fallbackPhone,
  };
}

/**
 * Ensures a signed-in Google user has a synced real member record in Firestore
 * (plus PII-isolated contact doc in /members/{uid}/private/contact).
 */
export async function upsertSignedInMemberProfile(
  user: User,
  profileInput: {
    name: string;
    alias?: string;
    avatarUrl?: string;
    email: string;
    phone: string;
    goal: string;
    tier?: MembershipTier;
    memberNumber?: number;
    memberCode?: string;
    privacyConsents?: MemberPrivacyConsents;
    passiveSync?: boolean;
  }
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const existingInFlight = inFlightMemberSyncByUid.get(uid);
  if (existingInFlight && profileInput.passiveSync === true) {
    return existingInFlight;
  }
  const runSync = async (): Promise<LiveGymMember> => {
    if (existingInFlight) {
      await existingInFlight.catch(() => {});
    }
    return upsertSignedInMemberProfileInternal(user, profileInput);
  };
  const promise = runSync();
  inFlightMemberSyncByUid.set(uid, promise);
  try {
    return await promise;
  } finally {
    if (inFlightMemberSyncByUid.get(uid) === promise) {
      inFlightMemberSyncByUid.delete(uid);
    }
  }
}

async function upsertSignedInMemberProfileInternal(
  user: User,
  profileInput: {
    name: string;
    alias?: string;
    avatarUrl?: string;
    email: string;
    phone: string;
    goal: string;
    tier?: MembershipTier;
    memberNumber?: number;
    memberCode?: string;
    privacyConsents?: MemberPrivacyConsents;
    passiveSync?: boolean;
  }
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const memberRef = doc(db, 'members', uid);
  const privateRef = doc(db, 'members', uid, 'private', 'contact');
  const memberPath = `members/${uid}`;
  let currentStep = 'get-existing';

  try {
    const existingSnap = await getDocFromServer(memberRef).catch(() => getDoc(memberRef));
    const cleanName = clampText(profileInput.name || user.displayName || 'Socio FitnessDreams', 100, 'Socio FitnessDreams');
    const cleanAlias = clampText(
      profileInput.alias || cleanName.split(' ')[0] || 'Socio',
      40,
      'Socio'
    );
    const rawAvatar = (profileInput.avatarUrl || user.photoURL || '').trim();
    const cleanAvatarUrl = isSafeImageUrl(rawAvatar) ? rawAvatar : '';
    const cleanConsents = parsePrivacyConsents(profileInput.privacyConsents);
    const cleanGoal = clampText(profileInput.goal || 'Hipertrofia y Fuerza', 120, 'Hipertrofia y Fuerza');
    const defaultTier: MembershipTier = normalizeMembershipTier(profileInput.tier ?? 'Normal');
    const cleanEmail = clampText(profileInput.email || user.email || '', 160);
    const cleanPhone = clampText(profileInput.phone || 'Sin teléfono', 32);

    // Resolve optional memberNumber / memberCode entered by member to match Dirección's alta
    const parsedFromNum =
      typeof profileInput.memberNumber === 'number' &&
      Number.isFinite(profileInput.memberNumber) &&
      profileInput.memberNumber >= 1 &&
      profileInput.memberNumber <= 999999
        ? Math.floor(profileInput.memberNumber)
        : undefined;
    const parsedFromCode =
      !parsedFromNum && profileInput.memberCode?.trim()
        ? extractNumberFromMemberCode(profileInput.memberCode.trim()) ?? undefined
        : undefined;
    const explicitMemberNumber = parsedFromNum ?? parsedFromCode;
    const explicitMemberCode = explicitMemberNumber
      ? formatSequentialMemberCode(explicitMemberNumber)
      : profileInput.memberCode?.trim()
        ? sanitizeMemberCode(profileInput.memberCode.trim())
        : undefined;

    if (!existingSnap.exists()) {
      // Check if Dirección pre-registered this member by their Google email!
      if (user.email) {
        const receptionLink = await lookupReceptionMemberByGoogleEmail(user.email);
        if (receptionLink) {
          currentStep = 'claim-reception';
          const claimAvatar =
            cleanAvatarUrl && cleanAvatarUrl !== BULL_AVATAR_URL ? cleanAvatarUrl : undefined;
          return await claimReceptionMemberWithGoogle(
            user,
            receptionLink,
            claimAvatar,
            cleanConsents
          );
        }
      }

      currentStep = 'create-self';
      const memberCode = explicitMemberCode || generateMemberCodeFromUid(uid);
      // New self-registered members NEVER get a green QR until Dirección charges a membership in TPV!
      const monthlyFee = 0;
      const selfNormalizedEmail = (user.email || '').trim().toLowerCase();
      const selfLinkedEmailKey = isValidStaffEmail(selfNormalizedEmail)
        ? sanitizeId(normalizeMemberEmailKey(selfNormalizedEmail))
        : undefined;

      const createPayload: Record<string, unknown> = {
        uid,
        memberCode,
        ...(explicitMemberNumber ? { memberNumber: explicitMemberNumber } : {}),
        ...(selfLinkedEmailKey ? { linkedEmailKey: selfLinkedEmailKey } : {}),
        name: cleanName,
        alias: cleanAlias,
        tier: defaultTier,
        goal: cleanGoal,
        feeStatus: 'pendiente',
        monthlyFee,
        billingDay: 5,
        loyaltyPoints: 0,
        streakDays: 1,
        totalCheckIns: 0,
        lastCheckInLabel: 'Recién registrado',
        daysSinceLastVisit: 0,
        outreachStatus: 'pendiente',
        assignedCoach: 'Javi Busta',
        isRealMember: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanAvatarUrl) {
        createPayload.avatarUrl = cleanAvatarUrl;
      }
      if (cleanConsents) {
        createPayload.privacyConsents = cleanConsents;
      }

      // 1. Write the main /members/{uid} document first so it can never be rolled back by PII subdoc writes.
      // If a concurrent login already created members/{uid} milliseconds earlier, recover cleanly from server!
      try {
        await withCloudWriteTimeout(
          setDoc(memberRef, createPayload),
          'registrar tu ficha de socio'
        );
      } catch (createErr) {
        const raceSnap = await getDocFromServer(memberRef).catch(() => null);
        if (raceSnap && raceSnap.exists()) {
          return hydrateLiveMemberFromSnapshot(uid, raceSnap.data(), cleanEmail, cleanPhone);
        }
        throw createErr;
      }

      // 2. Write isolated PII contact subdocument (non-blocking if rules/network reject subdoc)
      try {
        await withCloudWriteTimeout(
          setDoc(privateRef, {
            uid,
            email: cleanEmail,
            phone: cleanPhone,
            updatedAt: serverTimestamp(),
          }),
          'guardar contacto privado',
          5000
        );
      } catch (contactErr) {
        console.warn('[FitnessDreams] Aviso guardando contacto privado de socio:', contactErr);
      }

      return {
        id: uid,
        uid,
        memberNumber: explicitMemberNumber,
        memberCode,
        name: cleanName,
        alias: cleanAlias,
        avatarUrl: cleanAvatarUrl || undefined,
        tier: defaultTier,
        goal: cleanGoal,
        feeStatus: 'pendiente',
        monthlyFee,
        billingDay: 5,
        loyaltyPoints: 0,
        streakDays: 1,
        totalCheckIns: 0,
        lastCheckInLabel: 'Recién registrado',
        daysSinceLastVisit: 0,
        outreachStatus: 'pendiente',
        assignedCoach: 'Javi Busta',
        isRealMember: true,
        linkedEmailKey: selfLinkedEmailKey,
        privacyConsents: cleanConsents,
        email: cleanEmail,
        phone: cleanPhone,
      };
    }

    const data = existingSnap.data();
    const selfNormalizedEmail = (user.email || '').trim().toLowerCase();
    const selfLinkedEmailKey = isValidStaffEmail(selfNormalizedEmail)
      ? sanitizeId(normalizeMemberEmailKey(selfNormalizedEmail))
      : undefined;

    // Even when /members/{uid} ALREADY exists, check if Dirección created/updated a Gmail link
    // (for instance when Dirección created or re-created the member in Reception with the same Gmail).
    if (selfNormalizedEmail && isValidStaffEmail(selfNormalizedEmail)) {
      const receptionLink = await lookupReceptionMemberByGoogleEmail(selfNormalizedEmail).catch(
        () => null
      );
      if (receptionLink) {
        const needsLinkSync =
          data.registeredByReception !== true ||
          data.linkedEmailKey !== receptionLink.emailKey ||
          data.memberCode !== receptionLink.memberCode ||
          normalizeFeeStatus(data.feeStatus) !== receptionLink.feeStatus ||
          (receptionLink.paidUntilDateIso &&
            data.paidUntilDateIso !== receptionLink.paidUntilDateIso) ||
          Boolean(receptionLink.qrBlocked) !== Boolean(data.qrBlocked) ||
          receptionLink.claimedByUid !== uid ||
          (receptionLink.memberId.startsWith('pilot_') &&
            data.receptionSourceId !== receptionLink.memberId);
        if (needsLinkSync) {
          currentStep = 'sync-existing-reception-link';
          const syncedFromLink = await syncExistingMemberDocFromReceptionLinkInternal(
            user,
            receptionLink,
            data
          ).catch(() => null);
          if (syncedFromLink) {
            return syncedFromLink;
          }
        }
      } else if (
        selfLinkedEmailKey &&
        !data.linkedEmailKey &&
        data.registeredByReception !== true
      ) {
        // Backfill linkedEmailKey on legacy self-registered docs so Reception TPV always finds this UID by Gmail
        await updateDoc(memberRef, {
          linkedEmailKey: selfLinkedEmailKey,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    const existingAvatar =
      typeof data.avatarUrl === 'string' && data.avatarUrl.trim() ? data.avatarUrl.trim() : '';
    const isReplacingRealAvatarWithDefault =
      Boolean(existingAvatar) &&
      existingAvatar !== BULL_AVATAR_URL &&
      cleanAvatarUrl === BULL_AVATAR_URL;
    const effectiveNewAvatar =
      cleanAvatarUrl && cleanAvatarUrl !== existingAvatar && !isReplacingRealAvatarWithDefault
        ? cleanAvatarUrl
        : '';

    // Passive sign-in hydration: if the cloud profile already exists, return it directly
    // without firing redundant writes or overwriting existing photos/fields.
    if (profileInput.passiveSync === true) {
      const persistedTier: MembershipTier = normalizeMembershipTier(data.tier);
      return {
        id: uid,
        uid,
        memberNumber: typeof data.memberNumber === 'number' ? data.memberNumber : undefined,
        memberCode: String(data.memberCode ?? generateMemberCodeFromUid(uid)),
        name: String(data.name ?? cleanName),
        alias: typeof data.alias === 'string' && data.alias.trim() ? data.alias.trim() : undefined,
        avatarUrl: existingAvatar || (cleanAvatarUrl || undefined),
        tier: persistedTier,
        goal: String(data.goal ?? cleanGoal),
        feeStatus: normalizeFeeStatus(data.feeStatus),
        monthlyFee: Number(data.monthlyFee ?? 0),
        billingDay: typeof data.billingDay === 'number' ? data.billingDay : 5,
        paidUntilDateIso: isValidIsoDate(data.paidUntilDateIso)
          ? data.paidUntilDateIso.trim()
          : undefined,
        lockerNumber:
          typeof data.lockerNumber === 'number' &&
          data.lockerNumber >= 1 &&
          data.lockerNumber <= TOTAL_GYM_LOCKERS
            ? Math.floor(data.lockerNumber)
            : undefined,
        loyaltyPoints: typeof data.loyaltyPoints === 'number' ? data.loyaltyPoints : 0,
        activityPacks: parseActivityPacksList(data.activityPacks),
        streakDays: Number(data.streakDays ?? 1),
        totalCheckIns: Number(data.totalCheckIns ?? 0),
        lastCheckInLabel: String(data.lastCheckInLabel ?? 'Activo'),
        daysSinceLastVisit: Number(data.daysSinceLastVisit ?? 0),
        outreachStatus: (data.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
        assignedCoach: String(data.assignedCoach ?? 'Javi Busta'),
        isRealMember: Boolean(data.isRealMember ?? true),
        registeredByReception: data.registeredByReception === true ? true : undefined,
        receptionSourceId:
          typeof data.receptionSourceId === 'string' ? data.receptionSourceId : undefined,
        linkedEmailKey:
          typeof data.linkedEmailKey === 'string' ? data.linkedEmailKey : undefined,
        privacyConsents: parsePrivacyConsents(data.privacyConsents),
        qrBlocked: data.qrBlocked === true ? true : false,
        qrBlockedReason:
          typeof data.qrBlockedReason === 'string' && data.qrBlockedReason.trim()
            ? data.qrBlockedReason.trim()
            : undefined,
        qrBlockedAtIso:
          typeof data.qrBlockedAtIso === 'string' && data.qrBlockedAtIso.trim()
            ? data.qrBlockedAtIso.trim()
            : undefined,
        qrBlockedBy:
          typeof data.qrBlockedBy === 'string' && data.qrBlockedBy.trim()
            ? data.qrBlockedBy.trim()
            : undefined,
        email: cleanEmail,
        phone: cleanPhone,
      };
    }

    // Tier 2A: If this member was registered by Dirección via Gmail, they can update their photo & RGPD consents
    if (data.registeredByReception === true) {
      currentStep = 'update-reception';
      const receptionSelfPatch: Record<string, unknown> = {};
      if (effectiveNewAvatar) receptionSelfPatch.avatarUrl = effectiveNewAvatar;
      if (cleanConsents) receptionSelfPatch.privacyConsents = cleanConsents;
      if (Object.keys(receptionSelfPatch).length > 0) {
        await withCloudWriteTimeout(
          updateDoc(memberRef, {
            ...receptionSelfPatch,
            updatedAt: serverTimestamp(),
          }),
          'actualizar tu foto o privacidad'
        );
        if (typeof data.linkedEmailKey === 'string' && data.linkedEmailKey) {
          await updateDoc(doc(db, 'memberEmailLinks', sanitizeId(data.linkedEmailKey)), {
            claimedByUid: uid,
            memberId: uid,
            ...receptionSelfPatch,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
      const persistedTier: MembershipTier = normalizeMembershipTier(data.tier);
      return {
        id: uid,
        uid,
        memberNumber: typeof data.memberNumber === 'number' ? data.memberNumber : undefined,
        memberCode: String(data.memberCode ?? generateMemberCodeFromUid(uid)),
        name: String(data.name ?? cleanName),
        alias: typeof data.alias === 'string' && data.alias.trim() ? data.alias.trim() : undefined,
        avatarUrl: effectiveNewAvatar || existingAvatar || undefined,
        tier: persistedTier,
        goal: String(data.goal ?? cleanGoal),
        feeStatus: normalizeFeeStatus(data.feeStatus),
        monthlyFee: Number(data.monthlyFee ?? 0),
        billingDay: typeof data.billingDay === 'number' ? data.billingDay : 5,
        paidUntilDateIso: isValidIsoDate(data.paidUntilDateIso)
          ? data.paidUntilDateIso.trim()
          : undefined,
        lockerNumber:
          typeof data.lockerNumber === 'number' &&
          data.lockerNumber >= 1 &&
          data.lockerNumber <= TOTAL_GYM_LOCKERS
            ? Math.floor(data.lockerNumber)
            : undefined,
        loyaltyPoints: typeof data.loyaltyPoints === 'number' ? data.loyaltyPoints : 0,
        activityPacks: parseActivityPacksList(data.activityPacks),
        streakDays: Number(data.streakDays ?? 1),
        totalCheckIns: Number(data.totalCheckIns ?? 0),
        lastCheckInLabel: String(data.lastCheckInLabel ?? 'Activo'),
        daysSinceLastVisit: Number(data.daysSinceLastVisit ?? 0),
        outreachStatus: (data.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
        assignedCoach: String(data.assignedCoach ?? 'Javi Busta'),
        isRealMember: Boolean(data.isRealMember ?? true),
        registeredByReception: true,
        receptionSourceId:
          typeof data.receptionSourceId === 'string' ? data.receptionSourceId : undefined,
        linkedEmailKey:
          typeof data.linkedEmailKey === 'string' ? data.linkedEmailKey : undefined,
        privacyConsents: cleanConsents ?? parsePrivacyConsents(data.privacyConsents),
        qrBlocked: data.qrBlocked === true ? true : false,
        qrBlockedReason:
          typeof data.qrBlockedReason === 'string' && data.qrBlockedReason.trim()
            ? data.qrBlockedReason.trim()
            : undefined,
        qrBlockedAtIso:
          typeof data.qrBlockedAtIso === 'string' && data.qrBlockedAtIso.trim()
            ? data.qrBlockedAtIso.trim()
            : undefined,
        qrBlockedBy:
          typeof data.qrBlockedBy === 'string' && data.qrBlockedBy.trim()
            ? data.qrBlockedBy.trim()
            : undefined,
        email: cleanEmail,
        phone: cleanPhone,
      };
    }

    // Tier 2B: Self-registered member can update personal identity fields
    currentStep = 'update-self';
    const updatePayload: Record<string, unknown> = {
      name: cleanName,
      alias: cleanAlias,
      goal: cleanGoal,
      updatedAt: serverTimestamp(),
    };
    if (effectiveNewAvatar) {
      updatePayload.avatarUrl = effectiveNewAvatar;
    }
    if (cleanConsents) {
      updatePayload.privacyConsents = cleanConsents;
    }
    if (explicitMemberCode && /^[A-Z0-9-]+$/.test(explicitMemberCode) && explicitMemberCode.length >= 3 && explicitMemberCode.length <= 32) {
      updatePayload.memberCode = explicitMemberCode;
    }
    if (explicitMemberNumber) {
      updatePayload.memberNumber = explicitMemberNumber;
    }
    await withCloudWriteTimeout(
      updateDoc(memberRef, updatePayload),
      'actualizar tu perfil de socio'
    );
    try {
      const existingPrivate = await getDoc(privateRef);
      if (existingPrivate.exists()) {
        await withCloudWriteTimeout(
          updateDoc(privateRef, {
            email: cleanEmail,
            phone: cleanPhone,
            updatedAt: serverTimestamp(),
          }),
          'actualizar contacto privado',
          5000
        );
      } else {
        await withCloudWriteTimeout(
          setDoc(privateRef, {
            uid,
            email: cleanEmail,
            phone: cleanPhone,
            updatedAt: serverTimestamp(),
          }),
          'guardar contacto privado',
          5000
        );
      }
    } catch (contactErr) {
      console.warn('[FitnessDreams] Aviso actualizando contacto privado:', contactErr);
    }

    const persistedTier: MembershipTier = normalizeMembershipTier(data.tier);
    const finalMemberCode =
      (typeof updatePayload.memberCode === 'string' && updatePayload.memberCode) ||
      String(data.memberCode ?? generateMemberCodeFromUid(uid));
    const finalMemberNumber =
      explicitMemberNumber ??
      (typeof data.memberNumber === 'number' ? data.memberNumber : undefined);
    return {
      id: uid,
      uid,
      memberNumber: finalMemberNumber,
      memberCode: finalMemberCode,
      name: cleanName,
      alias: cleanAlias,
      avatarUrl: effectiveNewAvatar || existingAvatar || undefined,
      tier: persistedTier,
      goal: cleanGoal,
      feeStatus: normalizeFeeStatus(data.feeStatus),
      monthlyFee: Number(data.monthlyFee ?? 0),
      billingDay: typeof data.billingDay === 'number' ? data.billingDay : 5,
      paidUntilDateIso: isValidIsoDate(data.paidUntilDateIso)
        ? data.paidUntilDateIso.trim()
        : undefined,
      lockerNumber:
        typeof data.lockerNumber === 'number' &&
        data.lockerNumber >= 1 &&
        data.lockerNumber <= TOTAL_GYM_LOCKERS
          ? Math.floor(data.lockerNumber)
          : undefined,
      loyaltyPoints: typeof data.loyaltyPoints === 'number' ? data.loyaltyPoints : 0,
      activityPacks: parseActivityPacksList(data.activityPacks),
      streakDays: Number(data.streakDays ?? 1),
      totalCheckIns: Number(data.totalCheckIns ?? 0),
      lastCheckInLabel: String(data.lastCheckInLabel ?? 'Activo'),
      daysSinceLastVisit: Number(data.daysSinceLastVisit ?? 0),
      outreachStatus: (data.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
      assignedCoach: String(data.assignedCoach ?? 'Javi Busta'),
      isRealMember: Boolean(data.isRealMember ?? true),
      privacyConsents: cleanConsents ?? parsePrivacyConsents(data.privacyConsents),
      qrBlocked: data.qrBlocked === true ? true : false,
      qrBlockedReason:
        typeof data.qrBlockedReason === 'string' && data.qrBlockedReason.trim()
          ? data.qrBlockedReason.trim()
          : undefined,
      qrBlockedAtIso:
        typeof data.qrBlockedAtIso === 'string' && data.qrBlockedAtIso.trim()
          ? data.qrBlockedAtIso.trim()
          : undefined,
      qrBlockedBy:
        typeof data.qrBlockedBy === 'string' && data.qrBlockedBy.trim()
          ? data.qrBlockedBy.trim()
          : undefined,
      email: cleanEmail,
      phone: cleanPhone,
    };
  } catch (error) {
    console.error(`[FitnessDreams] Error guardando socio en ${memberPath} (paso: ${currentStep}):`, error);
    throw new Error(formatFirestoreErrorMessage(error, 'guardar tu perfil de socio'));
  }
}

/**
 * Reception PC / Coach Portal quick-add for real clients (writes /members/{walkinId} directly first,
 * verifies server persistence, then writes private/contact separately so nothing can roll back the member).
 */
export async function createWalkInPilotMember(input: {
  name: string;
  alias?: string;
  avatarUrl?: string;
  phone: string;
  email?: string;
  tier: MembershipTier;
  monthlyFee?: number;
  billingDay?: number;
  feeStatus: FeeStatus;
  assignedCoach: string;
  memberNumber?: number;
  activityPacks?: ActivityPack[];
  privacyConsents?: MemberPrivacyConsents;
}): Promise<LiveGymMember> {
  const memberId = sanitizeId(`pilot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const memberNumber =
    typeof input.memberNumber === 'number' && input.memberNumber >= 1
      ? Math.floor(input.memberNumber)
      : undefined;
  const memberCode = memberNumber
    ? formatSequentialMemberCode(memberNumber)
    : generateMemberCodeFromUid(memberId);
  const cleanName = clampText(input.name, 100, 'Nuevo Socio');
  const cleanAlias = input.alias?.trim() ? clampText(input.alias, 40) : '';
  const cleanAvatarUrl =
    typeof input.avatarUrl === 'string' && isSafeImageUrl(input.avatarUrl.trim())
      ? input.avatarUrl.trim()
      : '';
  const cleanConsents = parsePrivacyConsents(input.privacyConsents);
  const cleanPhone = clampText(input.phone, 32, '600 000 000');
  const cleanEmail = clampText(input.email ?? '', 160);
  const cleanTier = normalizeMembershipTier(input.tier);
  const monthlyFee =
    typeof input.monthlyFee === 'number' && Number.isFinite(input.monthlyFee)
      ? Math.max(0, Math.min(2000, roundEur(input.monthlyFee)))
      : getTierBasePriceEur(cleanTier);
  const billingDay = Math.min(28, Math.max(1, Math.round(input.billingDay ?? 5)));
  const cleanCoach = clampText(input.assignedCoach || 'Javi Busta', 60, 'Javi Busta');
  const feeStatus = normalizeFeeStatus(input.feeStatus);
  const cleanPacks = (input.activityPacks ?? []).slice(0, 6).map((p) => ({
    discipline: p.discipline,
    packName: clampText(p.packName, 80, 'Bono Toro'),
    totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
    usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
    avatarUrl: clampText(p.avatarUrl, 160, '/src/assets/images/toro_avatar_jiujitsu_1795893745555.jpg'),
  }));

  const normalizedEmail = cleanEmail.trim().toLowerCase();
  const hasValidEmail = isValidStaffEmail(normalizedEmail);
  const linkedEmailKey = hasValidEmail ? normalizeMemberEmailKey(normalizedEmail) : undefined;

  // Before creating a new temporary `pilot_*` profile, check if a real Google UID member
  // ALREADY exists for this exact Gmail! If so, update that real Google UID doc directly
  // so no duplicate pilot_* profile is ever created and QR/tickets hit their phone immediately.
  if (hasValidEmail && linkedEmailKey) {
    try {
      let existingRealUid: string | null = null;
      let existingRealData: Record<string, unknown> | null = null;

      const existingLinkSnap = await getDoc(doc(db, 'memberEmailLinks', sanitizeId(linkedEmailKey))).catch(
        () => null
      );
      if (existingLinkSnap && existingLinkSnap.exists()) {
        const claimedUid = existingLinkSnap.data().claimedByUid;
        if (
          typeof claimedUid === 'string' &&
          claimedUid.trim() &&
          !claimedUid.trim().startsWith('pilot_')
        ) {
          const claimedSnap = await getDoc(doc(db, 'members', sanitizeId(claimedUid))).catch(() => null);
          if (claimedSnap && claimedSnap.exists()) {
            existingRealUid = claimedSnap.id;
            existingRealData = claimedSnap.data();
          }
        }
      }

      if (!existingRealUid) {
        const byEmailKeySnap = await getDocs(
          query(collection(db, 'members'), where('linkedEmailKey', '==', linkedEmailKey), limit(10))
        ).catch(() => null);
        const realDoc = byEmailKeySnap?.docs.find((d) => !d.id.startsWith('pilot_'));
        if (realDoc) {
          existingRealUid = realDoc.id;
          existingRealData = realDoc.data();
        }
      }

      if (existingRealUid && existingRealData) {
        const realRef = doc(db, 'members', existingRealUid);
        const realPrivateRef = doc(db, 'members', existingRealUid, 'private', 'contact');
        const effectiveGoal = cleanTier === 'Premium' ? 'Sala + 3 clases/semana' : 'Alta en recepción';
        const reusePatch: Record<string, unknown> = {
          name: cleanName,
          memberCode,
          tier: cleanTier,
          goal: effectiveGoal,
          feeStatus,
          monthlyFee,
          billingDay,
          assignedCoach: cleanCoach,
          registeredByReception: true,
          linkedEmailKey,
          updatedAt: serverTimestamp(),
        };
        if (memberNumber) reusePatch.memberNumber = memberNumber;
        if (cleanAlias) reusePatch.alias = cleanAlias;
        if (cleanAvatarUrl) reusePatch.avatarUrl = cleanAvatarUrl;
        if (cleanPacks.length > 0) reusePatch.activityPacks = cleanPacks;
        if (cleanConsents) reusePatch.privacyConsents = cleanConsents;

        await withCloudWriteTimeout(updateDoc(realRef, reusePatch), 'vincular y actualizar socio existente');
        await withCloudWriteTimeout(
          setDoc(
            realPrivateRef,
            {
              uid: existingRealUid,
              email: normalizedEmail,
              phone: cleanPhone,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ),
          'actualizar contacto privado del socio',
          5000
        ).catch(() => {});

        await upsertMemberEmailLink({
          email: normalizedEmail,
          memberId: existingRealUid,
          claimedByUid: existingRealUid,
          memberCode,
          memberNumber,
          name: cleanName,
          alias: cleanAlias || undefined,
          phone: cleanPhone,
          avatarUrl:
            cleanAvatarUrl ||
            (typeof existingRealData.avatarUrl === 'string' ? existingRealData.avatarUrl : undefined),
          tier: cleanTier,
          goal: effectiveGoal,
          feeStatus,
          monthlyFee,
          billingDay,
          loyaltyPoints:
            typeof existingRealData.loyaltyPoints === 'number' ? existingRealData.loyaltyPoints : 0,
          activityPacks: cleanPacks,
          assignedCoach: cleanCoach,
          privacyConsents: cleanConsents,
        }).catch(() => {});

        const refreshedSnap = await getDocFromServer(realRef).catch(() => null);
        if (refreshedSnap && refreshedSnap.exists()) {
          return hydrateLiveMemberFromSnapshot(
            existingRealUid,
            refreshedSnap.data(),
            normalizedEmail,
            cleanPhone
          );
        }
      }
    } catch (reuseErr) {
      console.warn('[FitnessDreams] Aviso buscando ficha Google existente por Gmail:', reuseErr);
    }
  }

  const memberRef = doc(db, 'members', memberId);
  const privateRef = doc(db, 'members', memberId, 'private', 'contact');

  const docPayload: Record<string, unknown> = {
    uid: memberId,
    memberCode,
    name: cleanName,
    tier: cleanTier,
    goal: cleanTier === 'Premium' ? 'Sala + 3 clases/semana' : 'Alta en recepción',
    feeStatus,
    monthlyFee,
    billingDay,
    loyaltyPoints: 0,
    completedChallengesCount: 0,
    streakDays: 0,
    totalCheckIns: 0,
    lastCheckInLabel: 'Alta en mostrador',
    daysSinceLastVisit: 0,
    outreachStatus: 'pendiente',
    assignedCoach: cleanCoach,
    isRealMember: true,
    registeredByReception: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (memberNumber) docPayload.memberNumber = memberNumber;
  if (cleanAlias) docPayload.alias = cleanAlias;
  if (cleanAvatarUrl) docPayload.avatarUrl = cleanAvatarUrl;
  if (cleanPacks.length > 0) docPayload.activityPacks = cleanPacks;
  if (linkedEmailKey) docPayload.linkedEmailKey = linkedEmailKey;
  if (cleanConsents) docPayload.privacyConsents = cleanConsents;

  try {
    await withCloudWriteTimeout(setDoc(memberRef, docPayload), 'dar de alta al nuevo socio');

    const verifiedSnap = await getDocFromServer(memberRef);
    if (!verifiedSnap.exists()) {
      throw new Error('La nube no confirmó el alta del socio. Revisa tu conexión e inténtalo de nuevo.');
    }

    try {
      await withCloudWriteTimeout(
        setDoc(privateRef, {
          uid: memberId,
          email: normalizedEmail || cleanEmail,
          phone: cleanPhone,
          updatedAt: serverTimestamp(),
        }),
        'guardar contacto privado del alta',
        5000
      );
    } catch (contactErr) {
      console.warn('[FitnessDreams] Aviso guardando contacto privado del alta:', contactErr);
    }

    // Create Gmail pre-registration link so when the member signs in with Google on their phone,
    // all reception data auto-populates and only their photo can be added.
    if (hasValidEmail && linkedEmailKey) {
      await upsertMemberEmailLink({
        email: normalizedEmail,
        memberId,
        memberCode,
        memberNumber,
        name: cleanName,
        alias: cleanAlias || undefined,
        phone: cleanPhone,
        avatarUrl: cleanAvatarUrl || undefined,
        tier: cleanTier,
        goal: String(docPayload.goal),
        feeStatus,
        monthlyFee,
        billingDay,
        loyaltyPoints: 0,
        activityPacks: cleanPacks,
        assignedCoach: cleanCoach,
        privacyConsents: cleanConsents,
      }).catch((linkErr) => {
        console.warn('[FitnessDreams] Aviso guardando vínculo Gmail del alta:', linkErr);
      });
    }

    return {
      id: memberId,
      uid: memberId,
      memberCode,
      memberNumber,
      name: cleanName,
      alias: cleanAlias || undefined,
      avatarUrl: cleanAvatarUrl || undefined,
      tier: cleanTier,
      goal: String(docPayload.goal),
      feeStatus,
      monthlyFee,
      billingDay,
      loyaltyPoints: 0,
      activityPacks: cleanPacks,
      completedChallengesCount: 0,
      streakDays: 0,
      totalCheckIns: 0,
      lastCheckInLabel: 'Alta en mostrador',
      daysSinceLastVisit: 0,
      outreachStatus: 'pendiente',
      assignedCoach: cleanCoach,
      isRealMember: true,
      registeredByReception: true,
      linkedEmailKey,
      email: normalizedEmail || cleanEmail,
      phone: cleanPhone,
    };
  } catch (error) {
    console.error(`[FitnessDreams] Error creando socio walk-in en members/${memberId}:`, error);
    throw new Error(formatFirestoreErrorMessage(error, 'guardar el nuevo socio'));
  }
}

/**
 * Reception PC 1-click fee status toggle (Al día <-> Cuota pendiente).
 */
export async function setLiveMemberFeeStatus(
  memberId: string,
  feeStatus: FeeStatus,
  paidUntilDateIso?: string
): Promise<void> {
  const cleanId = sanitizeId(memberId);
  const normalizedFee = normalizeFeeStatus(feeStatus);
  const cleanPaidUntil =
    typeof paidUntilDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(paidUntilDateIso.trim())
      ? paidUntilDateIso.trim()
      : undefined;
  const payload: Record<string, unknown> = {
    feeStatus: normalizedFee,
    updatedAt: serverTimestamp(),
  };
  if (cleanPaidUntil) {
    payload.paidUntilDateIso = cleanPaidUntil;
  }
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'members', cleanId), payload),
      'cambiar el estado de cuota'
    );
    void syncExistingMemberEmailLinkFromMemberId(cleanId, {
      feeStatus: normalizedFee,
      ...(cleanPaidUntil ? { paidUntilDateIso: cleanPaidUntil } : {}),
    });
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'cambiar el estado de cuota'));
  }
}

/**
 * Reception PC control to assign membership tier (Normal/Premium/Solo Bonos), billing day (1-28),
 * loyalty points, and Toro class packs.
 */
export async function updateLiveMemberReceptionSettings(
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
): Promise<{ resolvedMemberId: string }> {
  const cleanId = sanitizeId(memberId);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.tier) {
    const normalized = normalizeMembershipTier(updates.tier);
    payload.tier = normalized;
    if (typeof updates.monthlyFee === 'number') {
      payload.monthlyFee = Math.max(0, Math.min(2000, roundEur(updates.monthlyFee)));
    } else {
      payload.monthlyFee = getTierBasePriceEur(normalized);
    }
  } else if (typeof updates.monthlyFee === 'number') {
    payload.monthlyFee = Math.max(0, Math.min(2000, roundEur(updates.monthlyFee)));
  }
  if (updates.feeStatus) {
    payload.feeStatus = normalizeFeeStatus(updates.feeStatus);
  }
  if (typeof updates.billingDay === 'number') {
    payload.billingDay = Math.min(28, Math.max(1, Math.round(updates.billingDay)));
  }
  if (isValidIsoDate(updates.paidUntilDateIso)) {
    payload.paidUntilDateIso = updates.paidUntilDateIso.trim();
  }
  if (typeof updates.loyaltyPoints === 'number') {
    payload.loyaltyPoints = Math.min(1000000, Math.max(0, Math.round(updates.loyaltyPoints)));
  }
  if (Array.isArray(updates.activityPacks)) {
    payload.activityPacks = updates.activityPacks.slice(0, 6).map((p) => ({
      discipline: p.discipline,
      packName: clampText(p.packName, 80, 'Bono Toro'),
      totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
      usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
      avatarUrl: clampText(p.avatarUrl, 160, '/src/assets/images/toro_avatar_jiujitsu_1795893745555.jpg'),
    }));
  }
  try {
    // If updating a pilot_* member who already signed in on their phone (whether linked via Gmail
    // or self-registered with the same memberCode/full name), resolve and update their real UID doc
    // IMMEDIATELY so their QR turns green on their phone in <1s!
    const resolvedClaimedId = cleanId.startsWith('pilot_')
      ? await resolveClaimedUidForPilotMember(cleanId, hints)
      : cleanId;
    let targetMemberId = resolvedClaimedId;

    if (resolvedClaimedId !== cleanId) {
      await withCloudWriteTimeout(
        updateDoc(doc(db, 'members', resolvedClaimedId), payload),
        'actualizar la membresía o puntos del socio'
      );
      // Mirror onto legacy pilot_* doc best-effort if it still exists before reconciliation cleans it
      void updateDoc(doc(db, 'members', cleanId), payload).catch(() => {});
    } else {
      try {
        await withCloudWriteTimeout(
          updateDoc(doc(db, 'members', cleanId), payload),
          'actualizar la membresía o puntos del socio'
        );
      } catch (primaryErr) {
        const errCode =
          typeof primaryErr === 'object' && primaryErr !== null && 'code' in primaryErr
            ? String((primaryErr as { code?: unknown }).code)
            : '';
        const isNotFound =
          errCode === 'not-found' ||
          (primaryErr instanceof Error &&
            /no document to update|not-found/i.test(primaryErr.message));
        if (!isNotFound) {
          throw primaryErr;
        }
        const claimedSnap = await getDocs(
          query(collection(db, 'members'), where('receptionSourceId', '==', cleanId), limit(1))
        );
        if (claimedSnap.empty) {
          throw primaryErr;
        }
        targetMemberId = claimedSnap.docs[0].id;
        await withCloudWriteTimeout(
          updateDoc(doc(db, 'members', targetMemberId), payload),
          'actualizar la membresía o puntos del socio'
        );
      }
    }

    // Mirror onto any sibling member doc sharing the exact same memberCode (e.g., race-condition duplicate)
    const mirrorCode = hints?.memberCode?.trim() ? sanitizeMemberCode(hints.memberCode.trim()) : '';
    if (mirrorCode && mirrorCode.length >= 4) {
      void getDocs(
        query(collection(db, 'members'), where('memberCode', '==', mirrorCode), limit(5))
      )
        .then((sameCodeSnap) => {
          sameCodeSnap.docs.forEach((docSnap) => {
            if (docSnap.id !== targetMemberId && docSnap.id !== cleanId) {
              void updateDoc(doc(db, 'members', docSnap.id), payload).catch(() => {});
            }
          });
        })
        .catch(() => {});
    }

    const linkPatch: Record<string, unknown> = {};
    if (payload.tier !== undefined) linkPatch.tier = payload.tier;
    if (payload.feeStatus !== undefined) linkPatch.feeStatus = payload.feeStatus;
    if (payload.monthlyFee !== undefined) linkPatch.monthlyFee = payload.monthlyFee;
    if (payload.billingDay !== undefined) linkPatch.billingDay = payload.billingDay;
    if (payload.paidUntilDateIso !== undefined) {
      linkPatch.paidUntilDateIso = payload.paidUntilDateIso;
    }
    if (payload.loyaltyPoints !== undefined) linkPatch.loyaltyPoints = payload.loyaltyPoints;
    if (payload.activityPacks !== undefined) linkPatch.activityPacks = payload.activityPacks;
    if (Object.keys(linkPatch).length > 0) {
      await syncExistingMemberEmailLinkFromMemberId(targetMemberId, linkPatch);
      if (targetMemberId !== cleanId) {
        await syncExistingMemberEmailLinkFromMemberId(cleanId, linkPatch).catch(() => {});
      }
    }
    return { resolvedMemberId: targetMemberId };
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar la membresía o puntos del socio'));
  }
}

/**
 * Admin-only right-of-admission QR lock/unlock (Dirección → Usuarios → Socio).
 * Synchronizes immediately across the member's live UID doc, any legacy pilot_* doc, and email link.
 */
export async function setLiveMemberQrBlock(
  memberId: string,
  params: {
    blocked: boolean;
    reason?: string;
    blockedByName?: string;
    memberCode?: string;
    memberName?: string;
    linkedEmailKey?: string;
    memberEmail?: string;
  }
): Promise<{ resolvedMemberId: string; qrBlocked: boolean; qrBlockedReason: string; qrBlockedAtIso: string; qrBlockedBy: string }> {
  const cleanId = sanitizeId(memberId);
  let targetMemberCode = params.memberCode?.trim() ? sanitizeMemberCode(params.memberCode.trim()) : '';
  let targetReceptionSourceId = '';
  let targetRawEmail =
    params.memberEmail?.trim() && isValidStaffEmail(params.memberEmail.trim().toLowerCase())
      ? params.memberEmail.trim().toLowerCase()
      : '';
  let targetLinkedEmailKey = params.linkedEmailKey?.trim()
    ? sanitizeId(params.linkedEmailKey.trim().toLowerCase())
    : '';
  if (!targetLinkedEmailKey && targetRawEmail) {
    targetLinkedEmailKey = normalizeMemberEmailKey(targetRawEmail);
  }
  let targetName = params.memberName?.trim() || '';
  let targetTier: MembershipTier = 'Normal';
  let targetGoal = 'Entrenamiento';
  let targetFeeStatus: FeeStatus = 'al-dia';
  let targetMonthlyFee = 44;
  let targetCoach = 'Javi Busta';
  let targetPhone = '600 000 000';

  try {
    const initialSnap = await getDoc(doc(db, 'members', cleanId));
    if (initialSnap.exists()) {
      const d = initialSnap.data();
      if (!targetMemberCode && typeof d.memberCode === 'string' && d.memberCode.trim()) {
        targetMemberCode = sanitizeMemberCode(d.memberCode.trim());
      }
      if (typeof d.receptionSourceId === 'string' && d.receptionSourceId.trim()) {
        targetReceptionSourceId = sanitizeId(d.receptionSourceId.trim());
      }
      if (!targetLinkedEmailKey && typeof d.linkedEmailKey === 'string' && d.linkedEmailKey.trim()) {
        targetLinkedEmailKey = sanitizeId(d.linkedEmailKey.trim().toLowerCase());
      }
      if (!targetName && typeof d.name === 'string' && d.name.trim()) {
        targetName = d.name.trim();
      }
      targetTier = normalizeMembershipTier(d.tier);
      if (typeof d.goal === 'string' && d.goal.trim()) targetGoal = d.goal.trim();
      targetFeeStatus = normalizeFeeStatus(d.feeStatus);
      if (typeof d.monthlyFee === 'number') targetMonthlyFee = d.monthlyFee;
      if (typeof d.assignedCoach === 'string' && d.assignedCoach.trim()) {
        targetCoach = d.assignedCoach.trim();
      }
    }
    if (!targetRawEmail || !targetLinkedEmailKey) {
      const privateSnap = await getDoc(doc(db, 'members', cleanId, 'private', 'contact')).catch(() => null);
      if (privateSnap && privateSnap.exists()) {
        const pd = privateSnap.data();
        const rawPrivateEmail = typeof pd.email === 'string' ? pd.email.trim().toLowerCase() : '';
        if (rawPrivateEmail && isValidStaffEmail(rawPrivateEmail)) {
          if (!targetRawEmail) targetRawEmail = rawPrivateEmail;
          if (!targetLinkedEmailKey) {
            targetLinkedEmailKey = normalizeMemberEmailKey(rawPrivateEmail);
          }
        }
        if (typeof pd.phone === 'string' && pd.phone.trim()) {
          targetPhone = pd.phone.trim();
        }
      }
    }
  } catch {
    // proceed with cleanId
  }

  const resolvedId = cleanId.startsWith('pilot_')
    ? await resolveClaimedUidForPilotMember(cleanId, {
        memberCode: targetMemberCode || undefined,
        memberName: targetName || undefined,
        linkedEmailKey: targetLinkedEmailKey || undefined,
      })
    : cleanId;
  const nowIso = new Date().toISOString();
  const cleanReason = params.blocked
    ? clampText(
        params.reason?.trim() ||
          'Derecho de admisión reservado por incumplimiento de normas del club',
        240
      )
    : '';
  const cleanBy = params.blocked
    ? clampText(params.blockedByName?.trim() || 'Dirección FitnessDreams', 120)
    : '';
  const cleanAt = params.blocked ? nowIso : '';

  const payload: Record<string, unknown> = {
    qrBlocked: Boolean(params.blocked),
    qrBlockedReason: cleanReason,
    qrBlockedAtIso: cleanAt,
    qrBlockedBy: cleanBy,
    updatedAt: serverTimestamp(),
  };

  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'members', resolvedId), payload),
      params.blocked ? 'bloquear el QR del socio' : 'desbloquear el QR del socio'
    );

    // Collect EVERY related member doc (pilot + claimed Google UID + same emailKey + same memberCode + same full name)
    // so the member's phone AND every scanner ALWAYS see the exact block/unblock state immediately!
    const mirrorIds = new Set<string>();
    const emailKeysToUpdate = new Set<string>();
    if (targetLinkedEmailKey) emailKeysToUpdate.add(targetLinkedEmailKey);
    if (resolvedId !== cleanId) mirrorIds.add(cleanId);
    if (targetReceptionSourceId && targetReceptionSourceId !== resolvedId) {
      mirrorIds.add(targetReceptionSourceId);
    }

    // Check resolvedId doc too for extra linkedEmailKey / receptionSourceId / name
    if (resolvedId !== cleanId) {
      const resolvedSnap = await getDoc(doc(db, 'members', resolvedId)).catch(() => null);
      if (resolvedSnap && resolvedSnap.exists()) {
        const rd = resolvedSnap.data();
        if (typeof rd.linkedEmailKey === 'string' && rd.linkedEmailKey.trim()) {
          emailKeysToUpdate.add(sanitizeId(rd.linkedEmailKey.trim().toLowerCase()));
        }
        if (typeof rd.receptionSourceId === 'string' && rd.receptionSourceId.trim()) {
          const rs = sanitizeId(rd.receptionSourceId.trim());
          if (rs !== resolvedId) mirrorIds.add(rs);
        }
        if (!targetName && typeof rd.name === 'string' && rd.name.trim()) {
          targetName = rd.name.trim();
        }
      }
    }

    const secondaryQueries: Promise<void>[] = [];

    if (targetMemberCode) {
      secondaryQueries.push(
        getDocs(query(collection(db, 'members'), where('memberCode', '==', targetMemberCode), limit(10)))
          .then((snap) => {
            for (const docSnap of snap.docs) {
              if (docSnap.id !== resolvedId) mirrorIds.add(docSnap.id);
              const lk = docSnap.data().linkedEmailKey;
              if (typeof lk === 'string' && lk.trim()) {
                emailKeysToUpdate.add(sanitizeId(lk.trim().toLowerCase()));
              }
            }
          })
          .catch(() => {})
      );
    }

    for (const ek of Array.from(emailKeysToUpdate)) {
      secondaryQueries.push(
        getDocs(query(collection(db, 'members'), where('linkedEmailKey', '==', ek), limit(10)))
          .then((snap) => {
            for (const docSnap of snap.docs) {
              if (docSnap.id !== resolvedId) mirrorIds.add(docSnap.id);
            }
          })
          .catch(() => {})
      );
      secondaryQueries.push(
        getDoc(doc(db, 'memberEmailLinks', ek))
          .then((linkSnap) => {
            if (!linkSnap.exists()) return;
            const ld = linkSnap.data();
            if (typeof ld.claimedByUid === 'string' && ld.claimedByUid.trim()) {
              const cid = sanitizeId(ld.claimedByUid.trim());
              if (cid !== resolvedId) mirrorIds.add(cid);
            }
            if (typeof ld.memberId === 'string' && ld.memberId.trim()) {
              const mid = sanitizeId(ld.memberId.trim());
              if (mid !== resolvedId) mirrorIds.add(mid);
            }
          })
          .catch(() => {})
      );
    }

    secondaryQueries.push(
      getDocs(query(collection(db, 'members'), where('receptionSourceId', '==', cleanId), limit(6)))
        .then((snap) => {
          for (const docSnap of snap.docs) {
            if (docSnap.id !== resolvedId) mirrorIds.add(docSnap.id);
          }
        })
        .catch(() => {})
    );

    // Accent-insensitive full-name match catches legacy duplicate Google UID docs without linkedEmailKey or matching memberCode
    const normalizedFullName = normalizeIdentityText(targetName);
    if (isMultiWordFullName(normalizedFullName)) {
      secondaryQueries.push(
        getDocs(query(collection(db, 'members'), limit(200)))
          .then((allSnap) => {
            for (const docSnap of allSnap.docs) {
              const d = docSnap.data();
              if (normalizeIdentityText(typeof d.name === 'string' ? d.name : '') === normalizedFullName) {
                if (docSnap.id !== resolvedId) mirrorIds.add(docSnap.id);
                if (typeof d.linkedEmailKey === 'string' && d.linkedEmailKey.trim()) {
                  emailKeysToUpdate.add(sanitizeId(d.linkedEmailKey.trim().toLowerCase()));
                }
              }
            }
          })
          .catch(() => {})
      );
    }

    await Promise.allSettled(secondaryQueries);

    await Promise.allSettled(
      Array.from(mirrorIds).map((extraId) => updateDoc(doc(db, 'members', extraId), payload))
    );

    const linkPatch: Record<string, unknown> = {
      qrBlocked: Boolean(params.blocked),
      qrBlockedReason: cleanReason,
      qrBlockedAtIso: cleanAt,
      qrBlockedBy: cleanBy,
    };

    await Promise.allSettled([
      syncExistingMemberEmailLinkFromMemberId(resolvedId, linkPatch),
      ...(resolvedId !== cleanId ? [syncExistingMemberEmailLinkFromMemberId(cleanId, linkPatch)] : []),
      ...Array.from(emailKeysToUpdate).map(async (ek) => {
        try {
          await updateDoc(doc(db, 'memberEmailLinks', ek), {
            ...linkPatch,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // If this legacy member did not have a memberEmailLinks doc yet, create it now and apply the block patch
          if (targetRawEmail && normalizeMemberEmailKey(targetRawEmail) === ek) {
            await upsertMemberEmailLink({
              email: targetRawEmail,
              memberId: resolvedId,
              claimedByUid: !resolvedId.startsWith('pilot_') ? resolvedId : undefined,
              memberCode: targetMemberCode || 'FD-0001',
              name: targetName || 'Socio',
              phone: targetPhone,
              tier: targetTier,
              goal: targetGoal,
              feeStatus: targetFeeStatus,
              monthlyFee: targetMonthlyFee,
              assignedCoach: targetCoach,
            });
            await updateDoc(doc(db, 'memberEmailLinks', ek), {
              ...linkPatch,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }),
    ]);

    return {
      resolvedMemberId: resolvedId,
      qrBlocked: Boolean(params.blocked),
      qrBlockedReason: cleanReason,
      qrBlockedAtIso: cleanAt,
      qrBlockedBy: cleanBy,
    };
  } catch (error) {
    throw new Error(
      formatFirestoreErrorMessage(
        error,
        params.blocked ? 'bloquear el QR del socio' : 'desbloquear el QR del socio'
      )
    );
  }
}

export interface PurchasePointsQrOutcome {
  ok: boolean;
  memberId?: string;
  memberName: string;
  memberCode: string;
  pointsAdded: number;
  newBalance: number;
  category: PurchasePointCategory;
  message: string;
  scannedAtLabel: string;
}

export async function awardLoyaltyPointsByQrScan(params: {
  rawQr: string;
  pointsToAdd: number;
  category: PurchasePointCategory;
  scannerUser: User | null;
  isLiveAdmin: boolean;
  localFallbackMembers: LiveGymMember[];
}): Promise<PurchasePointsQrOutcome> {
  const now = new Date();
  const scannedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  const safePoints = Math.max(1, Math.min(10000, Math.round(params.pointsToAdd)));
  const parsed = parseMemberQrPayload(params.rawQr);
  if (!parsed.valid) {
    return {
      ok: false,
      memberName: 'Código no válido',
      memberCode: params.rawQr.slice(0, 24) || '—',
      pointsAdded: 0,
      newBalance: 0,
      category: params.category,
      message: 'Este QR no corresponde a un socio oficial de FitnessDreams.',
      scannedAtLabel,
    };
  }

  let matchedMember: LiveGymMember | null = null;
  let cameFromFirestore = false;

  if (params.scannerUser && params.isLiveAdmin) {
    if (parsed.memberId && parsed.memberId !== 'current-user') {
      try {
        const snap = await getDoc(doc(db, 'members', sanitizeId(parsed.memberId)));
        if (snap.exists()) {
          matchedMember = mapMemberDocToLiveGymMember(
            snap as unknown as QueryDocumentSnapshot<DocumentData>
          ).member;
          cameFromFirestore = true;
        }
      } catch {
        // Fallback to collection match
      }
    }
    if (!matchedMember) {
      try {
        const serverMembers = await fetchAllLiveMembersFromServer();
        const found = matchMemberForQrPayload(parsed, serverMembers);
        if (found) {
          matchedMember = found;
          cameFromFirestore = true;
        }
      } catch {
        // Fallback to local memory
      }
    }
  }

  if (!matchedMember) {
    matchedMember = matchMemberForQrPayload(parsed, params.localFallbackMembers);
  }

  if (!matchedMember) {
    return {
      ok: false,
      memberName: 'Socio no encontrado',
      memberCode: parsed.memberCode ?? parsed.memberId ?? '—',
      pointsAdded: 0,
      newBalance: 0,
      category: params.category,
      message: 'No se ha encontrado ningún socio con ese código QR.',
      scannedAtLabel,
    };
  }

  const newBalance = (matchedMember.loyaltyPoints ?? 0) + safePoints;
  if (cameFromFirestore && params.scannerUser && params.isLiveAdmin) {
    try {
      await updateLiveMemberReceptionSettings(matchedMember.id, { loyaltyPoints: newBalance });
    } catch (error) {
      console.warn('[FitnessDreams] Aviso guardando puntos por QR:', error);
    }
  }

  return {
    ok: true,
    memberId: matchedMember.id,
    memberName: matchedMember.name,
    memberCode: matchedMember.memberCode,
    pointsAdded: safePoints,
    newBalance,
    category: params.category,
    message: `+${safePoints} pts sumados por compra en ${params.category}. Saldo actual: ${newBalance} pts.`,
    scannedAtLabel,
  };
}

/**
 * Validates a scanned QR code against live Firestore (or local demo fallback when offline/demo),
 * writes an immutable /accessLogs entry, and increments check-in stats when allowed.
 */
export async function verifyAndLogTurnstileScan(params: {
  rawQr: string;
  scannerLabel: string;
  scannerUser: User | null;
  isLiveAdmin: boolean;
  localFallbackMembers: LiveGymMember[];
  accountingTransactions?: AccountingTransaction[];
  localGuestPasses?: GuestPass[];
  onLocalGuestPassConsumed?: (passId: string, usedAtIso: string) => void;
  gateMode?: AccessGateMode;
  recentAccessLogs?: LiveAccessLog[];
}): Promise<TurnstileScanOutcome> {
  const now = new Date();
  const scannedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  // 0. Check for Single-Use Courtesy Guest Pass QR (FD:GUEST:FD-COR-...)
  const parsedGuest = parseGuestPassQrPayload(params.rawQr);
  if (parsedGuest.valid && parsedGuest.passCode) {
    let matchedPass: GuestPass | null = null;
    let passFromFirestore = false;

    if (params.scannerUser && params.isLiveAdmin) {
      try {
        const snap = await getDocsFromServer(query(collection(db, 'guestPasses'), limit(200)));
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          if (sanitizeGuestPassCode(String(d.code ?? '')) === parsedGuest.passCode) {
            matchedPass = mapGuestPassDoc(docSnap.id, d);
            passFromFirestore = true;
            break;
          }
        }
      } catch (err) {
        console.warn('[FitnessDreams] Aviso consultando guestPasses en servidor:', err);
      }
    }

    if (!matchedPass && params.localGuestPasses) {
      matchedPass =
        params.localGuestPasses.find(
          (p) => sanitizeGuestPassCode(p.code) === parsedGuest.passCode
        ) ?? null;
    }

    if (!matchedPass) {
      return {
        found: false,
        allowed: false,
        status: 'unknown_qr',
        title: 'PASE CORTESÍA NO ENCONTRADO',
        message: `El código ${parsedGuest.passCode} no figura en los pases de cortesía emitidos.`,
        memberName: 'Invitado no encontrado',
        memberCode: parsedGuest.passCode,
        scannedAtLabel,
      };
    }

    const guestEval = evaluateGuestPassScan(matchedPass);
    const usedAtIso = now.toISOString();

    if (passFromFirestore && params.scannerUser && params.isLiveAdmin) {
      const logId = buildDescendingAccessLogId();
      const scannerUid = sanitizeId(params.scannerUser.uid);
      const batch = writeBatch(db);
      if (guestEval.allowed) {
        batch.update(doc(db, 'guestPasses', sanitizeId(matchedPass.id)), {
          status: 'usado',
          usedAtIso,
          usedByUid: scannerUid,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'accessLogs', logId), {
        memberId: sanitizeId(matchedPass.id),
        memberUid: sanitizeId(matchedPass.inviterUid || scannerUid),
        memberName: clampText(`Invitado: ${matchedPass.guestName}`, 100, 'Invitado'),
        memberCode: sanitizeMemberCode(matchedPass.code),
        feeStatus: guestEval.allowed ? 'al-dia' : 'pendiente',
        allowed: guestEval.allowed,
        direction: params.gateMode === 'salida' ? 'salida' : 'entrada',
        reason: clampText(guestEval.title, 200),
        scannerLabel: clampText(params.scannerLabel, 80, 'Móvil Lector Torno'),
        scannedByUid: scannerUid,
        createdAt: serverTimestamp(),
      });
      try {
        await withCloudWriteTimeout(batch.commit(), 'validar pase de cortesía de 1 uso', 6000);
      } catch (err) {
        console.warn('[FitnessDreams] Aviso consumiendo pase cortesía en nube:', err);
      }
    }

    if (guestEval.allowed) {
      params.onLocalGuestPassConsumed?.(matchedPass.id, usedAtIso);
    }

    return {
      found: true,
      allowed: guestEval.allowed,
      status: guestEval.allowed ? 'granted' : 'blocked_fee_overdue',
      title: guestEval.title,
      message: guestEval.message,
      memberName: `${matchedPass.guestName} (Invitado)`,
      memberCode: matchedPass.code,
      tier: 'Pase 1 Día',
      feeStatus: guestEval.allowed ? 'al-dia' : 'pendiente',
      scannedAtLabel,
    };
  }

  const parsed = parseMemberQrPayload(params.rawQr);
  if (!parsed.valid) {
    return {
      found: false,
      allowed: false,
      status: 'unknown_qr',
      title: 'QR NO RECONOCIDO',
      message: 'Este código no pertenece a un Pase QR oficial de FitnessDreams.',
      memberName: 'Código desconocido',
      memberCode: params.rawQr.slice(0, 24) || '—',
      scannedAtLabel,
    };
  }

  let matchedMember: LiveGymMember | null = null;
  let cameFromFirestore = false;

  // 1. Live Firestore lookup when authenticated as admin/scanner
  if (params.scannerUser && params.isLiveAdmin) {
    // 1a. Direct document lookup from server first (guarantees fresh feeStatus, zero index needed)
    if (parsed.memberId && parsed.memberId !== 'current-user') {
      try {
        const ref = doc(db, 'members', sanitizeId(parsed.memberId));
        let snap;
        try {
          snap = await getDocFromServer(ref);
        } catch {
          snap = await getDoc(ref);
        }
        if (snap.exists()) {
          const d = snap.data();
          matchedMember = {
            id: snap.id,
            uid: String(d.uid ?? snap.id),
            memberCode: String(d.memberCode ?? 'FD-0001'),
            memberNumber: typeof d.memberNumber === 'number' ? d.memberNumber : undefined,
            name: String(d.name ?? 'Socio'),
            tier: normalizeMembershipTier(d.tier),
            goal: String(d.goal ?? ''),
            feeStatus: normalizeFeeStatus(d.feeStatus),
            monthlyFee: Number(d.monthlyFee ?? 0),
            billingDay: typeof d.billingDay === 'number' ? d.billingDay : 5,
            paidUntilDateIso: isValidIsoDate(d.paidUntilDateIso)
              ? d.paidUntilDateIso.trim()
              : undefined,
            lockerNumber:
              typeof d.lockerNumber === 'number' &&
              d.lockerNumber >= 1 &&
              d.lockerNumber <= TOTAL_GYM_LOCKERS
                ? Math.floor(d.lockerNumber)
                : undefined,
            loyaltyPoints: typeof d.loyaltyPoints === 'number' ? d.loyaltyPoints : 0,
            activityPacks: parseActivityPacksList(d.activityPacks),
            streakDays: Number(d.streakDays ?? 0),
            totalCheckIns: Number(d.totalCheckIns ?? 0),
            lastCheckInLabel: String(d.lastCheckInLabel ?? ''),
            daysSinceLastVisit: Number(d.daysSinceLastVisit ?? 0),
            outreachStatus: (d.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
            assignedCoach: String(d.assignedCoach ?? 'Javi Busta'),
            isRealMember: Boolean(d.isRealMember ?? true),
            registeredByReception: d.registeredByReception === true ? true : undefined,
            receptionSourceId:
              typeof d.receptionSourceId === 'string' && d.receptionSourceId.trim()
                ? d.receptionSourceId.trim()
                : undefined,
            linkedEmailKey:
              typeof d.linkedEmailKey === 'string' && d.linkedEmailKey.trim()
                ? d.linkedEmailKey.trim()
                : undefined,
            qrBlocked: d.qrBlocked === true ? true : false,
            qrBlockedReason:
              typeof d.qrBlockedReason === 'string' && d.qrBlockedReason.trim()
                ? d.qrBlockedReason.trim()
                : undefined,
            qrBlockedAtIso:
              typeof d.qrBlockedAtIso === 'string' && d.qrBlockedAtIso.trim()
                ? d.qrBlockedAtIso.trim()
                : undefined,
            qrBlockedBy:
              typeof d.qrBlockedBy === 'string' && d.qrBlockedBy.trim()
                ? d.qrBlockedBy.trim()
                : undefined,
          };
          cameFromFirestore = true;
        }
      } catch (error) {
        console.warn('[FitnessDreams] Aviso en lectura directa QR por UID:', error);
      }
    }

    // 1b. Live full-collection server lookup by ID/UID/memberCode (works on Firestore Enterprise without manual indexes)
    if (!matchedMember) {
      try {
        const serverMembers = await fetchAllLiveMembersFromServer();
        const foundInServer = matchMemberForQrPayload(parsed, serverMembers);
        if (foundInServer) {
          matchedMember = foundInServer;
          cameFromFirestore = true;
        }
      } catch (error) {
        console.warn('[FitnessDreams] Aviso consultando directorio de socios en servidor para QR:', error);
      }
    }
  }

  // 2. Fallback to already-synced members in memory (liveMembers when connected, or local demo when offline)
  if (!matchedMember) {
    matchedMember = matchMemberForQrPayload(parsed, params.localFallbackMembers);
    if (matchedMember && params.scannerUser && params.isLiveAdmin) {
      cameFromFirestore = !matchedMember.id.startsWith('demo_') && !matchedMember.id.startsWith('local_');
    }
  }

  if (!matchedMember) {
    if (!params.isLiveAdmin) {
      return {
        found: false,
        allowed: false,
        status: 'scanner_not_connected',
        title: 'LECTOR SIN CONECTAR A RECEPCIÓN',
        message: params.scannerUser
          ? `Has entrado con ${params.scannerUser.email ?? 'una cuenta de socio'}, que no tiene permisos de lector. Pulsa "Cambiar cuenta" arriba y entra con fitnessdreamsbenidorm@gmail.com o joseundergroundbnd@gmail.com.`
          : 'Este móvil lector está en modo prueba local y no puede consultar a los socios reales. Pulsa arriba "Entrar: fitnessdreamsbenidorm@gmail.com" o "joseundergroundbnd@gmail.com" para validarlo.',
        memberName: params.scannerUser ? 'Cuenta sin permisos de torno' : 'Modo prueba local',
        memberCode: parsed.memberCode ?? parsed.memberId ?? '—',
        scannedAtLabel,
      };
    }

    return {
      found: false,
      allowed: false,
      status: 'unknown_qr',
      title: 'SOCIO NO ENCONTRADO',
      message: `No existe ningún socio activo en la nube con el código ${parsed.memberCode ?? parsed.memberId}. Pide al socio que actualice su app y comprueba que esté conectado con Google.`,
      memberName: 'No registrado',
      memberCode: parsed.memberCode ?? parsed.memberId ?? '—',
      scannedAtLabel,
    };
  }

  // Safety cross-check: if a QR block exists on the linked email doc OR on any duplicate member doc
  // sharing memberCode / linkedEmailKey / receptionSourceId / full name, enforce the block strictly!
  if (!matchedMember.qrBlocked) {
    const normMatchedName = normalizeIdentityText(matchedMember.name);
    const normMatchedEmail = matchedMember.email?.trim().toLowerCase() || '';
    const normMatchedEmailKey =
      matchedMember.linkedEmailKey ||
      (normMatchedEmail && isValidStaffEmail(normMatchedEmail)
        ? normalizeMemberEmailKey(normMatchedEmail)
        : '');
    const blockedSibling = params.localFallbackMembers.find((m) => {
      if (!m.qrBlocked) return false;
      if (m.id === matchedMember!.id || m.uid === matchedMember!.uid) return true;
      if (matchedMember!.receptionSourceId && m.id === matchedMember!.receptionSourceId) return true;
      if (m.receptionSourceId && m.receptionSourceId === matchedMember!.id) return true;
      const mEmail = m.email?.trim().toLowerCase() || '';
      const mEmailKey =
        m.linkedEmailKey ||
        (mEmail && isValidStaffEmail(mEmail) ? normalizeMemberEmailKey(mEmail) : '');
      if (normMatchedEmailKey && mEmailKey && mEmailKey === normMatchedEmailKey) {
        return true;
      }
      if (normMatchedEmail && mEmail && mEmail === normMatchedEmail) {
        return true;
      }
      if (
        matchedMember!.memberCode &&
        m.memberCode &&
        sanitizeMemberCode(m.memberCode) === sanitizeMemberCode(matchedMember!.memberCode)
      ) {
        return true;
      }
      if (isMultiWordFullName(normMatchedName) && normalizeIdentityText(m.name) === normMatchedName) {
        return true;
      }
      return false;
    });
    if (blockedSibling) {
      matchedMember = {
        ...matchedMember,
        qrBlocked: true,
        qrBlockedReason: blockedSibling.qrBlockedReason,
        qrBlockedAtIso: blockedSibling.qrBlockedAtIso,
        qrBlockedBy: blockedSibling.qrBlockedBy,
      };
    } else if (cameFromFirestore && params.isLiveAdmin && matchedMember.linkedEmailKey) {
      const linkSnap = await getDocFromServer(
        doc(db, 'memberEmailLinks', sanitizeId(matchedMember.linkedEmailKey))
      ).catch(() => null);
      if (linkSnap && linkSnap.exists() && linkSnap.data().qrBlocked === true) {
        const ld = linkSnap.data();
        matchedMember = {
          ...matchedMember,
          qrBlocked: true,
          qrBlockedReason:
            typeof ld.qrBlockedReason === 'string' && ld.qrBlockedReason.trim()
              ? ld.qrBlockedReason.trim()
              : undefined,
          qrBlockedAtIso:
            typeof ld.qrBlockedAtIso === 'string' && ld.qrBlockedAtIso.trim()
              ? ld.qrBlockedAtIso.trim()
              : undefined,
          qrBlockedBy:
            typeof ld.qrBlockedBy === 'string' && ld.qrBlockedBy.trim()
              ? ld.qrBlockedBy.trim()
              : undefined,
        };
      }
    }
  }

  if (params.accountingTransactions && params.accountingTransactions.length > 0) {
    const reconciled = reconcileMemberPaymentQrState(matchedMember, params.accountingTransactions);
    matchedMember = {
      ...matchedMember,
      feeStatus: reconciled.feeStatus,
      paidUntilDateIso: reconciled.paidUntilDateIso,
    };
  }

  // Determine whether this scan is an ENTRY ('entrada') or EXIT ('salida') using the same member QR!
  const resolvedDirection: AccessDirection = resolveSmartScanDirection({
    mode: params.gateMode ?? 'auto',
    memberId: matchedMember.id,
    memberCode: matchedMember.memberCode,
    recentLogs: params.recentAccessLogs ?? [],
    nowMs: now.getTime(),
  });

  const baseEvaluation = evaluateTurnstileAccess(
    matchedMember.feeStatus,
    matchedMember.paidUntilDateIso,
    undefined,
    {
      qrBlocked: matchedMember.qrBlocked,
      qrBlockedReason: matchedMember.qrBlockedReason,
    }
  );
  const effectiveScannedFeeStatus = resolveEffectiveFeeStatus(
    matchedMember.feeStatus,
    matchedMember.paidUntilDateIso
  );
  const currentPacks = matchedMember.activityPacks ?? [];
  const tokenCheck = consumeGymAccessToroToken(currentPacks);
  const isPassTier =
    matchedMember.tier === 'Pase 1 Día' ||
    matchedMember.tier === 'Pase 1 Semana' ||
    matchedMember.tier === 'Solo Bonos';

  let evaluation = baseEvaluation;
  let updatedPacksAfterScan: ActivityPack[] | undefined;

  if (resolvedDirection === 'salida') {
    // Exit door ALWAYS opens so a member is never trapped inside the gym, and subtracts 1 from live occupancy.
    evaluation = {
      allowed: true,
      status: 'granted',
      title: 'SALIDA REGISTRADA · PUERTA ABIERTA',
      message: 'Salida confirmada. Aforo actualizado (-1) en Estadísticas.',
    };
  } else if (baseEvaluation.allowed && tokenCheck.hasGymPass) {
    if (tokenCheck.consumed) {
      updatedPacksAfterScan = tokenCheck.updated;
      evaluation = {
        ...baseEvaluation,
        message: `${baseEvaluation.message} · Descontado 1 Toro con Mancuernas (quedan ${tokenCheck.remaining}).`,
      };
    } else if (isPassTier) {
      evaluation = {
        allowed: false,
        status: 'blocked_fee_overdue',
        title: 'BONO TORO AGOTADO',
        message:
          '0 fichas Toro con Mancuernas disponibles. Renueva pase de 1 día (10 €), 1 semana (25 €) o cuota mensual (44 €) en recepción.',
      };
    }
  }

  // 3. Persist immutable access log FIRST as a standalone guaranteed write (never rolled back by a legacy member doc!),
  // then update member check-in stats separately on allowed ENTRY scans.
  const logId = buildDescendingAccessLogId();
  const scannerUid = params.scannerUser ? sanitizeId(params.scannerUser.uid) : 'local_scanner';
  const cleanScannerLabel = clampText(params.scannerLabel, 80, 'Lector Tera HW0001');
  const cleanReason = clampText(evaluation.title, 200, resolvedDirection === 'salida' ? 'SALIDA REGISTRADA' : 'ACCESO');
  let logSavedToCloud = false;
  let cloudError: string | undefined;

  const canWriteCloudLog =
    Boolean(params.scannerUser && params.isLiveAdmin) &&
    !matchedMember.id.startsWith('demo_') &&
    !matchedMember.id.startsWith('local_') &&
    (cameFromFirestore || Boolean(matchedMember.id));

  if (canWriteCloudLog) {
    const logRef = doc(db, 'accessLogs', logId);
    try {
      await withCloudWriteTimeout(
        setDoc(logRef, {
          memberId: sanitizeId(matchedMember.id),
          memberUid: sanitizeId(matchedMember.uid || matchedMember.id),
          memberName: clampText(matchedMember.name, 100, 'Socio'),
          memberCode: sanitizeMemberCode(matchedMember.memberCode),
          feeStatus: effectiveScannedFeeStatus,
          allowed: evaluation.allowed,
          direction: resolvedDirection,
          reason: cleanReason,
          scannerLabel: cleanScannerLabel,
          scannedByUid: scannerUid,
          createdAt: serverTimestamp(),
        }),
        'registrar paso en el torno',
        6000
      );
      logSavedToCloud = true;
    } catch (error) {
      console.error(`[FitnessDreams] Error guardando historial de acceso ${logId}:`, error);
      cloudError = formatFirestoreErrorMessage(error, 'guardar el paso en el torno');
    }

    // Update member check-in stats independently so a legacy member field can NEVER abort the accessLog write!
    if (resolvedDirection === 'entrada' && evaluation.allowed) {
      const memberRef = doc(db, 'members', sanitizeId(matchedMember.id));
      const memberUpdate: Record<string, unknown> = {
        daysSinceLastVisit: 0,
        streakDays: matchedMember.streakDays + 1,
        totalCheckIns: matchedMember.totalCheckIns + 1,
        lastCheckInLabel: clampText(`Hoy ${scannedAtLabel}`, 64),
        outreachStatus:
          matchedMember.outreachStatus === 'contactado'
            ? 'reactivado'
            : matchedMember.outreachStatus,
        updatedAt: serverTimestamp(),
      };
      if (updatedPacksAfterScan) {
        memberUpdate.activityPacks = updatedPacksAfterScan.slice(0, 6).map((p) => ({
          discipline: p.discipline,
          packName: clampText(p.packName, 80, 'Bono Toro'),
          totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
          usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
          avatarUrl: clampText(p.avatarUrl, 160, TORO_MANCUERNAS_AVATAR_URL),
        }));
      }
      void updateDoc(memberRef, memberUpdate).catch((err) => {
        console.warn(`[FitnessDreams] Aviso actualizando contadores del socio tras entrada:`, err);
      });
    }
  }

  const recordedLog: LiveAccessLog = {
    id: logId,
    memberId: sanitizeId(matchedMember.id),
    memberUid: sanitizeId(matchedMember.uid || matchedMember.id),
    memberName: clampText(matchedMember.name, 100, 'Socio'),
    memberCode: sanitizeMemberCode(matchedMember.memberCode),
    feeStatus: effectiveScannedFeeStatus,
    allowed: evaluation.allowed,
    direction: resolvedDirection,
    reason: cleanReason,
    scannerLabel: cleanScannerLabel,
    scannedByUid: scannerUid,
    createdAtLabel: scannedAtLabel,
    createdAtMs: now.getTime(),
  };

  return {
    found: true,
    allowed: evaluation.allowed,
    direction: resolvedDirection,
    status: evaluation.status,
    title: evaluation.title,
    message: evaluation.message,
    memberName: matchedMember.name,
    memberCode: matchedMember.memberCode,
    tier: matchedMember.tier,
    feeStatus: matchedMember.feeStatus,
    streakDays:
      resolvedDirection === 'entrada' && evaluation.allowed
        ? matchedMember.streakDays + 1
        : matchedMember.streakDays,
    scannedAtLabel,
    logSavedToCloud,
    cloudError,
    recordedLog,
  };
}

/**
 * Records a manual exit from Estadísticas ("En sala ahora mismo") if a member walked out
 * without scanning their QR, keeping real-time occupancy accurate.
 */
export async function recordManualMemberExit(params: {
  memberId: string;
  memberUid: string;
  memberName: string;
  memberCode: string;
  scannerUser: User | null;
  isLiveAdmin: boolean;
}): Promise<LiveAccessLog> {
  const now = new Date();
  const scannedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const logId = buildDescendingAccessLogId();
  const scannerUid = params.scannerUser ? sanitizeId(params.scannerUser.uid) : 'local_admin';

  const record: LiveAccessLog = {
    id: logId,
    memberId: sanitizeId(params.memberId),
    memberUid: sanitizeId(params.memberUid || params.memberId),
    memberName: clampText(params.memberName, 100, 'Socio'),
    memberCode: sanitizeMemberCode(params.memberCode),
    feeStatus: 'al-dia',
    allowed: true,
    direction: 'salida',
    reason: 'SALIDA MANUAL (RECEPCIÓN)',
    scannerLabel: 'Control de Aforo (Dirección)',
    scannedByUid: scannerUid,
    createdAtLabel: scannedAtLabel,
    createdAtMs: now.getTime(),
  };

  if (
    params.scannerUser &&
    params.isLiveAdmin &&
    !params.memberId.startsWith('demo_') &&
    !params.memberId.startsWith('local_')
  ) {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'accessLogs', logId), {
        memberId: record.memberId,
        memberUid: record.memberUid,
        memberName: record.memberName,
        memberCode: record.memberCode,
        feeStatus: record.feeStatus,
        allowed: true,
        direction: 'salida',
        reason: record.reason,
        scannerLabel: record.scannerLabel,
        scannedByUid: scannerUid,
        createdAt: serverTimestamp(),
      }),
      'registrar salida manual en control de aforo',
      6000
    );
  }

  return record;
}

/**
 * Publishes an official routine from Javi or Joel to Firestore so real client phones get it live.
 */
export async function publishLiveRoutine(params: {
  authorUid: string;
  targetMemberId: string;
  targetMemberName?: string;
  targetMemberCode?: string;
  title: string;
  frequency: 'Diaria' | 'Semanal' | 'Mensual' | 'Trimestral';
  dayLabel: string;
  coachId: string;
  coachName: string;
  coachRole: string;
  goal: string;
  coachMessage: string;
  machineCodes: string[];
  exercises?: import('../types/gym').CoachRoutineExercise[];
  cardioBlock?: import('../types/gym').CoachRoutineCardioBlock;
}): Promise<void> {
  const routineId = sanitizeId(`rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const safeCodes = params.machineCodes
    .map((c) => c.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 20);
  if (safeCodes.length === 0) return;

  const validFrequency: 'Diaria' | 'Semanal' | 'Mensual' | 'Trimestral' =
    params.frequency === 'Semanal' ||
    params.frequency === 'Mensual' ||
    params.frequency === 'Trimestral'
      ? params.frequency
      : 'Diaria';

  // If the coach targeted a temporary pilot_* Reception ID, automatically resolve the member's
  // claimed Google UID (if already claimed) so the routine lands immediately in their mobile app!
  let resolvedTargetMemberId = sanitizeId(params.targetMemberId || 'all');
  const normalizedTargetCode = params.targetMemberCode?.trim()
    ? sanitizeMemberCode(params.targetMemberCode.trim())
    : '';
  if (resolvedTargetMemberId !== 'all' && resolvedTargetMemberId.startsWith('pilot_')) {
    try {
      const claimedBySource = await getDocs(
        query(
          collection(db, 'members'),
          where('receptionSourceId', '==', resolvedTargetMemberId),
          limit(1)
        )
      );
      if (!claimedBySource.empty) {
        resolvedTargetMemberId = sanitizeId(claimedBySource.docs[0].id);
      } else if (normalizedTargetCode) {
        const claimedByCode = await getDocs(
          query(
            collection(db, 'members'),
            where('memberCode', '==', normalizedTargetCode),
            limit(5)
          )
        );
        const claimedDoc = claimedByCode.docs.find((d) => !d.id.startsWith('pilot_'));
        if (claimedDoc) {
          resolvedTargetMemberId = sanitizeId(claimedDoc.id);
        }
      }
    } catch {
      // Fall back to original targetMemberId; Firestore rules also match receptionSourceId & targetMemberCode.
    }
  }

  const payload: Record<string, unknown> = {
    targetMemberId: resolvedTargetMemberId,
    title: clampText(params.title, 120, 'Rutina FitnessDreams'),
    frequency: validFrequency,
    dayLabel: clampText(params.dayLabel, 80, 'Hoy'),
    coachId: sanitizeId(params.coachId),
    coachName: clampText(params.coachName, 80, 'Javi Busta'),
    coachRole: clampText(params.coachRole, 100, 'Coach FitnessDreams'),
    goal: clampText(params.goal, 120, 'Fuerza y constancia'),
    coachMessage: clampText(params.coachMessage, 600, '¡A por todas hoy!'),
    machineCodes: safeCodes,
    createdByUid: sanitizeId(params.authorUid),
    createdAt: serverTimestamp(),
  };

  if (params.targetMemberName) {
    payload.targetMemberName = clampText(params.targetMemberName, 100);
  }
  if (normalizedTargetCode) {
    payload.targetMemberCode = clampText(normalizedTargetCode, 32);
  }
  if (params.exercises && params.exercises.length > 0) {
    payload.exercises = params.exercises.slice(0, 20).map((ex) => {
      const cleanEx: Record<string, unknown> = {
        machineCode: clampText(ex.machineCode, 32, '4SHP01/0'),
        targetSets: Math.min(10, Math.max(1, Math.round(ex.targetSets || 4))),
        repScheme: ex.repScheme === 'piramide' ? 'piramide' : 'fijas',
        targetReps: clampText(ex.targetReps, 40, '10-12'),
        suggestedWeightKg: Math.max(0, Number(ex.suggestedWeightKg ?? 0)),
        restSeconds: Math.min(600, Math.max(15, Math.round(ex.restSeconds || 90))),
      };
      if (ex.exerciseName) cleanEx.exerciseName = clampText(ex.exerciseName, 100);
      if (ex.muscleGroup) cleanEx.muscleGroup = clampText(ex.muscleGroup, 40);
      if (ex.equipmentType) cleanEx.equipmentType = clampText(ex.equipmentType, 40);
      if (ex.pyramidPreset) cleanEx.pyramidPreset = ex.pyramidPreset;
      if (ex.pyramidSets && ex.pyramidSets.length > 0) {
        cleanEx.pyramidSets = ex.pyramidSets.slice(0, 10).map((ps) => ({
          setNumber: Math.min(10, Math.max(1, Math.round(ps.setNumber))),
          reps: Math.min(100, Math.max(1, Math.round(ps.reps))),
          weightKg: Math.max(0, Number(ps.weightKg ?? 0)),
        }));
      }
      if (ex.intensityLabel) cleanEx.intensityLabel = clampText(ex.intensityLabel, 60);
      if (ex.note) cleanEx.note = clampText(ex.note, 200);
      return cleanEx;
    });
  }
  if (params.cardioBlock?.enabled) {
    const cardioPayload: Record<string, unknown> = {
      enabled: true,
      machineCode: clampText(params.cardioBlock.machineCode, 32, '4HP4TN'),
      machineName: clampText(params.cardioBlock.machineName, 100, 'Cinta de Correr Health'),
      durationMin: Math.min(180, Math.max(1, Math.round(params.cardioBlock.durationMin || 20))),
      intensityLabel: clampText(params.cardioBlock.intensityLabel, 80, 'Zona 2 · Moderada'),
    };
    if (params.cardioBlock.note) {
      cardioPayload.note = clampText(params.cardioBlock.note, 200);
    }
    payload.cardioBlock = cardioPayload;
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'coachRoutines', routineId), payload),
      'enviar la rutina a la nube'
    );
  } catch (error) {
    console.error(`[FitnessDreams] Error publicando rutina coachRoutines/${routineId}:`, error);
    throw new Error(formatFirestoreErrorMessage(error, 'enviar la rutina'));
  }
}

/**
 * Sends a real-time text or short audio message between a member and Javi/Joel.
 */
export async function sendLiveMessage(params: {
  id?: string;
  authorUid: string;
  coachId: string;
  memberId: string;
  memberCode?: string;
  memberName?: string;
  senderRole: 'socio' | 'coach';
  senderName: string;
  kind: 'text' | 'audio';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  attachmentDataUrl?: string;
}): Promise<void> {
  const msgId = sanitizeId(
    params.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  const resolvedMemberId =
    params.senderRole === 'coach'
      ? await resolveClaimedUidForPilotMember(params.memberId, {
          memberCode: params.memberCode,
          memberName: params.memberName,
        })
      : sanitizeId(params.memberId);
  const payload: Record<string, unknown> = {
    coachId: sanitizeId(params.coachId),
    memberId: resolvedMemberId || sanitizeId(params.memberId),
    senderRole: params.senderRole === 'coach' ? 'coach' : 'socio',
    senderName: clampText(params.senderName, 100, 'Socio'),
    kind: params.kind === 'audio' ? 'audio' : 'text',
    authorUid: sanitizeId(params.authorUid),
    createdAt: serverTimestamp(),
  };

  if (params.text !== undefined && params.text.trim().length > 0) {
    payload.text = clampText(params.text, 1000);
  }
  if (params.kind === 'audio') {
    if (!params.audioDataUrl || !params.audioDataUrl.startsWith('data:audio')) {
      throw new Error(
        'No se capturó audio del micrófono. Permite el acceso al micrófono en tu navegador e inténtalo de nuevo.'
      );
    }
    if (params.audioDataUrl.length > 350000) {
      throw new Error(
        'La nota de voz supera el tamaño máximo en la nube (máx. 45 segundos). Graba un audio más breve.'
      );
    }
    payload.audioDataUrl = params.audioDataUrl;
    payload.audioDurationSec = Math.min(120, Math.max(1, Math.round(Number(params.audioDurationSec ?? 5))));
  } else if (params.attachmentDataUrl && params.attachmentDataUrl.startsWith('data:')) {
    if (params.attachmentDataUrl.length > 345000) {
      throw new Error(
        'El archivo adjunto supera el límite de envío rápido en la nube (250 KB). Reduce su tamaño e inténtalo de nuevo.'
      );
    }
    payload.audioDataUrl = params.attachmentDataUrl;
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'directMessages', msgId), payload),
      params.kind === 'audio' ? 'enviar el audio' : 'enviar el mensaje'
    );
  } catch (error) {
    console.error('[FitnessDreams] Error enviando mensaje a Firestore:', error);
    const rawMsg = error instanceof Error ? error.message : String(error);
    if (rawMsg.toLowerCase().includes('permission')) {
      throw new Error(
        params.senderRole === 'coach'
          ? 'Permiso denegado en la nube: conecta una cuenta de Google autorizada de Coach/Gimnasio para enviar mensajes a socios.'
          : 'Permiso denegado en la nube: vuelve a iniciar sesión con tu cuenta de Google verificada para enviar mensajes a tu Coach.'
      );
    }
    throw new Error(
      formatFirestoreErrorMessage(
        error,
        params.kind === 'audio' ? 'enviar el audio' : 'enviar el mensaje'
      )
    );
  }
}

export function subscribeLiveMemberSelf(
  uid: string,
  onData: (member: LiveGymMember | null) => void
): Unsubscribe {
  const cleanUid = sanitizeId(uid);
  const path = `members/${cleanUid}`;
  return onSnapshot(
    doc(db, 'members', cleanUid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        id: snap.id,
        uid: String(d.uid ?? snap.id),
        memberCode: String(d.memberCode ?? generateMemberCodeFromUid(cleanUid)),
        memberNumber: typeof d.memberNumber === 'number' ? d.memberNumber : undefined,
        name: String(d.name ?? 'Socio'),
        alias: typeof d.alias === 'string' && d.alias.trim() ? d.alias.trim() : undefined,
        avatarUrl:
          typeof d.avatarUrl === 'string' && d.avatarUrl.trim() ? d.avatarUrl.trim() : undefined,
        tier: normalizeMembershipTier(d.tier),
        goal: String(d.goal ?? ''),
        feeStatus: normalizeFeeStatus(d.feeStatus),
        monthlyFee: Number(d.monthlyFee ?? 44),
        billingDay: typeof d.billingDay === 'number' ? d.billingDay : 5,
        paidUntilDateIso: isValidIsoDate(d.paidUntilDateIso)
          ? d.paidUntilDateIso.trim()
          : undefined,
        lockerNumber:
          typeof d.lockerNumber === 'number' &&
          d.lockerNumber >= 1 &&
          d.lockerNumber <= TOTAL_GYM_LOCKERS
            ? Math.floor(d.lockerNumber)
            : undefined,
        loyaltyPoints: typeof d.loyaltyPoints === 'number' ? d.loyaltyPoints : 0,
        activityPacks: parseActivityPacksList(d.activityPacks),
        streakDays: Number(d.streakDays ?? 0),
        totalCheckIns: Number(d.totalCheckIns ?? 0),
        lastCheckInLabel: String(d.lastCheckInLabel ?? ''),
        daysSinceLastVisit: Number(d.daysSinceLastVisit ?? 0),
        outreachStatus: (d.outreachStatus as LiveGymMember['outreachStatus']) ?? 'pendiente',
        assignedCoach: String(d.assignedCoach ?? 'Javi Busta'),
        isRealMember: Boolean(d.isRealMember ?? true),
        registeredByReception: d.registeredByReception === true ? true : undefined,
        receptionSourceId:
          typeof d.receptionSourceId === 'string' && d.receptionSourceId.trim()
            ? d.receptionSourceId.trim()
            : undefined,
        linkedEmailKey:
          typeof d.linkedEmailKey === 'string' && d.linkedEmailKey.trim()
            ? d.linkedEmailKey.trim()
            : undefined,
        privacyConsents: parsePrivacyConsents(d.privacyConsents),
        qrBlocked: d.qrBlocked === true ? true : false,
        qrBlockedReason:
          typeof d.qrBlockedReason === 'string' && d.qrBlockedReason.trim()
            ? d.qrBlockedReason.trim()
            : undefined,
        qrBlockedAtIso:
          typeof d.qrBlockedAtIso === 'string' && d.qrBlockedAtIso.trim()
            ? d.qrBlockedAtIso.trim()
            : undefined,
        qrBlockedBy:
          typeof d.qrBlockedBy === 'string' && d.qrBlockedBy.trim()
            ? d.qrBlockedBy.trim()
            : undefined,
      });
    },
    (error) => {
      console.error(`[FitnessDreams] Error suscripción ${path}:`, error);
    }
  );
}

/**
 * Direct server-first fetch of the signed-in member's own /members/{uid} document
 * so mobile wakeups / foreground switches immediately reflect QR blocks & fee updates.
 */
export async function fetchLiveMemberSelfFromServer(uid: string): Promise<LiveGymMember | null> {
  const cleanUid = sanitizeId(uid);
  if (!cleanUid) return null;
  try {
    const snap = await getDocFromServer(doc(db, 'members', cleanUid));
    if (!snap.exists()) return null;
    return mapMemberDocToLiveGymMember(snap).member;
  } catch {
    return null;
  }
}

function deduplicateSupersededWalkIns(list: LiveGymMember[]): {
  deduplicated: LiveGymMember[];
  supersededPairs: Array<{ pilotId: string; claimedUid: string }>;
} {
  const claimedSourceIds = new Set<string>();
  const supersededPairs: Array<{ pilotId: string; claimedUid: string }> = [];
  const seenPilotIds = new Set<string>();

  for (const m of list) {
    if (m.receptionSourceId && m.receptionSourceId !== m.id) {
      claimedSourceIds.add(m.receptionSourceId);
      if (m.receptionSourceId.startsWith('pilot_') && !seenPilotIds.has(m.receptionSourceId)) {
        seenPilotIds.add(m.receptionSourceId);
        supersededPairs.push({ pilotId: m.receptionSourceId, claimedUid: m.id });
      }
    }
  }

  const unlinkedMatches = findUnlinkedPilotDuplicates(list);
  for (const match of unlinkedMatches) {
    claimedSourceIds.add(match.pilot.id);
    if (!seenPilotIds.has(match.pilot.id)) {
      seenPilotIds.add(match.pilot.id);
      supersededPairs.push({ pilotId: match.pilot.id, claimedUid: match.claimed.id });
    }
  }

  const deduplicated =
    claimedSourceIds.size === 0 ? list : list.filter((m) => !claimedSourceIds.has(m.id));
  return { deduplicated, supersededPairs };
}

/**
 * Direct server-first fetch of all /members documents (bypasses stalled WebChannel listeners or local cache).
 */
export async function fetchAllLiveMembersFromServer(
  onSupersededPilots?: (pairs: Array<{ pilotId: string; claimedUid: string }>) => void
): Promise<LiveGymMember[]> {
  const q = query(collection(db, 'members'), limit(200));
  try {
    const snapshot = await getDocsFromServer(q);
    const list = snapshot.docs
      .map(mapMemberDocToLiveGymMember)
      .sort((a, b) => b.sortMs - a.sortMs)
      .map((entry) => entry.member);
    const { deduplicated, supersededPairs } = deduplicateSupersededWalkIns(list);
    if (supersededPairs.length > 0) {
      onSupersededPilots?.(supersededPairs);
    }
    return deduplicated;
  } catch (error) {
    console.error('[FitnessDreams] Error leyendo socios desde servidor:', error);
    throw new Error(formatFirestoreErrorMessage(error, 'leer los socios de la nube'));
  }
}

export function subscribeAllLiveMembers(
  onData: (members: LiveGymMember[]) => void,
  onError?: (errorMessage: string) => void,
  onSupersededPilots?: (pairs: Array<{ pilotId: string; claimedUid: string }>) => void
): Unsubscribe {
  const path = 'members';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map(mapMemberDocToLiveGymMember)
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((entry) => entry.member);
      const { deduplicated, supersededPairs } = deduplicateSupersededWalkIns(list);
      if (supersededPairs.length > 0) {
        onSupersededPilots?.(supersededPairs);
      }
      onData(deduplicated);
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción directorio de socios:', error);
      onError?.(formatFirestoreErrorMessage(error, 'sincronizar la lista de socios'));
    }
  );
}

export function subscribeLiveAccessLogs(
  isAdminUser: boolean,
  uid: string,
  onData: (logs: LiveAccessLog[]) => void
): Unsubscribe {
  const path = 'accessLogs';
  // Firestore Enterprise Edition does NOT auto-create single-field descending indexes.
  // Because new accessLogs use reverse-timestamp IDs ("a_<9999999999999-now>_<rand>"),
  // the built-in __name__ ascending query with limit(500) ALWAYS returns newest scans first
  // with ZERO manual indexes needed.
  const q = isAdminUser
    ? query(collection(db, path), limit(500))
    : query(collection(db, path), where('memberUid', '==', sanitizeId(uid)), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: LiveAccessLog[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.createdAt);
          return {
            id: snap.id,
            memberId: String(d.memberId ?? ''),
            memberUid: String(d.memberUid ?? ''),
            memberName: String(d.memberName ?? 'Socio'),
            memberCode: String(d.memberCode ?? '—'),
            feeStatus: normalizeFeeStatus(d.feeStatus),
            allowed: Boolean(d.allowed),
            direction: d.direction === 'salida' ? ('salida' as const) : ('entrada' as const),
            reason: String(d.reason ?? ''),
            scannerLabel: String(d.scannerLabel ?? 'Lector Torno'),
            scannedByUid: String(d.scannedByUid ?? ''),
            createdAtLabel: ts.label,
            createdAtMs: ts.ms,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción accessLogs:', error);
    }
  );
}

function mapCoachRoutineSnap(
  snap: QueryDocumentSnapshot<DocumentData>
): { routine: LiveCoachRoutineDoc; sortMs: number } {
  const d = snap.data();
  const ts = formatTimestampLabel(d.createdAt);
  const freq: LiveCoachRoutineDoc['frequency'] =
    d.frequency === 'Semanal' || d.frequency === 'Mensual' || d.frequency === 'Trimestral'
      ? d.frequency
      : 'Diaria';
  return {
    routine: {
      id: snap.id,
      targetMemberId: String(d.targetMemberId ?? 'all'),
      targetMemberName: typeof d.targetMemberName === 'string' ? d.targetMemberName : undefined,
      targetMemberCode: typeof d.targetMemberCode === 'string' ? d.targetMemberCode : undefined,
      title: String(d.title ?? 'Rutina Coach'),
      frequency: freq,
      dayLabel: String(d.dayLabel ?? 'En directo'),
      coachId: String(d.coachId ?? 'coach-javi'),
      coachName: String(d.coachName ?? 'Javi Busta'),
      coachRole: String(d.coachRole ?? 'Coach'),
      goal: String(d.goal ?? ''),
      coachMessage: String(d.coachMessage ?? ''),
      machineCodes: Array.isArray(d.machineCodes) ? d.machineCodes.map(String) : [],
      exercises: Array.isArray(d.exercises)
        ? (d.exercises as import('../types/gym').CoachRoutineExercise[])
        : undefined,
      cardioBlock:
        d.cardioBlock && typeof d.cardioBlock === 'object'
          ? (d.cardioBlock as import('../types/gym').CoachRoutineCardioBlock)
          : undefined,
      createdByUid: String(d.createdByUid ?? ''),
      createdAtLabel: ts.label,
    },
    sortMs: ts.ms,
  };
}

export function subscribeLiveRoutines(
  isAdminUser: boolean,
  uid: string,
  onData: (routines: LiveCoachRoutineDoc[]) => void,
  extraMatchers?: {
    receptionSourceId?: string | null;
    memberCode?: string | null;
  }
): Unsubscribe {
  const path = 'coachRoutines';
  if (isAdminUser) {
    const q = query(collection(db, path), limit(60));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapCoachRoutineSnap)
          .sort((a, b) => b.sortMs - a.sortMs)
          .map((entry) => entry.routine)
          .slice(0, 40);
        onData(list);
      },
      (error) => {
        console.error('[FitnessDreams] Error suscripción coachRoutines (admin):', error);
      }
    );
  }

  const cleanUid = sanitizeId(uid);
  const cleanReceptionSourceId = extraMatchers?.receptionSourceId?.trim()
    ? sanitizeId(extraMatchers.receptionSourceId.trim())
    : '';
  const cleanMemberCode = extraMatchers?.memberCode?.trim()
    ? sanitizeMemberCode(extraMatchers.memberCode.trim())
    : '';

  let allEntries: Array<{ routine: LiveCoachRoutineDoc; sortMs: number }> = [];
  let uidEntries: Array<{ routine: LiveCoachRoutineDoc; sortMs: number }> = [];
  let sourceEntries: Array<{ routine: LiveCoachRoutineDoc; sortMs: number }> = [];
  let codeEntries: Array<{ routine: LiveCoachRoutineDoc; sortMs: number }> = [];

  const emitMerged = () => {
    const byId = new Map<string, { routine: LiveCoachRoutineDoc; sortMs: number }>();
    for (const item of allEntries) byId.set(item.routine.id, item);
    for (const item of uidEntries) byId.set(item.routine.id, item);
    for (const item of sourceEntries) byId.set(item.routine.id, item);
    for (const item of codeEntries) byId.set(item.routine.id, item);
    const merged = Array.from(byId.values())
      .sort((a, b) => b.sortMs - a.sortMs)
      .map((entry) => entry.routine)
      .slice(0, 30);
    onData(merged);
  };

  const unsubs: Unsubscribe[] = [];

  // Separate single-equality queries so Firestore rules statically prove every branch cleanly
  unsubs.push(
    onSnapshot(
      query(collection(db, path), where('targetMemberId', '==', 'all'), limit(20)),
      (snapshot) => {
        allEntries = snapshot.docs.map(mapCoachRoutineSnap);
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción rutinas generales:', error);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, path), where('targetMemberId', '==', cleanUid), limit(30)),
      (snapshot) => {
        uidEntries = snapshot.docs.map(mapCoachRoutineSnap);
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción rutinas del socio:', error);
      }
    )
  );

  if (cleanReceptionSourceId && cleanReceptionSourceId !== cleanUid) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, path),
          where('targetMemberId', '==', cleanReceptionSourceId),
          limit(25)
        ),
        (snapshot) => {
          sourceEntries = snapshot.docs.map(mapCoachRoutineSnap);
          emitMerged();
        },
        (error) => {
          console.warn('[FitnessDreams] Aviso suscripción rutinas previas de recepción:', error);
        }
      )
    );
  }

  if (cleanMemberCode && cleanMemberCode.length >= 3) {
    unsubs.push(
      onSnapshot(
        query(collection(db, path), where('targetMemberCode', '==', cleanMemberCode), limit(25)),
        (snapshot) => {
          codeEntries = snapshot.docs.map(mapCoachRoutineSnap);
          emitMerged();
        },
        (error) => {
          console.warn('[FitnessDreams] Aviso suscripción coachRoutines por código de socio:', error);
        }
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

function mapDirectMessageSnap(
  snap: QueryDocumentSnapshot<DocumentData>
): LiveDirectMessageDoc {
  const d = snap.data();
  const ts = formatTimestampLabel(d.createdAt);
  return {
    id: snap.id,
    coachId: String(d.coachId ?? 'coach-javi'),
    memberId: String(d.memberId ?? ''),
    senderRole: (d.senderRole === 'coach' ? 'coach' : 'socio') as 'socio' | 'coach',
    senderName: String(d.senderName ?? 'Socio'),
    kind: (d.kind === 'audio' ? 'audio' : 'text') as 'text' | 'audio',
    text: typeof d.text === 'string' ? d.text : undefined,
    audioDataUrl: typeof d.audioDataUrl === 'string' ? d.audioDataUrl : undefined,
    audioDurationSec:
      typeof d.audioDurationSec === 'number' ? d.audioDurationSec : undefined,
    authorUid: String(d.authorUid ?? ''),
    timestampLabel: `Hoy, ${ts.label.slice(0, 5)}`,
    createdAtMs: ts.ms,
  };
}

export function subscribeLiveMessages(
  isAdminUser: boolean,
  uid: string,
  onData: (messages: LiveDirectMessageDoc[]) => void,
  onError?: (errorMessage: string) => void,
  receptionSourceId?: string | null
): Unsubscribe {
  const path = 'directMessages';
  if (isAdminUser) {
    const q = query(collection(db, path), limit(150));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map(mapDirectMessageSnap)
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        onData(list);
      },
      (error) => {
        console.error('[FitnessDreams] Error suscripción mensajes:', error);
        onError?.(formatFirestoreErrorMessage(error, 'sincronizar los mensajes'));
      }
    );
  }

  const cleanUid = sanitizeId(uid);
  const cleanSourceId = receptionSourceId?.trim() ? sanitizeId(receptionSourceId.trim()) : '';

  let byUid: LiveDirectMessageDoc[] = [];
  let bySource: LiveDirectMessageDoc[] = [];

  const emitMerged = () => {
    const byId = new Map<string, LiveDirectMessageDoc>();
    for (const msg of byUid) byId.set(msg.id, msg);
    for (const msg of bySource) byId.set(msg.id, msg);
    const merged = Array.from(byId.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
    onData(merged);
  };

  const unsubUid = onSnapshot(
    query(collection(db, path), where('memberId', '==', cleanUid), limit(100)),
    (snapshot) => {
      byUid = snapshot.docs.map(mapDirectMessageSnap);
      emitMerged();
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción mensajes:', error);
      onError?.(formatFirestoreErrorMessage(error, 'sincronizar los mensajes'));
    }
  );

  let unsubSource: Unsubscribe | null = null;
  if (cleanSourceId && cleanSourceId !== cleanUid) {
    unsubSource = onSnapshot(
      query(collection(db, path), where('memberId', '==', cleanSourceId), limit(100)),
      (snapshot) => {
        bySource = snapshot.docs.map(mapDirectMessageSnap);
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción mensajes previos de recepción:', error);
      }
    );
  }

  return () => {
    unsubUid();
    if (unsubSource) unsubSource();
  };
}

export async function fetchLiveMessagesFromServer(
  isAdminUser: boolean,
  uid: string,
  receptionSourceId?: string | null
): Promise<LiveDirectMessageDoc[]> {
  const path = 'directMessages';
  if (isAdminUser) {
    const snapshot = await getDocsFromServer(query(collection(db, path), limit(150)));
    return snapshot.docs
      .map(mapDirectMessageSnap)
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  }
  const cleanUid = sanitizeId(uid);
  const cleanSourceId = receptionSourceId?.trim() ? sanitizeId(receptionSourceId.trim()) : '';
  const queries = [query(collection(db, path), where('memberId', '==', cleanUid), limit(100))];
  if (cleanSourceId && cleanSourceId !== cleanUid) {
    queries.push(query(collection(db, path), where('memberId', '==', cleanSourceId), limit(100)));
  }
  const settled = await Promise.allSettled(queries.map((q) => getDocsFromServer(q)));
  const byId = new Map<string, LiveDirectMessageDoc>();
  for (const res of settled) {
    if (res.status === 'fulfilled') {
      for (const snap of res.value.docs) {
        const msg = mapDirectMessageSnap(snap);
        byId.set(msg.id, msg);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export function subscribeClubAnnouncements(
  isAdminUser: boolean,
  onData: (announcements: ClubAnnouncement[]) => void
): Unsubscribe {
  const path = 'clubAnnouncements';
  const q = isAdminUser
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('active', '==', true), limit(30));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.createdAt);
          const category: ClubAnnouncementCategory =
            d.category === 'dj' ||
            d.category === 'horario' ||
            d.category === 'clases' ||
            d.category === 'evento'
              ? d.category
              : 'aviso';
          const mediaType: ClubAnnouncementMediaType =
            d.mediaType === 'image' || d.mediaType === 'video' ? d.mediaType : 'none';
          return {
            item: {
              id: snap.id,
              category,
              title: String(d.title ?? 'Aviso del Club'),
              body: String(d.body ?? ''),
              djName: typeof d.djName === 'string' && d.djName ? d.djName : undefined,
              djStyle: typeof d.djStyle === 'string' && d.djStyle ? d.djStyle : undefined,
              mediaType,
              mediaUrl: typeof d.mediaUrl === 'string' && d.mediaUrl ? d.mediaUrl : undefined,
              scheduleLabel: String(d.scheduleLabel ?? 'FitnessDreams'),
              active: Boolean(d.active ?? true),
              createdAtLabel: `Hoy, ${ts.label.slice(0, 5)}`,
            },
            sortMs: ts.ms,
          };
        })
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((e) => e.item);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción clubAnnouncements:', error);
    }
  );
}

export async function publishClubAnnouncement(params: {
  authorUid: string;
  category: ClubAnnouncementCategory;
  title: string;
  body: string;
  djName?: string;
  djStyle?: string;
  mediaType?: ClubAnnouncementMediaType;
  mediaUrl?: string;
  scheduleLabel: string;
}): Promise<void> {
  const announcementId = sanitizeId(`ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const safeCategory: ClubAnnouncementCategory =
    params.category === 'dj' ||
    params.category === 'horario' ||
    params.category === 'clases' ||
    params.category === 'evento'
      ? params.category
      : 'aviso';

  const payload: Record<string, unknown> = {
    announcementId,
    category: safeCategory,
    title: clampText(params.title, 120, 'Aviso FitnessDreams'),
    body: clampText(params.body, 800, 'Nuevo comunicado de sala.'),
    scheduleLabel: clampText(params.scheduleLabel, 80, 'Esta semana'),
    active: true,
    createdByUid: sanitizeId(params.authorUid),
    createdAt: serverTimestamp(),
  };
  if (params.djName?.trim()) payload.djName = clampText(params.djName, 80);
  if (params.djStyle?.trim()) payload.djStyle = clampText(params.djStyle, 80);
  if (params.mediaType && params.mediaType !== 'none' && params.mediaUrl?.trim()) {
    payload.mediaType = params.mediaType;
    payload.mediaUrl = params.mediaUrl.trim().slice(0, 280000);
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'clubAnnouncements', announcementId), payload),
      'publicar el anuncio en el tablón digital'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'publicar el anuncio'));
  }
}

export async function updateLiveClubAnnouncement(
  announcementId: string,
  updates: {
    category?: ClubAnnouncementCategory;
    title?: string;
    body?: string;
    djName?: string;
    djStyle?: string;
    mediaType?: ClubAnnouncementMediaType;
    mediaUrl?: string;
    scheduleLabel?: string;
    active?: boolean;
  }
): Promise<void> {
  const cleanId = sanitizeId(announcementId);
  const payload: Record<string, unknown> = {};
  if (updates.category) payload.category = updates.category;
  if (typeof updates.title === 'string') payload.title = clampText(updates.title, 120, 'Aviso');
  if (typeof updates.body === 'string') payload.body = clampText(updates.body, 800, 'Comunicado');
  if (typeof updates.djName === 'string') payload.djName = clampText(updates.djName, 80);
  if (typeof updates.djStyle === 'string') payload.djStyle = clampText(updates.djStyle, 80);
  if (typeof updates.scheduleLabel === 'string') {
    payload.scheduleLabel = clampText(updates.scheduleLabel, 80, 'Esta semana');
  }
  if (typeof updates.active === 'boolean') payload.active = updates.active;
  if (updates.mediaType) {
    payload.mediaType = updates.mediaType;
    payload.mediaUrl =
      updates.mediaType === 'none' ? '' : (updates.mediaUrl ?? '').trim().slice(0, 280000);
  }
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'clubAnnouncements', cleanId), payload),
      'actualizar el anuncio del tablón'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar el anuncio'));
  }
}

export async function deleteLiveClubAnnouncement(announcementId: string): Promise<void> {
  const cleanId = sanitizeId(announcementId);
  try {
    await withCloudWriteTimeout(
      deleteDoc(doc(db, 'clubAnnouncements', cleanId)),
      'eliminar el anuncio del tablón'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'eliminar el anuncio'));
  }
}

export function subscribeMemberSuggestions(
  isAdminUser: boolean,
  uid: string,
  onData: (suggestions: MemberSuggestion[]) => void
): Unsubscribe {
  const path = 'memberSuggestions';
  const q = isAdminUser
    ? query(collection(db, path), limit(80))
    : query(collection(db, path), where('authorUid', '==', sanitizeId(uid)), limit(30));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.createdAt);
          const status: MemberSuggestion['status'] =
            d.status === 'respondida' || d.status === 'revisada' ? d.status : 'nueva';
          return {
            item: {
              id: snap.id,
              category: (d.category as import('../types/gym').MemberSuggestionCategory) ?? 'General',
              message: String(d.message ?? ''),
              authorUid: typeof d.authorUid === 'string' ? d.authorUid : undefined,
              authorAlias: String(d.authorAlias ?? 'Socio'),
              anonymous: Boolean(d.anonymous),
              status,
              adminReply: typeof d.adminReply === 'string' && d.adminReply ? d.adminReply : undefined,
              repliedByName:
                typeof d.repliedByName === 'string' && d.repliedByName
                  ? d.repliedByName
                  : undefined,
              repliedAtLabel:
                typeof d.repliedAtLabel === 'string' && d.repliedAtLabel
                  ? d.repliedAtLabel
                  : undefined,
              createdAtLabel: `Hoy, ${ts.label.slice(0, 5)}`,
            },
            sortMs: ts.ms,
          };
        })
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((e) => e.item);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción memberSuggestions:', error);
    }
  );
}

export async function submitLiveMemberSuggestion(params: {
  authorUid: string;
  authorAlias: string;
  category: import('../types/gym').MemberSuggestionCategory;
  message: string;
  anonymous: boolean;
}): Promise<void> {
  const suggestionId = sanitizeId(`sug_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanMessage = clampText(params.message, 800);
  if (cleanMessage.length < 3) {
    throw new Error('Escribe al menos una breve sugerencia.');
  }
  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'memberSuggestions', suggestionId), {
        suggestionId,
        category: params.category,
        message: cleanMessage,
        authorUid: sanitizeId(params.authorUid),
        authorAlias: params.anonymous
          ? 'Anónimo'
          : clampText(params.authorAlias || 'Socio', 60, 'Socio'),
        anonymous: Boolean(params.anonymous),
        status: 'nueva',
        createdAt: serverTimestamp(),
      }),
      'enviar tu sugerencia al buzón'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'enviar tu sugerencia'));
  }
}

export async function replyToLiveMemberSuggestion(params: {
  suggestionId: string;
  replyText: string;
  repliedByName: string;
}): Promise<void> {
  const cleanId = sanitizeId(params.suggestionId);
  const now = new Date();
  const repliedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'memberSuggestions', cleanId), {
        status: 'respondida',
        adminReply: clampText(params.replyText, 800, 'Gracias por tu sugerencia.'),
        repliedByName: clampText(params.repliedByName, 80, 'Dirección FitnessDreams'),
        repliedAtLabel,
      }),
      'responder la sugerencia del socio'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'responder la sugerencia'));
  }
}

export async function syncLiveClassBooking(params: {
  classId: string;
  classTitle: string;
  discipline: import('../types/gym').ClassDiscipline;
  day: import('../types/gym').GymClassSession['day'];
  time: string;
  memberId: string;
  memberName: string;
  memberAlias?: string;
  memberCode: string;
  memberAvatarUrl?: string;
}): Promise<void> {
  const cleanClassId = sanitizeId(params.classId);
  const cleanMemberId = sanitizeId(params.memberId);
  const bookingId = sanitizeId(`${cleanClassId}__${cleanMemberId}`);
  const ref = doc(db, 'classBookings', bookingId);
  const cleanAvatar =
    params.memberAvatarUrl && params.memberAvatarUrl.trim().length <= 120000
      ? params.memberAvatarUrl.trim()
      : '';

  const createPayload: Record<string, unknown> = {
    bookingId,
    classId: cleanClassId,
    classTitle: clampText(params.classTitle, 120, 'Clase Dirigida'),
    discipline: params.discipline,
    day: params.day,
    time: clampText(params.time, 16, '19:00'),
    memberId: cleanMemberId,
    memberName: clampText(params.memberName, 100, 'Socio'),
    memberCode: sanitizeMemberCode(params.memberCode || 'FD-0001'),
    status: 'confirmada',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.memberAlias?.trim()) {
    createPayload.memberAlias = clampText(params.memberAlias, 40);
  }
  if (cleanAvatar) {
    createPayload.memberAvatarUrl = cleanAvatar;
  }

  const updatePayload: Record<string, unknown> = {
    status: 'confirmada',
    memberName: clampText(params.memberName, 100, 'Socio'),
    updatedAt: serverTimestamp(),
  };
  if (params.memberAlias?.trim()) {
    updatePayload.memberAlias = clampText(params.memberAlias, 40);
  }
  if (cleanAvatar) {
    updatePayload.memberAvatarUrl = cleanAvatar;
  }

  try {
    // First-time booking: create directly without getDoc (avoids non-existent doc rule denial)
    await withCloudWriteTimeout(setDoc(ref, createPayload), 'guardar tu reserva de clase', 6000);
  } catch {
    // If booking document already exists (e.g. re-booking after cancel), update allowed fields
    try {
      await withCloudWriteTimeout(
        updateDoc(ref, updatePayload),
        'confirmar tu reserva de clase',
        6000
      );
    } catch (error) {
      console.warn('[FitnessDreams] Aviso sincronizando reserva de clase:', error);
    }
  }
}

export async function cancelLiveClassBooking(params: {
  classId: string;
  memberId: string;
  cancelReason: string;
}): Promise<void> {
  const cleanClassId = sanitizeId(params.classId);
  const cleanMemberId = sanitizeId(params.memberId);
  const bookingId = sanitizeId(`${cleanClassId}__${cleanMemberId}`);
  const ref = doc(db, 'classBookings', bookingId);
  try {
    await withCloudWriteTimeout(
      updateDoc(ref, {
        status: 'anulada',
        cancelReason: clampText(params.cancelReason, 300, 'Anulada por el socio'),
        updatedAt: serverTimestamp(),
      }),
      'anular tu reserva de clase',
      6000
    );
  } catch (error) {
    console.warn('[FitnessDreams] Aviso anulando reserva de clase en la nube:', error);
  }
}

export function subscribeLiveClassBookings(
  isAdminUser: boolean,
  uid: string,
  onData: (bookings: LiveClassBookingDoc[]) => void
): Unsubscribe {
  const path = 'classBookings';
  const q = isAdminUser
    ? query(collection(db, path), limit(200))
    : query(collection(db, path), where('memberId', '==', sanitizeId(uid)), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: LiveClassBookingDoc[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.updatedAt ?? d.createdAt);
          const discipline: LiveClassBookingDoc['discipline'] =
            d.discipline === 'Boxeo' || d.discipline === 'Jumping Fitness'
              ? d.discipline
              : 'Jiu-Jitsu';
          const day: LiveClassBookingDoc['day'] =
            d.day === 'Mar' || d.day === 'Mié' || d.day === 'Jue' || d.day === 'Vie' || d.day === 'Sáb'
              ? d.day
              : 'Lun';
          return {
            id: snap.id,
            classId: String(d.classId ?? ''),
            classTitle: String(d.classTitle ?? 'Clase Dirigida'),
            discipline,
            day,
            time: String(d.time ?? '19:00'),
            memberId: String(d.memberId ?? ''),
            memberName: String(d.memberName ?? 'Socio'),
            memberAlias: typeof d.memberAlias === 'string' && d.memberAlias ? d.memberAlias : undefined,
            memberCode: String(d.memberCode ?? 'FD-0001'),
            memberAvatarUrl:
              typeof d.memberAvatarUrl === 'string' && d.memberAvatarUrl
                ? d.memberAvatarUrl
                : undefined,
            status: (d.status === 'anulada' ? 'anulada' : 'confirmada') as 'confirmada' | 'anulada',
            cancelReason: typeof d.cancelReason === 'string' ? d.cancelReason : undefined,
            createdAtMs: ts.ms,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción classBookings:', error);
    }
  );
}

export async function logLiveWorkoutSession(params: {
  memberId: string;
  memberName: string;
  title: string;
  dateIso?: string;
  timeLabel?: string;
  muscleGroups: import('../types/gym').MuscleGroup[];
  exerciseNames: string[];
  exerciseSummaries?: string[];
  totalSets: number;
  totalVolumeKg: number;
  durationMin: number;
}): Promise<void> {
  const cleanMemberId = sanitizeId(params.memberId);
  const logId = sanitizeId(`wk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const now = new Date();
  const localDateIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const dateIso = clampText(params.dateIso || localDateIso, 20, localDateIso);
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dayLabel = `${dayNames[now.getDay()]} ${String(now.getDate()).padStart(2, '0')}/${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`;
  const fallbackTimeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const timeLabel = clampText(params.timeLabel || fallbackTimeLabel, 12, fallbackTimeLabel);

  const uniqueMuscles = Array.from(new Set(params.muscleGroups)).slice(0, 10);
  if (uniqueMuscles.length === 0) {
    uniqueMuscles.push('Core / Funcional');
  }
  const cleanExercises = params.exerciseNames
    .map((n) => clampText(n, 100))
    .filter(Boolean)
    .slice(0, 20);
  const cleanSummaries = (params.exerciseSummaries ?? [])
    .map((s) => clampText(s, 180))
    .filter(Boolean)
    .slice(0, 20);

  const payload: Record<string, unknown> = {
    logId,
    memberId: cleanMemberId,
    memberName: clampText(params.memberName, 100, 'Socio'),
    title: clampText(params.title, 120, 'Sesión en Sala'),
    dateIso,
    dayLabel,
    timeLabel,
    muscleGroups: uniqueMuscles,
    exerciseNames: cleanExercises,
    totalSets: Math.min(200, Math.max(0, Math.round(params.totalSets || 0))),
    totalVolumeKg: Math.min(500000, Math.max(0, Math.round(params.totalVolumeKg || 0))),
    durationMin: Math.min(360, Math.max(1, Math.round(params.durationMin || 45))),
    createdAt: serverTimestamp(),
  };

  if (cleanSummaries.length > 0) {
    payload.exerciseSummaries = cleanSummaries;
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'workoutLogs', logId), payload),
      'guardar el entrenamiento completado',
      6000
    );
  } catch (error) {
    console.warn('[FitnessDreams] Aviso guardando historial de entreno en la nube:', error);
  }
}

export function subscribeLiveWorkoutLogs(
  isAdminUser: boolean,
  uid: string,
  onData: (logs: LiveWorkoutLogDoc[]) => void
): Unsubscribe {
  const path = 'workoutLogs';
  const q = isAdminUser
    ? query(collection(db, path), limit(200))
    : query(collection(db, path), where('memberId', '==', sanitizeId(uid)), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: LiveWorkoutLogDoc[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.createdAt);
          return {
            id: snap.id,
            memberId: String(d.memberId ?? ''),
            memberName: String(d.memberName ?? 'Socio'),
            title: String(d.title ?? 'Sesión en sala'),
            dateIso: String(d.dateIso ?? ''),
            dayLabel: String(d.dayLabel ?? 'Reciente'),
            timeLabel: typeof d.timeLabel === 'string' && d.timeLabel ? d.timeLabel : undefined,
            muscleGroups: Array.isArray(d.muscleGroups)
              ? (d.muscleGroups.map(String) as import('../types/gym').MuscleGroup[])
              : [],
            exerciseNames: Array.isArray(d.exerciseNames) ? d.exerciseNames.map(String) : [],
            exerciseSummaries: Array.isArray(d.exerciseSummaries)
              ? d.exerciseSummaries.map(String)
              : undefined,
            totalSets: Number(d.totalSets ?? 0),
            totalVolumeKg: Number(d.totalVolumeKg ?? 0),
            durationMin: Number(d.durationMin ?? 45),
            createdAtMs: ts.ms,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción workoutLogs:', error);
    }
  );
}

// ---------------------------------------------------------------------------
// 10. Club Operations Config (On-Duty Coach & Sequential Member Number)
// ---------------------------------------------------------------------------

function mapClubOperationsConfigDoc(d: DocumentData): ClubOperationsConfig {
  const rawCoach = d.onDutyCoachId;
  const onDutyCoachId: OnDutyCoachId =
    rawCoach === 'coach-javi' ||
    rawCoach === 'coach-joel' ||
    rawCoach === 'coach-miguel' ||
    rawCoach === 'ambos' ||
    rawCoach === 'ninguno'
      ? rawCoach
      : 'coach-javi';
  const ts = formatTimestampLabel(d.updatedAt);
  return {
    configId: 'operations',
    onDutyCoachId,
    onDutyCoachLabel: String(d.onDutyCoachLabel ?? getOnDutyCoachDisplayLabel(onDutyCoachId)),
    shiftNote: typeof d.shiftNote === 'string' && d.shiftNote ? d.shiftNote : undefined,
    nextMemberNumber: Math.max(1, Number(d.nextMemberNumber ?? 1)),
    cashOpeningDateIso:
      typeof d.cashOpeningDateIso === 'string' && d.cashOpeningDateIso
        ? d.cashOpeningDateIso
        : undefined,
    cashOpeningAtMs:
      typeof d.cashOpeningAtMs === 'number' && Number.isFinite(d.cashOpeningAtMs)
        ? d.cashOpeningAtMs
        : undefined,
    cashOpeningByName:
      typeof d.cashOpeningByName === 'string' && d.cashOpeningByName
        ? d.cashOpeningByName
        : undefined,
    cashFloatEur:
      typeof d.cashFloatEur === 'number' && Number.isFinite(d.cashFloatEur)
        ? roundEur(d.cashFloatEur)
        : undefined,
    issuerCif: typeof d.issuerCif === 'string' ? d.issuerCif : undefined,
    updatedAtLabel: ts.label.slice(0, 5),
  };
}

export function subscribeClubOperationsConfig(
  onData: (config: ClubOperationsConfig) => void
): Unsubscribe {
  const ref = doc(db, 'clubConfig', 'operations');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onData(mapClubOperationsConfigDoc(snap.data()));
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción clubConfig/operations:', error);
    }
  );
}

export async function fetchClubOperationsConfigFromServer(): Promise<ClubOperationsConfig | null> {
  const ref = doc(db, 'clubConfig', 'operations');
  const snap = await getDocFromServer(ref);
  if (!snap.exists()) return null;
  return mapClubOperationsConfigDoc(snap.data());
}

export async function saveClubOperationsConfig(params: {
  updatedByUid: string;
  onDutyCoachId: OnDutyCoachId;
  shiftNote?: string;
  nextMemberNumber: number;
  cashOpeningDateIso?: string;
  cashOpeningAtMs?: number;
  cashOpeningByName?: string;
  cashFloatEur?: number;
  issuerCif?: string;
}): Promise<void> {
  const ref = doc(db, 'clubConfig', 'operations');
  const payload: Record<string, unknown> = {
    configId: 'operations',
    onDutyCoachId: params.onDutyCoachId,
    onDutyCoachLabel: clampText(getOnDutyCoachDisplayLabel(params.onDutyCoachId), 80),
    nextMemberNumber: Math.max(1, Math.min(999999, Math.floor(params.nextMemberNumber))),
    updatedByUid: sanitizeId(params.updatedByUid),
    updatedAt: serverTimestamp(),
  };
  if (params.shiftNote?.trim()) {
    payload.shiftNote = clampText(params.shiftNote, 200);
  }
  if (params.cashOpeningDateIso?.trim()) {
    payload.cashOpeningDateIso = clampText(params.cashOpeningDateIso, 16);
  }
  if (typeof params.cashOpeningAtMs === 'number' && Number.isFinite(params.cashOpeningAtMs) && params.cashOpeningAtMs >= 0) {
    payload.cashOpeningAtMs = Math.round(params.cashOpeningAtMs);
  }
  if (params.cashOpeningByName?.trim()) {
    payload.cashOpeningByName = clampText(params.cashOpeningByName, 80);
  }
  if (typeof params.cashFloatEur === 'number' && Number.isFinite(params.cashFloatEur) && params.cashFloatEur >= 0) {
    payload.cashFloatEur = Math.min(10000, roundEur(params.cashFloatEur));
  }
  if (typeof params.issuerCif === 'string') {
    payload.issuerCif = clampText(params.issuerCif, 32);
  }
  try {
    await withCloudWriteTimeout(
      setDoc(ref, payload),
      'actualizar la configuración operativa del club'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar la configuración del club'));
  }
}

// ---------------------------------------------------------------------------
// 11. Mandatory Legal Staff Time Clock (/staffTimeLogs/{logId})
// ---------------------------------------------------------------------------

export function subscribeStaffTimeLogs(
  onData: (logs: StaffTimeLog[]) => void
): Unsubscribe {
  const q = query(collection(db, 'staffTimeLogs'), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const ts = formatTimestampLabel(d.updatedAt ?? d.createdAt);
          const item: StaffTimeLog = {
            id: snap.id,
            employeeId: String(d.employeeId ?? ''),
            employeeName: String(d.employeeName ?? 'Empleado'),
            employeeRole: String(d.employeeRole ?? 'Staff'),
            dateIso: String(d.dateIso ?? ''),
            clockInIso: String(d.clockInIso ?? ''),
            clockInLabel: String(d.clockInLabel ?? '09:00'),
            clockOutIso:
              typeof d.clockOutIso === 'string' && d.clockOutIso ? d.clockOutIso : undefined,
            clockOutLabel:
              typeof d.clockOutLabel === 'string' && d.clockOutLabel ? d.clockOutLabel : undefined,
            workedMinutes: Number(d.workedMinutes ?? 0),
            source: d.source === 'manual' ? 'manual' : 'qr',
          };
          return { item, sortMs: ts.ms };
        })
        .sort((a, b) => b.item.dateIso.localeCompare(a.item.dateIso) || b.sortMs - a.sortMs)
        .map((e) => e.item);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción staffTimeLogs:', error);
    }
  );
}

export async function recordLiveStaffClockEvent(params: {
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  source: 'qr' | 'manual';
  recordedByUid: string;
  existingLogs: StaffTimeLog[];
}): Promise<{ action: 'entrada' | 'salida'; log: StaffTimeLog }> {
  const now = new Date();
  const dateIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const nowIso = now.toISOString();

  const openShift = params.existingLogs.find(
    (l) => l.employeeId === params.employeeId && l.dateIso === dateIso && !l.clockOutIso
  );

  if (openShift) {
    const workedMinutes = Math.max(1, computeShiftMinutes(openShift.clockInIso, nowIso));
    const cleanId = sanitizeId(openShift.id);
    try {
      await withCloudWriteTimeout(
        updateDoc(doc(db, 'staffTimeLogs', cleanId), {
          clockOutIso: nowIso,
          clockOutLabel: timeLabel,
          workedMinutes,
          recordedByUid: sanitizeId(params.recordedByUid),
          updatedAt: serverTimestamp(),
        }),
        'registrar salida de empleado'
      );
    } catch (error) {
      console.warn('[FitnessDreams] Aviso guardando salida de empleado:', error);
    }
    return {
      action: 'salida',
      log: {
        ...openShift,
        clockOutIso: nowIso,
        clockOutLabel: timeLabel,
        workedMinutes,
      },
    };
  }

  const logId = sanitizeId(`st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const newLog: StaffTimeLog = {
    id: logId,
    employeeId: sanitizeId(params.employeeId),
    employeeName: clampText(params.employeeName, 100, 'Empleado'),
    employeeRole: clampText(params.employeeRole, 80, 'Staff'),
    dateIso,
    clockInIso: nowIso,
    clockInLabel: timeLabel,
    workedMinutes: 0,
    source: params.source,
  };

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'staffTimeLogs', logId), {
        logId,
        employeeId: newLog.employeeId,
        employeeName: newLog.employeeName,
        employeeRole: newLog.employeeRole,
        dateIso: newLog.dateIso,
        clockInIso: newLog.clockInIso,
        clockInLabel: newLog.clockInLabel,
        workedMinutes: 0,
        source: newLog.source,
        recordedByUid: sanitizeId(params.recordedByUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      'registrar entrada de empleado'
    );
  } catch (error) {
    console.warn('[FitnessDreams] Aviso guardando entrada de empleado:', error);
  }

  return { action: 'entrada', log: newLog };
}

// ---------------------------------------------------------------------------
// 12. POS / TPV Accounting Transactions (/accountingTransactions/{txId})
// ---------------------------------------------------------------------------

function normalizeSaleCategory(raw: unknown): AccountingSaleCategory {
  if (
    raw === 'mensualidad' ||
    raw === 'trimestral' ||
    raw === 'semestral' ||
    raw === 'anual' ||
    raw === 'jiu-jitsu' ||
    raw === 'boxeo' ||
    raw === 'premium' ||
    raw === 'pase-dia' ||
    raw === 'pase-semana' ||
    raw === 'bono-toro' ||
    raw === 'taquilla' ||
    raw === 'fit-cafe-tienda' ||
    raw === 'otro'
  ) {
    return raw;
  }
  return 'otro';
}

function mapAccountingTransactionDoc(
  snap: QueryDocumentSnapshot<DocumentData>
): AccountingTransaction {
  const d = snap.data();
  const ts = formatTimestampLabel(d.createdAt);
  const method: PaymentMethod = d.paymentMethod === 'tarjeta' ? 'tarjeta' : 'efectivo';
  const source: AccountingTransaction['source'] =
    d.source === 'alta' || d.source === 'renovacion' || d.source === 'bono'
      ? d.source
      : 'tpv';
  return {
    id: snap.id,
    receiptNumber: String(d.receiptNumber ?? snap.id),
    dateIso: String(d.dateIso ?? ''),
    timeLabel: String(d.timeLabel ?? ts.label.slice(0, 5)),
    memberId: typeof d.memberId === 'string' && d.memberId ? d.memberId : undefined,
    memberCode: typeof d.memberCode === 'string' && d.memberCode ? d.memberCode : undefined,
    memberName: String(d.memberName ?? 'Cliente'),
    concept: String(d.concept ?? 'Cobro'),
    category: normalizeSaleCategory(d.category),
    paymentMethod: method,
    baseAmountEur: roundEur(Number(d.baseAmountEur ?? 0)),
    discountPct: roundEur(Number(d.discountPct ?? 0)),
    discountLabel:
      typeof d.discountLabel === 'string' && d.discountLabel ? d.discountLabel : undefined,
    finalAmountEur: roundEur(Number(d.finalAmountEur ?? 0)),
    status: (d.status === 'anulada' ? 'anulada' : 'cobrada') as 'cobrada' | 'anulada',
    source,
    recordedByName: String(d.recordedByName ?? 'Dirección'),
    notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
    createdAtMs: Number(d.createdAtMs ?? ts.ms),
  };
}

export function subscribeAccountingTransactions(
  onData: (transactions: AccountingTransaction[]) => void,
  onError?: (errorMessage: string) => void
): Unsubscribe {
  const q = query(collection(db, 'accountingTransactions'), limit(400));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map(mapAccountingTransactionDoc)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción accountingTransactions:', error);
      onError?.(formatFirestoreErrorMessage(error, 'sincronizar los cobros de caja'));
    }
  );
}

export async function fetchAccountingTransactionsFromServer(): Promise<AccountingTransaction[]> {
  const q = query(collection(db, 'accountingTransactions'), limit(400));
  const snapshot = await getDocsFromServer(q);
  return snapshot.docs
    .map(mapAccountingTransactionDoc)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function subscribeMemberOwnPayments(
  memberUid: string,
  onData: (transactions: AccountingTransaction[]) => void,
  extraMatchers?: {
    receptionSourceId?: string | null;
    memberCode?: string | null;
  }
): Unsubscribe {
  const cleanUid = sanitizeId(memberUid);
  const cleanReceptionSourceId = extraMatchers?.receptionSourceId?.trim()
    ? sanitizeId(extraMatchers.receptionSourceId.trim())
    : '';
  const cleanMemberCode = extraMatchers?.memberCode?.trim()
    ? sanitizeMemberCode(extraMatchers.memberCode.trim())
    : '';

  let byUid: AccountingTransaction[] = [];
  let byReceptionSource: AccountingTransaction[] = [];
  let byMemberCode: AccountingTransaction[] = [];

  const emitMerged = () => {
    const byId = new Map<string, AccountingTransaction>();
    for (const tx of byUid) byId.set(tx.id, tx);
    for (const tx of byReceptionSource) byId.set(tx.id, tx);
    for (const tx of byMemberCode) byId.set(tx.id, tx);
    const merged = Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    onData(merged);
  };

  // Separate single-equality queries so Firestore security rules statically prove every listener cleanly
  const unsubUid = onSnapshot(
    query(collection(db, 'accountingTransactions'), where('memberId', '==', cleanUid), limit(100)),
    (snapshot) => {
      byUid = snapshot.docs.map(mapAccountingTransactionDoc);
      emitMerged();
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción pagos propios (uid):', error);
    }
  );

  let unsubSource: Unsubscribe | null = null;
  if (cleanReceptionSourceId && cleanReceptionSourceId !== cleanUid) {
    unsubSource = onSnapshot(
      query(
        collection(db, 'accountingTransactions'),
        where('memberId', '==', cleanReceptionSourceId),
        limit(100)
      ),
      (snapshot) => {
        byReceptionSource = snapshot.docs.map(mapAccountingTransactionDoc);
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción tickets previos de recepción:', error);
      }
    );
  }

  let unsubCode: Unsubscribe | null = null;
  if (cleanMemberCode && cleanMemberCode.length >= 3) {
    unsubCode = onSnapshot(
      query(
        collection(db, 'accountingTransactions'),
        where('memberCode', '==', cleanMemberCode),
        limit(100)
      ),
      (snapshot) => {
        byMemberCode = snapshot.docs.map(mapAccountingTransactionDoc);
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción tickets por código de socio:', error);
      }
    );
  }

  return () => {
    unsubUid();
    if (unsubSource) unsubSource();
    if (unsubCode) unsubCode();
  };
}

export async function fetchMemberOwnPaymentsFromServer(
  memberUid: string,
  extraMatchers?: {
    receptionSourceId?: string | null;
    memberCode?: string | null;
  }
): Promise<AccountingTransaction[]> {
  const cleanUid = sanitizeId(memberUid);
  const cleanReceptionSourceId = extraMatchers?.receptionSourceId?.trim()
    ? sanitizeId(extraMatchers.receptionSourceId.trim())
    : '';
  const cleanMemberCode = extraMatchers?.memberCode?.trim()
    ? sanitizeMemberCode(extraMatchers.memberCode.trim())
    : '';

  const col = collection(db, 'accountingTransactions');
  const queries = [query(col, where('memberId', '==', cleanUid), limit(100))];
  if (cleanReceptionSourceId && cleanReceptionSourceId !== cleanUid) {
    queries.push(query(col, where('memberId', '==', cleanReceptionSourceId), limit(100)));
  }
  if (cleanMemberCode && cleanMemberCode.length >= 3) {
    queries.push(query(col, where('memberCode', '==', cleanMemberCode), limit(100)));
  }

  const settled = await Promise.allSettled(queries.map((q) => getDocsFromServer(q)));
  const byId = new Map<string, AccountingTransaction>();
  for (const res of settled) {
    if (res.status === 'fulfilled') {
      for (const snap of res.value.docs) {
        const tx = mapAccountingTransactionDoc(snap);
        byId.set(tx.id, tx);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function recordLiveAccountingTransaction(params: {
  tx: AccountingTransaction;
  recordedByUid: string;
}): Promise<{ resolvedMemberId: string; resolvedMemberCode: string }> {
  const txId = sanitizeId(params.tx.id);
  const resolvedMemberId = params.tx.memberId?.trim()
    ? await resolveClaimedUidForPilotMember(params.tx.memberId, {
        memberCode: params.tx.memberCode,
        memberName: params.tx.memberName,
      })
    : '';
  let normalizedMemberCode = params.tx.memberCode?.trim()
    ? sanitizeMemberCode(params.tx.memberCode.trim())
    : '';
  // If we resolved a pilot_* alta to the member's real Google UID, align memberCode with the live UID doc
  // so every query (by memberId AND by memberCode) on the member's phone finds the ticket instantly.
  if (resolvedMemberId && resolvedMemberId !== params.tx.memberId?.trim()) {
    const claimedSnap = await getDoc(doc(db, 'members', resolvedMemberId)).catch(() => null);
    if (claimedSnap && claimedSnap.exists()) {
      const liveCode = claimedSnap.data().memberCode;
      if (typeof liveCode === 'string' && liveCode.trim().length >= 3) {
        normalizedMemberCode = sanitizeMemberCode(liveCode.trim());
      }
    }
  }
  const payload: Record<string, unknown> = {
    txId,
    receiptNumber: clampText(params.tx.receiptNumber, 40, 'FD-001'),
    dateIso: clampText(params.tx.dateIso, 16, new Date().toISOString().slice(0, 10)),
    timeLabel: clampText(params.tx.timeLabel, 16, '12:00'),
    memberName: clampText(params.tx.memberName, 120, 'Cliente'),
    concept: clampText(params.tx.concept, 160, 'Cobro TPV'),
    category: normalizeSaleCategory(params.tx.category),
    paymentMethod: params.tx.paymentMethod === 'tarjeta' ? 'tarjeta' : 'efectivo',
    baseAmountEur: Math.max(0, Math.min(50000, roundEur(params.tx.baseAmountEur))),
    discountPct: Math.max(0, Math.min(100, roundEur(params.tx.discountPct))),
    finalAmountEur: Math.max(0, Math.min(50000, roundEur(params.tx.finalAmountEur))),
    status: 'cobrada',
    source: params.tx.source,
    recordedByUid: sanitizeId(params.recordedByUid),
    recordedByName: clampText(params.tx.recordedByName, 80, 'Dirección FitnessDreams'),
    createdAtMs: Math.max(0, Math.round(params.tx.createdAtMs || Date.now())),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (resolvedMemberId) payload.memberId = clampText(resolvedMemberId, 128);
  if (normalizedMemberCode) payload.memberCode = clampText(normalizedMemberCode, 32);
  if (params.tx.discountLabel?.trim()) payload.discountLabel = clampText(params.tx.discountLabel, 80);
  if (params.tx.notes?.trim()) payload.notes = clampText(params.tx.notes, 300);

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'accountingTransactions', txId), payload),
      'guardar el cobro en la nube'
    );
    return {
      resolvedMemberId,
      resolvedMemberCode: normalizedMemberCode,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accountingTransactions/${txId}`);
    return {
      resolvedMemberId,
      resolvedMemberCode: normalizedMemberCode,
    };
  }
}

export async function voidLiveAccountingTransaction(
  txId: string,
  reasonNote?: string
): Promise<void> {
  const cleanId = sanitizeId(txId);
  const payload: Record<string, unknown> = {
    status: 'anulada',
    updatedAt: serverTimestamp(),
  };
  if (reasonNote?.trim()) {
    payload.notes = clampText(reasonNote, 300);
  }
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'accountingTransactions', cleanId), payload),
      'anular el ticket en la nube'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accountingTransactions/${cleanId}`);
  }
}

/**
 * Links an existing TPV accounting transaction directly onto a member's real Google UID (and memberCode)
 * so it appears immediately in their Profile & Payment History. If the receipt previously belonged
 * to a temporary `pilot_*` reception placeholder, reconciles & merges that placeholder as well.
 */
export async function reassignLiveAccountingTransactionToMember(params: {
  txId: string;
  targetMemberId: string;
  targetMemberCode?: string;
  previousPilotMemberId?: string;
}): Promise<void> {
  const cleanTxId = sanitizeId(params.txId);
  const cleanTargetId = sanitizeId(params.targetMemberId);
  const cleanTargetCode = params.targetMemberCode?.trim()
    ? sanitizeMemberCode(params.targetMemberCode.trim())
    : '';
  if (!cleanTxId || !cleanTargetId) return;

  const patch: Record<string, unknown> = {
    memberId: cleanTargetId,
    updatedAt: serverTimestamp(),
  };
  if (cleanTargetCode && cleanTargetCode.length >= 3) {
    patch.memberCode = cleanTargetCode;
  }

  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'accountingTransactions', cleanTxId), patch),
      'vincular el ticket de cobro al socio'
    );
  } catch {
    // Graceful fallback if older rules only allow updating memberId
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'accountingTransactions', cleanTxId), {
        memberId: cleanTargetId,
        updatedAt: serverTimestamp(),
      }),
      'vincular el ticket de cobro al socio'
    );
  }

  if (
    params.previousPilotMemberId &&
    params.previousPilotMemberId.startsWith('pilot_') &&
    params.previousPilotMemberId !== cleanTargetId
  ) {
    void reconcileClaimedReceptionMember(params.previousPilotMemberId, cleanTargetId).catch(
      () => {}
    );
  }
}

// ---------------------------------------------------------------------------
// 13. Daily Z Cash Register Closures (/dailyCashClosures/{closureId})
// ---------------------------------------------------------------------------

function mapDailyCashClosureDoc(snap: QueryDocumentSnapshot<DocumentData>): DailyCashClosure {
  const d = snap.data();
  return {
    id: snap.id,
    closureNumber: String(d.closureNumber ?? snap.id),
    dateIso: String(d.dateIso ?? ''),
    closedAtLabel: String(d.closedAtLabel ?? '22:00'),
    closedAtIso: String(d.closedAtIso ?? ''),
    closedByName: String(d.closedByName ?? 'Dirección'),
    fixedFloatEur: roundEur(Number(d.fixedFloatEur ?? 100)),
    cashSalesEur: roundEur(Number(d.cashSalesEur ?? 0)),
    cardSalesEur: roundEur(Number(d.cardSalesEur ?? 0)),
    totalSalesEur: roundEur(Number(d.totalSalesEur ?? 0)),
    cashCount: Number(d.cashCount ?? 0),
    cardCount: Number(d.cardCount ?? 0),
    expectedDrawerCashEur: roundEur(Number(d.expectedDrawerCashEur ?? 100)),
    countedDrawerCashEur: roundEur(Number(d.countedDrawerCashEur ?? 100)),
    varianceEur: roundEur(Number(d.varianceEur ?? 0)),
    cashToWithdrawEur: roundEur(Number(d.cashToWithdrawEur ?? 0)),
    paidMembersSummary: Array.isArray(d.paidMembersSummary)
      ? d.paidMembersSummary.map(String)
      : [],
    emailRecipients: Array.isArray(d.emailRecipients) ? d.emailRecipients.map(String) : [],
    emailSent: Boolean(d.emailSent),
    emailSentAtIso:
      typeof d.emailSentAtIso === 'string' && d.emailSentAtIso ? d.emailSentAtIso : undefined,
    notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
  };
}

export function subscribeDailyCashClosures(
  onData: (closures: DailyCashClosure[]) => void,
  onError?: (errorMessage: string) => void
): Unsubscribe {
  const q = query(collection(db, 'dailyCashClosures'), limit(120));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: DailyCashClosure[] = snapshot.docs
        .map(mapDailyCashClosureDoc)
        .sort((a, b) => b.closedAtIso.localeCompare(a.closedAtIso));
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción dailyCashClosures:', error);
      onError?.(formatFirestoreErrorMessage(error, 'sincronizar los cierres de caja Z'));
    }
  );
}

export async function fetchDailyCashClosuresFromServer(): Promise<DailyCashClosure[]> {
  const q = query(collection(db, 'dailyCashClosures'), limit(120));
  const snapshot = await getDocsFromServer(q);
  return snapshot.docs
    .map(mapDailyCashClosureDoc)
    .sort((a, b) => b.closedAtIso.localeCompare(a.closedAtIso));
}

export async function saveLiveDailyCashClosure(params: {
  closure: DailyCashClosure;
  closedByUid: string;
}): Promise<void> {
  const closureId = sanitizeId(params.closure.id);
  const payload: Record<string, unknown> = {
    closureId,
    closureNumber: clampText(params.closure.closureNumber, 40, 'Z-01'),
    dateIso: clampText(params.closure.dateIso, 16, new Date().toISOString().slice(0, 10)),
    closedAtLabel: clampText(params.closure.closedAtLabel, 16, '22:00'),
    closedAtIso: clampText(params.closure.closedAtIso, 40, new Date().toISOString()),
    closedByUid: sanitizeId(params.closedByUid),
    closedByName: clampText(params.closure.closedByName, 80, 'Dirección FitnessDreams'),
    fixedFloatEur: Math.max(0, Math.min(10000, roundEur(params.closure.fixedFloatEur))),
    cashSalesEur: Math.max(0, Math.min(500000, roundEur(params.closure.cashSalesEur))),
    cardSalesEur: Math.max(0, Math.min(500000, roundEur(params.closure.cardSalesEur))),
    totalSalesEur: Math.max(0, Math.min(1000000, roundEur(params.closure.totalSalesEur))),
    cashCount: Math.max(0, Math.min(5000, Math.round(params.closure.cashCount))),
    cardCount: Math.max(0, Math.min(5000, Math.round(params.closure.cardCount))),
    expectedDrawerCashEur: Math.max(
      0,
      Math.min(500000, roundEur(params.closure.expectedDrawerCashEur))
    ),
    countedDrawerCashEur: Math.max(
      0,
      Math.min(500000, roundEur(params.closure.countedDrawerCashEur))
    ),
    varianceEur: Math.max(-100000, Math.min(100000, roundEur(params.closure.varianceEur))),
    cashToWithdrawEur: Math.max(0, Math.min(500000, roundEur(params.closure.cashToWithdrawEur))),
    paidMembersSummary: params.closure.paidMembersSummary
      .slice(0, 200)
      .map((line) => clampText(line, 240)),
    emailRecipients: params.closure.emailRecipients
      .slice(0, 15)
      .map((email) => clampText(email, 160)),
    emailSent: Boolean(params.closure.emailSent),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.closure.emailSentAtIso) {
    payload.emailSentAtIso = clampText(params.closure.emailSentAtIso, 40);
  }
  if (params.closure.notes?.trim()) {
    payload.notes = clampText(params.closure.notes, 500);
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'dailyCashClosures', closureId), payload),
      'guardar el Cierre Z en la nube'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dailyCashClosures/${closureId}`);
  }
}

export async function markLiveClosureEmailSent(params: {
  closureId: string;
  recipients: string[];
  sentAtIso: string;
}): Promise<void> {
  const cleanId = sanitizeId(params.closureId);
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'dailyCashClosures', cleanId), {
        emailRecipients: params.recipients.slice(0, 15).map((e) => clampText(e, 160)),
        emailSent: true,
        emailSentAtIso: clampText(params.sentAtIso, 40),
        updatedAt: serverTimestamp(),
      }),
      'registrar el envío de correo del Cierre Z'
    );
  } catch (error) {
    console.warn('[FitnessDreams] Aviso actualizando estado de envío email Cierre Z:', error);
  }
}

// ---------------------------------------------------------------------------
// Full Member Editing, Deletion & Real Roster Cloud Sync (Dirección)
// ---------------------------------------------------------------------------

export interface MemberFullProfileUpdateInput {
  name?: string;
  alias?: string;
  avatarUrl?: string;
  phone?: string;
  email?: string;
  goal?: string;
  assignedCoach?: string;
  tier?: MembershipTier;
  monthlyFee?: number;
  memberNumber?: number;
  memberCode?: string;
  billingDay?: number;
  feeStatus?: FeeStatus;
  loyaltyPoints?: number;
  activityPacks?: ActivityPack[];
  qrBlocked?: boolean;
  qrBlockedReason?: string;
  qrBlockedAtIso?: string;
  qrBlockedBy?: string;
}

export async function fetchLiveMemberPrivateContact(
  memberId: string
): Promise<{ email: string; phone: string }> {
  const cleanId = sanitizeId(memberId);
  try {
    const snap = await getDoc(doc(db, 'members', cleanId, 'private', 'contact'));
    if (!snap.exists()) return { email: '', phone: '' };
    const data = snap.data();
    return {
      email: typeof data.email === 'string' ? data.email : '',
      phone: typeof data.phone === 'string' ? data.phone : '',
    };
  } catch {
    return { email: '', phone: '' };
  }
}

export async function updateLiveMemberFullProfile(
  memberId: string,
  updates: MemberFullProfileUpdateInput
): Promise<void> {
  const cleanId = sanitizeId(memberId);
  const memberPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof updates.name === 'string' && updates.name.trim()) {
    memberPayload.name = clampText(updates.name, 100, 'Socio');
  }
  if (typeof updates.alias === 'string') {
    memberPayload.alias = clampText(updates.alias, 40);
  }
  if (typeof updates.memberNumber === 'number' && Number.isFinite(updates.memberNumber) && updates.memberNumber >= 1) {
    const safeNum = Math.min(999999, Math.max(1, Math.floor(updates.memberNumber)));
    memberPayload.memberNumber = safeNum;
    memberPayload.memberCode =
      typeof updates.memberCode === 'string' && updates.memberCode.trim()
        ? sanitizeMemberCode(updates.memberCode)
        : formatSequentialMemberCode(safeNum);
  } else if (typeof updates.memberCode === 'string' && updates.memberCode.trim()) {
    memberPayload.memberCode = sanitizeMemberCode(updates.memberCode);
  }
  if (typeof updates.avatarUrl === 'string') {
    const trimmedAvatar = updates.avatarUrl.trim();
    if (trimmedAvatar.length <= 120000) {
      memberPayload.avatarUrl = trimmedAvatar;
    }
  }
  if (typeof updates.goal === 'string' && updates.goal.trim()) {
    memberPayload.goal = clampText(updates.goal, 120, 'Sala general');
  }
  if (typeof updates.assignedCoach === 'string' && updates.assignedCoach.trim()) {
    memberPayload.assignedCoach = clampText(updates.assignedCoach, 60, 'Javi Busta');
  }
  if (updates.tier) {
    memberPayload.tier = normalizeMembershipTier(updates.tier);
  }
  if (typeof updates.monthlyFee === 'number' && Number.isFinite(updates.monthlyFee)) {
    memberPayload.monthlyFee = Math.max(0, Math.min(2000, roundEur(updates.monthlyFee)));
  }
  if (typeof updates.billingDay === 'number' && Number.isFinite(updates.billingDay)) {
    memberPayload.billingDay = Math.min(28, Math.max(1, Math.round(updates.billingDay)));
  }
  if (updates.feeStatus) {
    memberPayload.feeStatus = normalizeFeeStatus(updates.feeStatus);
  }
  if (typeof updates.loyaltyPoints === 'number' && Number.isFinite(updates.loyaltyPoints)) {
    memberPayload.loyaltyPoints = Math.max(0, Math.min(100000, Math.round(updates.loyaltyPoints)));
  }
  if (Array.isArray(updates.activityPacks)) {
    memberPayload.activityPacks = updates.activityPacks.slice(0, 6).map((p) => ({
      discipline: p.discipline,
      packName: clampText(p.packName, 80, 'Bono Toro'),
      totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
      usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
      avatarUrl: clampText(
        p.avatarUrl,
        160,
        '/src/assets/images/toro_avatar_jiujitsu_1795893745555.jpg'
      ),
    }));
  }

  if (typeof updates.qrBlocked === 'boolean') {
    memberPayload.qrBlocked = updates.qrBlocked;
    memberPayload.qrBlockedReason = updates.qrBlocked
      ? clampText(
          updates.qrBlockedReason?.trim() ||
            'Derecho de admisión reservado por incumplimiento de normas del club',
          240
        )
      : '';
    memberPayload.qrBlockedAtIso = updates.qrBlocked
      ? clampText(updates.qrBlockedAtIso || new Date().toISOString(), 40)
      : '';
    memberPayload.qrBlockedBy = updates.qrBlocked
      ? clampText(updates.qrBlockedBy || 'Dirección FitnessDreams', 120)
      : '';
  }

  try {
    const resolvedTargetId = cleanId.startsWith('pilot_')
      ? await resolveClaimedUidForPilotMember(cleanId)
      : cleanId;
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'members', resolvedTargetId), memberPayload),
      'actualizar la ficha del socio'
    );
    if (resolvedTargetId !== cleanId) {
      void updateDoc(doc(db, 'members', cleanId), memberPayload).catch(() => {});
    }

    if (typeof updates.phone === 'string' || typeof updates.email === 'string') {
      const privateRef = doc(db, 'members', cleanId, 'private', 'contact');
      let existsPrivate = false;
      let prevEmail = '';
      let prevPhone = '';
      try {
        const snap = await getDoc(privateRef);
        if (snap.exists()) {
          existsPrivate = true;
          const data = snap.data();
          prevEmail = String(data.email ?? '');
          prevPhone = String(data.phone ?? '');
        }
      } catch {
        // Proceed with create/upsert
      }
      const finalEmail = clampText(updates.email ?? prevEmail, 160).trim().toLowerCase();
      const finalPhone = clampText(updates.phone ?? prevPhone, 32);
      if (existsPrivate) {
        await withCloudWriteTimeout(
          updateDoc(privateRef, {
            email: finalEmail,
            phone: finalPhone,
            updatedAt: serverTimestamp(),
          }),
          'actualizar contacto privado del socio',
          5000
        );
      } else {
        await withCloudWriteTimeout(
          setDoc(privateRef, {
            uid: cleanId,
            email: finalEmail,
            phone: finalPhone,
            updatedAt: serverTimestamp(),
          }),
          'guardar contacto privado del socio',
          5000
        );
      }

      // Sync Gmail pre-registration link when Dirección sets or changes a member's email
      if (isValidStaffEmail(finalEmail)) {
        const newKey = normalizeMemberEmailKey(finalEmail);
        const oldKey = isValidStaffEmail(prevEmail)
          ? normalizeMemberEmailKey(prevEmail)
          : undefined;
        await updateDoc(doc(db, 'members', cleanId), {
          linkedEmailKey: newKey,
          registeredByReception: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        const freshMemberSnap = await getDoc(doc(db, 'members', cleanId)).catch(() => null);
        if (freshMemberSnap && freshMemberSnap.exists()) {
          const md = freshMemberSnap.data();
          await upsertMemberEmailLink({
            email: finalEmail,
            memberId: cleanId,
            memberCode: String(md.memberCode ?? 'FD-0001'),
            memberNumber: typeof md.memberNumber === 'number' ? md.memberNumber : undefined,
            name: String(md.name ?? 'Socio'),
            alias: typeof md.alias === 'string' && md.alias.trim() ? md.alias.trim() : undefined,
            phone: finalPhone,
            avatarUrl:
              typeof md.avatarUrl === 'string' && md.avatarUrl.trim()
                ? md.avatarUrl.trim()
                : undefined,
            tier: normalizeMembershipTier(md.tier),
            goal: String(md.goal ?? 'Alta en recepción'),
            feeStatus: normalizeFeeStatus(md.feeStatus),
            monthlyFee: Number(md.monthlyFee ?? 0),
            billingDay: typeof md.billingDay === 'number' ? md.billingDay : 5,
            loyaltyPoints: typeof md.loyaltyPoints === 'number' ? md.loyaltyPoints : 0,
            activityPacks: parseActivityPacksList(md.activityPacks),
            assignedCoach: String(md.assignedCoach ?? 'Javi Busta'),
          }).catch(() => {});
        }
        if (oldKey && oldKey !== newKey) {
          await deleteDoc(doc(db, 'memberEmailLinks', oldKey)).catch(() => {});
        }
      }
    } else {
      const linkPatch: Record<string, unknown> = {};
      for (const k of [
        'name',
        'alias',
        'memberNumber',
        'memberCode',
        'avatarUrl',
        'goal',
        'assignedCoach',
        'tier',
        'monthlyFee',
        'billingDay',
        'feeStatus',
        'loyaltyPoints',
        'activityPacks',
      ]) {
        if (memberPayload[k] !== undefined) linkPatch[k] = memberPayload[k];
      }
      if (Object.keys(linkPatch).length > 0) {
        void syncExistingMemberEmailLinkFromMemberId(cleanId, linkPatch);
      }
    }
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar la ficha del socio'));
  }
}

/**
 * Ensures a member document exists in Firestore (/members/{memberId}) by updating it if present
 * or creating it if it only existed as a local seeded real member. Guarantees cross-PC cloud sync.
 */
export async function upsertLiveMemberRecord(member: LiveGymMember): Promise<LiveGymMember> {
  const memberId = sanitizeId(member.id);
  const memberRef = doc(db, 'members', memberId);
  const existing = await getDocFromServer(memberRef).catch(() => null);
  const cleanTier = normalizeMembershipTier(member.tier);

  if (existing && existing.exists()) {
    await updateLiveMemberFullProfile(memberId, {
      name: member.name,
      alias: member.alias,
      memberNumber: member.memberNumber,
      memberCode: member.memberCode,
      avatarUrl: member.avatarUrl,
      phone: member.phone,
      email: member.email,
      goal: member.goal,
      assignedCoach: member.assignedCoach,
      tier: cleanTier,
      monthlyFee: member.monthlyFee,
      billingDay: member.billingDay ?? 1,
      feeStatus: member.feeStatus,
    });
    if (
      typeof member.loyaltyPoints === 'number' ||
      (Array.isArray(member.activityPacks) && member.activityPacks.length > 0)
    ) {
      await updateLiveMemberReceptionSettings(memberId, {
        loyaltyPoints: member.loyaltyPoints,
        activityPacks: member.activityPacks,
      });
    }
    return { ...member, id: memberId, uid: memberId, tier: cleanTier };
  }

  const payload: Record<string, unknown> = {
    uid: memberId,
    memberCode: member.memberCode || generateMemberCodeFromUid(memberId),
    name: clampText(member.name, 100, 'Socio'),
    tier: cleanTier,
    goal: clampText(member.goal || 'Sala general', 120, 'Sala general'),
    feeStatus: normalizeFeeStatus(member.feeStatus),
    monthlyFee: Math.max(0, Math.min(2000, roundEur(member.monthlyFee))),
    billingDay: Math.min(28, Math.max(1, Math.round(member.billingDay ?? 1))),
    loyaltyPoints: Math.max(0, Math.round(member.loyaltyPoints ?? 0)),
    completedChallengesCount: 0,
    streakDays: Math.max(0, Math.round(member.streakDays ?? 0)),
    totalCheckIns: Math.max(0, Math.round(member.totalCheckIns ?? 0)),
    lastCheckInLabel: clampText(member.lastCheckInLabel || 'Listo en la nube', 64),
    daysSinceLastVisit: Math.max(0, Math.round(member.daysSinceLastVisit ?? 0)),
    outreachStatus: member.outreachStatus || 'pendiente',
    assignedCoach: clampText(member.assignedCoach || 'Javi Busta', 60, 'Javi Busta'),
    isRealMember: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (member.memberNumber && member.memberNumber >= 1) payload.memberNumber = member.memberNumber;
  if (member.alias?.trim()) payload.alias = clampText(member.alias, 40);
  if (member.avatarUrl?.trim() && member.avatarUrl.trim().length <= 120000) {
    payload.avatarUrl = member.avatarUrl.trim();
  }
  if (Array.isArray(member.activityPacks) && member.activityPacks.length > 0) {
    payload.activityPacks = member.activityPacks.slice(0, 6).map((p) => ({
      discipline: p.discipline,
      packName: clampText(p.packName, 80),
      totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
      usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
      avatarUrl: clampText(p.avatarUrl || '', 240),
    }));
  }

  try {
    await withCloudWriteTimeout(setDoc(memberRef, payload), `guardar a ${member.name} en la nube`);
    if (member.email || member.phone) {
      await setDoc(doc(db, 'members', memberId, 'private', 'contact'), {
        uid: memberId,
        email: clampText(member.email ?? '', 160),
        phone: clampText(member.phone ?? '', 32),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    return { ...member, id: memberId, uid: memberId, tier: cleanTier };
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, `guardar a ${member.name} en la nube`));
  }
}

export async function deleteLiveMember(memberId: string): Promise<void> {
  const cleanId = sanitizeId(memberId);
  try {
    let linkedEmailKeyToDelete: string | undefined;
    try {
      const memberSnap = await getDoc(doc(db, 'members', cleanId));
      if (memberSnap.exists()) {
        const lk = memberSnap.data().linkedEmailKey;
        if (typeof lk === 'string' && lk.trim()) linkedEmailKeyToDelete = lk.trim();
      }
    } catch {
      // Optional lookup
    }
    try {
      await deleteDoc(doc(db, 'members', cleanId, 'private', 'contact'));
    } catch {
      // Private contact doc may not exist
    }
    if (linkedEmailKeyToDelete) {
      try {
        await deleteDoc(doc(db, 'memberEmailLinks', sanitizeId(linkedEmailKeyToDelete)));
      } catch {
        // Link doc may not exist
      }
    }
    await withCloudWriteTimeout(
      deleteDoc(doc(db, 'members', cleanId)),
      'eliminar el socio de la nube'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'eliminar el socio'));
  }
}

export async function syncRealRosterMembersToCloud(
  realMembers: LiveGymMember[],
  options?: { deleteOthersNotInRoster?: boolean }
): Promise<{ createdOrUpdated: number; deletedCount: number }> {
  const targetIds = new Set(realMembers.map((m) => sanitizeId(m.id)));
  let deletedCount = 0;

  if (options?.deleteOthersNotInRoster) {
    const existingSnap = await getDocsFromServer(query(collection(db, 'members'), limit(200)));
    for (const snap of existingSnap.docs) {
      if (!targetIds.has(snap.id)) {
        try {
          await deleteLiveMember(snap.id);
          deletedCount += 1;
        } catch (err) {
          console.warn(`[FitnessDreams] No se pudo borrar socio antiguo ${snap.id}:`, err);
        }
      }
    }
  }

  let createdOrUpdated = 0;
  for (const m of realMembers) {
    const memberId = sanitizeId(m.id);
    const memberRef = doc(db, 'members', memberId);
    const existing = await getDocFromServer(memberRef).catch(() => null);
    const cleanTier = normalizeMembershipTier(m.tier);

    if (existing && existing.exists()) {
      await updateLiveMemberFullProfile(memberId, {
        name: m.name,
        alias: m.alias,
        memberNumber: m.memberNumber,
        memberCode: m.memberCode,
        avatarUrl: m.avatarUrl,
        phone: m.phone,
        email: m.email,
        goal: m.goal,
        assignedCoach: m.assignedCoach,
        tier: cleanTier,
        monthlyFee: m.monthlyFee,
        billingDay: m.billingDay ?? 1,
        feeStatus: m.feeStatus,
      });
    } else {
      const payload: Record<string, unknown> = {
        uid: memberId,
        memberCode: m.memberCode,
        name: clampText(m.name, 100, 'Socio'),
        tier: cleanTier,
        goal: clampText(m.goal || 'Sala general', 120, 'Sala general'),
        feeStatus: normalizeFeeStatus(m.feeStatus),
        monthlyFee: Math.max(0, Math.min(2000, roundEur(m.monthlyFee))),
        billingDay: Math.min(28, Math.max(1, Math.round(m.billingDay ?? 1))),
        loyaltyPoints: Math.max(0, Math.round(m.loyaltyPoints ?? 0)),
        completedChallengesCount: 0,
        streakDays: 0,
        totalCheckIns: 0,
        lastCheckInLabel: 'Listo para editar',
        daysSinceLastVisit: 0,
        outreachStatus: 'pendiente',
        assignedCoach: clampText(m.assignedCoach || 'Javi Busta', 60, 'Javi Busta'),
        isRealMember: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (m.memberNumber && m.memberNumber >= 1) payload.memberNumber = m.memberNumber;
      if (m.alias?.trim()) payload.alias = clampText(m.alias, 40);
      if (m.avatarUrl?.trim() && m.avatarUrl.trim().length <= 120000) {
        payload.avatarUrl = m.avatarUrl.trim();
      }
      await withCloudWriteTimeout(setDoc(memberRef, payload), `guardar a ${m.name} en la nube`);
      try {
        await setDoc(doc(db, 'members', memberId, 'private', 'contact'), {
          uid: memberId,
          email: clampText(m.email ?? '', 160),
          phone: clampText(m.phone ?? '', 32),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Optional contact
      }
    }
    createdOrUpdated += 1;
  }

  return { createdOrUpdated, deletedCount };
}

// ---------------------------------------------------------------------------
// Mobile QR Camera Photo Capture Bridge (/photoCaptureSessions/{sessionId})
// ---------------------------------------------------------------------------

export interface PhotoCaptureSessionDoc {
  sessionId: string;
  memberName: string;
  photoDataUrl?: string;
  status: 'waiting' | 'uploaded';
  createdByUid: string;
  uploadedByUid?: string;
}

export async function createPhotoCaptureSession(params: {
  sessionId: string;
  memberName: string;
  createdByUid: string;
}): Promise<void> {
  const cleanSessionId = sanitizeId(params.sessionId);
  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'photoCaptureSessions', cleanSessionId), {
        sessionId: cleanSessionId,
        memberName: clampText(params.memberName || 'Nuevo Socio', 100, 'Nuevo Socio'),
        status: 'waiting',
        createdByUid: sanitizeId(params.createdByUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      'iniciar sesión de foto móvil QR'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'iniciar sesión de foto móvil QR'));
  }
}

export function subscribePhotoCaptureSession(
  sessionId: string,
  onUpdate: (session: PhotoCaptureSessionDoc | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanSessionId = sanitizeId(sessionId);
  return onSnapshot(
    doc(db, 'photoCaptureSessions', cleanSessionId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        sessionId: String(d.sessionId ?? snap.id),
        memberName: String(d.memberName ?? 'Nuevo Socio'),
        photoDataUrl: typeof d.photoDataUrl === 'string' ? d.photoDataUrl : undefined,
        status: d.status === 'uploaded' ? 'uploaded' : 'waiting',
        createdByUid: String(d.createdByUid ?? ''),
        uploadedByUid: typeof d.uploadedByUid === 'string' ? d.uploadedByUid : undefined,
      });
    },
    (err) => {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export async function uploadPhotoToCaptureSession(params: {
  sessionId: string;
  photoDataUrl: string;
  uploadedByUid: string;
}): Promise<void> {
  const cleanSessionId = sanitizeId(params.sessionId);
  const cleanPhoto = params.photoDataUrl.trim();
  if (!cleanPhoto || cleanPhoto.length > 120000) {
    throw new Error('La foto es demasiado grande. Inténtalo de nuevo.');
  }
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'photoCaptureSessions', cleanSessionId), {
        photoDataUrl: cleanPhoto,
        status: 'uploaded',
        uploadedByUid: sanitizeId(params.uploadedByUid),
        updatedAt: serverTimestamp(),
      }),
      'enviar foto a Recepción'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'enviar foto a Recepción'));
  }
}

export async function deletePhotoCaptureSession(sessionId: string): Promise<void> {
  const cleanSessionId = sanitizeId(sessionId);
  try {
    await deleteDoc(doc(db, 'photoCaptureSessions', cleanSessionId));
  } catch {
    // Best-effort cleanup
  }
}

// ---------------------------------------------------------------------------
// 15. Official Member Invoices (/memberInvoices/{invoiceId})
// ---------------------------------------------------------------------------

function mapMemberInvoiceDoc(id: string, d: DocumentData): MemberInvoice {
  return {
    id,
    invoiceNumber: String(d.invoiceNumber ?? id),
    dateIso: String(d.dateIso ?? ''),
    timeLabel: String(d.timeLabel ?? '00:00'),
    issuerName: String(d.issuerName ?? 'Fitnessdreambenidorm S.L.'),
    issuerCif: typeof d.issuerCif === 'string' ? d.issuerCif : '',
    issuerAddress: String(
      d.issuerAddress ??
        'Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante'
    ),
    issuerEmail: String(d.issuerEmail ?? 'fitnessdream472@gmail.com'),
    memberId: typeof d.memberId === 'string' && d.memberId ? d.memberId : undefined,
    memberCode: typeof d.memberCode === 'string' && d.memberCode ? d.memberCode : undefined,
    memberName: String(d.memberName ?? 'Socio'),
    memberEmail: typeof d.memberEmail === 'string' && d.memberEmail ? d.memberEmail : undefined,
    memberNif: typeof d.memberNif === 'string' && d.memberNif ? d.memberNif : undefined,
    memberAddress:
      typeof d.memberAddress === 'string' && d.memberAddress ? d.memberAddress : undefined,
    concept: String(d.concept ?? 'Servicio Gimnasio'),
    paymentMethod: d.paymentMethod === 'efectivo' ? 'efectivo' : 'tarjeta',
    taxRatePct: Number(d.taxRatePct ?? 21),
    subtotalBaseEur: roundEur(Number(d.subtotalBaseEur ?? 0)),
    taxAmountEur: roundEur(Number(d.taxAmountEur ?? 0)),
    totalEur: roundEur(Number(d.totalEur ?? 0)),
    linkedTransactionId:
      typeof d.linkedTransactionId === 'string' && d.linkedTransactionId
        ? d.linkedTransactionId
        : undefined,
    linkedReceiptNumber:
      typeof d.linkedReceiptNumber === 'string' && d.linkedReceiptNumber
        ? d.linkedReceiptNumber
        : undefined,
    sentToEmail: typeof d.sentToEmail === 'string' && d.sentToEmail ? d.sentToEmail : undefined,
    sentToEmailAtIso:
      typeof d.sentToEmailAtIso === 'string' && d.sentToEmailAtIso
        ? d.sentToEmailAtIso
        : undefined,
    notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
    createdByName: String(d.createdByName ?? 'Dirección FitnessDreams'),
    createdAtMs: Number(d.createdAtMs ?? Date.now()),
  };
}

export function subscribeLiveMemberInvoices(
  isAdminUser: boolean,
  uid: string,
  onData: (invoices: MemberInvoice[]) => void,
  extraMatchers?: {
    receptionSourceId?: string | null;
    memberCode?: string | null;
  }
): Unsubscribe {
  const col = collection(db, 'memberInvoices');
  if (isAdminUser) {
    const q = query(col, limit(300));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((snap) => mapMemberInvoiceDoc(snap.id, snap.data()))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        console.warn('[FitnessDreams] Error suscripción memberInvoices (admin):', error);
      }
    );
  }

  const cleanUid = sanitizeId(uid);
  const cleanReceptionSourceId = extraMatchers?.receptionSourceId?.trim()
    ? sanitizeId(extraMatchers.receptionSourceId.trim())
    : '';
  const cleanMemberCode = extraMatchers?.memberCode?.trim()
    ? sanitizeMemberCode(extraMatchers.memberCode.trim())
    : '';

  let byUid: MemberInvoice[] = [];
  let byReceptionSource: MemberInvoice[] = [];
  let byMemberCode: MemberInvoice[] = [];

  const emitMerged = () => {
    const byId = new Map<string, MemberInvoice>();
    for (const inv of byUid) byId.set(inv.id, inv);
    for (const inv of byReceptionSource) byId.set(inv.id, inv);
    for (const inv of byMemberCode) byId.set(inv.id, inv);
    const merged = Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    onData(merged);
  };

  const unsubUid = onSnapshot(
    query(col, where('memberId', '==', cleanUid), limit(100)),
    (snapshot) => {
      byUid = snapshot.docs.map((snap) => mapMemberInvoiceDoc(snap.id, snap.data()));
      emitMerged();
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción memberInvoices (uid):', error);
    }
  );

  let unsubSource: Unsubscribe | null = null;
  if (cleanReceptionSourceId && cleanReceptionSourceId !== cleanUid) {
    unsubSource = onSnapshot(
      query(col, where('memberId', '==', cleanReceptionSourceId), limit(100)),
      (snapshot) => {
        byReceptionSource = snapshot.docs.map((snap) => mapMemberInvoiceDoc(snap.id, snap.data()));
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción facturas previas de recepción:', error);
      }
    );
  }

  let unsubCode: Unsubscribe | null = null;
  if (cleanMemberCode && cleanMemberCode.length >= 3) {
    unsubCode = onSnapshot(
      query(col, where('memberCode', '==', cleanMemberCode), limit(100)),
      (snapshot) => {
        byMemberCode = snapshot.docs.map((snap) => mapMemberInvoiceDoc(snap.id, snap.data()));
        emitMerged();
      },
      (error) => {
        console.warn('[FitnessDreams] Aviso suscripción facturas por código de socio:', error);
      }
    );
  }

  return () => {
    unsubUid();
    if (unsubSource) unsubSource();
    if (unsubCode) unsubCode();
  };
}

export async function fetchLiveMemberInvoicesFromServer(
  isAdminUser: boolean,
  uid: string
): Promise<MemberInvoice[]> {
  const col = collection(db, 'memberInvoices');
  const q = isAdminUser
    ? query(col, limit(300))
    : query(col, where('memberId', '==', sanitizeId(uid)), limit(100));
  const snapshot = await getDocsFromServer(q);
  return snapshot.docs
    .map((snap) => mapMemberInvoiceDoc(snap.id, snap.data()))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function saveLiveMemberInvoice(params: {
  invoice: MemberInvoice;
  createdByUid: string;
}): Promise<void> {
  const { invoice } = params;
  const invoiceId = sanitizeId(invoice.id);
  const resolvedMemberId = invoice.memberId?.trim()
    ? await resolveClaimedUidForPilotMember(invoice.memberId, invoice.memberCode)
    : '';
  const normalizedMemberCode = invoice.memberCode?.trim()
    ? sanitizeMemberCode(invoice.memberCode.trim())
    : '';
  const payload: Record<string, unknown> = {
    invoiceId,
    invoiceNumber: clampText(invoice.invoiceNumber, 40, 'FAC-0001'),
    dateIso: clampText(invoice.dateIso, 16, '2026-01-01'),
    timeLabel: clampText(invoice.timeLabel, 16, '09:00'),
    issuerName: clampText(invoice.issuerName, 120, 'Fitnessdreambenidorm S.L.'),
    issuerCif: clampText(invoice.issuerCif ?? '', 32),
    issuerAddress: clampText(
      invoice.issuerAddress,
      200,
      'Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante'
    ),
    issuerEmail: clampText(invoice.issuerEmail, 160, 'fitnessdream472@gmail.com'),
    memberName: clampText(invoice.memberName, 120, 'Socio'),
    concept: clampText(invoice.concept, 200, 'Cuota Gimnasio'),
    paymentMethod: invoice.paymentMethod === 'efectivo' ? 'efectivo' : 'tarjeta',
    taxRatePct: Math.max(0, Math.min(50, roundEur(invoice.taxRatePct))),
    subtotalBaseEur: Math.max(0, Math.min(50000, roundEur(invoice.subtotalBaseEur))),
    taxAmountEur: Math.max(0, Math.min(50000, roundEur(invoice.taxAmountEur))),
    totalEur: Math.max(0, Math.min(50000, roundEur(invoice.totalEur))),
    createdByUid: sanitizeId(params.createdByUid),
    createdByName: clampText(invoice.createdByName, 80, 'Dirección FitnessDreams'),
    createdAtMs: Math.max(0, Math.round(invoice.createdAtMs || Date.now())),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (resolvedMemberId) payload.memberId = sanitizeId(resolvedMemberId);
  if (normalizedMemberCode) payload.memberCode = clampText(normalizedMemberCode, 32);
  if (invoice.memberEmail?.trim()) payload.memberEmail = clampText(invoice.memberEmail, 160);
  if (invoice.memberNif?.trim()) payload.memberNif = clampText(invoice.memberNif, 32);
  if (invoice.memberAddress?.trim()) payload.memberAddress = clampText(invoice.memberAddress, 200);
  if (invoice.linkedTransactionId?.trim()) {
    payload.linkedTransactionId = sanitizeId(invoice.linkedTransactionId);
  }
  if (invoice.linkedReceiptNumber?.trim()) {
    payload.linkedReceiptNumber = clampText(invoice.linkedReceiptNumber, 40);
  }
  if (invoice.sentToEmail?.trim()) payload.sentToEmail = clampText(invoice.sentToEmail, 160);
  if (invoice.sentToEmailAtIso?.trim()) {
    payload.sentToEmailAtIso = clampText(invoice.sentToEmailAtIso, 40);
  }
  if (invoice.notes?.trim()) payload.notes = clampText(invoice.notes, 300);

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'memberInvoices', invoiceId), payload),
      'guardar la factura en la nube'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `memberInvoices/${invoiceId}`);
  }
}

export async function markLiveMemberInvoiceEmailSent(params: {
  invoiceId: string;
  recipientEmail: string;
  sentAtIso: string;
}): Promise<void> {
  const cleanId = sanitizeId(params.invoiceId);
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'memberInvoices', cleanId), {
        sentToEmail: clampText(params.recipientEmail, 160),
        sentToEmailAtIso: clampText(params.sentAtIso, 40),
        updatedAt: serverTimestamp(),
      }),
      'registrar el envío por email de la factura'
    );
  } catch (error) {
    console.warn('[FitnessDreams] Aviso actualizando envío email de factura:', error);
  }
}

// ---------------------------------------------------------------------------
// 16. Reception Gmail Pre-Registration Links (/memberEmailLinks/{emailKey})
// ---------------------------------------------------------------------------

function mapMemberEmailLinkDoc(emailKey: string, d: DocumentData): MemberEmailLink {
  return {
    emailKey,
    email: String(d.email ?? ''),
    memberId: String(d.memberId ?? ''),
    memberCode: String(d.memberCode ?? 'FD-0001'),
    memberNumber: typeof d.memberNumber === 'number' ? d.memberNumber : undefined,
    name: String(d.name ?? 'Socio'),
    alias: typeof d.alias === 'string' && d.alias.trim() ? d.alias.trim() : undefined,
    phone: String(d.phone ?? ''),
    avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl.trim() ? d.avatarUrl.trim() : undefined,
    tier: normalizeMembershipTier(d.tier),
    goal: String(d.goal ?? 'Alta en recepción'),
    feeStatus: normalizeFeeStatus(d.feeStatus),
    monthlyFee: Number(d.monthlyFee ?? 0),
    billingDay: typeof d.billingDay === 'number' ? d.billingDay : 5,
    paidUntilDateIso: isValidIsoDate(d.paidUntilDateIso) ? d.paidUntilDateIso.trim() : undefined,
    lockerNumber:
      typeof d.lockerNumber === 'number' && d.lockerNumber >= 1 && d.lockerNumber <= TOTAL_GYM_LOCKERS
        ? Math.floor(d.lockerNumber)
        : undefined,
    loyaltyPoints: typeof d.loyaltyPoints === 'number' ? d.loyaltyPoints : 0,
    activityPacks: parseActivityPacksList(d.activityPacks),
    assignedCoach: String(d.assignedCoach ?? 'Javi Busta'),
    claimedByUid: typeof d.claimedByUid === 'string' && d.claimedByUid.trim() ? d.claimedByUid.trim() : undefined,
    privacyConsents: parsePrivacyConsents(d.privacyConsents),
    qrBlocked: d.qrBlocked === true ? true : false,
    qrBlockedReason:
      typeof d.qrBlockedReason === 'string' && d.qrBlockedReason.trim()
        ? d.qrBlockedReason.trim()
        : undefined,
    qrBlockedAtIso:
      typeof d.qrBlockedAtIso === 'string' && d.qrBlockedAtIso.trim()
        ? d.qrBlockedAtIso.trim()
        : undefined,
    qrBlockedBy:
      typeof d.qrBlockedBy === 'string' && d.qrBlockedBy.trim()
        ? d.qrBlockedBy.trim()
        : undefined,
  };
}

export async function upsertMemberEmailLink(input: {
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
  loyaltyPoints?: number;
  activityPacks?: ActivityPack[];
  assignedCoach: string;
  claimedByUid?: string;
  privacyConsents?: MemberPrivacyConsents;
}): Promise<MemberEmailLink | null> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!isValidStaffEmail(cleanEmail)) return null;
  const emailKey = sanitizeId(normalizeMemberEmailKey(cleanEmail));
  if (emailKey.length < 3) return null;

  const ref = doc(db, 'memberEmailLinks', emailKey);
  const existingSnap = await getDoc(ref).catch(() => null);
  const cleanPacks = (input.activityPacks ?? []).slice(0, 6).map((p) => ({
    discipline: p.discipline,
    packName: clampText(p.packName, 80, 'Bono Toro'),
    totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
    usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
    avatarUrl: clampText(p.avatarUrl, 160, TORO_MANCUERNAS_AVATAR_URL),
  }));

  const commonFields: Record<string, unknown> = {
    memberId: sanitizeId(input.memberId),
    memberCode: sanitizeMemberCode(input.memberCode),
    name: clampText(input.name, 100, 'Socio'),
    phone: clampText(input.phone || '', 32),
    tier: normalizeMembershipTier(input.tier),
    goal: clampText(input.goal || 'Alta en recepción', 120, 'Alta en recepción'),
    feeStatus: normalizeFeeStatus(input.feeStatus),
    monthlyFee: Math.max(0, Math.min(2000, roundEur(input.monthlyFee))),
    billingDay: Math.min(28, Math.max(1, Math.round(input.billingDay ?? 5))),
    loyaltyPoints: Math.max(0, Math.min(1000000, Math.round(input.loyaltyPoints ?? 0))),
    assignedCoach: clampText(input.assignedCoach || 'Javi Busta', 60, 'Javi Busta'),
    updatedAt: serverTimestamp(),
  };
  if (typeof input.memberNumber === 'number' && input.memberNumber >= 1) {
    commonFields.memberNumber = Math.min(999999, Math.floor(input.memberNumber));
  }
  if (input.alias?.trim()) commonFields.alias = clampText(input.alias, 40);
  if (input.avatarUrl?.trim() && isSafeImageUrl(input.avatarUrl.trim())) {
    commonFields.avatarUrl = input.avatarUrl.trim();
  }
  if (cleanPacks.length > 0) commonFields.activityPacks = cleanPacks;
  if (input.claimedByUid?.trim()) commonFields.claimedByUid = sanitizeId(input.claimedByUid);
  const cleanLinkConsents = parsePrivacyConsents(input.privacyConsents);
  if (cleanLinkConsents) commonFields.privacyConsents = cleanLinkConsents;

  if (existingSnap && existingSnap.exists()) {
    await withCloudWriteTimeout(updateDoc(ref, commonFields), 'actualizar vínculo Gmail del socio', 6000);
  } else {
    await withCloudWriteTimeout(
      setDoc(ref, {
        emailKey,
        email: cleanEmail,
        ...commonFields,
        createdAt: serverTimestamp(),
      }),
      'crear vínculo Gmail del socio',
      6000
    );
  }

  return {
    emailKey,
    email: cleanEmail,
    memberId: String(commonFields.memberId),
    memberCode: String(commonFields.memberCode),
    memberNumber: typeof commonFields.memberNumber === 'number' ? commonFields.memberNumber : undefined,
    name: String(commonFields.name),
    alias: typeof commonFields.alias === 'string' ? commonFields.alias : undefined,
    phone: String(commonFields.phone),
    avatarUrl: typeof commonFields.avatarUrl === 'string' ? commonFields.avatarUrl : undefined,
    tier: normalizeMembershipTier(commonFields.tier),
    goal: String(commonFields.goal),
    feeStatus: normalizeFeeStatus(commonFields.feeStatus),
    monthlyFee: Number(commonFields.monthlyFee ?? 0),
    billingDay: Number(commonFields.billingDay ?? 5),
    loyaltyPoints: Number(commonFields.loyaltyPoints ?? 0),
    activityPacks: cleanPacks,
    assignedCoach: String(commonFields.assignedCoach),
    claimedByUid: typeof commonFields.claimedByUid === 'string' ? commonFields.claimedByUid : undefined,
  };
}

async function syncExistingMemberEmailLinkFromMemberId(
  memberId: string,
  patch: Record<string, unknown>
): Promise<void> {
  try {
    const cleanMemberId = sanitizeId(memberId);
    const memberSnap = await getDoc(doc(db, 'members', cleanMemberId));
    if (!memberSnap.exists()) return;
    const lk = memberSnap.data().linkedEmailKey;
    if (typeof lk !== 'string' || !lk.trim()) return;
    const linkRef = doc(db, 'memberEmailLinks', sanitizeId(lk));
    const linkSnap = await getDoc(linkRef);
    if (!linkSnap.exists()) return;
    await updateDoc(linkRef, {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    // If the member already claimed this link with their Google UID while Dirección updated the pilot_* doc,
    // propagate the exact payment / QR activation straight to members/{claimedByUid} as well!
    const claimedByUid = linkSnap.data().claimedByUid;
    if (
      typeof claimedByUid === 'string' &&
      claimedByUid.trim() &&
      sanitizeId(claimedByUid) !== cleanMemberId
    ) {
      const cleanClaimedUid = sanitizeId(claimedByUid);
      const claimedMemberRef = doc(db, 'members', cleanClaimedUid);
      const claimedSnap = await getDoc(claimedMemberRef).catch(() => null);
      if (claimedSnap && claimedSnap.exists()) {
        await updateDoc(claimedMemberRef, {
          ...patch,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  } catch {
    // Non-blocking sync
  }
}

export async function lookupReceptionMemberByGoogleEmail(
  email: string | null | undefined
): Promise<MemberEmailLink | null> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!isValidStaffEmail(cleanEmail)) return null;
  const emailKey = sanitizeId(normalizeMemberEmailKey(cleanEmail));
  if (emailKey.length < 3) return null;
  try {
    const snap = await getDoc(doc(db, 'memberEmailLinks', emailKey));
    if (!snap.exists()) return null;
    return mapMemberEmailLinkDoc(snap.id, snap.data());
  } catch {
    return null;
  }
}

/**
 * Real-time listener on the signed-in member's own /memberEmailLinks/{emailKey} document.
 * Allows the member's phone to immediately detect when Dirección creates, updates, charges,
 * or re-creates their membership using their Gmail — even if /members/{uid} already existed!
 */
export function subscribeOwnMemberEmailLink(
  email: string | null | undefined,
  onLink: (link: MemberEmailLink | null) => void
): Unsubscribe {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!isValidStaffEmail(cleanEmail)) {
    onLink(null);
    return () => {};
  }
  const emailKey = sanitizeId(normalizeMemberEmailKey(cleanEmail));
  if (emailKey.length < 3) {
    onLink(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'memberEmailLinks', emailKey),
    (snap) => {
      if (!snap.exists()) {
        onLink(null);
        return;
      }
      onLink(mapMemberEmailLinkDoc(snap.id, snap.data()));
    },
    (error) => {
      console.warn('[FitnessDreams] Aviso escuchando vínculo Gmail propio:', error);
    }
  );
}

/**
 * Synchronizes an ALREADY EXISTING /members/{uid} document with its admin-authored
 * /memberEmailLinks/{emailKey} document (authorized by Firestore Tier 2C rules),
 * and marks claimedByUid = uid so Dirección's PC & TPV automatically converge on this real UID.
 */
async function syncExistingMemberDocFromReceptionLinkInternal(
  user: User,
  link: MemberEmailLink,
  existingDataOverride?: Record<string, unknown> | null
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const memberRef = doc(db, 'members', uid);
  const privateRef = doc(db, 'members', uid, 'private', 'contact');
  const linkRef = doc(db, 'memberEmailLinks', sanitizeId(link.emailKey));

  const [freshLinkSnap, existingSnap] = await Promise.all([
    getDocFromServer(linkRef)
      .catch(() => getDoc(linkRef))
      .catch(() => null),
    existingDataOverride
      ? Promise.resolve(null)
      : getDocFromServer(memberRef)
          .catch(() => getDoc(memberRef))
          .catch(() => null),
  ]);

  const rawLinkData = freshLinkSnap && freshLinkSnap.exists() ? freshLinkSnap.data() : null;
  const effectiveLink: MemberEmailLink =
    freshLinkSnap && freshLinkSnap.exists()
      ? mapMemberEmailLinkDoc(freshLinkSnap.id, freshLinkSnap.data())
      : link;

  const existingData = existingDataOverride ?? (existingSnap && existingSnap.exists() ? existingSnap.data() : null);

  if (!existingData) {
    return claimReceptionMemberWithGoogleInternal(user, effectiveLink);
  }

  // Exact verbatim values from /memberEmailLinks/{emailKey} so Tier 2C equality rules ALWAYS succeed
  const exactMemberCode =
    rawLinkData && typeof rawLinkData.memberCode === 'string' && rawLinkData.memberCode.trim()
      ? rawLinkData.memberCode
      : sanitizeMemberCode(effectiveLink.memberCode);
  const exactFeeStatus: FeeStatus =
    rawLinkData && (rawLinkData.feeStatus === 'al-dia' || rawLinkData.feeStatus === 'pendiente')
      ? rawLinkData.feeStatus
      : normalizeFeeStatus(effectiveLink.feeStatus);
  const exactTier =
    rawLinkData && typeof rawLinkData.tier === 'string'
      ? rawLinkData.tier
      : normalizeMembershipTier(effectiveLink.tier);
  const exactMonthlyFee =
    rawLinkData && typeof rawLinkData.monthlyFee === 'number'
      ? rawLinkData.monthlyFee
      : Math.max(0, Math.min(2000, roundEur(effectiveLink.monthlyFee)));
  const exactName =
    rawLinkData && typeof rawLinkData.name === 'string' && rawLinkData.name.trim()
      ? rawLinkData.name
      : clampText(effectiveLink.name, 100, 'Socio');
  const exactAssignedCoach =
    rawLinkData && typeof rawLinkData.assignedCoach === 'string' && rawLinkData.assignedCoach.trim()
      ? rawLinkData.assignedCoach
      : clampText(effectiveLink.assignedCoach || 'Javi Busta', 60, 'Javi Busta');

  const rawLinkMemberId =
    rawLinkData && typeof rawLinkData.memberId === 'string' && rawLinkData.memberId.trim()
      ? rawLinkData.memberId.trim()
      : effectiveLink.memberId;

  const syncPatch: Record<string, unknown> = {
    name: exactName,
    memberCode: exactMemberCode,
    tier: exactTier,
    feeStatus: exactFeeStatus,
    monthlyFee: exactMonthlyFee,
    assignedCoach: exactAssignedCoach,
    isRealMember: true,
    registeredByReception: true,
    linkedEmailKey: sanitizeId(effectiveLink.emailKey),
    updatedAt: serverTimestamp(),
  };

  if (rawLinkData && typeof rawLinkData.alias === 'string' && rawLinkData.alias.trim()) {
    syncPatch.alias = clampText(rawLinkData.alias, 40);
  }
  if (rawLinkData && typeof rawLinkData.goal === 'string' && rawLinkData.goal.trim()) {
    syncPatch.goal = clampText(rawLinkData.goal, 120);
  } else if (typeof existingData.goal !== 'string' || !existingData.goal.trim()) {
    syncPatch.goal = 'Alta en recepción';
  }
  if (rawLinkData && typeof rawLinkData.memberNumber === 'number' && rawLinkData.memberNumber >= 1) {
    syncPatch.memberNumber = rawLinkData.memberNumber;
  }
  if (rawLinkData && typeof rawLinkData.billingDay === 'number' && rawLinkData.billingDay >= 1 && rawLinkData.billingDay <= 28) {
    syncPatch.billingDay = rawLinkData.billingDay;
  }
  if (rawLinkData && isValidIsoDate(rawLinkData.paidUntilDateIso)) {
    syncPatch.paidUntilDateIso = rawLinkData.paidUntilDateIso.trim();
  }
  if (
    rawLinkData &&
    typeof rawLinkData.lockerNumber === 'number' &&
    rawLinkData.lockerNumber >= 0 &&
    rawLinkData.lockerNumber <= TOTAL_GYM_LOCKERS
  ) {
    syncPatch.lockerNumber = rawLinkData.lockerNumber;
  }
  if (rawLinkMemberId && rawLinkMemberId.startsWith('pilot_')) {
    syncPatch.receptionSourceId = sanitizeId(rawLinkMemberId);
  }
  if (rawLinkData && rawLinkData.qrBlocked === true) {
    syncPatch.qrBlocked = true;
    if (typeof rawLinkData.qrBlockedReason === 'string' && rawLinkData.qrBlockedReason.trim()) {
      syncPatch.qrBlockedReason = clampText(rawLinkData.qrBlockedReason, 240);
    }
    if (typeof rawLinkData.qrBlockedAtIso === 'string' && rawLinkData.qrBlockedAtIso.trim()) {
      syncPatch.qrBlockedAtIso = clampText(rawLinkData.qrBlockedAtIso, 40);
    }
    if (typeof rawLinkData.qrBlockedBy === 'string' && rawLinkData.qrBlockedBy.trim()) {
      syncPatch.qrBlockedBy = clampText(rawLinkData.qrBlockedBy, 120);
    }
  } else if (existingData.qrBlocked === true) {
    syncPatch.qrBlocked = true;
  }

  await withCloudWriteTimeout(
    updateDoc(memberRef, syncPatch),
    'sincronizar tu ficha con Recepción'
  );

  // Claim the email link with our real Google UID so Dirección & TPV always target members/{uid}
  if (effectiveLink.claimedByUid !== uid || effectiveLink.memberId !== uid) {
    await updateDoc(linkRef, {
      claimedByUid: uid,
      memberId: uid,
      updatedAt: serverTimestamp(),
    }).catch((err) => {
      console.warn('[FitnessDreams] Aviso reclamando vínculo Gmail tras sincronizar:', err);
    });
  }

  // Keep private/contact populated
  await setDoc(
    privateRef,
    {
      uid,
      email: effectiveLink.email || user.email || '',
      phone: clampText(effectiveLink.phone || '', 32),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});

  return hydrateLiveMemberFromSnapshot(
    uid,
    {
      ...existingData,
      ...syncPatch,
    },
    effectiveLink.email || user.email || '',
    effectiveLink.phone || ''
  );
}

export async function syncExistingMemberDocFromReceptionLink(
  user: User,
  link: MemberEmailLink
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const existingInFlight = inFlightMemberSyncByUid.get(uid);
  const runSync = async (): Promise<LiveGymMember> => {
    if (existingInFlight) {
      await existingInFlight.catch(() => {});
    }
    return syncExistingMemberDocFromReceptionLinkInternal(user, link);
  };
  const promise = runSync();
  inFlightMemberSyncByUid.set(uid, promise);
  try {
    return await promise;
  } finally {
    if (inFlightMemberSyncByUid.get(uid) === promise) {
      inFlightMemberSyncByUid.delete(uid);
    }
  }
}

export async function claimReceptionMemberWithGoogle(
  user: User,
  link: MemberEmailLink,
  chosenAvatarUrl?: string,
  chosenPrivacyConsents?: MemberPrivacyConsents
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const existingInFlight = inFlightMemberSyncByUid.get(uid);
  const runClaim = async (): Promise<LiveGymMember> => {
    if (existingInFlight) {
      await existingInFlight.catch(() => {});
    }
    return claimReceptionMemberWithGoogleInternal(user, link, chosenAvatarUrl, chosenPrivacyConsents);
  };
  const promise = runClaim();
  inFlightMemberSyncByUid.set(uid, promise);
  try {
    return await promise;
  } finally {
    if (inFlightMemberSyncByUid.get(uid) === promise) {
      inFlightMemberSyncByUid.delete(uid);
    }
  }
}

async function claimReceptionMemberWithGoogleInternal(
  user: User,
  link: MemberEmailLink,
  chosenAvatarUrl?: string,
  chosenPrivacyConsents?: MemberPrivacyConsents
): Promise<LiveGymMember> {
  const uid = sanitizeId(user.uid);
  const memberRef = doc(db, 'members', uid);
  const privateRef = doc(db, 'members', uid, 'private', 'contact');
  const linkRef = doc(db, 'memberEmailLinks', sanitizeId(link.emailKey));

  // Always re-fetch the live link document FROM SERVER FIRST so any TPV payment charged seconds ago
  // matches Firestore server security rules verbatim (eliminates cache-vs-server permission-denied!).
  const freshLinkSnap = await getDocFromServer(linkRef)
    .catch(() => getDoc(linkRef))
    .catch(() => null);
  const rawLinkData = freshLinkSnap && freshLinkSnap.exists() ? freshLinkSnap.data() : null;
  const effectiveLink: MemberEmailLink =
    freshLinkSnap && freshLinkSnap.exists()
      ? mapMemberEmailLinkDoc(freshLinkSnap.id, freshLinkSnap.data())
      : link;

  const cleanAvatar =
    chosenAvatarUrl && isSafeImageUrl(chosenAvatarUrl.trim())
      ? chosenAvatarUrl.trim()
      : effectiveLink.avatarUrl && isSafeImageUrl(effectiveLink.avatarUrl)
        ? effectiveLink.avatarUrl
        : user.photoURL && isSafeImageUrl(user.photoURL)
          ? user.photoURL
          : '';
  const resolvedConsents =
    parsePrivacyConsents(chosenPrivacyConsents) ?? parsePrivacyConsents(effectiveLink.privacyConsents);

  const existingSnap = await getDocFromServer(memberRef)
    .catch(() => getDoc(memberRef))
    .catch(() => null);
  // Preserve exact stored values from /memberEmailLinks/{emailKey} so Firestore exact-equality rules always match!
  const exactLinkMemberCode =
    rawLinkData && typeof rawLinkData.memberCode === 'string' && rawLinkData.memberCode.trim()
      ? rawLinkData.memberCode
      : sanitizeMemberCode(effectiveLink.memberCode);
  let resolvedFeeStatus: FeeStatus =
    rawLinkData && (rawLinkData.feeStatus === 'al-dia' || rawLinkData.feeStatus === 'pendiente')
      ? rawLinkData.feeStatus
      : normalizeFeeStatus(effectiveLink.feeStatus);
  let resolvedPaidUntil: string | undefined = isValidIsoDate(effectiveLink.paidUntilDateIso)
    ? effectiveLink.paidUntilDateIso.trim()
    : undefined;
  let resolvedTier: MembershipTier =
    rawLinkData && typeof rawLinkData.tier === 'string'
      ? normalizeMembershipTier(rawLinkData.tier)
      : normalizeMembershipTier(effectiveLink.tier);
  let resolvedMonthlyFee =
    rawLinkData && typeof rawLinkData.monthlyFee === 'number'
      ? rawLinkData.monthlyFee
      : Math.max(0, Math.min(2000, roundEur(effectiveLink.monthlyFee)));
  let resolvedBillingDay = Math.min(28, Math.max(1, Math.round(effectiveLink.billingDay ?? 5)));
  let resolvedActivityPacks = effectiveLink.activityPacks;
  let resolvedLockerNumber = effectiveLink.lockerNumber;

  const buildClaimCreatePayload = (
    srcLink: MemberEmailLink,
    srcRaw: Record<string, unknown> | null,
    minimal = false
  ): Record<string, unknown> => {
    const exactCode =
      srcRaw && typeof srcRaw.memberCode === 'string' && srcRaw.memberCode.trim()
        ? srcRaw.memberCode
        : sanitizeMemberCode(srcLink.memberCode);
    const exactFee: FeeStatus =
      srcRaw && (srcRaw.feeStatus === 'al-dia' || srcRaw.feeStatus === 'pendiente')
        ? srcRaw.feeStatus
        : normalizeFeeStatus(srcLink.feeStatus);
    const exactTierVal =
      srcRaw && typeof srcRaw.tier === 'string'
        ? srcRaw.tier
        : normalizeMembershipTier(srcLink.tier);
    const exactMonthly =
      srcRaw && typeof srcRaw.monthlyFee === 'number'
        ? srcRaw.monthlyFee
        : Math.max(0, Math.min(2000, roundEur(srcLink.monthlyFee)));
    const exactPaidUntil = isValidIsoDate(srcLink.paidUntilDateIso)
      ? srcLink.paidUntilDateIso.trim()
      : undefined;
    const payload: Record<string, unknown> = {
      uid,
      memberCode: exactCode,
      name: clampText(srcLink.name, 100, 'Socio'),
      tier: exactTierVal,
      goal: clampText(srcLink.goal || 'Alta en recepción', 120, 'Alta en recepción'),
      feeStatus: exactFee,
      monthlyFee: exactMonthly,
      billingDay: Math.min(28, Math.max(1, Math.round(srcLink.billingDay ?? 5))),
      loyaltyPoints: Math.max(0, Math.min(1000000, Math.round(srcLink.loyaltyPoints ?? 0))),
      streakDays: 1,
      totalCheckIns: 0,
      lastCheckInLabel: 'App vinculada por Gmail',
      daysSinceLastVisit: 0,
      outreachStatus: 'pendiente',
      assignedCoach: clampText(srcLink.assignedCoach || 'Javi Busta', 60, 'Javi Busta'),
      isRealMember: true,
      registeredByReception: true,
      receptionSourceId: sanitizeId(srcLink.memberId),
      linkedEmailKey: sanitizeId(srcLink.emailKey),
      ...(srcLink.qrBlocked
        ? {
            qrBlocked: true,
            ...(srcLink.qrBlockedReason
              ? { qrBlockedReason: clampText(srcLink.qrBlockedReason, 240) }
              : {}),
            ...(srcLink.qrBlockedAtIso
              ? { qrBlockedAtIso: clampText(srcLink.qrBlockedAtIso, 40) }
              : {}),
            ...(srcLink.qrBlockedBy
              ? { qrBlockedBy: clampText(srcLink.qrBlockedBy, 120) }
              : {}),
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof srcLink.memberNumber === 'number' && srcLink.memberNumber >= 1) {
      payload.memberNumber = Math.min(999999, Math.floor(srcLink.memberNumber));
    }
    if (exactPaidUntil) {
      payload.paidUntilDateIso = exactPaidUntil;
    }
    if (
      typeof srcLink.lockerNumber === 'number' &&
      srcLink.lockerNumber >= 1 &&
      srcLink.lockerNumber <= TOTAL_GYM_LOCKERS
    ) {
      payload.lockerNumber = Math.floor(srcLink.lockerNumber);
    }
    if (!minimal) {
      if (srcLink.alias?.trim()) payload.alias = clampText(srcLink.alias, 40);
      if (cleanAvatar) payload.avatarUrl = cleanAvatar;
      if (resolvedConsents) payload.privacyConsents = resolvedConsents;
      if (Array.isArray(srcLink.activityPacks) && srcLink.activityPacks.length > 0) {
        payload.activityPacks = srcLink.activityPacks.slice(0, 6).map((p) => ({
          discipline: p.discipline,
          packName: clampText(p.packName, 80, 'Bono Toro'),
          totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
          usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
          avatarUrl: clampText(p.avatarUrl, 160, TORO_MANCUERNAS_AVATAR_URL),
        }));
      }
    }
    return payload;
  };

  if (!existingSnap || !existingSnap.exists()) {
    const createPayload = buildClaimCreatePayload(effectiveLink, rawLinkData, false);

    try {
      await withCloudWriteTimeout(
        setDoc(memberRef, createPayload),
        'vincular tu ficha registrada en recepción'
      );
    } catch (claimCreateErr) {
      // Recovery 1: If a concurrent sign-in call already created members/{uid}, sync it via Tier 2C!
      const raceSnap = await getDocFromServer(memberRef).catch(() => null);
      if (raceSnap && raceSnap.exists()) {
        return await syncExistingMemberDocFromReceptionLinkInternal(
          user,
          effectiveLink,
          raceSnap.data()
        ).catch(() =>
          hydrateLiveMemberFromSnapshot(uid, raceSnap.data(), effectiveLink.email, effectiveLink.phone)
        );
      }

      // Recovery 2: Re-fetch /memberEmailLinks/{emailKey} directly from server (in case TPV updated it
      // milliseconds ago or an optional field like avatar/consents failed validation) and retry minimal payload!
      const serverLinkSnap = await getDocFromServer(linkRef).catch(() => null);
      let recovery2Succeeded = false;
      let retryLinkForSync = effectiveLink;
      if (serverLinkSnap && serverLinkSnap.exists()) {
        const retryRaw = serverLinkSnap.data();
        retryLinkForSync = mapMemberEmailLinkDoc(serverLinkSnap.id, retryRaw);
        const minimalPayload = buildClaimCreatePayload(retryLinkForSync, retryRaw, true);
        try {
          await withCloudWriteTimeout(
            setDoc(memberRef, minimalPayload),
            'vincular tu ficha registrada en recepción'
          );
          resolvedFeeStatus = retryLinkForSync.feeStatus;
          resolvedPaidUntil = retryLinkForSync.paidUntilDateIso;
          resolvedTier = retryLinkForSync.tier;
          resolvedMonthlyFee = retryLinkForSync.monthlyFee;
          resolvedBillingDay = retryLinkForSync.billingDay ?? resolvedBillingDay;
          resolvedLockerNumber = retryLinkForSync.lockerNumber;
          recovery2Succeeded = true;
        } catch (retryErr) {
          console.warn(
            `[FitnessDreams] Reintento minimal en members/${uid} rechazado; activando recuperación base:`,
            retryErr
          );
        }
      }

      if (!recovery2Succeeded) {
        // Recovery 3: Never block a real member from syncing — create a clean self-profile with linkedEmailKey
        // even if serverLinkSnap was transiently unavailable, then claim the email link and run Tier 2C sync.
        const selfNormalizedEmail = (user.email || effectiveLink.email || '').trim().toLowerCase();
        const fallbackPayload: Record<string, unknown> = {
          uid,
          memberCode: exactLinkMemberCode || generateMemberCodeFromUid(uid),
          name: clampText(effectiveLink.name || user.displayName || 'Socio', 100, 'Socio'),
          alias: clampText(
            effectiveLink.alias ||
              (effectiveLink.name || user.displayName || 'Socio').split(' ')[0] ||
              'Socio',
            40,
            'Socio'
          ),
          tier: 'Normal',
          goal: 'Alta en recepción',
          feeStatus: 'pendiente',
          monthlyFee: 0,
          billingDay: 5,
          loyaltyPoints: 0,
          streakDays: 1,
          totalCheckIns: 0,
          lastCheckInLabel: 'App vinculada por Gmail',
          daysSinceLastVisit: 0,
          outreachStatus: 'pendiente',
          assignedCoach: 'Javi Busta',
          isRealMember: true,
          ...(isValidStaffEmail(selfNormalizedEmail)
            ? { linkedEmailKey: sanitizeId(normalizeMemberEmailKey(selfNormalizedEmail)) }
            : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await withCloudWriteTimeout(
            setDoc(memberRef, fallbackPayload),
            'registrar tu ficha de socio'
          );
        } catch (fallbackErr) {
          // One last race check: if the doc appeared concurrently while we retried, return it cleanly!
          const lateSnap = await getDocFromServer(memberRef)
            .catch(() => getDoc(memberRef))
            .catch(() => null);
          if (lateSnap && lateSnap.exists()) {
            return await syncExistingMemberDocFromReceptionLinkInternal(
              user,
              retryLinkForSync,
              lateSnap.data()
            ).catch(() =>
              hydrateLiveMemberFromSnapshot(
                uid,
                lateSnap.data(),
                effectiveLink.email,
                effectiveLink.phone
              )
            );
          }
          console.error(
            `[FitnessDreams] Error vinculando ficha de recepción en members/${uid}:`,
            fallbackErr
          );
          throw new Error(
            formatFirestoreErrorMessage(fallbackErr, 'vincular tu ficha registrada en recepción')
          );
        }
        // Immediately claim the link doc so Dirección sees this UID and Tier 2C can sync cleanly
        await updateDoc(linkRef, {
          claimedByUid: uid,
          memberId: uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        await setDoc(
          privateRef,
          {
            uid,
            email: effectiveLink.email || user.email || '',
            phone: clampText(effectiveLink.phone || '', 32),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
        return await syncExistingMemberDocFromReceptionLinkInternal(
          user,
          retryLinkForSync,
          fallbackPayload
        ).catch(() =>
          hydrateLiveMemberFromSnapshot(
            uid,
            fallbackPayload,
            effectiveLink.email,
            effectiveLink.phone
          )
        );
      }
    }

    await withCloudWriteTimeout(
      setDoc(privateRef, {
        uid,
        email: effectiveLink.email,
        phone: clampText(effectiveLink.phone || '', 32),
        updatedAt: serverTimestamp(),
      }),
      'guardar contacto vinculado',
      5000
    ).catch(() => {});
  } else {
    // Existing /members/{uid} doc found — sync it verbatim from the admin-authored /memberEmailLinks doc
    // via Tier 2C so feeStatus, paidUntilDateIso, memberCode, receptionSourceId & linkedEmailKey update immediately!
    const syncedExisting = await syncExistingMemberDocFromReceptionLinkInternal(
      user,
      effectiveLink,
      existingSnap.data()
    ).catch(() => null);

    const existingData = existingSnap.data();
    if (syncedExisting) {
      resolvedFeeStatus = syncedExisting.feeStatus;
      resolvedPaidUntil = syncedExisting.paidUntilDateIso ?? resolvedPaidUntil;
      resolvedTier = syncedExisting.tier;
      resolvedMonthlyFee = syncedExisting.monthlyFee;
      resolvedBillingDay = syncedExisting.billingDay ?? resolvedBillingDay;
      resolvedLockerNumber = syncedExisting.lockerNumber ?? resolvedLockerNumber;
    } else {
      resolvedFeeStatus = normalizeFeeStatus(existingData.feeStatus ?? resolvedFeeStatus);
      resolvedPaidUntil = isValidIsoDate(existingData.paidUntilDateIso)
        ? existingData.paidUntilDateIso.trim()
        : resolvedPaidUntil;
      resolvedTier = normalizeMembershipTier(existingData.tier ?? resolvedTier);
      resolvedMonthlyFee =
        typeof existingData.monthlyFee === 'number' ? existingData.monthlyFee : resolvedMonthlyFee;
      resolvedBillingDay =
        typeof existingData.billingDay === 'number' ? existingData.billingDay : resolvedBillingDay;
      if (typeof existingData.lockerNumber === 'number' && existingData.lockerNumber >= 1) {
        resolvedLockerNumber = Math.floor(existingData.lockerNumber);
      }
    }
    const parsedPacks = parseActivityPacksList(existingData.activityPacks) ?? [];
    if (parsedPacks.length > 0) resolvedActivityPacks = parsedPacks;

    const existingAvatar =
      typeof existingData.avatarUrl === 'string' && existingData.avatarUrl.trim()
        ? existingData.avatarUrl.trim()
        : '';
    const isReplacingRealAvatarWithDefault =
      Boolean(existingAvatar) && existingAvatar !== BULL_AVATAR_URL && cleanAvatar === BULL_AVATAR_URL;
    const existingUpdate: Record<string, unknown> = {};
    if (cleanAvatar && cleanAvatar !== existingAvatar && !isReplacingRealAvatarWithDefault) {
      existingUpdate.avatarUrl = cleanAvatar;
    }
    if (resolvedConsents) existingUpdate.privacyConsents = resolvedConsents;
    if (Object.keys(existingUpdate).length > 0) {
      await withCloudWriteTimeout(
        updateDoc(memberRef, {
          ...existingUpdate,
          updatedAt: serverTimestamp(),
        }),
        'guardar tu foto y consentimientos'
      ).catch((err) => {
        console.warn('[FitnessDreams] Aviso actualizando foto/consentimientos en ficha existente:', err);
      });
    }
  }

  // Mark the Gmail invite as claimed by this Google UID (allowed by Firestore rules!)
  const linkUpdate: Record<string, unknown> = {
    claimedByUid: uid,
    memberId: uid,
    updatedAt: serverTimestamp(),
  };
  if (cleanAvatar) linkUpdate.avatarUrl = cleanAvatar;
  if (resolvedConsents) linkUpdate.privacyConsents = resolvedConsents;
  await updateDoc(linkRef, linkUpdate).catch((err) => {
    console.warn('[FitnessDreams] Aviso marcando vínculo Gmail como reclamado:', err);
  });

  return {
    id: uid,
    uid,
    memberCode: effectiveLink.memberCode,
    memberNumber: effectiveLink.memberNumber,
    name: effectiveLink.name,
    alias: effectiveLink.alias,
    avatarUrl: cleanAvatar || undefined,
    tier: resolvedTier,
    goal: effectiveLink.goal,
    feeStatus: resolvedFeeStatus,
    monthlyFee: resolvedMonthlyFee,
    billingDay: resolvedBillingDay,
    paidUntilDateIso: resolvedPaidUntil,
    lockerNumber: resolvedLockerNumber,
    loyaltyPoints: effectiveLink.loyaltyPoints ?? 0,
    activityPacks: resolvedActivityPacks,
    streakDays: 1,
    totalCheckIns: 0,
    lastCheckInLabel: 'App vinculada por Gmail',
    daysSinceLastVisit: 0,
    outreachStatus: 'pendiente',
    assignedCoach: effectiveLink.assignedCoach,
    isRealMember: true,
    registeredByReception: true,
    receptionSourceId: effectiveLink.memberId,
    linkedEmailKey: effectiveLink.emailKey,
    privacyConsents: resolvedConsents,
    qrBlocked: Boolean(effectiveLink.qrBlocked),
    qrBlockedReason: effectiveLink.qrBlockedReason,
    qrBlockedAtIso: effectiveLink.qrBlockedAtIso,
    qrBlockedBy: effectiveLink.qrBlockedBy,
    email: effectiveLink.email,
    phone: effectiveLink.phone,
  };
}

/**
 * Re-links any accounting transactions recorded under a temporary `pilot_*` ID to the member's
 * real claimed Google UID so the member's own iPhone/Android app sees their receipts & green QR.
 */
export async function migratePilotAccountingTransactionsToClaimedUid(
  pilotMemberId: string,
  claimedUid: string,
  options?: {
    pilotMemberCode?: string;
    claimedMemberCode?: string;
  }
): Promise<number> {
  const cleanPilotId = sanitizeId(pilotMemberId);
  const cleanClaimedUid = sanitizeId(claimedUid);
  if (!cleanPilotId || !cleanClaimedUid || cleanPilotId === cleanClaimedUid) return 0;
  const cleanPilotCode = options?.pilotMemberCode?.trim()
    ? sanitizeMemberCode(options.pilotMemberCode.trim())
    : '';
  const cleanClaimedCode = options?.claimedMemberCode?.trim()
    ? sanitizeMemberCode(options.claimedMemberCode.trim())
    : '';
  try {
    const docsToMigrate = new Map<string, QueryDocumentSnapshot<DocumentData>>();
    const txByPilotId = await getDocs(
      query(
        collection(db, 'accountingTransactions'),
        where('memberId', '==', cleanPilotId),
        limit(50)
      )
    );
    txByPilotId.docs.forEach((d) => docsToMigrate.set(d.id, d));

    if (cleanPilotCode && cleanPilotCode.length >= 4) {
      const txByCode = await getDocs(
        query(
          collection(db, 'accountingTransactions'),
          where('memberCode', '==', cleanPilotCode),
          limit(50)
        )
      ).catch(() => null);
      if (txByCode) {
        txByCode.docs.forEach((d) => {
          const existingMid = String(d.data().memberId ?? '');
          if (!existingMid || existingMid === cleanPilotId || existingMid.startsWith('pilot_')) {
            docsToMigrate.set(d.id, d);
          }
        });
      }
    }

    let migrated = 0;
    for (const txDoc of docsToMigrate.values()) {
      const patch: Record<string, unknown> = {
        memberId: cleanClaimedUid,
        updatedAt: serverTimestamp(),
      };
      if (cleanClaimedCode && cleanClaimedCode.length >= 3) {
        patch.memberCode = cleanClaimedCode;
      }
      await updateDoc(txDoc.ref, patch)
        .then(() => {
          migrated += 1;
        })
        .catch(() => {
          // Fallback without memberCode if older rules are still active
          return updateDoc(txDoc.ref, {
            memberId: cleanClaimedUid,
            updatedAt: serverTimestamp(),
          })
            .then(() => {
              migrated += 1;
            })
            .catch(() => {});
        });
    }
    return migrated;
  } catch {
    return 0;
  }
}

/**
 * Re-links any coach routines sent to a temporary `pilot_*` ID to the member's
 * real claimed Google UID so routines from Javi/Joel/Miguel always arrive on the member's phone.
 */
export async function migratePilotCoachRoutinesToClaimedUid(
  pilotMemberId: string,
  claimedUid: string
): Promise<number> {
  const cleanPilotId = sanitizeId(pilotMemberId);
  const cleanClaimedUid = sanitizeId(claimedUid);
  if (!cleanPilotId || !cleanClaimedUid || cleanPilotId === cleanClaimedUid) return 0;
  try {
    const rtSnap = await getDocs(
      query(
        collection(db, 'coachRoutines'),
        where('targetMemberId', '==', cleanPilotId),
        limit(50)
      )
    );
    let migrated = 0;
    for (const rtDoc of rtSnap.docs) {
      await updateDoc(rtDoc.ref, {
        targetMemberId: cleanClaimedUid,
      })
        .then(() => {
          migrated += 1;
        })
        .catch(() => {});
    }
    return migrated;
  } catch {
    return 0;
  }
}

/**
 * Re-links any official invoices recorded under a temporary `pilot_*` ID to the member's
 * real claimed Google UID so invoices always appear in App Socio.
 */
export async function migratePilotMemberInvoicesToClaimedUid(
  pilotMemberId: string,
  claimedUid: string
): Promise<number> {
  const cleanPilotId = sanitizeId(pilotMemberId);
  const cleanClaimedUid = sanitizeId(claimedUid);
  if (!cleanPilotId || !cleanClaimedUid || cleanPilotId === cleanClaimedUid) return 0;
  try {
    const invSnap = await getDocs(
      query(
        collection(db, 'memberInvoices'),
        where('memberId', '==', cleanPilotId),
        limit(50)
      )
    );
    let migrated = 0;
    for (const invDoc of invSnap.docs) {
      await updateDoc(invDoc.ref, {
        memberId: cleanClaimedUid,
        updatedAt: serverTimestamp(),
      })
        .then(() => {
          migrated += 1;
        })
        .catch(() => {});
    }
    return migrated;
  } catch {
    return 0;
  }
}

/**
 * Called automatically when an admin (Dirección) sees a claimed reception member (`receptionSourceId`),
 * preserving any paid status / paidUntilDateIso / lockers / receipts / invoices / routines from the temporary `pilot_*` doc
 * onto `members/{claimedUid}` BEFORE deleting the placeholder doc so zero payments or routines are ever lost.
 */
export async function reconcileClaimedReceptionMember(
  pilotMemberId: string,
  claimedUid: string
): Promise<void> {
  const cleanPilotId = sanitizeId(pilotMemberId);
  const cleanClaimedUid = sanitizeId(claimedUid);
  if (!cleanPilotId || cleanPilotId === cleanClaimedUid) return;
  try {
    const pilotRef = doc(db, 'members', cleanPilotId);
    const claimedRef = doc(db, 'members', cleanClaimedUid);
    const [pilotSnap, claimedSnap] = await Promise.all([
      getDoc(pilotRef).catch(() => null),
      getDoc(claimedRef).catch(() => null),
    ]);

    const pData = pilotSnap && pilotSnap.exists() ? pilotSnap.data() : null;
    const cData = claimedSnap && claimedSnap.exists() ? claimedSnap.data() : null;
    const pilotMemberCode =
      pData && typeof pData.memberCode === 'string' && pData.memberCode.trim()
        ? sanitizeMemberCode(pData.memberCode.trim())
        : undefined;
    const claimedMemberCode =
      cData && typeof cData.memberCode === 'string' && cData.memberCode.trim()
        ? sanitizeMemberCode(cData.memberCode.trim())
        : undefined;
    // Prefer the sequential FD-00XX code from Reception if the claimed UID only had a random hex code
    const shouldAdoptPilotCode = Boolean(
      pData &&
        typeof pData.memberNumber === 'number' &&
        pData.memberNumber >= 1 &&
        pilotMemberCode &&
        (!cData?.memberNumber || normalizeComparableMemberCode(claimedMemberCode) !== normalizeComparableMemberCode(pilotMemberCode))
    );
    const finalMemberCode = shouldAdoptPilotCode ? pilotMemberCode : claimedMemberCode ?? pilotMemberCode;

    // Always migrate any TPV receipts, official invoices AND coach routines recorded under pilot_* to the real Google UID
    await Promise.all([
      migratePilotAccountingTransactionsToClaimedUid(cleanPilotId, cleanClaimedUid, {
        pilotMemberCode,
        claimedMemberCode: finalMemberCode,
      }),
      migratePilotMemberInvoicesToClaimedUid(cleanPilotId, cleanClaimedUid),
      migratePilotCoachRoutinesToClaimedUid(cleanPilotId, cleanClaimedUid),
    ]);

    if (!pilotSnap || !pilotSnap.exists() || !pData) return;

    // Copy any paid membership state / paidUntilDateIso / locker / packs / reception link from pilot_* onto claimedUid
    // in case Dirección charged pilot_* right while (or before) the member registered on their phone.
    if (claimedSnap && claimedSnap.exists() && cData) {
      const mergePatch: Record<string, unknown> = {};

      if (!cData.receptionSourceId) {
        mergePatch.receptionSourceId = cleanPilotId;
      }
      if (shouldAdoptPilotCode && pilotMemberCode && typeof pData.memberNumber === 'number') {
        mergePatch.memberNumber = Math.min(999999, Math.floor(pData.memberNumber));
        mergePatch.memberCode = pilotMemberCode;
      }
      if (!cData.linkedEmailKey && typeof pData.linkedEmailKey === 'string' && pData.linkedEmailKey.trim()) {
        mergePatch.linkedEmailKey = sanitizeId(pData.linkedEmailKey.trim());
      }

      const pilotPaidUntil = isValidIsoDate(pData.paidUntilDateIso)
        ? pData.paidUntilDateIso.trim()
        : undefined;
      const claimedPaidUntil = isValidIsoDate(cData.paidUntilDateIso)
        ? cData.paidUntilDateIso.trim()
        : undefined;

      if (pData.feeStatus === 'al-dia' && cData.feeStatus !== 'al-dia') {
        mergePatch.feeStatus = 'al-dia';
      }
      if (pilotPaidUntil && (!claimedPaidUntil || pilotPaidUntil > claimedPaidUntil)) {
        mergePatch.paidUntilDateIso = pilotPaidUntil;
        if (!isMembershipExpiredByDate(pilotPaidUntil)) {
          mergePatch.feeStatus = 'al-dia';
        }
      }
      if (
        typeof pData.monthlyFee === 'number' &&
        pData.monthlyFee > 0 &&
        (!cData.monthlyFee || Number(cData.monthlyFee) === 0)
      ) {
        mergePatch.monthlyFee = pData.monthlyFee;
        if (typeof pData.tier === 'string') {
          mergePatch.tier = normalizeMembershipTier(pData.tier);
        }
      }
      if (
        typeof pData.lockerNumber === 'number' &&
        pData.lockerNumber >= 1 &&
        pData.lockerNumber <= TOTAL_GYM_LOCKERS &&
        !cData.lockerNumber
      ) {
        mergePatch.lockerNumber = Math.floor(pData.lockerNumber);
      }
      if (pData.qrBlocked === true && cData.qrBlocked !== true) {
        mergePatch.qrBlocked = true;
        if (typeof pData.qrBlockedReason === 'string' && pData.qrBlockedReason.trim()) {
          mergePatch.qrBlockedReason = clampText(pData.qrBlockedReason, 240);
        }
        if (typeof pData.qrBlockedAtIso === 'string' && pData.qrBlockedAtIso.trim()) {
          mergePatch.qrBlockedAtIso = clampText(pData.qrBlockedAtIso, 40);
        }
        if (typeof pData.qrBlockedBy === 'string' && pData.qrBlockedBy.trim()) {
          mergePatch.qrBlockedBy = clampText(pData.qrBlockedBy, 120);
        }
      }
      const pilotPacks = parseActivityPacksList(pData.activityPacks) ?? [];
      const claimedPacks = parseActivityPacksList(cData.activityPacks) ?? [];
      if (pilotPacks.length > 0 && claimedPacks.length === 0) {
        mergePatch.activityPacks = pilotPacks.slice(0, 6).map((p) => ({
          discipline: p.discipline,
          packName: clampText(p.packName, 80, 'Bono Toro'),
          totalClasses: Math.max(1, Math.min(50, Math.round(p.totalClasses))),
          usedClasses: Math.max(0, Math.min(50, Math.round(p.usedClasses))),
          avatarUrl: clampText(p.avatarUrl, 160, TORO_MANCUERNAS_AVATAR_URL),
        }));
      }

      if (Object.keys(mergePatch).length > 0) {
        await updateDoc(claimedRef, {
          ...mergePatch,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        await syncExistingMemberEmailLinkFromMemberId(cleanClaimedUid, mergePatch);
      }
    }

    // Migrate any rented gym lockers from the temporary pilot memberId to the claimed Google UID
    try {
      const lockersSnap = await getDocs(
        query(collection(db, 'gymLockers'), where('memberId', '==', cleanPilotId), limit(10))
      );
      const adminUid = auth.currentUser?.uid ? sanitizeId(auth.currentUser.uid) : '';
      if (adminUid) {
        for (const lDoc of lockersSnap.docs) {
          await updateDoc(lDoc.ref, {
            memberId: cleanClaimedUid,
            updatedByUid: adminUid,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    } catch {
      // Non-critical locker migration
    }
    // Delete only the superseded pilot doc & its private contact (keep /memberEmailLinks intact!)
    await deleteDoc(doc(db, 'members', cleanPilotId, 'private', 'contact')).catch(() => {});
    await deleteDoc(pilotRef);
  } catch (err) {
    console.warn('[FitnessDreams] Aviso conciliando ficha temporal de recepción:', err);
  }
}

// ---------------------------------------------------------------------------
// 17. Numbered Gym Lockers 1..50 (/gymLockers/{lockerId})
// ---------------------------------------------------------------------------

function mapGymLockerDoc(lockerId: string, d: DocumentData): GymLocker {
  const num = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(Number(d.lockerNumber ?? 1))));
  const ts = d.updatedAt ? formatTimestampLabel(d.updatedAt).label : undefined;
  return {
    lockerId,
    lockerNumber: num,
    status: d.status === 'alquilada' ? 'alquilada' : 'disponible',
    memberId: typeof d.memberId === 'string' && d.memberId.trim() ? d.memberId.trim() : undefined,
    memberCode: typeof d.memberCode === 'string' && d.memberCode.trim() ? d.memberCode.trim() : undefined,
    memberNumber:
      typeof d.memberNumber === 'number' && Number.isFinite(d.memberNumber) && d.memberNumber >= 1
        ? Math.floor(d.memberNumber)
        : undefined,
    memberName: typeof d.memberName === 'string' && d.memberName.trim() ? d.memberName.trim() : undefined,
    monthlyPriceEur: roundEur(Number(d.monthlyPriceEur ?? DEFAULT_LOCKER_PRICE_EUR)),
    billingMonthKey:
      typeof d.billingMonthKey === 'string' && d.billingMonthKey.trim()
        ? d.billingMonthKey.trim()
        : undefined,
    rentedSinceIso:
      typeof d.rentedSinceIso === 'string' && d.rentedSinceIso.trim()
        ? d.rentedSinceIso.trim()
        : undefined,
    lastReceiptNumber:
      typeof d.lastReceiptNumber === 'string' && d.lastReceiptNumber.trim()
        ? d.lastReceiptNumber.trim()
        : undefined,
    notes: typeof d.notes === 'string' && d.notes.trim() ? d.notes.trim() : undefined,
    updatedAtLabel: ts,
  };
}

export function subscribeGymLockers(
  isAdminUser: boolean,
  uid: string,
  onData: (lockers: GymLocker[]) => void
): Unsubscribe {
  const col = collection(db, 'gymLockers');
  const q = isAdminUser
    ? query(col, limit(60))
    : query(col, where('memberId', '==', sanitizeId(uid)), limit(10));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((snap) => mapGymLockerDoc(snap.id, snap.data()))
        .sort((a, b) => a.lockerNumber - b.lockerNumber);
      onData(list);
    },
    (error) => {
      console.warn('[FitnessDreams] Error suscripción gymLockers:', error);
    }
  );
}

export async function rentGymLockerInCloud(params: {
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
  updatedByUid: string;
}): Promise<GymLocker> {
  const num = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(params.lockerNumber)));
  const lockerId = formatLockerId(num);
  const price = Math.max(0, Math.min(500, roundEur(params.monthlyPriceEur)));
  const cleanMemberNumber =
    typeof params.memberNumber === 'number' &&
    Number.isFinite(params.memberNumber) &&
    params.memberNumber >= 1
      ? Math.min(999999, Math.floor(params.memberNumber))
      : undefined;
  const payload: Record<string, unknown> = {
    lockerId,
    lockerNumber: num,
    status: 'alquilada',
    memberName: clampText(params.memberName, 120, 'Socio'),
    monthlyPriceEur: price,
    billingMonthKey: clampText(params.billingMonthKey, 16),
    rentedSinceIso: clampText(params.rentedSinceIso, 16),
    updatedByUid: sanitizeId(params.updatedByUid),
    updatedAt: serverTimestamp(),
  };
  if (params.memberId?.trim()) payload.memberId = sanitizeId(params.memberId);
  if (params.memberCode?.trim()) payload.memberCode = clampText(params.memberCode, 32);
  if (cleanMemberNumber !== undefined) payload.memberNumber = cleanMemberNumber;
  if (params.lastReceiptNumber?.trim()) {
    payload.lastReceiptNumber = clampText(params.lastReceiptNumber, 40);
  }
  if (params.notes?.trim()) payload.notes = clampText(params.notes, 300);

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'gymLockers', lockerId), payload),
      `alquilar la taquilla #${num}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gymLockers/${lockerId}`);
  }

  // Also mirror lockerNumber onto the member profile & email link so Socio, Dirección & Coach always see it
  if (params.memberId?.trim()) {
    const cleanMemberId = sanitizeId(params.memberId);
    void updateDoc(doc(db, 'members', cleanMemberId), {
      lockerNumber: num,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    void syncExistingMemberEmailLinkFromMemberId(cleanMemberId, {
      lockerNumber: num,
    }).catch(() => {});
  }

  return {
    lockerId,
    lockerNumber: num,
    status: 'alquilada',
    memberId: params.memberId?.trim() ? sanitizeId(params.memberId) : undefined,
    memberCode: params.memberCode?.trim() || undefined,
    memberNumber: cleanMemberNumber,
    memberName: clampText(params.memberName, 120, 'Socio'),
    monthlyPriceEur: price,
    billingMonthKey: params.billingMonthKey,
    rentedSinceIso: params.rentedSinceIso,
    lastReceiptNumber: params.lastReceiptNumber,
    notes: params.notes,
  };
}

export async function releaseGymLockerInCloud(params: {
  lockerNumber: number;
  monthlyPriceEur?: number;
  previousMemberId?: string;
  updatedByUid: string;
}): Promise<GymLocker> {
  const num = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(params.lockerNumber)));
  const lockerId = formatLockerId(num);
  const price = Math.max(
    0,
    Math.min(500, roundEur(params.monthlyPriceEur ?? DEFAULT_LOCKER_PRICE_EUR))
  );
  const payload: Record<string, unknown> = {
    lockerId,
    lockerNumber: num,
    status: 'disponible',
    monthlyPriceEur: price,
    updatedByUid: sanitizeId(params.updatedByUid),
    updatedAt: serverTimestamp(),
  };

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'gymLockers', lockerId), payload),
      `liberar la taquilla #${num}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gymLockers/${lockerId}`);
  }

  if (params.previousMemberId?.trim()) {
    const cleanPrevId = sanitizeId(params.previousMemberId);
    void updateDoc(doc(db, 'members', cleanPrevId), {
      lockerNumber: 0,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    void syncExistingMemberEmailLinkFromMemberId(cleanPrevId, {
      lockerNumber: 0,
    }).catch(() => {});
  }

  return {
    lockerId,
    lockerNumber: num,
    status: 'disponible',
    monthlyPriceEur: price,
  };
}

// ---------------------------------------------------------------------------
// RGPD / LOPDGDD Consent Updates & ARCO-POL Rights Cloud Sync
// ---------------------------------------------------------------------------

/**
 * Updates a member's granular RGPD consents in Firestore (and optionally deletes their real photo
 * immediately by replacing avatarUrl with the official Toro avatar).
 */
export async function updateMemberPrivacyConsentsInCloud(params: {
  memberId: string;
  privacyConsents: MemberPrivacyConsents;
  clearRealPhoto?: boolean;
  linkedEmailKey?: string;
}): Promise<void> {
  const cleanMemberId = sanitizeId(params.memberId);
  const cleanConsents = parsePrivacyConsents(params.privacyConsents);
  if (!cleanMemberId || !cleanConsents) return;

  const patch: Record<string, unknown> = {
    privacyConsents: cleanConsents,
    updatedAt: serverTimestamp(),
  };
  if (params.clearRealPhoto) {
    patch.avatarUrl = BULL_AVATAR_URL;
  }

  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'members', cleanMemberId), patch),
      'actualizar tus preferencias de privacidad RGPD'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar tus preferencias de privacidad RGPD'));
  }

  if (params.linkedEmailKey?.trim()) {
    const cleanEmailKey = sanitizeId(params.linkedEmailKey);
    const linkPatch: Record<string, unknown> = {
      claimedByUid: cleanMemberId,
      memberId: cleanMemberId,
      privacyConsents: cleanConsents,
      updatedAt: serverTimestamp(),
    };
    if (params.clearRealPhoto) {
      linkPatch.avatarUrl = BULL_AVATAR_URL;
    }
    await updateDoc(doc(db, 'memberEmailLinks', cleanEmailKey), linkPatch).catch(() => {});
  }
}

export async function submitPrivacyArcoRequestInCloud(params: {
  memberId: string;
  memberCode: string;
  memberName: string;
  memberEmail?: string;
  rightType: PrivacyArcoRightType;
  details: string;
}): Promise<PrivacyArcoRequest> {
  const now = new Date();
  const requestId = sanitizeId(`arco_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const createdAtIso = now.toISOString();
  const deadlineDateIso = computeArcoDeadlineIso(now);
  const cleanDetails = clampText(params.details, 1000, 'Solicitud de ejercicio de derechos RGPD.');
  const cleanEmail = params.memberEmail?.trim() ? clampText(params.memberEmail.trim(), 160) : '';

  const payload: Record<string, unknown> = {
    requestId,
    memberId: sanitizeId(params.memberId),
    memberCode: sanitizeMemberCode(params.memberCode || 'SOCIO'),
    memberName: clampText(params.memberName, 100, 'Socio'),
    rightType: params.rightType,
    details: cleanDetails,
    status: 'pendiente',
    createdAtIso,
    deadlineDateIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanEmail) {
    payload.memberEmail = cleanEmail;
  }

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'privacyRequests', requestId), payload),
      'registrar tu solicitud de derechos RGPD'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'registrar tu solicitud de derechos RGPD'));
  }

  return {
    id: requestId,
    memberId: String(payload.memberId),
    memberCode: String(payload.memberCode),
    memberName: String(payload.memberName),
    memberEmail: cleanEmail || undefined,
    rightType: params.rightType,
    details: cleanDetails,
    status: 'pendiente',
    createdAtIso,
    deadlineDateIso,
  };
}

export function subscribePrivacyArcoRequests(params: {
  isAdmin: boolean;
  memberUid?: string;
  onData: (requests: PrivacyArcoRequest[]) => void;
}): Unsubscribe {
  const colRef = collection(db, 'privacyRequests');
  const q = params.isAdmin
    ? query(colRef, limit(100))
    : params.memberUid
      ? query(colRef, where('memberId', '==', sanitizeId(params.memberUid)), limit(30))
      : null;

  if (!q) {
    params.onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const list: PrivacyArcoRequest[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          const rightType: PrivacyArcoRightType =
            d.rightType === 'acceso' ||
            d.rightType === 'rectificacion' ||
            d.rightType === 'supresion' ||
            d.rightType === 'oposicion' ||
            d.rightType === 'portabilidad' ||
            d.rightType === 'limitacion'
              ? d.rightType
              : 'acceso';
          const status: PrivacyArcoRequest['status'] =
            d.status === 'en-proceso' || d.status === 'completada' ? d.status : 'pendiente';
          return {
            id: snap.id,
            memberId: String(d.memberId ?? ''),
            memberCode: String(d.memberCode ?? ''),
            memberName: String(d.memberName ?? 'Socio'),
            memberEmail: typeof d.memberEmail === 'string' && d.memberEmail.trim() ? d.memberEmail.trim() : undefined,
            rightType,
            details: String(d.details ?? ''),
            status,
            createdAtIso: String(d.createdAtIso ?? ''),
            deadlineDateIso: String(d.deadlineDateIso ?? ''),
            resolutionNote: typeof d.resolutionNote === 'string' ? d.resolutionNote : undefined,
            resolvedByName: typeof d.resolvedByName === 'string' ? d.resolvedByName : undefined,
            resolvedAtIso: typeof d.resolvedAtIso === 'string' ? d.resolvedAtIso : undefined,
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      params.onData(list);
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción privacyRequests:', error);
    }
  );
}

export async function updatePrivacyArcoRequestStatusInCloud(params: {
  requestId: string;
  status: 'pendiente' | 'en-proceso' | 'completada';
  resolutionNote?: string;
  resolvedByName?: string;
}): Promise<void> {
  const cleanId = sanitizeId(params.requestId);
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.resolutionNote?.trim()) {
    patch.resolutionNote = clampText(params.resolutionNote.trim(), 600);
  }
  if (params.resolvedByName?.trim()) {
    patch.resolvedByName = clampText(params.resolvedByName.trim(), 80);
  }
  if (params.status === 'completada') {
    patch.resolvedAtIso = new Date().toISOString();
  }
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'privacyRequests', cleanId), patch),
      'actualizar la solicitud RGPD'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar la solicitud RGPD'));
  }
}

// ---------------------------------------------------------------------------
// Single-Use Courtesy Guest QR Passes (/guestPasses/{passId}) & Referral Points
// ---------------------------------------------------------------------------

function mapGuestPassDoc(docId: string, d: DocumentData): GuestPass {
  const code = sanitizeGuestPassCode(String(d.code ?? 'FD-COR-0000'));
  const createdAtIso = typeof d.createdAtIso === 'string' ? d.createdAtIso : new Date().toISOString();
  const dateDisplay = (() => {
    const dt = new Date(createdAtIso);
    if (Number.isNaN(dt.getTime())) return 'Hoy';
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
  })();
  return {
    id: docId,
    code,
    qrPayload:
      typeof d.qrPayload === 'string' && d.qrPayload.trim()
        ? d.qrPayload.trim()
        : buildGuestPassQrPayload(code),
    guestName: String(d.guestName ?? 'Invitado'),
    guestEmail: typeof d.guestEmail === 'string' ? d.guestEmail : '',
    inviterUid: typeof d.inviterUid === 'string' ? d.inviterUid : undefined,
    inviterName: typeof d.inviterName === 'string' ? d.inviterName : undefined,
    inviterCode: typeof d.inviterCode === 'string' ? d.inviterCode : undefined,
    createdAt: dateDisplay,
    createdAtIso,
    monthKey: typeof d.monthKey === 'string' ? d.monthKey : getGuestPassMonthKey(),
    status: normalizeGuestPassStatus(d.status),
    emailSent: Boolean(d.emailSent),
    emailSentAtIso: typeof d.emailSentAtIso === 'string' ? d.emailSentAtIso : undefined,
    usedAtIso: typeof d.usedAtIso === 'string' ? d.usedAtIso : undefined,
    convertedMemberId: typeof d.convertedMemberId === 'string' ? d.convertedMemberId : undefined,
    convertedMemberName:
      typeof d.convertedMemberName === 'string' ? d.convertedMemberName : undefined,
    convertedAtIso: typeof d.convertedAtIso === 'string' ? d.convertedAtIso : undefined,
    pointsAwarded: Boolean(d.pointsAwarded),
    pointsAwardedAmount: typeof d.pointsAwardedAmount === 'number' ? d.pointsAwardedAmount : 0,
  };
}

export async function createLiveGuestPassInCloud(params: {
  passId: string;
  code: string;
  guestName: string;
  guestEmail: string;
  inviterUid: string;
  inviterName: string;
  inviterCode: string;
  monthKey?: string;
}): Promise<GuestPass> {
  const cleanId = sanitizeId(params.passId);
  const cleanCode = sanitizeGuestPassCode(params.code);
  const qrPayload = buildGuestPassQrPayload(cleanCode);
  const nowIso = new Date().toISOString();
  const monthKey = params.monthKey || getGuestPassMonthKey();
  const cleanEmail = params.guestEmail.trim().toLowerCase().slice(0, 160);

  const payload = {
    passId: cleanId,
    code: cleanCode,
    qrPayload,
    guestName: clampText(params.guestName, 100, 'Invitado'),
    guestEmail: cleanEmail,
    inviterUid: sanitizeId(params.inviterUid),
    inviterName: clampText(params.inviterName, 100, 'Socio'),
    inviterCode: sanitizeMemberCode(params.inviterCode),
    monthKey,
    status: 'activo' as const,
    emailSent: false,
    pointsAwarded: false,
    pointsAwardedAmount: 0,
    createdAtIso: nowIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await withCloudWriteTimeout(
      setDoc(doc(db, 'guestPasses', cleanId), payload),
      'crear pase de cortesía QR'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'crear el pase de cortesía QR'));
  }

  return mapGuestPassDoc(cleanId, payload);
}

export function subscribeLiveGuestPasses(params: {
  isAdmin: boolean;
  memberUid?: string;
  onData: (passes: GuestPass[]) => void;
}): Unsubscribe {
  const colRef = collection(db, 'guestPasses');
  const q = params.isAdmin
    ? query(colRef, limit(200))
    : params.memberUid
      ? query(colRef, where('inviterUid', '==', sanitizeId(params.memberUid)), limit(50))
      : null;

  if (!q) {
    params.onData([]);
    return () => {};
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((snap) => mapGuestPassDoc(snap.id, snap.data()))
        .sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
      params.onData(list);
    },
    (error) => {
      console.error('[FitnessDreams] Error suscripción guestPasses:', error);
    }
  );
}

export async function markLiveGuestPassEmailSentInCloud(passId: string): Promise<string> {
  const cleanId = sanitizeId(passId);
  const sentAtIso = new Date().toISOString();
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'guestPasses', cleanId), {
        emailSent: true,
        emailSentAtIso: sentAtIso,
        updatedAt: serverTimestamp(),
      }),
      'marcar envío por correo del pase QR'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'actualizar envío del pase QR'));
  }
  return sentAtIso;
}

export async function consumeLiveGuestPassManuallyInCloud(params: {
  passId: string;
  staffUid: string;
}): Promise<string> {
  const cleanId = sanitizeId(params.passId);
  const usedAtIso = new Date().toISOString();
  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'guestPasses', cleanId), {
        status: 'usado',
        usedAtIso,
        usedByUid: sanitizeId(params.staffUid),
        updatedAt: serverTimestamp(),
      }),
      'consumir pase de cortesía de un solo uso'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'registrar la entrada del invitado'));
  }
  return usedAtIso;
}

export async function convertLiveGuestPassAndAwardPointsInCloud(params: {
  pass: GuestPass;
  convertedMemberId?: string;
  convertedMemberName?: string;
  pointsToAward?: number;
}): Promise<{ awardedPoints: number; newInviterBalance: number | null; convertedAtIso: string }> {
  const cleanPassId = sanitizeId(params.pass.id);
  const points = Math.max(
    1,
    Math.min(5000, Math.round(params.pointsToAward ?? REFERRAL_CONVERSION_POINTS))
  );
  const convertedAtIso = new Date().toISOString();

  const patch: Record<string, unknown> = {
    status: 'convertido',
    convertedAtIso,
    pointsAwarded: true,
    pointsAwardedAmount: points,
    updatedAt: serverTimestamp(),
  };
  if (params.convertedMemberId) {
    patch.convertedMemberId = sanitizeId(params.convertedMemberId);
  }
  if (params.convertedMemberName) {
    patch.convertedMemberName = clampText(params.convertedMemberName, 100);
  }

  try {
    await withCloudWriteTimeout(
      updateDoc(doc(db, 'guestPasses', cleanPassId), patch),
      'marcar invitado como nuevo socio'
    );
  } catch (error) {
    throw new Error(formatFirestoreErrorMessage(error, 'convertir el pase de cortesía'));
  }

  let newInviterBalance: number | null = null;
  if (params.pass.inviterUid && params.pass.inviterUid !== 'current-user') {
    try {
      const inviterRef = doc(db, 'members', sanitizeId(params.pass.inviterUid));
      const inviterSnap = await getDocFromServer(inviterRef).catch(() => getDoc(inviterRef));
      if (inviterSnap.exists()) {
        const currentPoints =
          typeof inviterSnap.data().loyaltyPoints === 'number'
            ? inviterSnap.data().loyaltyPoints
            : 0;
        newInviterBalance = Math.min(1000000, currentPoints + points);
        await updateLiveMemberReceptionSettings(inviterSnap.id, {
          loyaltyPoints: newInviterBalance,
        });
      }
    } catch (error) {
      console.warn('[FitnessDreams] Aviso sumando puntos de referido al socio:', error);
    }
  }

  return { awardedPoints: points, newInviterBalance, convertedAtIso };
}

// ============================================================================
// REAL-TIME GYM BRO CHALLENGES & CHAT (/gymBroChallenges, /gymBroMessages)
// ============================================================================

export interface LiveGymBroMessageDoc {
  id: string;
  senderUid: string;
  senderCode: string;
  senderAlias: string;
  recipientCode: string;
  recipientAlias: string;
  kind: 'text' | 'audio';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  createdAtMs: number;
  timestampLabel: string;
}

function sanitizeGymBroCode(raw: string): string {
  const cleaned = sanitizeMemberCode(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 32) : '';
}

function formatGymBroTimestamp(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'Ahora mismo';
  const d = new Date(ms);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (d.toDateString() === now.toDateString()) {
    return `Hoy, ${hh}:${mm}`;
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo}, ${hh}:${mm}`;
}

function extractTimestampMs(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as Timestamp).toMillis === 'function'
  ) {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

export async function createLiveGymBroChallenge(params: {
  challengeId?: string;
  challengerUid: string;
  challengerCode: string;
  challengerName: string;
  challengerAlias: string;
  opponentUid?: string;
  opponentCode: string;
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
}): Promise<string> {
  const challengeId = sanitizeId(
    params.challengeId || `gbc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const challengerUid = sanitizeId(params.challengerUid);
  const challengerCode = sanitizeGymBroCode(params.challengerCode);
  const opponentCode = sanitizeGymBroCode(params.opponentCode);

  if (!challengerCode || !opponentCode) {
    throw new Error('Falta el código de socio (FD-...) del retador o del Gym Bro.');
  }

  const payload: Record<string, unknown> = {
    challengeId,
    challengerUid,
    challengerCode,
    challengerName: clampText(params.challengerName, 100, 'Socio'),
    challengerAlias: clampText(params.challengerAlias, 40, 'Socio'),
    opponentCode,
    opponentName: clampText(params.opponentName, 100, 'Gym Bro'),
    opponentAlias: clampText(params.opponentAlias, 40, 'GymBro'),
    exerciseName: clampText(params.exerciseName, 100, 'Reto Gym Bro'),
    challengeMode: params.challengeMode === 'tiempo' ? 'tiempo' : 'fuerza',
    scheduledForToday: Boolean(params.scheduledForToday),
    workoutTitle: clampText(params.workoutTitle, 120, `Duelo ${params.exerciseName}`),
    targetGoal: clampText(params.targetGoal, 160, 'Superar el reto'),
    stakeNote: clampText(params.stakeNote, 200, 'Reto Gym Bro (+100 pts)'),
    status: 'pendiente',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.opponentUid && params.opponentUid.trim()) {
    payload.opponentUid = sanitizeId(params.opponentUid);
  }
  if (params.challengeMode === 'fuerza') {
    if (
      typeof params.weightKg === 'number' &&
      Number.isFinite(params.weightKg) &&
      params.weightKg >= 0
    ) {
      payload.weightKg = Math.min(1000, Math.round(params.weightKg * 100) / 100);
    }
    if (typeof params.sets === 'number' && Number.isFinite(params.sets) && params.sets >= 1) {
      payload.sets = Math.min(50, Math.round(params.sets));
    }
    if (typeof params.reps === 'number' && Number.isFinite(params.reps) && params.reps >= 1) {
      payload.reps = Math.min(500, Math.round(params.reps));
    }
  } else if (
    typeof params.durationSec === 'number' &&
    Number.isFinite(params.durationSec) &&
    params.durationSec >= 1
  ) {
    payload.durationSec = Math.min(7200, Math.round(params.durationSec));
  }

  await withCloudWriteTimeout(
    setDoc(doc(db, 'gymBroChallenges', challengeId), payload),
    'enviar reto Gym Bro'
  );
  return challengeId;
}

export async function updateLiveGymBroChallengeStatus(params: {
  challengeId: string;
  nextStatus: PeerChallengeStatus;
  actorUid: string;
  isOpponent: boolean;
  winnerAlias?: string;
  pointsAwarded?: number;
}): Promise<void> {
  const challengeId = sanitizeId(params.challengeId);
  const actorUid = sanitizeId(params.actorUid);
  const patch: Record<string, unknown> = {
    status: params.nextStatus,
    updatedAt: serverTimestamp(),
  };

  if (params.isOpponent) {
    patch.opponentUid = actorUid;
  }
  if (params.nextStatus === 'completado') {
    patch.winnerUid = actorUid;
    if (params.winnerAlias?.trim()) {
      patch.winnerAlias = clampText(params.winnerAlias, 40, 'Socio');
    }
    if (typeof params.pointsAwarded === 'number' && Number.isFinite(params.pointsAwarded)) {
      patch.pointsAwarded = Math.max(0, Math.min(1000, Math.round(params.pointsAwarded)));
    }
  }

  await withCloudWriteTimeout(
    updateDoc(doc(db, 'gymBroChallenges', challengeId), patch),
    'actualizar reto Gym Bro'
  );
}

export function subscribeLiveGymBroChallenges(params: {
  memberUid: string;
  memberCode?: string;
  onData: (challenges: PeerWorkoutChallenge[]) => void;
}): Unsubscribe {
  const cleanUid = sanitizeId(params.memberUid);
  const cleanCode = params.memberCode ? sanitizeGymBroCode(params.memberCode) : '';
  const buckets = new Map<
    string,
    Map<string, { item: PeerWorkoutChallenge; createdAtMs: number }>
  >();

  const emitMerged = () => {
    const merged = new Map<string, { item: PeerWorkoutChallenge; createdAtMs: number }>();
    for (const bucket of buckets.values()) {
      for (const [id, entry] of bucket.entries()) {
        merged.set(id, entry);
      }
    }
    const sorted = Array.from(merged.values())
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((entry) => entry.item);
    params.onData(sorted);
  };

  const mapDoc = (
    d: QueryDocumentSnapshot<DocumentData>
  ): { item: PeerWorkoutChallenge; createdAtMs: number } => {
    const data = d.data();
    const createdAtMs = extractTimestampMs(data.createdAt);
    const challengerUid = typeof data.challengerUid === 'string' ? data.challengerUid : undefined;
    const challengerCode =
      typeof data.challengerCode === 'string' ? data.challengerCode : undefined;
    const opponentUid = typeof data.opponentUid === 'string' ? data.opponentUid : undefined;
    const opponentCode = typeof data.opponentCode === 'string' ? data.opponentCode : undefined;

    const isSentByMe =
      challengerUid === cleanUid ||
      (Boolean(cleanCode) && Boolean(challengerCode) && challengerCode === cleanCode);

    const statusRaw = data.status;
    const status: PeerChallengeStatus =
      statusRaw === 'aceptado' || statusRaw === 'completado' || statusRaw === 'rechazado'
        ? statusRaw
        : 'pendiente';
    const mode: PeerChallengeMode = data.challengeMode === 'tiempo' ? 'tiempo' : 'fuerza';

    return {
      createdAtMs,
      item: {
        id: d.id,
        challengerUid,
        challengerCode,
        challengerName: typeof data.challengerName === 'string' ? data.challengerName : 'Socio',
        challengerAlias:
          typeof data.challengerAlias === 'string' ? data.challengerAlias : undefined,
        opponentUid,
        opponentCode,
        opponentId: opponentCode || opponentUid || d.id,
        opponentName: typeof data.opponentName === 'string' ? data.opponentName : 'Gym Bro',
        opponentAlias: typeof data.opponentAlias === 'string' ? data.opponentAlias : undefined,
        direction: isSentByMe ? 'enviado' : 'recibido',
        exerciseName: typeof data.exerciseName === 'string' ? data.exerciseName : 'Reto Gym Bro',
        challengeMode: mode,
        weightKg: typeof data.weightKg === 'number' ? data.weightKg : undefined,
        sets: typeof data.sets === 'number' ? data.sets : undefined,
        reps: typeof data.reps === 'number' ? data.reps : undefined,
        durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
        scheduledForToday: Boolean(data.scheduledForToday),
        workoutTitle: typeof data.workoutTitle === 'string' ? data.workoutTitle : 'Duelo Gym Bro',
        targetGoal: typeof data.targetGoal === 'string' ? data.targetGoal : '',
        stakeNote: typeof data.stakeNote === 'string' ? data.stakeNote : '',
        status,
        winnerAlias: typeof data.winnerAlias === 'string' ? data.winnerAlias : undefined,
        pointsAwarded: typeof data.pointsAwarded === 'number' ? data.pointsAwarded : undefined,
        createdAt: formatGymBroTimestamp(createdAtMs),
      },
    };
  };

  const unsubs: Unsubscribe[] = [];
  const attachQuery = (bucketKey: string, q: Query<DocumentData>) => {
    buckets.set(bucketKey, new Map());
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const map = new Map<string, { item: PeerWorkoutChallenge; createdAtMs: number }>();
          snap.forEach((docSnap) => {
            map.set(docSnap.id, mapDoc(docSnap));
          });
          buckets.set(bucketKey, map);
          emitMerged();
        },
        (err) => {
          console.warn(`[FitnessDreams] Aviso suscripción gymBroChallenges (${bucketKey}):`, err);
        }
      )
    );
  };

  const colRef = collection(db, 'gymBroChallenges');
  attachQuery('byChallengerUid', query(colRef, where('challengerUid', '==', cleanUid), limit(50)));
  attachQuery('byOpponentUid', query(colRef, where('opponentUid', '==', cleanUid), limit(50)));
  if (cleanCode) {
    attachQuery('byOpponentCode', query(colRef, where('opponentCode', '==', cleanCode), limit(50)));
    attachQuery(
      'byChallengerCode',
      query(colRef, where('challengerCode', '==', cleanCode), limit(50))
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function sendLiveGymBroMessage(params: {
  messageId?: string;
  senderUid: string;
  senderCode: string;
  senderAlias: string;
  recipientCode: string;
  recipientAlias: string;
  kind: 'text' | 'audio';
  text?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
}): Promise<string> {
  const messageId = sanitizeId(
    params.messageId || `gbm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const senderUid = sanitizeId(params.senderUid);
  const senderCode = sanitizeGymBroCode(params.senderCode);
  const recipientCode = sanitizeGymBroCode(params.recipientCode);

  if (!senderCode || !recipientCode) {
    throw new Error('Falta el código de socio para enviar el mensaje Gym Bro.');
  }

  const payload: Record<string, unknown> = {
    messageId,
    senderUid,
    senderCode,
    senderAlias: clampText(params.senderAlias, 40, 'Socio'),
    recipientCode,
    recipientAlias: clampText(params.recipientAlias, 40, 'GymBro'),
    kind: params.kind === 'audio' ? 'audio' : 'text',
    createdAt: serverTimestamp(),
  };

  if (params.text?.trim()) {
    payload.text = clampText(params.text, 1000);
  }
  if (params.audioDataUrl && params.audioDataUrl.length <= 350000) {
    payload.audioDataUrl = params.audioDataUrl;
  }
  if (
    typeof params.audioDurationSec === 'number' &&
    Number.isFinite(params.audioDurationSec) &&
    params.audioDurationSec >= 0
  ) {
    payload.audioDurationSec = Math.min(120, Math.round(params.audioDurationSec));
  }

  await withCloudWriteTimeout(
    setDoc(doc(db, 'gymBroMessages', messageId), payload),
    'enviar mensaje Gym Bro'
  );
  return messageId;
}

export function subscribeLiveGymBroMessages(params: {
  memberUid: string;
  memberCode?: string;
  onData: (messages: LiveGymBroMessageDoc[]) => void;
}): Unsubscribe {
  const cleanUid = sanitizeId(params.memberUid);
  const cleanCode = params.memberCode ? sanitizeGymBroCode(params.memberCode) : '';
  const buckets = new Map<string, Map<string, LiveGymBroMessageDoc>>();

  const emitMerged = () => {
    const merged = new Map<string, LiveGymBroMessageDoc>();
    for (const bucket of buckets.values()) {
      for (const [id, entry] of bucket.entries()) {
        merged.set(id, entry);
      }
    }
    const sorted = Array.from(merged.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
    params.onData(sorted);
  };

  const mapDoc = (d: QueryDocumentSnapshot<DocumentData>): LiveGymBroMessageDoc => {
    const data = d.data();
    const createdAtMs = extractTimestampMs(data.createdAt);
    return {
      id: d.id,
      senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
      senderCode: typeof data.senderCode === 'string' ? data.senderCode : '',
      senderAlias: typeof data.senderAlias === 'string' ? data.senderAlias : 'GymBro',
      recipientCode: typeof data.recipientCode === 'string' ? data.recipientCode : '',
      recipientAlias: typeof data.recipientAlias === 'string' ? data.recipientAlias : 'GymBro',
      kind: data.kind === 'audio' ? 'audio' : 'text',
      text: typeof data.text === 'string' ? data.text : undefined,
      audioDataUrl: typeof data.audioDataUrl === 'string' ? data.audioDataUrl : undefined,
      audioDurationSec:
        typeof data.audioDurationSec === 'number' ? data.audioDurationSec : undefined,
      createdAtMs,
      timestampLabel: formatGymBroTimestamp(createdAtMs),
    };
  };

  const unsubs: Unsubscribe[] = [];
  const attachQuery = (bucketKey: string, q: Query<DocumentData>) => {
    buckets.set(bucketKey, new Map());
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          const map = new Map<string, LiveGymBroMessageDoc>();
          snap.forEach((docSnap) => {
            map.set(docSnap.id, mapDoc(docSnap));
          });
          buckets.set(bucketKey, map);
          emitMerged();
        },
        (err) => {
          console.warn(`[FitnessDreams] Aviso suscripción gymBroMessages (${bucketKey}):`, err);
        }
      )
    );
  };

  const colRef = collection(db, 'gymBroMessages');
  attachQuery('bySenderUid', query(colRef, where('senderUid', '==', cleanUid), limit(80)));
  if (cleanCode) {
    attachQuery(
      'byRecipientCode',
      query(colRef, where('recipientCode', '==', cleanCode), limit(80))
    );
    attachQuery('bySenderCode', query(colRef, where('senderCode', '==', cleanCode), limit(80)));
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}







