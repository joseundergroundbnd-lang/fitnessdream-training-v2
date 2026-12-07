import type { ClassDiscipline, GymClassSession } from '../types/gym';

export type MartialCoachDiscipline = 'Jiu-Jitsu' | 'Boxeo';
export type DisciplineCoachId = 'coach-jiujitsu' | 'coach-boxeo';

export const WEEK_DAYS_MON_SAT: GymClassSession['day'][] = [
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
];

export const MORNING_CLASS_TIMES = ['09:00', '10:00', '11:00', '12:00'] as const;
export const AFTERNOON_CLASS_TIMES = ['16:00', '17:15', '18:30', '19:45', '21:00'] as const;
export const ALL_DAILY_CLASS_TIMES = [...MORNING_CLASS_TIMES, ...AFTERNOON_CLASS_TIMES] as const;

export const DISCIPLINE_REMINDER_HOUR_OPTIONS = [1, 2, 3, 4, 6, 12] as const;

export interface DisciplineCoachSettings {
  reminderHoursBefore: number;
  autoReplyEnabled: boolean;
  autoReplyText: string;
}

export interface MonthlyCalendarCell {
  dateIso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dayLabel: GymClassSession['day'] | 'Dom';
  classCount: number;
  totalBooked: number;
}

interface SlotTemplate {
  time: string;
  durationMin: number;
  title: string;
  level: GymClassSession['level'];
  description: string;
  capacity: number;
  baseBooked: number;
}

const DAY_SLUG_MAP: Record<GymClassSession['day'], string> = {
  Lun: 'lun',
  Mar: 'mar',
  Mié: 'mie',
  Jue: 'jue',
  Vie: 'vie',
  Sáb: 'sab',
};

const JIUJITSU_DAILY_SLOTS: SlotTemplate[] = [
  // Mañana: 09:00 a 13:00 (4 clases)
  {
    time: '09:00',
    durationMin: 60,
    title: 'BJJ Fundamentos (Gi)',
    level: 'Todos los niveles',
    description: 'Postura, guardia básica, escapes y control posicional con kimono en tatami SIN EGO.',
    capacity: 18,
    baseBooked: 8,
  },
  {
    time: '10:00',
    durationMin: 60,
    title: 'BJJ Guardia & Pasajes (Gi)',
    level: 'Todos los niveles',
    description: 'Secuencias técnicas de paso de guardia, raspes y transiciones fluidas con kimono.',
    capacity: 18,
    baseBooked: 10,
  },
  {
    time: '11:00',
    durationMin: 60,
    title: 'Jiu-Jitsu No-Gi Grappling',
    level: 'Intermedio / Avanzado',
    description: 'Derribos seguros, control de muñecas y finalizaciones rápidas sin kimono.',
    capacity: 18,
    baseBooked: 7,
  },
  {
    time: '12:00',
    durationMin: 60,
    title: 'BJJ Técnica & Sparring Suave',
    level: 'Todos los niveles',
    description: 'Drills técnicos específicos y rondas controladas para consolidar lo aprendido.',
    capacity: 18,
    baseBooked: 9,
  },
  // Tarde: 16:00 a 22:00 (5 clases)
  {
    time: '16:00',
    durationMin: 65,
    title: 'BJJ Iniciación & Base (Gi)',
    level: 'Iniciación',
    description: 'Clase guiada paso a paso para dominar agarres, caídas y defensas esenciales.',
    capacity: 18,
    baseBooked: 9,
  },
  {
    time: '17:15',
    durationMin: 65,
    title: 'BJJ Técnica SIN EGO (Gi)',
    level: 'Todos los niveles',
    description: 'Trabajo estructurado de sumisiones, control lateral y toma de espalda.',
    capacity: 18,
    baseBooked: 12,
  },
  {
    time: '18:30',
    durationMin: 65,
    title: 'Gi Avanzado & Rodaje',
    level: 'Intermedio / Avanzado',
    description: 'Estrategia de combate, encadenamiento de ataques y sparring de alta calidad.',
    capacity: 18,
    baseBooked: 14,
  },
  {
    time: '19:45',
    durationMin: 65,
    title: 'No-Gi & Sumisiones',
    level: 'Todos los niveles',
    description: 'Grappling dinámico sin kimono enfocado en presión, transiciones y control.',
    capacity: 18,
    baseBooked: 13,
  },
  {
    time: '21:00',
    durationMin: 60,
    title: 'Open Mat & Sparring SIN EGO',
    level: 'Todos los niveles',
    description: 'Rondas libres supervisadas por Sensei Pepe y resolución de dudas en tatami.',
    capacity: 20,
    baseBooked: 11,
  },
];

const BOXEO_DAILY_SLOTS: SlotTemplate[] = [
  // Mañana: 09:00 a 13:00 (4 clases)
  {
    time: '09:00',
    durationMin: 60,
    title: 'Boxeo Técnico & Guardia',
    level: 'Todos los niveles',
    description: 'Desplazamientos, jab-cross limpio, esquivas y escuela de combate.',
    capacity: 14,
    baseBooked: 7,
  },
  {
    time: '10:00',
    durationMin: 60,
    title: 'Boxeo Saco Pesado & Cardio',
    level: 'Todos los niveles',
    description: 'Asaltos intensos de combinaciones en saco pesado y acondicionamiento físico.',
    capacity: 14,
    baseBooked: 9,
  },
  {
    time: '11:00',
    durationMin: 60,
    title: 'Boxing Fit Funcional',
    level: 'Iniciación',
    description: 'Sin contacto directo: técnica limpia, coordinación de piernas y descarga total.',
    capacity: 14,
    baseBooked: 8,
  },
  {
    time: '12:00',
    durationMin: 60,
    title: 'Boxeo Manoplas & Precisión',
    level: 'Todos los niveles',
    description: 'Trabajo por parejas con manoplas, defensa activa y reflejos defensivos.',
    capacity: 14,
    baseBooked: 6,
  },
  // Tarde: 16:00 a 22:00 (5 clases)
  {
    time: '16:00',
    durationMin: 60,
    title: 'Escuela de Boxeo Iniciación',
    level: 'Iniciación',
    description: 'Vendaje, guardia cerrada, golpeo recto y desplazamiento básico en ring.',
    capacity: 14,
    baseBooked: 8,
  },
  {
    time: '17:15',
    durationMin: 60,
    title: 'Boxeo Combinaciones & Saco',
    level: 'Todos los niveles',
    description: 'Series encadenadas a zona media y alta con ritmo de combate profesional.',
    capacity: 14,
    baseBooked: 10,
  },
  {
    time: '18:30',
    durationMin: 60,
    title: 'Boxeo Técnico & Manoplas',
    level: 'Todos los niveles',
    description: 'Contragolpeo, ángulos de salida y potencia controlada con Coach Diego.',
    capacity: 14,
    baseBooked: 11,
  },
  {
    time: '19:45',
    durationMin: 60,
    title: 'Sparring Controlado & Ring',
    level: 'Intermedio / Avanzado',
    description: 'Lectura de distancia, bloqueos y asaltos guiados bajo supervisión técnica.',
    capacity: 12,
    baseBooked: 9,
  },
  {
    time: '21:00',
    durationMin: 60,
    title: 'Boxing Night Burn & Saco',
    level: 'Todos los niveles',
    description: 'Última sesión del día: saco, comba, core de boxeador y descarga máxima.',
    capacity: 14,
    baseBooked: 8,
  },
];

const JUMPING_DAILY_SLOTS: SlotTemplate[] = [
  // Mañana: 09:00 a 13:00 (4 clases)
  {
    time: '09:00',
    durationMin: 50,
    title: 'Body Jump Morning Power',
    level: 'Todos los niveles',
    description: 'Cardio explosivo en cama elástica protegiendo rodillas y espalda baja.',
    capacity: 16,
    baseBooked: 9,
  },
  {
    time: '10:00',
    durationMin: 50,
    title: 'Jumping Core & Glúteo',
    level: 'Todos los niveles',
    description: 'Intervalos en trampolín combinados con tonificación de glúteo y abdomen.',
    capacity: 16,
    baseBooked: 11,
  },
  {
    time: '11:00',
    durationMin: 50,
    title: 'Jumping Cardio Burn',
    level: 'Iniciación',
    description: 'Coreografías accesibles y alta quema calórica sin impacto articular.',
    capacity: 16,
    baseBooked: 8,
  },
  {
    time: '12:00',
    durationMin: 50,
    title: 'Jumping HIIT Express',
    level: 'Todos los niveles',
    description: 'Bloques metabólicos rápidos con picos de intensidad y recuperación activa.',
    capacity: 16,
    baseBooked: 7,
  },
  // Tarde: 16:00 a 22:00 (5 clases)
  {
    time: '16:00',
    durationMin: 50,
    title: 'Body Jump Iniciación',
    level: 'Iniciación',
    description: 'Domina el rebote, la postura y el ritmo en cama elástica desde cero.',
    capacity: 16,
    baseBooked: 8,
  },
  {
    time: '17:15',
    durationMin: 50,
    title: 'Jumping Cardio & Piernas',
    level: 'Todos los niveles',
    description: 'Resistencia aeróbica y trabajo intenso de tren inferior sobre trampolín.',
    capacity: 16,
    baseBooked: 11,
  },
  {
    time: '18:30',
    durationMin: 50,
    title: 'Body Jump Power',
    level: 'Todos los niveles',
    description: 'Sesión estrella de alta energía con música electrónica FitnessDreams.',
    capacity: 16,
    baseBooked: 13,
  },
  {
    time: '19:45',
    durationMin: 50,
    title: 'Jumping Core & Sculpt',
    level: 'Todos los niveles',
    description: 'Rebote dinámico más bloque final de estabilidad de core y fuerza.',
    capacity: 16,
    baseBooked: 12,
  },
  {
    time: '21:00',
    durationMin: 50,
    title: 'Body Jump Neon Night',
    level: 'Todos los niveles',
    description: 'Cierre del día con luces LED, ritmo constante y máxima adrenalina.',
    capacity: 16,
    baseBooked: 10,
  },
];

export function isMorningClassTime(time: string): boolean {
  const [hhStr] = time.split(':');
  const hh = Number.parseInt(hhStr || '0', 10);
  return hh < 14;
}

export function generateFullWeeklyClassSchedule(): GymClassSession[] {
  const result: GymClassSession[] = [];

  const configs: Array<{
    discipline: ClassDiscipline;
    prefix: string;
    instructor: string;
    slots: SlotTemplate[];
  }> = [
    {
      discipline: 'Jiu-Jitsu',
      prefix: 'jj',
      instructor: 'Sensei Pepe (SIN EGO BJJ)',
      slots: JIUJITSU_DAILY_SLOTS,
    },
    {
      discipline: 'Boxeo',
      prefix: 'bx',
      instructor: 'Coach Diego Morales',
      slots: BOXEO_DAILY_SLOTS,
    },
    {
      discipline: 'Jumping Fitness',
      prefix: 'jp',
      instructor: 'Sofía Herrero',
      slots: JUMPING_DAILY_SLOTS,
    },
  ];

  configs.forEach(({ discipline, prefix, instructor, slots }) => {
    WEEK_DAYS_MON_SAT.forEach((day) => {
      const daySlug = DAY_SLUG_MAP[day];
      slots.forEach((slot) => {
        const timeSlug = slot.time.replace(':', '');
        result.push({
          id: `cls-${prefix}-${daySlug}-${timeSlug}`,
          discipline,
          title: slot.title,
          instructor,
          day,
          time: slot.time,
          durationMin: slot.durationMin,
          capacity: slot.capacity,
          bookedCount: 0,
          isBookedByUser: false,
          level: slot.level,
          description: slot.description,
        });
      });
    });
  });

  return result;
}

export interface MinimalLiveClassBooking {
  classId: string;
  memberId: string;
  status: 'confirmada' | 'anulada';
  createdAtMs?: number;
}

/**
 * Reconciles every class session's bookedCount strictly from REAL confirmed bookings
 * (Firestore liveClassBookings + any local offline isBookedByUser flag).
 * Never injects fictitious or seeded dummy counts.
 */
export function reconcileRealClassBookings(
  classes: GymClassSession[],
  liveBookings: MinimalLiveClassBooking[],
  currentUserUid?: string | null
): GymClassSession[] {
  const membersByClass = new Map<string, Set<string>>();
  for (const b of liveBookings) {
    if (b.status !== 'confirmada') continue;
    let set = membersByClass.get(b.classId);
    if (!set) {
      set = new Set<string>();
      membersByClass.set(b.classId, set);
    }
    set.add(b.memberId);
  }

  return classes.map((session) => {
    const confirmedMembers = membersByClass.get(session.id);
    const liveCount = confirmedMembers ? confirmedMembers.size : 0;
    const isInLiveAsCurrentUser = Boolean(
      currentUserUid && confirmedMembers?.has(currentUserUid)
    );
    const isBookedByUser = isInLiveAsCurrentUser || Boolean(session.isBookedByUser);
    const localExtra = isBookedByUser && !isInLiveAsCurrentUser ? 1 : 0;
    return {
      ...session,
      bookedCount: Math.min(session.capacity, liveCount + localExtra),
      isBookedByUser,
    };
  });
}

export type AttendanceChartPeriod = 'dia' | 'semana' | 'mes';

export interface AttendanceBarDatum {
  id: string;
  label: string;
  sublabel: string;
  booked: number;
  capacity: number;
  occupancyPct: number;
  isHighest: boolean;
  isLowest: boolean;
}

export interface ClassAttendanceAnalyticsResult {
  period: AttendanceChartPeriod;
  bars: AttendanceBarDatum[];
  totalBookings: number;
  totalCapacity: number;
  avgOccupancyPct: number;
  highestSlot: AttendanceBarDatum | null;
  lowestSlot: AttendanceBarDatum | null;
}

export function computeClassAttendanceAnalytics(params: {
  classes: GymClassSession[];
  liveBookings: MinimalLiveClassBooking[];
  period: AttendanceChartPeriod;
  discipline?: ClassDiscipline | 'ALL';
  selectedDay?: GymClassSession['day'];
  referenceDate?: Date;
}): ClassAttendanceAnalyticsResult {
  const {
    classes,
    liveBookings,
    period,
    discipline = 'ALL',
    selectedDay = 'Lun',
    referenceDate = new Date(),
  } = params;

  const scopedClasses =
    discipline === 'ALL' ? classes : classes.filter((c) => c.discipline === discipline);
  const scopedClassIds = new Set(scopedClasses.map((c) => c.id));

  let rawBars: Array<{
    id: string;
    label: string;
    sublabel: string;
    booked: number;
    capacity: number;
  }> = [];

  if (period === 'dia') {
    const dayClasses = scopedClasses
      .filter((c) => c.day === selectedDay)
      .sort((a, b) => a.time.localeCompare(b.time));

    if (discipline === 'ALL') {
      // Aggregate across all disciplines per time slot on that day
      const byTime = new Map<
        string,
        { booked: number; capacity: number; count: number }
      >();
      for (const s of dayClasses) {
        const cur = byTime.get(s.time) ?? { booked: 0, capacity: 0, count: 0 };
        cur.booked += s.bookedCount;
        cur.capacity += s.capacity;
        cur.count += 1;
        byTime.set(s.time, cur);
      }
      rawBars = Array.from(byTime.entries())
        .sort(([t1], [t2]) => t1.localeCompare(t2))
        .map(([time, agg]) => ({
          id: `${selectedDay}_${time}`,
          label: time,
          sublabel: `${selectedDay} · ${agg.count} clases`,
          booked: agg.booked,
          capacity: agg.capacity,
        }));
    } else {
      rawBars = dayClasses.map((s) => ({
        id: s.id,
        label: s.time,
        sublabel: s.title,
        booked: s.bookedCount,
        capacity: s.capacity,
      }));
    }
  } else if (period === 'semana') {
    rawBars = WEEK_DAYS_MON_SAT.map((day) => {
      const dayClasses = scopedClasses.filter((c) => c.day === day);
      const booked = dayClasses.reduce((sum, s) => sum + s.bookedCount, 0);
      const capacity = dayClasses.reduce((sum, s) => sum + s.capacity, 0);
      return {
        id: `week_${day}`,
        label: day,
        sublabel: `${dayClasses.length} clases`,
        booked,
        capacity,
      };
    });
  } else {
    // 'mes': 4 weeks of current month using liveBookings timestamps + current week local bookings
    const year = referenceDate.getFullYear();
    const month = referenceDate.getMonth();
    const currentWeekIdx = Math.min(3, Math.floor((referenceDate.getDate() - 1) / 7));
    const weeklyCapacity = scopedClasses.reduce((sum, s) => sum + s.capacity, 0);
    const weekBuckets = [0, 0, 0, 0];

    const countedLiveIds = new Set<string>();
    for (const b of liveBookings) {
      if (b.status !== 'confirmada' || !scopedClassIds.has(b.classId)) continue;
      countedLiveIds.add(`${b.classId}_${b.memberId}`);
      const d = b.createdAtMs ? new Date(b.createdAtMs) : referenceDate;
      if (d.getFullYear() === year && d.getMonth() === month) {
        const wIdx = Math.min(3, Math.floor((d.getDate() - 1) / 7));
        weekBuckets[wIdx] += 1;
      } else {
        // Active recurring weekly reservation counts in current week
        weekBuckets[currentWeekIdx] += 1;
      }
    }

    // Account for any local-only bookings not yet synced to Firestore
    const totalFromClasses = scopedClasses.reduce((sum, s) => sum + s.bookedCount, 0);
    const totalInBuckets = weekBuckets.reduce((a, b) => a + b, 0);
    if (totalFromClasses > totalInBuckets) {
      weekBuckets[currentWeekIdx] += totalFromClasses - totalInBuckets;
    }

    const weekLabels = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'];
    const weekRanges = ['Días 1–7', 'Días 8–14', 'Días 15–21', 'Días 22–31'];
    rawBars = weekBuckets.map((booked, idx) => ({
      id: `month_w${idx + 1}`,
      label: weekLabels[idx],
      sublabel: weekRanges[idx],
      booked,
      capacity: weeklyCapacity,
    }));
  }

  const totalBookings = rawBars.reduce((sum, b) => sum + b.booked, 0);
  const totalCapacity = rawBars.reduce((sum, b) => sum + b.capacity, 0);
  const avgOccupancyPct =
    totalCapacity > 0 ? Math.round((totalBookings / totalCapacity) * 100) : 0;

  let maxBooked = -1;
  let minBooked = Number.POSITIVE_INFINITY;
  for (const b of rawBars) {
    if (b.booked > maxBooked) maxBooked = b.booked;
    if (b.booked < minBooked) minBooked = b.booked;
  }

  const hasAnyBookings = totalBookings > 0;
  const bars: AttendanceBarDatum[] = rawBars.map((b) => ({
    ...b,
    occupancyPct: b.capacity > 0 ? Math.round((b.booked / b.capacity) * 100) : 0,
    isHighest: hasAnyBookings && b.booked === maxBooked,
    isLowest: hasAnyBookings && b.booked === minBooked && minBooked < maxBooked,
  }));

  const highestSlot = hasAnyBookings
    ? (bars.find((b) => b.isHighest) ?? null)
    : null;
  const lowestSlot = hasAnyBookings
    ? ([...bars].reverse().find((b) => b.booked === minBooked) ?? null)
    : null;

  return {
    period,
    bars,
    totalBookings,
    totalCapacity,
    avgOccupancyPct,
    highestSlot,
    lowestSlot,
  };
}

export function getDisciplineCoachId(
  discipline: ClassDiscipline
): DisciplineCoachId | null {
  if (discipline === 'Jiu-Jitsu') return 'coach-jiujitsu';
  if (discipline === 'Boxeo') return 'coach-boxeo';
  return null;
}

export function getDisciplineFromCoachId(
  coachId: string
): MartialCoachDiscipline | null {
  if (coachId === 'coach-jiujitsu') return 'Jiu-Jitsu';
  if (coachId === 'coach-boxeo') return 'Boxeo';
  return null;
}

export function buildStudentBookingMartialMessage(
  discipline: MartialCoachDiscipline,
  session: Pick<GymClassSession, 'title' | 'day' | 'time'>
): string {
  if (discipline === 'Jiu-Jitsu') {
    return `OSS Sensei Pepe! 🥋 Cuenta conmigo en el tatami para ${session.title} (${session.day} ${session.time}). ¡Sin ego y a darlo todo!`;
  }
  return `¡Coach Diego! 🥊 Cuenta conmigo en el ring para ${session.title} (${session.day} ${session.time}). ¡Guantes puestos y listo para el combate!`;
}

export function buildCoachAutoReplyMessage(
  discipline: MartialCoachDiscipline,
  studentName?: string,
  customReplyText?: string
): string {
  const custom = (customReplyText || '').trim();
  if (custom) return custom;
  const firstName = (studentName || '').trim().split(/\s+/)[0] || '';
  if (discipline === 'Jiu-Jitsu') {
    return firstName
      ? `OSS ${firstName}! OK, let's fight!!! 🥋🔥 Te espero puntual en el tatami.`
      : `OSS! OK, let's fight!!! 🥋🔥 Te espero puntual en el tatami.`;
  }
  return firstName
    ? `¡${firstName}, OK, let's fight!!! 🥊🔥 Te espero en el ring listo para trabajar.`
    : `¡OK, let's fight!!! 🥊🔥 Te espero en el ring listo para trabajar.`;
}

export function buildPreClassConfirmationMessage(
  discipline: MartialCoachDiscipline,
  session: Pick<GymClassSession, 'title' | 'day' | 'time'>,
  studentName: string,
  hoursBefore: number
): string {
  const firstName = (studentName || 'guerrero').trim().split(/\s+/)[0] || 'guerrero';
  const hLabel = hoursBefore === 1 ? '1 hora' : `${hoursBefore} horas`;
  if (discipline === 'Jiu-Jitsu') {
    return `OSS ${firstName}! 🥋 Faltan ${hLabel} para tu clase de ${session.title} (${session.day} ${session.time}). ¿Confirmas asistencia en el tatami?`;
  }
  return `¡Hola ${firstName}! 🥊 Faltan ${hLabel} para tu clase de ${session.title} (${session.day} ${session.time}). ¿Confirmas asistencia en el ring?`;
}

export function buildStudentConfirmAttendanceReply(
  discipline: MartialCoachDiscipline,
  session?: Pick<GymClassSession, 'title' | 'day' | 'time'>
): string {
  const suffix = session ? ` (${session.title} · ${session.day} ${session.time})` : '';
  if (discipline === 'Jiu-Jitsu') {
    return `Confirmo asistencia ✅ ¡OSS Sensei, allí estaré en el tatami!${suffix}`;
  }
  return `Confirmo asistencia ✅ ¡Allí estaré con los guantes listos, Coach!${suffix}`;
}

export function getDayLabelFromDate(date: Date): GymClassSession['day'] | 'Dom' {
  const jsDay = date.getDay(); // 0=Dom, 1=Lun .. 6=Sáb
  switch (jsDay) {
    case 1:
      return 'Lun';
    case 2:
      return 'Mar';
    case 3:
      return 'Mié';
    case 4:
      return 'Jue';
    case 5:
      return 'Vie';
    case 6:
      return 'Sáb';
    default:
      return 'Dom';
  }
}

export function formatLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentWeekDatesMonSat(
  referenceDate: Date = new Date()
): Record<
  GymClassSession['day'],
  { dateNum: number; dateIso: string; isToday: boolean; fullDateLabel: string }
> {
  const jsDay = referenceDate.getDay(); // 0..6
  // Offset from Monday (if Sunday, show upcoming week starting tomorrow Monday? or current week's Mon)
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMonday
  );
  const todayIso = formatLocalDateIso(referenceDate);

  const monthNames = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Sep',
    'Oct',
    'Nov',
    'Dic',
  ];

  const out = {} as Record<
    GymClassSession['day'],
    { dateNum: number; dateIso: string; isToday: boolean; fullDateLabel: string }
  >;

  WEEK_DAYS_MON_SAT.forEach((day, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = formatLocalDateIso(d);
    out[day] = {
      dateNum: d.getDate(),
      dateIso: iso,
      isToday: iso === todayIso,
      fullDateLabel: `${day}, ${d.getDate()} ${monthNames[d.getMonth()]}`,
    };
  });

  return out;
}

/**
 * Computes how many hours remain until the next occurrence of a Mon–Sat weekly class session.
 * Returns null if the class occurs more than 24h away or has already passed today.
 */
export function computeHoursUntilClassSession(
  session: Pick<GymClassSession, 'day' | 'time'>,
  now: Date = new Date()
): number | null {
  const targetDayIndex = WEEK_DAYS_MON_SAT.indexOf(session.day);
  if (targetDayIndex < 0) return null;
  const targetJsDay = targetDayIndex + 1; // 1=Lun .. 6=Sáb
  const [hhStr, mmStr] = session.time.split(':');
  const hh = Number.parseInt(hhStr || '0', 10);
  const mm = Number.parseInt(mmStr || '0', 10);

  const currentJsDay = now.getDay();
  const daysAhead = (targetJsDay - currentJsDay + 7) % 7;

  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysAhead,
    hh,
    mm,
    0,
    0
  );
  const diffMs = candidate.getTime() - now.getTime();
  if (diffMs <= 0) return null;
  const hours = diffMs / (1000 * 60 * 60);
  if (hours > 24) return null;
  return Math.round(hours * 100) / 100;
}

export function shouldTriggerPreClassReminder(params: {
  session: Pick<GymClassSession, 'id' | 'day' | 'time'>;
  memberId: string;
  now: Date;
  reminderHoursBefore: number;
  sentKeys: Set<string>;
}): { shouldSend: boolean; dedupeKey: string; hoursRemaining: number | null } {
  const { session, memberId, now, reminderHoursBefore, sentKeys } = params;
  const dateIso = formatLocalDateIso(now);
  const dedupeKey = `${dateIso}_${session.id}_${memberId}`;
  if (sentKeys.has(dedupeKey)) {
    return { shouldSend: false, dedupeKey, hoursRemaining: null };
  }
  const hoursRemaining = computeHoursUntilClassSession(session, now);
  if (hoursRemaining === null) {
    return { shouldSend: false, dedupeKey, hoursRemaining: null };
  }
  const shouldSend = hoursRemaining > 0 && hoursRemaining <= reminderHoursBefore;
  return { shouldSend, dedupeKey, hoursRemaining };
}

export function buildMonthlyCalendarGrid(
  year: number,
  monthIndex: number, // 0..11
  disciplineClasses: GymClassSession[],
  liveExtraBookingsByClassId: Map<string, number> = new Map(),
  todayDate: Date = new Date()
): MonthlyCalendarCell[] {
  const todayIso = formatLocalDateIso(todayDate);
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const classStatsByDay = new Map<
    GymClassSession['day'],
    { classCount: number; totalBooked: number }
  >();
  WEEK_DAYS_MON_SAT.forEach((d) => {
    const daySessions = disciplineClasses.filter((c) => c.day === d);
    const totalBooked = daySessions.reduce(
      (sum, s) => sum + s.bookedCount + (liveExtraBookingsByClassId.get(s.id) ?? 0),
      0
    );
    classStatsByDay.set(d, { classCount: daySessions.length, totalBooked });
  });

  const cells: MonthlyCalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    const dateIso = formatLocalDateIso(cellDate);
    const dayLabel = getDayLabelFromDate(cellDate);
    const stats =
      dayLabel === 'Dom'
        ? { classCount: 0, totalBooked: 0 }
        : (classStatsByDay.get(dayLabel) ?? { classCount: 0, totalBooked: 0 });
    cells.push({
      dateIso,
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === monthIndex,
      isToday: dateIso === todayIso,
      dayLabel,
      classCount: stats.classCount,
      totalBooked: stats.totalBooked,
    });
  }
  return cells;
}

const SETTINGS_STORAGE_PREFIX = 'fd_discipline_coach_settings_v1_';

export function getDefaultDisciplineCoachSettings(
  discipline: MartialCoachDiscipline
): DisciplineCoachSettings {
  return {
    reminderHoursBefore: 2,
    autoReplyEnabled: true,
    autoReplyText: buildCoachAutoReplyMessage(discipline),
  };
}

export function loadDisciplineCoachSettings(
  discipline: MartialCoachDiscipline
): DisciplineCoachSettings {
  const defaults = getDefaultDisciplineCoachSettings(discipline);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(`${SETTINGS_STORAGE_PREFIX}${discipline}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DisciplineCoachSettings>;
    const hours =
      typeof parsed.reminderHoursBefore === 'number' &&
      parsed.reminderHoursBefore >= 1 &&
      parsed.reminderHoursBefore <= 12
        ? parsed.reminderHoursBefore
        : defaults.reminderHoursBefore;
    return {
      reminderHoursBefore: hours,
      autoReplyEnabled:
        typeof parsed.autoReplyEnabled === 'boolean'
          ? parsed.autoReplyEnabled
          : defaults.autoReplyEnabled,
      autoReplyText:
        typeof parsed.autoReplyText === 'string' && parsed.autoReplyText.trim().length > 0
          ? parsed.autoReplyText.trim()
          : defaults.autoReplyText,
    };
  } catch {
    return defaults;
  }
}

export function saveDisciplineCoachSettings(
  discipline: MartialCoachDiscipline,
  settings: DisciplineCoachSettings
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${SETTINGS_STORAGE_PREFIX}${discipline}`,
      JSON.stringify(settings)
    );
  } catch {
    // Ignore storage quota errors
  }
}
