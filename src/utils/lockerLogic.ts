import type { GymLocker, LockerZone } from '../types/gym';

export const TOTAL_GYM_LOCKERS = 50;
export const BOYS_LOCKER_MAX = 25;
export const DEFAULT_LOCKER_PRICE_EUR = 5;

export function getLockerZone(lockerNumber: number): LockerZone {
  return lockerNumber <= BOYS_LOCKER_MAX ? 'chicos' : 'chicas';
}

export function formatLockerId(lockerNumber: number): string {
  const clamped = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(lockerNumber)));
  return `taquilla_${String(clamped).padStart(2, '0')}`;
}

export function formatLockerLabel(lockerNumber: number): string {
  const clamped = Math.max(1, Math.min(TOTAL_GYM_LOCKERS, Math.floor(lockerNumber)));
  return `Taquilla #${String(clamped).padStart(2, '0')}`;
}

export function normalizeMemberEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function isValidGmailOrGoogleEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Merges Firestore-stored locker documents into a complete 1..50 ordered board.
 * Any locker without a stored document defaults to `disponible`.
 */
export function buildFullLockerBoard(storedLockers: GymLocker[]): GymLocker[] {
  const byNumber = new Map<number, GymLocker>();
  for (const locker of storedLockers) {
    const num = Math.floor(locker.lockerNumber);
    if (num >= 1 && num <= TOTAL_GYM_LOCKERS) {
      byNumber.set(num, {
        ...locker,
        lockerNumber: num,
        lockerId: formatLockerId(num),
        status: locker.status === 'alquilada' ? 'alquilada' : 'disponible',
      });
    }
  }

  return Array.from({ length: TOTAL_GYM_LOCKERS }, (_, idx) => {
    const num = idx + 1;
    const existing = byNumber.get(num);
    if (existing) return existing;
    return {
      lockerId: formatLockerId(num),
      lockerNumber: num,
      status: 'disponible',
      monthlyPriceEur: DEFAULT_LOCKER_PRICE_EUR,
    };
  });
}

export interface LockerAvailabilityStats {
  total: number;
  rentedCount: number;
  availableCount: number;
  boysAvailableCount: number;
  boysRentedCount: number;
  girlsAvailableCount: number;
  girlsRentedCount: number;
  isSoldOut: boolean;
  firstAvailableNumber: number | null;
  availableNumbers: number[];
  rentedLockers: GymLocker[];
}

export function getLockerAvailabilityStats(board: GymLocker[]): LockerAvailabilityStats {
  const fullBoard = board.length === TOTAL_GYM_LOCKERS ? board : buildFullLockerBoard(board);
  const rentedLockers = fullBoard.filter((l) => l.status === 'alquilada');
  const availableNumbers = fullBoard
    .filter((l) => l.status === 'disponible')
    .map((l) => l.lockerNumber);
  const boysAvailableCount = availableNumbers.filter((n) => n <= BOYS_LOCKER_MAX).length;
  const girlsAvailableCount = availableNumbers.filter((n) => n > BOYS_LOCKER_MAX).length;
  const boysRentedCount = BOYS_LOCKER_MAX - boysAvailableCount;
  const girlsRentedCount = TOTAL_GYM_LOCKERS - BOYS_LOCKER_MAX - girlsAvailableCount;

  return {
    total: TOTAL_GYM_LOCKERS,
    rentedCount: rentedLockers.length,
    availableCount: availableNumbers.length,
    boysAvailableCount,
    boysRentedCount,
    girlsAvailableCount,
    girlsRentedCount,
    isSoldOut: availableNumbers.length === 0,
    firstAvailableNumber: availableNumbers.length > 0 ? availableNumbers[0] : null,
    availableNumbers,
    rentedLockers,
  };
}

export function canRentLocker(
  board: GymLocker[],
  lockerNumber: number,
  options?: { allowRenewalForMemberId?: string }
): { ok: boolean; reason?: string } {
  const fullBoard = board.length === TOTAL_GYM_LOCKERS ? board : buildFullLockerBoard(board);
  const stats = getLockerAvailabilityStats(fullBoard);

  if (!Number.isInteger(lockerNumber) || lockerNumber < 1 || lockerNumber > TOTAL_GYM_LOCKERS) {
    return {
      ok: false,
      reason: `El número de taquilla debe estar entre 1 y ${TOTAL_GYM_LOCKERS}.`,
    };
  }

  const target = fullBoard[lockerNumber - 1];
  if (target.status === 'alquilada') {
    if (
      options?.allowRenewalForMemberId &&
      target.memberId &&
      target.memberId === options.allowRenewalForMemberId
    ) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: `La ${formatLockerLabel(lockerNumber)} ya está alquilada por ${
        target.memberName || 'otro socio'
      }. Libérala primero o elige una libre.`,
    };
  }

  if (stats.isSoldOut) {
    return {
      ok: false,
      reason: `Las ${TOTAL_GYM_LOCKERS} taquillas están alquiladas (50/50). No se pueden vender más hasta que se libere alguna.`,
    };
  }

  return { ok: true };
}

/**
 * Resolves the sequential numeric member number (e.g. 3) from a rented locker,
 * using `locker.memberNumber` first and falling back to digits inside `locker.memberCode` (e.g. FD-0003 -> 3).
 */
export function resolveLockerMemberNumber(
  locker: Pick<GymLocker, 'memberNumber' | 'memberCode'>
): number | null {
  if (
    typeof locker.memberNumber === 'number' &&
    Number.isFinite(locker.memberNumber) &&
    locker.memberNumber >= 1
  ) {
    return Math.floor(locker.memberNumber);
  }
  if (typeof locker.memberCode === 'string' && locker.memberCode.trim()) {
    const match = locker.memberCode.match(/(\d+)/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        return parsed;
      }
    }
  }
  return null;
}

/**
 * Compact label for locker quadrant tiles, e.g. "Socio #3" or "FD-0003".
 */
export function formatLockerMemberNumberShort(
  locker: Pick<GymLocker, 'memberNumber' | 'memberCode'>
): string | null {
  const num = resolveLockerMemberNumber(locker);
  if (num !== null) return `Nº ${num}`;
  if (locker.memberCode?.trim()) return locker.memberCode.trim();
  return null;
}

/**
 * Finds all active rented lockers belonging to a given member across all identifier forms
 * (memberId, uid, memberCode, memberNumber, or fallback profile lockerNumber).
 */
export function findMemberRentedLockers(
  lockers: GymLocker[],
  member: {
    id?: string;
    uid?: string;
    memberCode?: string;
    memberNumber?: number;
    lockerNumber?: number;
  }
): GymLocker[] {
  const idKeys = new Set(
    [member.id, member.uid]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toLowerCase())
  );
  const codeKey = member.memberCode?.trim().toLowerCase() || '';
  const targetNum =
    typeof member.memberNumber === 'number' && member.memberNumber >= 1
      ? Math.floor(member.memberNumber)
      : null;

  const matched = lockers.filter((l) => {
    if (l.status !== 'alquilada') return false;
    if (l.memberId && idKeys.has(l.memberId.trim().toLowerCase())) return true;
    if (codeKey && l.memberCode && l.memberCode.trim().toLowerCase() === codeKey) return true;
    if (targetNum !== null) {
      const lockerMemNum = resolveLockerMemberNumber(l);
      if (lockerMemNum !== null && lockerMemNum === targetNum) return true;
    }
    return false;
  });

  if (matched.length > 0) {
    return matched.sort((a, b) => a.lockerNumber - b.lockerNumber);
  }

  if (
    typeof member.lockerNumber === 'number' &&
    member.lockerNumber >= 1 &&
    member.lockerNumber <= TOTAL_GYM_LOCKERS
  ) {
    const num = Math.floor(member.lockerNumber);
    return [
      {
        lockerId: formatLockerId(num),
        lockerNumber: num,
        status: 'alquilada',
        memberId: member.id || member.uid,
        memberCode: member.memberCode,
        memberNumber: targetNum ?? undefined,
        monthlyPriceEur: DEFAULT_LOCKER_PRICE_EUR,
      },
    ];
  }

  return [];
}

