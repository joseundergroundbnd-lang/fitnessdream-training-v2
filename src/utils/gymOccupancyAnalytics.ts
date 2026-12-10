import { sanitizeMemberCode } from './qrPass';

export type AccessDirection = 'entrada' | 'salida';
export type AccessGateMode = 'auto' | 'entrada' | 'salida';

export interface AccessLogRecord {
  id: string;
  memberId: string;
  memberUid: string;
  memberName: string;
  memberCode: string;
  allowed: boolean;
  direction?: AccessDirection;
  createdAtLabel: string;
  createdAtMs: number;
}

export interface InsideMemberPresence {
  key: string;
  memberId: string;
  memberUid: string;
  memberName: string;
  memberCode: string;
  enteredAtMs: number;
  enteredAtLabel: string;
  minutesInside: number;
}

export interface LiveOccupancySummary {
  currentCount: number;
  maxCapacity: number;
  occupancyPct: number;
  level: 'bajo' | 'medio' | 'alto' | 'critico';
  todayEntriesCount: number;
  todayExitsCount: number;
  todayDeniedCount: number;
  currentlyInside: InsideMemberPresence[];
}

export interface HourlyTrafficBucket {
  hour: number;
  label: string;
  entriesCount: number;
  exitsCount: number;
  avgEntriesPerDay: number;
  severity: 'critica' | 'alta' | 'normal' | 'valle';
  staffingTip: string;
}

export interface HourlyTrafficAnalysis {
  range: 'hoy' | '7d' | '30d';
  buckets: HourlyTrafficBucket[];
  topCriticalHours: HourlyTrafficBucket[];
  busiestHour: HourlyTrafficBucket | null;
  quietestActiveHour: HourlyTrafficBucket | null;
  totalEntriesInRange: number;
  totalExitsInRange: number;
  activeDaysCount: number;
}

export const DEFAULT_GYM_MAX_CAPACITY = 120;
export const MAX_ACTIVE_STAY_MS = 4 * 60 * 60 * 1000; // 4 hours auto-expiration for unclosed sessions

function getLocalDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getCanonicalPresenceKey(memberId?: string, memberCode?: string): string {
  const code = memberCode ? sanitizeMemberCode(memberCode) : '';
  if (code && code !== 'FD-0001') return `code:${code}`;
  const id = (memberId || '').trim();
  if (id) return `id:${id}`;
  return `code:${code || 'UNKNOWN'}`;
}

export function normalizeAccessDirection(direction?: string): AccessDirection {
  return direction === 'salida' ? 'salida' : 'entrada';
}

/**
 * Determines whether a member's single static QR scan is an ENTRY or an EXIT:
 * - 'entrada': always entry (for a dedicated Entry Door reader)
 * - 'salida': always exit (for a dedicated Exit Door reader)
 * - 'auto': checks if this member is currently inside today (last allowed scan within 4h was 'entrada');
 *           if inside -> 'salida', otherwise -> 'entrada'.
 */
export function resolveSmartScanDirection(params: {
  mode: AccessGateMode;
  memberId: string;
  memberCode: string;
  recentLogs: AccessLogRecord[];
  nowMs?: number;
  maxStayMs?: number;
}): AccessDirection {
  if (params.mode === 'entrada') return 'entrada';
  if (params.mode === 'salida') return 'salida';

  const nowMs = params.nowMs ?? Date.now();
  const maxStayMs = params.maxStayMs ?? MAX_ACTIVE_STAY_MS;
  const todayKey = getLocalDayKey(nowMs);
  const targetKey = getCanonicalPresenceKey(params.memberId, params.memberCode);
  const targetCode = sanitizeMemberCode(params.memberCode);

  let latestMatch: AccessLogRecord | null = null;
  for (const log of params.recentLogs) {
    if (!log.allowed) continue;
    if (log.createdAtMs <= 0 || log.createdAtMs > nowMs + 60_000) continue;
    if (getLocalDayKey(log.createdAtMs) !== todayKey) continue;

    const sameMember =
      (params.memberId && log.memberId === params.memberId) ||
      (targetCode && sanitizeMemberCode(log.memberCode) === targetCode) ||
      getCanonicalPresenceKey(log.memberId, log.memberCode) === targetKey;

    if (!sameMember) continue;
    if (!latestMatch || log.createdAtMs > latestMatch.createdAtMs) {
      latestMatch = log;
    }
  }

  if (!latestMatch) return 'entrada';
  const lastDir = normalizeAccessDirection(latestMatch.direction);
  if (lastDir === 'entrada' && nowMs - latestMatch.createdAtMs <= maxStayMs) {
    return 'salida';
  }
  return 'entrada';
}

/**
 * Computes real-time live gym occupancy ("Aforo actual en sala") from today's turnstile logs.
 */
export function computeLiveOccupancy(
  logs: AccessLogRecord[],
  options?: { nowMs?: number; maxCapacity?: number; maxStayMs?: number }
): LiveOccupancySummary {
  const nowMs = options?.nowMs ?? Date.now();
  const maxCapacity = Math.max(10, Math.round(options?.maxCapacity ?? DEFAULT_GYM_MAX_CAPACITY));
  const maxStayMs = options?.maxStayMs ?? MAX_ACTIVE_STAY_MS;
  const todayKey = getLocalDayKey(nowMs);

  const todayLogs = logs
    .filter((l) => l.createdAtMs > 0 && getLocalDayKey(l.createdAtMs) === todayKey)
    .sort((a, b) => a.createdAtMs - b.createdAtMs);

  let todayEntriesCount = 0;
  let todayExitsCount = 0;
  let todayDeniedCount = 0;

  const insideMap = new Map<string, InsideMemberPresence>();

  for (const log of todayLogs) {
    if (!log.allowed) {
      todayDeniedCount += 1;
      continue;
    }
    const dir = normalizeAccessDirection(log.direction);
    const key = getCanonicalPresenceKey(log.memberId, log.memberCode);

    if (dir === 'entrada') {
      todayEntriesCount += 1;
      insideMap.set(key, {
        key,
        memberId: log.memberId,
        memberUid: log.memberUid,
        memberName: log.memberName,
        memberCode: log.memberCode,
        enteredAtMs: log.createdAtMs,
        enteredAtLabel: log.createdAtLabel,
        minutesInside: Math.max(0, Math.round((nowMs - log.createdAtMs) / 60_000)),
      });
    } else {
      todayExitsCount += 1;
      insideMap.delete(key);
    }
  }

  const currentlyInside: InsideMemberPresence[] = [];
  for (const entry of insideMap.values()) {
    if (nowMs - entry.enteredAtMs <= maxStayMs) {
      currentlyInside.push({
        ...entry,
        minutesInside: Math.max(0, Math.round((nowMs - entry.enteredAtMs) / 60_000)),
      });
    }
  }
  currentlyInside.sort((a, b) => b.enteredAtMs - a.enteredAtMs);

  const currentCount = currentlyInside.length;
  const occupancyPct = Math.min(100, Math.round((currentCount / maxCapacity) * 100));
  const level: LiveOccupancySummary['level'] =
    occupancyPct >= 80
      ? 'critico'
      : occupancyPct >= 55
        ? 'alto'
        : occupancyPct >= 25
          ? 'medio'
          : 'bajo';

  return {
    currentCount,
    maxCapacity,
    occupancyPct,
    level,
    todayEntriesCount,
    todayExitsCount,
    todayDeniedCount,
    currentlyInside,
  };
}

/**
 * Computes hourly traffic distribution (06:00–23:00) to clearly identify critical rush hours
 * for staff scheduling ("horas críticas para poner más empleados").
 */
export function computeHourlyTrafficAnalysis(
  logs: AccessLogRecord[],
  options?: { range?: 'hoy' | '7d' | '30d'; nowMs?: number }
): HourlyTrafficAnalysis {
  const range = options?.range ?? '7d';
  const nowMs = options?.nowMs ?? Date.now();
  const todayKey = getLocalDayKey(nowMs);
  const cutoffMs =
    range === 'hoy'
      ? 0
      : range === '7d'
        ? nowMs - 7 * 24 * 60 * 60 * 1000
        : nowMs - 30 * 24 * 60 * 60 * 1000;

  const filtered = logs.filter((l) => {
    if (!l.allowed || l.createdAtMs <= 0) return false;
    if (range === 'hoy') return getLocalDayKey(l.createdAtMs) === todayKey;
    return l.createdAtMs >= cutoffMs && l.createdAtMs <= nowMs + 60_000;
  });

  const activeDays = new Set<string>();
  const entriesByHour = new Map<number, number>();
  const exitsByHour = new Map<number, number>();

  for (let h = 6; h <= 23; h += 1) {
    entriesByHour.set(h, 0);
    exitsByHour.set(h, 0);
  }

  let totalEntriesInRange = 0;
  let totalExitsInRange = 0;

  for (const log of filtered) {
    const d = new Date(log.createdAtMs);
    const hour = Math.max(6, Math.min(23, d.getHours()));
    activeDays.add(getLocalDayKey(log.createdAtMs));
    const dir = normalizeAccessDirection(log.direction);
    if (dir === 'entrada') {
      totalEntriesInRange += 1;
      entriesByHour.set(hour, (entriesByHour.get(hour) ?? 0) + 1);
    } else {
      totalExitsInRange += 1;
      exitsByHour.set(hour, (exitsByHour.get(hour) ?? 0) + 1);
    }
  }

  const activeDaysCount = Math.max(1, activeDays.size);
  const maxEntries = Math.max(0, ...Array.from(entriesByHour.values()));

  const buckets: HourlyTrafficBucket[] = [];
  for (let h = 6; h <= 23; h += 1) {
    const entriesCount = entriesByHour.get(h) ?? 0;
    const exitsCount = exitsByHour.get(h) ?? 0;
    const avgEntriesPerDay = Math.round((entriesCount / activeDaysCount) * 10) / 10;
    const ratio = maxEntries > 0 ? entriesCount / maxEntries : 0;

    let severity: HourlyTrafficBucket['severity'] = 'valle';
    let staffingTip = 'Turno mínimo (1 persona / limpieza o mantenimiento)';

    if (entriesCount > 0 && ratio >= 0.75) {
      severity = 'critica';
      staffingTip = 'HORA CRÍTICA · Reforzar recepción y sala (+1 empleado)';
    } else if (entriesCount > 0 && ratio >= 0.45) {
      severity = 'alta';
      staffingTip = 'Afluencia alta · Mantener turno completo';
    } else if (entriesCount > 0) {
      severity = 'normal';
      staffingTip = 'Afluencia media · Turno estándar';
    }

    buckets.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      entriesCount,
      exitsCount,
      avgEntriesPerDay,
      severity,
      staffingTip,
    });
  }

  const nonZero = buckets
    .filter((b) => b.entriesCount > 0)
    .sort((a, b) => b.entriesCount - a.entriesCount || a.hour - b.hour);

  const topCriticalHours = nonZero.slice(0, 3);
  const busiestHour = nonZero[0] ?? null;
  const quietestActiveHour = nonZero.length > 0 ? nonZero[nonZero.length - 1] : null;

  return {
    range,
    buckets,
    topCriticalHours,
    busiestHour,
    quietestActiveHour,
    totalEntriesInRange,
    totalExitsInRange,
    activeDaysCount: activeDays.size,
  };
}
