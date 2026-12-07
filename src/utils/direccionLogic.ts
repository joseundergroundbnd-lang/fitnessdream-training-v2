import type {
  ActivityPack,
  ClassDiscipline,
  GymClassSession,
  MembershipTier,
  OnDutyCoachId,
  PurchasePointCategory,
  StaffTimeLog,
} from '../types/gym';
import { normalizeHardwareQrScan } from './qrScannerHid';

export interface MembershipPlanOption {
  tier:
    | 'Normal'
    | 'Trimestral'
    | 'Semestral'
    | 'Anual'
    | 'Jiu-Jitsu'
    | 'Boxeo'
    | 'Premium'
    | 'Pase 1 Día'
    | 'Pase 1 Semana';
  label: string;
  priceLabel: string;
  defaultMonthlyFee: number;
  summary: string;
  grantsToroMancuernasTokens?: number;
}

export const MEMBERSHIP_PLAN_CATALOG: MembershipPlanOption[] = [
  {
    tier: 'Normal',
    label: 'Gym Mensual',
    priceLabel: '45,00 € / mes',
    defaultMonthlyFee: 45,
    summary: 'Acceso libre sala Telju, cardio y vestuarios (Jubilado -10% · C. Seguridad -20%).',
  },
  {
    tier: 'Trimestral',
    label: 'Gym Trimestral',
    priceLabel: '115,00 € / 3 meses',
    defaultMonthlyFee: 115,
    summary: '3 meses completos de gimnasio con ahorro directo.',
  },
  {
    tier: 'Semestral',
    label: 'Gym Semestral',
    priceLabel: '205,00 € / 6 meses',
    defaultMonthlyFee: 205,
    summary: '6 meses completos de gimnasio con ahorro semestral.',
  },
  {
    tier: 'Anual',
    label: 'Gym Anual',
    priceLabel: '350,00 € / 12 meses',
    defaultMonthlyFee: 350,
    summary: '12 meses completos de gimnasio · mejor tarifa anual.',
  },
  {
    tier: 'Jiu-Jitsu',
    label: 'Cuota Mensual Jiu-Jitsu',
    priceLabel: '45,00 € / mes',
    defaultMonthlyFee: 45,
    summary: 'Clases mensuales de Jiu-Jitsu · Toro con Kimono.',
  },
  {
    tier: 'Boxeo',
    label: 'Cuota Mensual Boxeo',
    priceLabel: '45,00 € / mes',
    defaultMonthlyFee: 45,
    summary: 'Clases mensuales de Boxeo · Toro con Guantes.',
  },
  {
    tier: 'Premium',
    label: 'Membresía PREMIUM',
    priceLabel: '75,00 € / mes',
    defaultMonthlyFee: 75,
    summary: 'Gimnasio completo + 1 actividad a elegir (Jiu-Jitsu o Boxeo) · Toro Campeón.',
  },
  {
    tier: 'Pase 1 Día',
    label: 'Pase 1 Día · Toro Mancuernas',
    priceLabel: '10,00 € · 1 acceso',
    defaultMonthlyFee: 10,
    summary: '1 ficha Toro con Mancuernas · se descuenta al pasar por el torno QR.',
    grantsToroMancuernasTokens: 1,
  },
  {
    tier: 'Pase 1 Semana',
    label: 'Pase 1 Semana · Toro Mancuernas',
    priceLabel: '25,00 € · 7 accesos',
    defaultMonthlyFee: 25,
    summary: '7 fichas Toro con Mancuernas · descuenta 1 ficha cada día que entra.',
    grantsToroMancuernasTokens: 7,
  },
];

export interface ToroPackCatalogItem {
  id: 'toro-bjj' | 'toro-boxeo' | 'toro-jumping';
  discipline: ClassDiscipline;
  packTitle: string;
  priceLabel: string;
  avatarUrl: string;
  availableCounts: number[];
}

export const TORO_PACK_CATALOG: ToroPackCatalogItem[] = [
  {
    id: 'toro-bjj',
    discipline: 'Jiu-Jitsu',
    packTitle: 'Bono Toro Jiu-Jitsu',
    priceLabel: 'Precio por definir',
    avatarUrl: '/src/assets/images/toro_avatar_jiujitsu_1795893745555.jpg',
    availableCounts: [4, 8, 10],
  },
  {
    id: 'toro-boxeo',
    discipline: 'Boxeo',
    packTitle: 'Bono Toro Boxeo',
    priceLabel: 'Precio por definir',
    avatarUrl: '/src/assets/images/toro_avatar_boxeo_1795893746583.jpg',
    availableCounts: [4, 8, 10],
  },
  {
    id: 'toro-jumping',
    discipline: 'Jumping Fitness',
    packTitle: 'Bono Toro Jumping',
    priceLabel: 'Precio por definir',
    avatarUrl: '/src/assets/images/toro_avatar_jumping_1795893747787.jpg',
    availableCounts: [4, 8, 10],
  },
];

export function buildToroActivityPack(
  discipline: ClassDiscipline,
  totalClasses: number
): ActivityPack {
  const item =
    TORO_PACK_CATALOG.find((p) => p.discipline === discipline) ?? TORO_PACK_CATALOG[0];
  const safeTotal = Math.max(1, Math.min(50, Math.round(totalClasses)));
  return {
    discipline: item.discipline,
    packName: `${item.packTitle} (${safeTotal} clases)`,
    totalClasses: safeTotal,
    usedClasses: 0,
    avatarUrl: item.avatarUrl,
  };
}

export function formatSequentialMemberCode(memberNumber: number): string {
  const safe = Math.max(1, Math.min(999999, Math.floor(memberNumber)));
  return `FD-${String(safe).padStart(4, '0')}`;
}

export function extractNumberFromMemberCode(code?: string): number | null {
  if (!code) return null;
  const match = code.trim().match(/^FD-(\d{1,6})$/i);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function computeNextMemberNumber(
  members: Array<{ memberNumber?: number; memberCode?: string }>,
  configuredNext?: number
): number {
  let maxSeen = 0;
  for (const m of members) {
    if (typeof m.memberNumber === 'number' && Number.isFinite(m.memberNumber) && m.memberNumber >= 1) {
      maxSeen = Math.max(maxSeen, Math.floor(m.memberNumber));
    }
    const fromCode = extractNumberFromMemberCode(m.memberCode);
    if (fromCode !== null) {
      maxSeen = Math.max(maxSeen, fromCode);
    }
  }
  if (maxSeen > 0) {
    return maxSeen + 1;
  }
  const fromConfig =
    typeof configuredNext === 'number' && Number.isFinite(configuredNext) && configuredNext >= 1
      ? Math.floor(configuredNext)
      : 1;
  return Math.max(1, fromConfig);
}

function normalizeMemberLookupText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isJoseMartinezCerveraRecord(member: { id: string; name: string }): boolean {
  if (member.id === 'real_jose_cervera') return true;
  const norm = normalizeMemberLookupText(member.name);
  return norm.includes('jose') && norm.includes('cervera');
}

export interface CorrelativeMemberAssignment {
  id: string;
  memberNumber: number;
  memberCode: string;
  changed: boolean;
}

/**
 * Assigns strictly correlative member numbers starting at 1 (FD-0001),
 * always guaranteeing José Martínez Cervera holds #1 (FD-0001).
 */
export function computeCorrelativeMemberRenumbering<
  T extends { id: string; name: string; memberNumber?: number; memberCode?: string }
>(members: T[]): { assignments: CorrelativeMemberAssignment[]; nextMemberNumber: number } {
  if (members.length === 0) {
    return { assignments: [], nextMemberNumber: 1 };
  }

  const ordered = [...members].sort((a, b) => {
    const aIsFounderOne = isJoseMartinezCerveraRecord(a);
    const bIsFounderOne = isJoseMartinezCerveraRecord(b);
    if (aIsFounderOne && !bIsFounderOne) return -1;
    if (!aIsFounderOne && bIsFounderOne) return 1;

    const aNum =
      typeof a.memberNumber === 'number' && a.memberNumber >= 1
        ? a.memberNumber
        : (extractNumberFromMemberCode(a.memberCode) ?? Number.MAX_SAFE_INTEGER);
    const bNum =
      typeof b.memberNumber === 'number' && b.memberNumber >= 1
        ? b.memberNumber
        : (extractNumberFromMemberCode(b.memberCode) ?? Number.MAX_SAFE_INTEGER);
    if (aNum !== bNum) return aNum - bNum;
    return normalizeMemberLookupText(a.name).localeCompare(normalizeMemberLookupText(b.name));
  });

  const assignments: CorrelativeMemberAssignment[] = ordered.map((member, index) => {
    const nextNum = index + 1;
    const nextCode = formatSequentialMemberCode(nextNum);
    const changed = member.memberNumber !== nextNum || member.memberCode !== nextCode;
    return {
      id: member.id,
      memberNumber: nextNum,
      memberCode: nextCode,
      changed,
    };
  });

  return {
    assignments,
    nextMemberNumber: ordered.length + 1,
  };
}

export function isLikelyNonGoogleEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  const atIndex = clean.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === clean.length - 1) return false;
  const domain = clean.slice(atIndex + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') return false;
  return (
    domain.includes('hotmail.') ||
    domain.includes('outlook.') ||
    domain.includes('live.') ||
    domain.includes('msn.') ||
    domain.includes('yahoo.') ||
    domain.includes('icloud.') ||
    domain.includes('me.com') ||
    domain.includes('proton') ||
    domain.includes('gmx.') ||
    domain.includes('telefonica.') ||
    domain.includes('terra.')
  );
}

export function getOnDutyCoachDisplayLabel(onDutyCoachId: OnDutyCoachId): string {
  switch (onDutyCoachId) {
    case 'coach-javi':
      return 'Coach Javi Busta en sala';
    case 'coach-joel':
      return 'Coach Joel en sala';
    case 'coach-miguel':
      return 'Coach Miguel en sala';
    case 'ambos':
      return 'Javi, Joel y Miguel en sala';
    case 'ninguno':
      return 'Sin coach presencial ahora (solicitud asíncrona)';
  }
}

export function formatMembershipDisplay(tier: MembershipTier, monthlyFee: number): {
  planLabel: string;
  priceText: string;
  includesClassesLabel: string;
} {
  const formattedEuro = `${monthlyFee.toFixed(2).replace('.', ',')} €`;
  const priceText = monthlyFee > 0 ? `${formattedEuro}/mes` : 'Precio por definir';
  if (tier === 'Trimestral') {
    return {
      planLabel: 'Gym Trimestral',
      priceText: monthlyFee > 0 ? `${formattedEuro} / trimestre` : '115,00 € / trimestre',
      includesClassesLabel: '3 meses acceso completo sala Telju y cardio',
    };
  }
  if (tier === 'Semestral') {
    return {
      planLabel: 'Gym Semestral',
      priceText: monthlyFee > 0 ? `${formattedEuro} / semestre` : '205,00 € / 6 meses',
      includesClassesLabel: '6 meses acceso completo sala Telju y cardio',
    };
  }
  if (tier === 'Anual') {
    return {
      planLabel: 'Gym Anual',
      priceText: monthlyFee > 0 ? `${formattedEuro} / año` : '350,00 € / 12 meses',
      includesClassesLabel: '12 meses acceso completo sala Telju y cardio',
    };
  }
  if (tier === 'Jiu-Jitsu') {
    return {
      planLabel: 'Cuota Jiu-Jitsu',
      priceText: monthlyFee > 0 ? `${formattedEuro}/mes` : '45,00 €/mes',
      includesClassesLabel: 'Clases mensuales de Jiu-Jitsu · Toro con Kimono',
    };
  }
  if (tier === 'Boxeo') {
    return {
      planLabel: 'Cuota Boxeo',
      priceText: monthlyFee > 0 ? `${formattedEuro}/mes` : '45,00 €/mes',
      includesClassesLabel: 'Clases mensuales de Boxeo · Toro con Guantes',
    };
  }
  if (tier === 'Pase 1 Día') {
    return {
      planLabel: 'Pase 1 Día',
      priceText: monthlyFee > 0 ? formattedEuro : '10,00 €',
      includesClassesLabel: '1 ficha Toro con Mancuernas (descuenta al entrar)',
    };
  }
  if (tier === 'Pase 1 Semana') {
    return {
      planLabel: 'Pase 1 Semana',
      priceText: monthlyFee > 0 ? formattedEuro : '25,00 €',
      includesClassesLabel: '7 fichas Toro con Mancuernas (1 por entrada)',
    };
  }
  if (tier === 'Premium') {
    return {
      planLabel: 'Membresía PREMIUM',
      priceText: monthlyFee > 0 ? `${formattedEuro}/mes` : '75,00 €/mes',
      includesClassesLabel: 'Gimnasio completo + 1 actividad a elegir (Jiu-Jitsu o Boxeo)',
    };
  }
  if (tier === 'Solo Bonos') {
    return {
      planLabel: 'Solo Bonos Toro',
      priceText: monthlyFee > 0 ? priceText : 'Pago por bono',
      includesClassesLabel: 'Acceso mediante Bonos Toro activos',
    };
  }
  if (tier === 'Normal') {
    return {
      planLabel: 'Gym Mensual',
      priceText: monthlyFee > 0 ? priceText : '45,00 €/mes',
      includesClassesLabel: 'Acceso sala Telju y zona cardio',
    };
  }
  return {
    planLabel: tier,
    priceText,
    includesClassesLabel: 'Cuota activa FitnessDreams Benidorm',
  };
}

// ---------------------------------------------------------------------------
// Employee QR & Mandatory Legal Time Clock (Control Horario)
// ---------------------------------------------------------------------------

export function buildStaffQrPayload(employeeId: string, employeeName: string): string {
  const cleanId = employeeId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanName = employeeName.trim().slice(0, 60);
  return `FD:STAFF:${cleanId}|${cleanName}`;
}

export interface ParsedStaffQr {
  employeeId: string;
  employeeName: string;
}

export function parseStaffQrPayload(raw: string): ParsedStaffQr | null {
  const trimmed = normalizeHardwareQrScan(raw);
  if (!trimmed.toUpperCase().startsWith('FD:STAFF:')) return null;
  const payload = trimmed.slice('FD:STAFF:'.length).trim();
  const [idPart, namePart] = payload.split('|');
  const employeeId = (idPart || '').trim();
  if (!employeeId || !/^[a-zA-Z0-9_-]{2,64}$/.test(employeeId)) return null;
  const employeeName = (namePart || employeeId).trim();
  return { employeeId, employeeName };
}

export function computeShiftMinutes(clockInIso: string, clockOutIso: string): number {
  const start = Date.parse(clockInIso);
  const end = Date.parse(clockOutIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.min(1440, Math.round((end - start) / 60000));
}

export function formatMinutesAsHours(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function isEndOfMonthAttendanceReminder(referenceDate: Date = new Date()): {
  isLastDay: boolean;
  isReminderWindow: boolean;
  daysLeftInMonth: number;
  yearMonth: string;
  monthLabel: string;
} {
  const year = referenceDate.getFullYear();
  const monthIdx = referenceDate.getMonth();
  const lastDayOfMonth = new Date(year, monthIdx + 1, 0).getDate();
  const currentDay = referenceDate.getDate();
  const daysLeftInMonth = Math.max(0, lastDayOfMonth - currentDay);
  const yearMonth = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthNames = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  return {
    isLastDay: daysLeftInMonth === 0,
    isReminderWindow: daysLeftInMonth <= 2,
    daysLeftInMonth,
    yearMonth,
    monthLabel: `${monthNames[monthIdx]} ${year}`,
  };
}

function escapeCsvCell(value: string | number): string {
  const text = String(value ?? '');
  if (text.includes(';') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildMonthlyStaffAttendanceCsv(
  logs: StaffTimeLog[],
  yearMonth: string
): string {
  const filtered = logs
    .filter((l) => l.dateIso.startsWith(yearMonth))
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.clockInIso.localeCompare(b.clockInIso));

  const lines: string[] = [
    'Fecha;Empleado;Puesto;Entrada;Salida;Minutos Trabajados;Horas Trabajadas;Origen',
  ];

  const totalsByEmployee = new Map<string, { name: string; role: string; minutes: number; shifts: number }>();

  for (const log of filtered) {
    lines.push(
      [
        escapeCsvCell(log.dateIso),
        escapeCsvCell(log.employeeName),
        escapeCsvCell(log.employeeRole),
        escapeCsvCell(log.clockInLabel),
        escapeCsvCell(log.clockOutLabel || 'En turno'),
        escapeCsvCell(log.workedMinutes),
        escapeCsvCell(formatMinutesAsHours(log.workedMinutes)),
        escapeCsvCell(log.source === 'qr' ? 'QR Torno' : 'Dirección'),
      ].join(';')
    );

    const prev = totalsByEmployee.get(log.employeeId) ?? {
      name: log.employeeName,
      role: log.employeeRole,
      minutes: 0,
      shifts: 0,
    };
    prev.minutes += log.workedMinutes;
    prev.shifts += 1;
    totalsByEmployee.set(log.employeeId, prev);
  }

  lines.push('');
  lines.push(`RESUMEN MENSUAL (${yearMonth});Empleado;Puesto;Jornadas;Minutos Totales;Horas Totales`);
  for (const summary of totalsByEmployee.values()) {
    lines.push(
      [
        escapeCsvCell(yearMonth),
        escapeCsvCell(summary.name),
        escapeCsvCell(summary.role),
        escapeCsvCell(summary.shifts),
        escapeCsvCell(summary.minutes),
        escapeCsvCell(formatMinutesAsHours(summary.minutes)),
      ].join(';')
    );
  }

  // UTF-8 BOM for clean Excel opening on Windows & Mac
  return `\uFEFF${lines.join('\n')}`;
}

// ---------------------------------------------------------------------------
// Purchase Points Calculator (Store / Fit Cafe / Merch QR Mode)
// ---------------------------------------------------------------------------

export function calculatePurchasePoints(
  eurosAmount: number,
  category: PurchasePointCategory
): number {
  if (!Number.isFinite(eurosAmount) || eurosAmount <= 0) return 0;
  const multiplier = category === 'Merchandising' ? 12 : 10;
  return Math.max(5, Math.round(eurosAmount * multiplier));
}

// ---------------------------------------------------------------------------
// Class Demand (<20% Alert + Top Demanded) & Operational Alerts Panel
// ---------------------------------------------------------------------------

export interface ClassOccupancyMetric {
  session: GymClassSession;
  occupancyPct: number;
  spotsLeft: number;
}

export function getLowDemandClasses(
  classes: GymClassSession[],
  thresholdPct: number = 20
): ClassOccupancyMetric[] {
  return classes
    .map((session) => {
      const occupancyPct =
        session.capacity > 0 ? Math.round((session.bookedCount / session.capacity) * 100) : 0;
      return {
        session,
        occupancyPct,
        spotsLeft: Math.max(0, session.capacity - session.bookedCount),
      };
    })
    .filter((item) => item.occupancyPct < thresholdPct)
    .sort((a, b) => a.occupancyPct - b.occupancyPct);
}

export function getFullOrNearFullClasses(
  classes: GymClassSession[],
  thresholdPct: number = 85
): ClassOccupancyMetric[] {
  return classes
    .map((session) => {
      const occupancyPct =
        session.capacity > 0 ? Math.round((session.bookedCount / session.capacity) * 100) : 0;
      return {
        session,
        occupancyPct,
        spotsLeft: Math.max(0, session.capacity - session.bookedCount),
      };
    })
    .filter((item) => item.occupancyPct >= thresholdPct)
    .sort((a, b) => b.occupancyPct - a.occupancyPct);
}

export function getTopDemandedClasses(
  classes: GymClassSession[],
  limit: number = 5
): ClassOccupancyMetric[] {
  return classes
    .map((session) => {
      const occupancyPct =
        session.capacity > 0 ? Math.round((session.bookedCount / session.capacity) * 100) : 0;
      return {
        session,
        occupancyPct,
        spotsLeft: Math.max(0, session.capacity - session.bookedCount),
      };
    })
    .sort((a, b) => b.occupancyPct - a.occupancyPct || b.session.bookedCount - a.session.bookedCount)
    .slice(0, limit);
}

export interface OperationalAlertItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'riesgo' | 'impagos' | 'clases-llenas' | 'clases-baja-demanda' | 'fichaje-mensual';
  title: string;
  detail: string;
  count: number;
  actionTab: 'usuarios' | 'estadisticas' | 'fichajes';
  actionLabel: string;
}

export function buildClubOperationalAlerts(params: {
  atRiskMembersCount: number;
  pendingFeesCount: number;
  classes: GymClassSession[];
  referenceDate?: Date;
}): OperationalAlertItem[] {
  const alerts: OperationalAlertItem[] = [];
  const fullClasses = getFullOrNearFullClasses(params.classes, 85);
  const lowDemandClasses = getLowDemandClasses(params.classes, 20);
  const monthReminder = isEndOfMonthAttendanceReminder(params.referenceDate);

  if (params.pendingFeesCount > 0) {
    alerts.push({
      id: 'alert-impagos',
      severity: 'critical',
      category: 'impagos',
      title: `${params.pendingFeesCount} socio${params.pendingFeesCount === 1 ? '' : 's'} con cuota pendiente`,
      detail: 'El torno QR bloqueará su acceso hasta regularizar el pago en recepción.',
      count: params.pendingFeesCount,
      actionTab: 'usuarios',
      actionLabel: 'Revisar cuotas',
    });
  }

  if (params.atRiskMembersCount > 0) {
    alerts.push({
      id: 'alert-riesgo',
      severity: 'warning',
      category: 'riesgo',
      title: `${params.atRiskMembersCount} socio${params.atRiskMembersCount === 1 ? '' : 's'} en riesgo (+10 días sin venir)`,
      detail: 'Contacta por chat de recepción o WhatsApp para reactivar su asistencia.',
      count: params.atRiskMembersCount,
      actionTab: 'estadisticas',
      actionLabel: 'Ver retención',
    });
  }

  if (fullClasses.length > 0) {
    const top = fullClasses[0];
    alerts.push({
      id: 'alert-clases-llenas',
      severity: 'warning',
      category: 'clases-llenas',
      title: `${fullClasses.length} clase${fullClasses.length === 1 ? '' : 's'} casi llena${fullClasses.length === 1 ? '' : 's'} (≥85%)`,
      detail: `Destaca ${top.session.title} (${top.session.day} ${top.session.time}) al ${top.occupancyPct}% de aforo.`,
      count: fullClasses.length,
      actionTab: 'estadisticas',
      actionLabel: 'Ver demanda',
    });
  }

  if (lowDemandClasses.length > 0) {
    const lowest = lowDemandClasses[0];
    alerts.push({
      id: 'alert-baja-demanda',
      severity: 'critical',
      category: 'clases-baja-demanda',
      title: `${lowDemandClasses.length} clase${lowDemandClasses.length === 1 ? '' : 's'} por debajo del 20% de ocupación`,
      detail: `${lowest.session.title} (${lowest.session.day} ${lowest.session.time}) está al ${lowest.occupancyPct}%. Valora cambiar horario o sustituirla.`,
      count: lowDemandClasses.length,
      actionTab: 'estadisticas',
      actionLabel: 'Revisar clases <20%',
    });
  }

  if (monthReminder.isReminderWindow) {
    alerts.push({
      id: 'alert-fichaje-fin-mes',
      severity: monthReminder.isLastDay ? 'critical' : 'info',
      category: 'fichaje-mensual',
      title: monthReminder.isLastDay
        ? `Hoy es último día de ${monthReminder.monthLabel}: descarga el registro horario`
        : `Fin de mes próximo (${monthReminder.daysLeftInMonth}d): prepara el fichero de fichajes`,
      detail: 'Obligatorio por ley guardar el resumen mensual de entrada y salida de empleados.',
      count: 1,
      actionTab: 'fichajes',
      actionLabel: 'Descargar CSV mensual',
    });
  }

  return alerts;
}
