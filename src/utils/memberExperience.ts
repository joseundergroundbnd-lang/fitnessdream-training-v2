import type {
  ActivityPack,
  ChallengeAttempt,
  ClassDiscipline,
  ConstancyPeriod,
  MemberProfile,
  PeerWorkoutChallenge,
  StrengthLiftAttempt,
} from '../types/gym';

export interface ConstancyStats {
  period: ConstancyPeriod;
  label: string;
  completed: number;
  goal: number;
  pct: number;
  remaining: number;
  unitLabel: string;
}

export function computeConstancyPeriodStats(
  profile: Pick<
    MemberProfile,
    | 'weeklyCompletedSessions'
    | 'weeklyGoalSessions'
    | 'monthlyCompletedSessions'
    | 'monthlyGoalSessions'
    | 'annualCompletedSessions'
    | 'annualGoalSessions'
  >,
  period: ConstancyPeriod
): ConstancyStats {
  if (period === 'mensual') {
    const goal = Math.max(1, profile.monthlyGoalSessions || 16);
    const completed = Math.max(0, profile.monthlyCompletedSessions || 0);
    return {
      period,
      label: 'Aro Mensual',
      completed,
      goal,
      pct: Math.min(100, Math.round((completed / goal) * 100)),
      remaining: Math.max(0, goal - completed),
      unitLabel: 'sesiones este mes',
    };
  }
  if (period === 'anual') {
    const goal = Math.max(1, profile.annualGoalSessions || 180);
    const completed = Math.max(0, profile.annualCompletedSessions || 0);
    return {
      period,
      label: 'Aro Anual',
      completed,
      goal,
      pct: Math.min(100, Math.round((completed / goal) * 100)),
      remaining: Math.max(0, goal - completed),
      unitLabel: 'sesiones este año',
    };
  }
  const goal = Math.max(1, profile.weeklyGoalSessions || 4);
  const completed = Math.max(0, profile.weeklyCompletedSessions || 0);
  return {
    period: 'semanal',
    label: 'Aro Semanal',
    completed,
    goal,
    pct: Math.min(100, Math.round((completed / goal) * 100)),
    remaining: Math.max(0, goal - completed),
    unitLabel: 'días esta semana',
  };
}

export function incrementConstancyCounters(profile: MemberProfile): MemberProfile {
  return {
    ...profile,
    weeklyCompletedSessions: profile.weeklyCompletedSessions + 1,
    monthlyCompletedSessions: (profile.monthlyCompletedSessions ?? 0) + 1,
    annualCompletedSessions: (profile.annualCompletedSessions ?? 0) + 1,
  };
}

export function consumeActivityPackToken(
  packs: ActivityPack[],
  discipline: ClassDiscipline
): { updated: ActivityPack[]; consumed: boolean; remaining: number } {
  let consumed = false;
  let remaining = 0;
  const updated = packs.map((pack) => {
    if (pack.discipline !== discipline) return pack;
    const currentRemaining = Math.max(0, pack.totalClasses - pack.usedClasses);
    if (currentRemaining <= 0) {
      remaining = 0;
      return pack;
    }
    consumed = true;
    const nextUsed = Math.min(pack.totalClasses, pack.usedClasses + 1);
    remaining = Math.max(0, pack.totalClasses - nextUsed);
    return { ...pack, usedClasses: nextUsed };
  });
  return { updated, consumed, remaining };
}

export function refundActivityPackToken(
  packs: ActivityPack[],
  discipline: ClassDiscipline
): { updated: ActivityPack[]; refunded: boolean; remaining: number } {
  let refunded = false;
  let remaining = 0;
  const updated = packs.map((pack) => {
    if (pack.discipline !== discipline) return pack;
    if (pack.usedClasses <= 0) {
      remaining = pack.totalClasses;
      return pack;
    }
    refunded = true;
    const nextUsed = Math.max(0, pack.usedClasses - 1);
    remaining = Math.max(0, pack.totalClasses - nextUsed);
    return { ...pack, usedClasses: nextUsed };
  });
  return { updated, refunded, remaining };
}

export function redeemLoyaltyPoints(
  currentPoints: number,
  cost: number
): { success: boolean; remainingPoints: number } {
  if (cost <= 0 || currentPoints < cost) {
    return { success: false, remainingPoints: currentPoints };
  }
  return { success: true, remainingPoints: currentPoints - cost };
}

export function getOnDutyCoachId(date = new Date()): {
  coachId: 'coach-javi' | 'coach-joel';
  shiftLabel: string;
} {
  const hour = date.getHours();
  if (hour < 14 || (hour === 14 && date.getMinutes() < 30)) {
    return {
      coachId: 'coach-javi',
      shiftLabel: 'En sala ahora · Turno Mañana (07:00 – 14:30)',
    };
  }
  return {
    coachId: 'coach-joel',
    shiftLabel: 'En sala ahora · Turno Tarde (14:30 – 22:30)',
  };
}

export function encodeGymBroQrPayload(memberCode: string, alias: string): string {
  const cleanCode = memberCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'FD-000';
  const cleanAlias = alias.trim().replace(/[^a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ -]/g, '').slice(0, 32) || 'Socio';
  return `FD-BRO:${cleanCode}:${cleanAlias}`;
}

export function parseGymBroQrPayload(raw: string): {
  valid: boolean;
  memberCode?: string;
  alias?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false };
  if (trimmed.toUpperCase().startsWith('FD-BRO:')) {
    const parts = trimmed.split(':');
    const code = (parts[1] ?? '').trim().toUpperCase();
    const alias = parts.slice(2).join(':').trim();
    if (code.length >= 3) {
      return { valid: true, memberCode: code, alias: alias || code };
    }
  }
  if (/^FD-[A-Z0-9-]{2,20}$/i.test(trimmed)) {
    return { valid: true, memberCode: trimmed.toUpperCase(), alias: trimmed.toUpperCase() };
  }
  return { valid: false };
}

export interface GymBroExerciseRankEntry {
  alias: string;
  exerciseName: string;
  wins: number;
  points: number;
}

export function computeGymBroExerciseLeaderboard(
  challenges: PeerWorkoutChallenge[],
  exerciseFilter?: string
): GymBroExerciseRankEntry[] {
  const map = new Map<string, GymBroExerciseRankEntry>();
  for (const ch of challenges) {
    if (ch.status !== 'completado' || !ch.winnerAlias) continue;
    if (exerciseFilter && exerciseFilter !== 'todos' && ch.exerciseName !== exerciseFilter) {
      continue;
    }
    const key = `${ch.winnerAlias.toLowerCase()}::${ch.exerciseName.toLowerCase()}`;
    const existing = map.get(key);
    const pts = ch.pointsAwarded ?? 100;
    if (existing) {
      existing.wins += 1;
      existing.points += pts;
    } else {
      map.set(key, {
        alias: ch.winnerAlias,
        exerciseName: ch.exerciseName,
        wins: 1,
        points: pts,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.points - a.points || b.wins - a.wins);
}

export function isNewDumbbellChallengeLeader(
  existing: ChallengeAttempt[],
  candidate: Pick<ChallengeAttempt, 'weightKg' | 'durationSec'>
): boolean {
  if (existing.length === 0) return true;
  const top = [...existing].sort(
    (a, b) => b.weightKg - a.weightKg || b.durationSec - a.durationSec
  )[0];
  return (
    candidate.weightKg > top.weightKg ||
    (candidate.weightKg === top.weightKg && candidate.durationSec > top.durationSec)
  );
}

export function isNewStrengthLiftLeader(
  existing: StrengthLiftAttempt[],
  candidate: Pick<StrengthLiftAttempt, 'exercise' | 'weightKg' | 'reps'>
): boolean {
  const sameExercise = existing.filter((a) => a.exercise === candidate.exercise);
  if (sameExercise.length === 0) return true;
  const top = [...sameExercise].sort(
    (a, b) => b.weightKg - a.weightKg || b.reps - a.reps
  )[0];
  return (
    candidate.weightKg > top.weightKg ||
    (candidate.weightKg === top.weightKg && candidate.reps > top.reps)
  );
}

export function getDisplayAlias(
  alias?: string | null,
  fallbackName?: string | null
): string {
  const cleanAlias = (alias ?? '').trim();
  if (cleanAlias) return cleanAlias;
  const cleanName = (fallbackName ?? '').trim();
  if (!cleanName) return 'Socio';
  return cleanName.split(' ')[0] || cleanName;
}
