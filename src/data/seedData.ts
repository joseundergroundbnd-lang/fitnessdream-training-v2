import type {
  ActiveExercise,
  CafeItem,
  ChallengeAttempt,
  ClubAnnouncement,
  ClubFriendProfile,
  ClubMemberRecord,
  CoachProfile,
  CoachRoutine,
  CompletedWorkout,
  DailyQuote,
  DirectMessage,
  GuestPass,
  GymBroMessage,
  GymClassSession,
  HabitItem,
  HourlyOccupancySlot,
  LoyaltyReward,
  MemberProfile,
  MemberSuggestion,
  MonthlyClubChallenge,
  PeerWorkoutChallenge,
  SharedWorkoutPost,
  StaffEmployee,
  StaffTimeLog,
  StrengthLiftAttempt,
} from '../types/gym';

import { generateFullWeeklyClassSchedule } from '../utils/disciplineCoachLogic';

export const COACH_JAVI_AVATAR =
  '/src/assets/images/javi_coach_uniform_1795535654213.jpg';

export const COACH_JOEL_AVATAR =
  '/src/assets/images/joel_coach_uniform_1795613383080.jpg';

export const COACH_MIGUEL_AVATAR =
  '/src/assets/images/miguel_coach_uniform_1796673654884.jpg';

export const PEPE_SENSEI_AVATAR =
  '/src/assets/images/pepe_sensei_kimono_1796645103866.jpg';

export const COACH_BOXEO_AVATAR =
  '/src/assets/images/coach_boxeo_portrait_1796648089849.jpg';

export const SINEGO_LOGO_URL =
  '/assets/aistudio/sinego_d71726c8.jpeg';

export const JIUJITSU_BANNER_URL =
  '/src/assets/images/jiujitsu_class_banner_1796645100611.jpg';

export const BOXEO_BANNER_URL =
  '/src/assets/images/boxeo_class_banner_1796645101661.jpg';

export const TORO_JIUJITSU_AVATAR =
  '/src/assets/images/toro_avatar_jiujitsu_1795893745555.jpg';

export const TORO_BOXEO_AVATAR =
  '/src/assets/images/toro_avatar_boxeo_1795893746583.jpg';

export const TORO_MANCUERNAS_AVATAR =
  '/src/assets/images/toro_avatar_mancuernas_1796163008018.jpg';

export const TORO_PREMIUM_AVATAR =
  '/src/assets/images/toro_avatar_premium_campeon_1796579486550.jpg';

export const TORO_JUMPING_AVATAR =
  '/src/assets/images/toro_avatar_jumping_1795893747787.jpg';

export const BULL_AVATAR_URL =
  '/assets/aistudio/Imagen_10-11-26_a_las_17.57_a0e66a25.jpg';

export const PEKE_GYM_LOGO_URL =
  '/src/assets/images/toro_cachorro_peke_gym_v2_1796670942064.jpg';

export const TORO_ZONA_CARDIO_AVATAR =
  '/src/assets/images/toro_zona_cardio_1796659143083.jpg';

export const TORO_ZONA_PIERNAS_AVATAR =
  '/src/assets/images/toro_zona_piernas_1796659144179.jpg';

export const TORO_ZONA_FUNCIONAL_AVATAR =
  '/src/assets/images/toro_zona_funcional_1796659143845.jpg';

export const TORO_ZONA_CAFETERIA_AVATAR =
  '/src/assets/images/toro_zona_cafeteria_1796659146207.jpg';

export const TORO_ZONA_RECEPCION_AVATAR =
  '/src/assets/images/toro_zona_recepcion_1796659148553.jpg';

export const TORO_ZONA_VESTUARIOS_AVATAR =
  '/src/assets/images/toro_zona_vestuarios_1796659148721.jpg';

export const GYM_ZONE_AVATARS: Record<
  | 'cardio'
  | 'fuerza-telju'
  | 'peso-libre'
  | 'funcional'
  | 'multifuncion'
  | 'cafeteria'
  | 'peke-gym'
  | 'recepcion'
  | 'vestuarios',
  string
> = {
  cardio: TORO_ZONA_CARDIO_AVATAR,
  'fuerza-telju': TORO_ZONA_PIERNAS_AVATAR,
  'peso-libre': TORO_MANCUERNAS_AVATAR,
  funcional: TORO_ZONA_FUNCIONAL_AVATAR,
  multifuncion: TORO_JIUJITSU_AVATAR,
  cafeteria: TORO_ZONA_CAFETERIA_AVATAR,
  'peke-gym': PEKE_GYM_LOGO_URL,
  recepcion: TORO_ZONA_RECEPCION_AVATAR,
  vestuarios: TORO_ZONA_VESTUARIOS_AVATAR,
};

export const TELJU_LOGO_URL =
  '/assets/aistudio/logotelju_6eae3fa1.jpg';

export const CHALLENGE_PEDESTAL_IMG =
  '/assets/aistudio/fitnessdreams-dosier-01-sala-pedestal_6a2951f0.jpg';

export const CHALLENGE_70KG_EVENT_IMG =
  '/assets/aistudio/fitnessdreams-dosier-03-reto-70kg-evento_f77cb878.jpg';

export const CAFE_DISCO_CERRADO_IMG =
  '/assets/aistudio/fitnessdreams-cafeteria-01-disco-20kg-cerrado_6c395960.jpg';

export const CAFE_CARTA_ABIERTA_IMG =
  '/assets/aistudio/fitnessdreams-cafeteria-02-carta-abierta_4ff03e19.jpg';

export const CAFE_DOSIER_PDF_URL =
  '/assets/aistudio/Dosier-FitnessDreams-Cafeteria-Disco-20kg-con_qr__d5d51f5d.pdf';

export const COACH_TEAM: CoachProfile[] = [
  {
    id: 'coach-javi',
    name: 'Javi Busta',
    role: 'Head Coach & Director Técnico',
    specialty: 'Hipertrofia Telju · Fuerza · Hábitos',
    avatarUrl: COACH_JAVI_AVATAR,
    accessLevel: 'Acceso total · Dirección y Rutinas',
  },
  {
    id: 'coach-joel',
    name: 'Joel',
    role: 'Coach FitnessDreams & Dirección',
    specialty: 'Fuerza · Mancuernas · Recomposición & Cardio',
    avatarUrl: COACH_JOEL_AVATAR,
    accessLevel: 'Acceso total · Dirección y Rutinas',
  },
  {
    id: 'coach-miguel',
    name: 'Miguel',
    role: 'Coach FitnessDreams · Sala y Rutinas',
    specialty: 'Fuerza · Hipertrofia Telju · Técnica y Rendimiento',
    avatarUrl: COACH_MIGUEL_AVATAR,
    accessLevel: 'Acceso total · Dirección y Rutinas',
  },
];

export const DISCIPLINE_COACH_PROFILES: Record<'coach-jiujitsu' | 'coach-boxeo', CoachProfile> = {
  'coach-jiujitsu': {
    id: 'coach-jiujitsu',
    name: 'Sensei Pepe',
    role: 'Head Coach · SIN EGO Brazilian Jiu-Jitsu',
    specialty: 'Brazilian Jiu-Jitsu (Gi & No-Gi) · Tatami FitnessDreams',
    avatarUrl: PEPE_SENSEI_AVATAR,
    accessLevel: 'App Coach Jiu-Jitsu · Clases y Alumnos',
  },
  'coach-boxeo': {
    id: 'coach-boxeo',
    name: 'Coach Diego Morales',
    role: 'Head Coach · FitnessDreams Boxeo',
    specialty: 'Boxeo Técnico · Saco · Manoplas · Sparring Controlado',
    avatarUrl: COACH_BOXEO_AVATAR,
    accessLevel: 'App Coach Boxeo · Clases y Alumnos',
  },
};

export const RECEPTION_CHAT_PROFILE: CoachProfile = {
  id: 'recepcion',
  name: 'Recepción y Dirección',
  role: 'Atención al Socio · Cuotas, Pases Cortesía y Horarios',
  specialty: 'Dudas de cuotas, membresías, pases de cortesía, altas y consultas generales (no rutinas)',
  avatarUrl: '/icon-direccion-192.png',
  accessLevel: 'Recepción FitnessDreams Benidorm',
};

export const INITIAL_STAFF_EMPLOYEES: StaffEmployee[] = [
  {
    id: 'emp-javi',
    name: 'Javi Busta',
    role: 'Head Coach & Director Técnico',
    avatarUrl: COACH_JAVI_AVATAR,
    defaultShiftLabel: '09:00 - 17:00',
  },
  {
    id: 'emp-joel',
    name: 'Joel',
    role: 'Coach Sala & Atención Socio',
    avatarUrl: COACH_JOEL_AVATAR,
    defaultShiftLabel: '14:00 - 22:00',
  },
  {
    id: 'emp-miguel',
    name: 'Miguel',
    role: 'Coach Sala & Atención Socio',
    avatarUrl: COACH_MIGUEL_AVATAR,
    defaultShiftLabel: '10:00 - 18:00',
  },
  {
    id: 'emp-recepcion',
    name: 'Recepción Principal',
    role: 'Recepción & Administración',
    avatarUrl: '/icon-direccion-192.png',
    defaultShiftLabel: '08:00 - 16:00',
  },
  {
    id: 'emp-pepe',
    name: 'Sensei Pepe',
    role: 'Instructor SIN EGO Jiu-Jitsu',
    avatarUrl: PEPE_SENSEI_AVATAR,
    defaultShiftLabel: '09:00 - 13:00 / 16:00 - 22:00',
  },
  {
    id: 'emp-diego',
    name: 'Diego Morales',
    role: 'Instructor Toro Boxeo',
    avatarUrl: COACH_BOXEO_AVATAR,
    defaultShiftLabel: '09:00 - 13:00 / 16:00 - 22:00',
  },
  {
    id: 'emp-sofia',
    name: 'Sofía Herrero',
    role: 'Instructora Toro Jumping',
    avatarUrl: TORO_JUMPING_AVATAR,
    defaultShiftLabel: '09:00 - 13:00 / 16:00 - 22:00',
  },
];

function buildCurrentMonthDateIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(Math.max(1, d.getDate() - daysAgo));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const INITIAL_STAFF_TIME_LOGS: StaffTimeLog[] = [
  {
    id: 'st-seed-1',
    employeeId: 'emp-javi',
    employeeName: 'Javi Busta',
    employeeRole: 'Head Coach & Director Técnico',
    dateIso: buildCurrentMonthDateIso(0),
    clockInIso: `${buildCurrentMonthDateIso(0)}T08:58:00.000Z`,
    clockInLabel: '08:58',
    workedMinutes: 0,
    source: 'qr',
  },
  {
    id: 'st-seed-2',
    employeeId: 'emp-recepcion',
    employeeName: 'Recepción Principal',
    employeeRole: 'Recepción & Administración',
    dateIso: buildCurrentMonthDateIso(0),
    clockInIso: `${buildCurrentMonthDateIso(0)}T07:55:00.000Z`,
    clockInLabel: '07:55',
    workedMinutes: 0,
    source: 'qr',
  },
  {
    id: 'st-seed-3',
    employeeId: 'emp-javi',
    employeeName: 'Javi Busta',
    employeeRole: 'Head Coach & Director Técnico',
    dateIso: buildCurrentMonthDateIso(1),
    clockInIso: `${buildCurrentMonthDateIso(1)}T09:00:00.000Z`,
    clockInLabel: '09:00',
    clockOutIso: `${buildCurrentMonthDateIso(1)}T17:05:00.000Z`,
    clockOutLabel: '17:05',
    workedMinutes: 485,
    source: 'qr',
  },
  {
    id: 'st-seed-4',
    employeeId: 'emp-joel',
    employeeName: 'Joel',
    employeeRole: 'Coach Sala & Atención Socio',
    dateIso: buildCurrentMonthDateIso(1),
    clockInIso: `${buildCurrentMonthDateIso(1)}T14:00:00.000Z`,
    clockInLabel: '14:00',
    clockOutIso: `${buildCurrentMonthDateIso(1)}T22:00:00.000Z`,
    clockOutLabel: '22:00',
    workedMinutes: 480,
    source: 'qr',
  },
  {
    id: 'st-seed-5',
    employeeId: 'emp-sofia',
    employeeName: 'Sofía Herrero',
    employeeRole: 'Instructora Toro Jumping',
    dateIso: buildCurrentMonthDateIso(2),
    clockInIso: `${buildCurrentMonthDateIso(2)}T17:55:00.000Z`,
    clockInLabel: '17:55',
    clockOutIso: `${buildCurrentMonthDateIso(2)}T21:10:00.000Z`,
    clockOutLabel: '21:10',
    workedMinutes: 195,
    source: 'qr',
  },
];

export const DAILY_PHILOSOPHY_QUOTES: DailyQuote[] = [
  {
    id: 'dq-1',
    text: 'No entrenas cuando sobran ganas; entrenas para forjar la voluntad que te hace cumplir cuando nadie mira.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-2',
    text: 'Cada repetición que eliges terminar cuando tu mente pide parar construye una versión más fuerte de ti.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-3',
    text: 'La motivación te abre la puerta del gimnasio; la perseverancia es la que transforma tu cuerpo y tu carácter.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-4',
    text: 'Los sueños grandes no se negocian en un solo día épico, se ganan cerrando el aro semana tras semana.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-5',
    text: 'Si hoy pesa más la pereza que el hierro, recuerda por qué empezaste y cruza el torno igual.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-6',
    text: 'Tu único rival real está en la marca que dejaste ayer: supérala con técnica, cabeza y constancia.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-7',
    text: 'La disciplina silenciosa de los días grises vale el doble que el entusiasmo de los días fáciles.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-8',
    text: 'Nunca subestimes el poder de cumplir tu plan hoy, incluso si solo das un 1% más que la semana pasada.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-9',
    text: 'El hierro no entiende de excusas, pero siempre recompensa a quien vuelve con respeto y determinación.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-10',
    text: 'Entrenar la fuerza de voluntad en sala te prepara para no rendirte ante ningún reto fuera de ella.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-11',
    text: 'El resultado que hoy ves imposible es solo la suma de las sesiones que todavía te quedan por cumplir.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-12',
    text: 'Cada serie difícil es una conversación contigo mismo: demuestra hoy que tu palabra vale más que el cansancio.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-13',
    text: 'Superarte no significa ser perfecto; significa levantarte, ajustar la carga y seguir avanzando sin excusas.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-14',
    text: 'Quien domina sus hábitos diarios termina dominando cualquier objetivo que se proponga.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-15',
    text: 'El sudor de hoy es la confianza de mañana: trabaja tu sueño con paciencia y determinación.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-16',
    text: 'Cuando el cuerpo duda, manda la mente; cuando la mente duda, manda el hábito que construiste ayer.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-17',
    text: 'No busques atajos rápidos: busca la constancia que convierte el esfuerzo en tu estilo de vida.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-18',
    text: 'Cada kilo que mueves con control es una promesa cumplida contigo mismo.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-19',
    text: 'La fuerza de voluntad es un músculo más: cuanto más la ejerces en días difíciles, más inquebrantable se vuelve.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-20',
    text: 'Seguir viniendo cuando el progreso parece lento es exactamente el paso que separa a quien sueña de quien lo logra.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-21',
    text: 'Hoy tienes una nueva oportunidad para demostrarte hasta dónde llega tu compromiso.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-22',
    text: 'Un mal día no borra tu camino; volver al entrenamiento al día siguiente define tu carácter.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-23',
    text: 'La verdadera fuerza empieza en el instante en que decides no negociar con tus excusas.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-24',
    text: 'Trabaja en silencio, cuida cada serie y deja que tu constancia hable por ti mes tras mes.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-25',
    text: 'Lo que hoy te cuesta esfuerzo, en unas semanas será tu calentamiento: no sueltes el ritmo.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-26',
    text: 'Elegir superarte cada mañana te regala una fortaleza mental que nadie te puede quitar.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-27',
    text: 'No hace falta hacerlo todo perfecto hoy; hace falta estar aquí, entrenar con enfoque y no abandonar.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-28',
    text: 'Tu cuerpo es capaz de mucho más de lo que tu cansancio intenta convencerte: confía en el proceso.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-29',
    text: 'La perseverancia convierte las metas ambiciosas en rutinas diarias cumplidas con orgullo.',
    pillar: 'Perseverancia',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-30',
    text: 'Cada sesión completada es un voto firme a favor de la persona en la que quieres convertirte.',
    pillar: 'Fuerza de voluntad',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
  {
    id: 'dq-31',
    text: 'Work Your Dreams: sueña en grande, entrena con humildad y persiste hasta verlo hecho realidad.',
    pillar: 'Superación',
    signature: 'Filosofía FitnessDreams · Work Your Dreams',
  },
];

export const INITIAL_MEMBER_PROFILE: MemberProfile = {
  isRegistered: false,
  name: 'Jose Hernandez',
  alias: 'JoseH',
  email: '',
  phone: '',
  goal: 'Hipertrofia y Constancia',
  avatarUrl: BULL_AVATAR_URL,
  founderNumber: 'FD-0001',
  tier: 'Normal',
  feeStatus: 'pendiente',
  billingDay: 1,
  monthlyFee: 44,
  standardFee: 44,
  founderDiscountCafePct: 15,
  founderDiscountMerchPct: 20,
  streakDays: 0,
  weeklyGoalSessions: 4,
  weeklyCompletedSessions: 0,
  monthlyGoalSessions: 16,
  monthlyCompletedSessions: 0,
  annualGoalSessions: 180,
  annualCompletedSessions: 0,
  checkedInToday: false,
  lastCheckInTime: null,
  weeklyDaysDone: [false, false, false, false, false, false, false],
  activityPacks: [],
  loyaltyPoints: 0,
  pointsHistory: [],
  redeemedVouchers: [],
};

export const LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'rew-1',
    title: 'Pro-Coffee o Matcha Latte Proteico',
    category: 'Fit Café',
    pointsCost: 120,
    detail: 'Canjeable en barra Fit Café presentando tu vale.',
  },
  {
    id: 'rew-2',
    title: 'Batido Firma Blue Power Recovery',
    category: 'Fit Café',
    pointsCost: 180,
    detail: '30 g proteína aislado + espirulina azul.',
  },
  {
    id: 'rew-3',
    title: '10€ de descuento en Suplementación',
    category: 'Suplementación',
    pointsCost: 300,
    detail: 'Válido en proteína, creatina o pre-entreno.',
  },
  {
    id: 'rew-4',
    title: 'Camiseta Técnica FitnessDreams',
    category: 'Merchandising',
    pointsCost: 500,
    detail: 'Edición oficial Work Your Dreams.',
  },
];

export const INITIAL_HABITS: HabitItem[] = [
  {
    id: 'hab-1',
    label: 'Cumplir mi sesión en FitnessDreams',
    detail: 'Aunque cueste empezar, hoy sumo un paso hacia mi sueño',
    completed: false,
  },
  {
    id: 'hab-2',
    label: 'Hidratación mínima 2,5 L',
    detail: 'Antes, durante y después de entrenar',
    completed: true,
  },
  {
    id: 'hab-3',
    label: 'Proteína post-entreno cumplida',
    detail: 'Objetivo diario de recuperación muscular',
    completed: true,
  },
  {
    id: 'hab-4',
    label: '10 min movilidad / descanso activo',
    detail: 'Cuidar articulaciones asegura constancia a largo plazo',
    completed: false,
  },
];

export const INITIAL_COACH_ROUTINES: CoachRoutine[] = [
  {
    id: 'cr-1',
    title: 'Tren Inferior Telju + Mancuernas + Cardio Final',
    frequency: 'Semanal',
    dayLabel: 'Martes · Fuerza y Glúteo',
    targetMemberId: 'all',
    targetMemberName: 'Todos los socios',
    coachId: 'coach-javi',
    coachName: 'Javi Busta',
    coachRole: 'Head Coach FitnessDreams',
    coachAvatar: COACH_JAVI_AVATAR,
    goal: 'Fuerza tren inferior, glúteo y remate cardiovascular',
    sentAt: 'Hoy, 08:15',
    isNew: true,
    coachMessage:
      'En la Glute-Up 4SHP10/0 aguanta 1 segundo arriba, trabaja Prensa en pirámide ascendente y remata con 15 minutos en cinta inclinada.',
    exercises: [
      {
        machineCode: '4SHP10/0',
        targetSets: 4,
        repScheme: 'fijas',
        targetReps: '10-12',
        suggestedWeightKg: 80,
        intensityLabel: 'Alta (RPE 8 · RIR 2)',
        restSeconds: 90,
        note: 'Pausa isométrica 1s arriba',
      },
      {
        machineCode: '4SHO053/0',
        targetSets: 4,
        repScheme: 'piramide',
        targetReps: '15-12-10-8',
        pyramidPreset: 'personalizada',
        pyramidSets: [
          { setNumber: 1, reps: 15, weightKg: 120 },
          { setNumber: 2, reps: 12, weightKg: 130 },
          { setNumber: 3, reps: 10, weightKg: 140 },
          { setNumber: 4, reps: 8, weightKg: 150 },
        ],
        suggestedWeightKg: 120,
        intensityLabel: 'Muy Alta (RPE 9 · RIR 1)',
        restSeconds: 120,
        note: 'Pirámide ascendente · Bajada lenta en 3 segundos',
      },
      {
        machineCode: 'MANC-07',
        targetSets: 3,
        repScheme: 'fijas',
        targetReps: '10',
        suggestedWeightKg: 16,
        intensityLabel: 'Alta (RPE 8 · RIR 2)',
        restSeconds: 75,
        note: 'Mancuernas Iron Captain · 10 reps por pierna',
      },
      {
        machineCode: 'POL-GL01',
        targetSets: 3,
        repScheme: 'fijas',
        targetReps: '15',
        suggestedWeightKg: 15,
        intensityLabel: 'Moderada (RPE 7)',
        restSeconds: 60,
        note: 'Patada de glúteo controlada en polea baja',
      },
    ],
    cardioBlock: {
      enabled: true,
      machineCode: '4HP4TN',
      machineName: 'Cinta de Correr Health (Zona 2 / Inclinada)',
      durationMin: 15,
      intensityLabel: 'Zona 2 · 10% incl. · 5 km/h',
      note: 'Remate metabólico sin fatigar piernas',
    },
  },
  {
    id: 'cr-joel-1',
    title: 'Empuje Pecho & Hombro: Telju + Mancuernas + Polea',
    frequency: 'Mensual',
    dayLabel: 'Mesociclo 4 semanas · Día 1',
    targetMemberId: 'all',
    targetMemberName: 'Todos los socios',
    coachId: 'coach-joel',
    coachName: 'Joel',
    coachRole: 'Coach FitnessDreams · Acceso Total',
    coachAvatar: COACH_JOEL_AVATAR,
    goal: 'Fuerza en Press Banca, pectoral completo y remate HIIT',
    sentAt: 'Hoy, 09:30',
    isNew: true,
    coachMessage:
      'Pirámide en Press Banca Olímpico, mancuernas inclinadas y congestión final en cruce de poleas Telju. Cada serie cuenta.',
    exercises: [
      {
        machineCode: '4SHO073/0',
        targetSets: 4,
        repScheme: 'piramide',
        targetReps: '12-10-8-6',
        pyramidPreset: 'personalizada',
        pyramidSets: [
          { setNumber: 1, reps: 12, weightKg: 65 },
          { setNumber: 2, reps: 10, weightKg: 72.5 },
          { setNumber: 3, reps: 8, weightKg: 80 },
          { setNumber: 4, reps: 6, weightKg: 85 },
        ],
        suggestedWeightKg: 65,
        intensityLabel: '80% 1RM · Hipertrofia',
        restSeconds: 120,
        note: 'Retracción escapular firme y pausa controlada',
      },
      {
        machineCode: 'MANC-01',
        targetSets: 4,
        repScheme: 'fijas',
        targetReps: '10',
        suggestedWeightKg: 26,
        intensityLabel: 'Alta (RPE 8 · RIR 2)',
        restSeconds: 90,
        note: 'Mancuernas Iron Captain en banco inclinado 30°',
      },
      {
        machineCode: 'POL-PE01',
        targetSets: 3,
        repScheme: 'fijas',
        targetReps: '14-16',
        suggestedWeightKg: 20,
        intensityLabel: 'Al fallo muscular',
        restSeconds: 60,
        note: 'Cruce de poleas alto apretando 1s en el centro',
      },
      {
        machineCode: '4SHO013-P',
        targetSets: 3,
        repScheme: 'fijas',
        targetReps: '12-15',
        suggestedWeightKg: 45,
        intensityLabel: 'Contracción máxima (1s pausa)',
        restSeconds: 60,
        note: 'Pecho alto, codos semiflexionados y cierra fuerte 1 segundo en el centro',
      },
    ],
    cardioBlock: {
      enabled: true,
      machineCode: '4CA2000',
      machineName: 'Bicicleta Ciclo Indoor 4CA2000 (HIIT)',
      durationMin: 12,
      intensityLabel: 'HIIT · 30s fuerte / 60s suave',
      note: 'Intervalos progresivos de remate',
    },
  },
  {
    id: 'cr-2',
    title: 'Torso Completo: Máquinas Telju, Barra & Polea',
    frequency: 'Trimestral',
    dayLabel: 'Macrociclo 12 semanas · Bloque 1',
    targetMemberId: 'all',
    targetMemberName: 'Todos los socios',
    coachId: 'coach-javi',
    coachName: 'Javi Busta',
    coachRole: 'Head Coach FitnessDreams',
    coachAvatar: COACH_JAVI_AVATAR,
    goal: 'Fuerza equilibrada tren superior',
    sentAt: 'Ayer, 19:40',
    isNew: false,
    coachMessage:
      'Combinamos la convergencia de la línea Telju 4SHP con mancuernas libres y polea para máxima estabilidad y estímulo.',
    exercises: [
      {
        machineCode: '4SHP01/0',
        targetSets: 4,
        repScheme: 'fijas',
        targetReps: '8-10',
        suggestedWeightKg: 70,
        intensityLabel: 'Alta (RPE 8 · RIR 2)',
        restSeconds: 120,
        note: 'Escápulas retraídas',
      },
      {
        machineCode: 'POL-ES01',
        targetSets: 4,
        repScheme: 'fijas',
        targetReps: '10-12',
        suggestedWeightKg: 55,
        intensityLabel: 'Alta (RPE 8 · RIR 2)',
        restSeconds: 90,
        note: 'Jalón al pecho en torre Telju 4SHO026/1',
      },
      {
        machineCode: 'MANC-05',
        targetSets: 3,
        repScheme: 'fijas',
        targetReps: '15',
        suggestedWeightKg: 10,
        intensityLabel: 'Moderada (RPE 7)',
        restSeconds: 60,
        note: 'Control absoluto sin balanceo',
      },
    ],
  },
];

export const INITIAL_ACTIVE_WORKOUT: ActiveExercise[] = [
  {
    id: 'act-1',
    machineCode: '4SHP10/0',
    machineName: 'Glute-Up (Hip Thrust Discos)',
    category: 'Máquinas Telju',
    trackingMode: 'strength',
    muscleGroup: 'Glúteo / Femoral',
    restSeconds: 90,
    coachNote: 'Pausa isométrica 1s arriba',
    coachName: 'Javi Busta',
    coachAvatar: COACH_JAVI_AVATAR,
    sets: [
      { id: 's-1', weightKg: 80, reps: 12, rir: 2, completed: true, previous: '75 kg × 12' },
      { id: 's-2', weightKg: 80, reps: 11, rir: 1, completed: false, previous: '80 kg × 10' },
      { id: 's-3', weightKg: 85, reps: 10, rir: 1, completed: false, previous: '80 kg × 10' },
    ],
  },
  {
    id: 'act-2',
    machineCode: 'MANC-07',
    machineName: 'Zancadas Búlgaras con Mancuernas',
    category: 'Mancuernas y Barra',
    trackingMode: 'strength',
    muscleGroup: 'Glúteo / Femoral',
    restSeconds: 75,
    coachNote: 'Mancuernas Iron Captain · 10 reps por pierna',
    sets: [
      { id: 's-4', weightKg: 16, reps: 10, rir: 2, completed: false, previous: '14 kg × 10' },
      { id: 's-5', weightKg: 16, reps: 10, rir: 1, completed: false, previous: '16 kg × 9' },
    ],
  },
  {
    id: 'act-3',
    machineCode: '4HP4TN',
    machineName: 'Cinta de Correr Health (Zona 2 / Inclinada)',
    category: 'Cardio',
    trackingMode: 'cardio',
    muscleGroup: 'Cardio',
    restSeconds: 60,
    coachNote: '15 min inclinación nivel 10 a paso firme',
    sets: [
      { id: 's-6', weightKg: 10, reps: 15, rir: 2, completed: false, previous: 'Nivel 9 · 15 min' },
    ],
  },
];

export const INITIAL_CLASSES: GymClassSession[] = generateFullWeeklyClassSchedule();

export const INITIAL_CHALLENGE_LEADERBOARD: ChallengeAttempt[] = [
  {
    id: 'ch-1',
    memberName: 'Dani Serrano',
    memberAlias: 'IronDani',
    memberTag: 'FD-011',
    weightKg: 70,
    durationSec: 28,
    dateLabel: 'Hace 2 días',
    verifiedByCoach: 'Javi Busta',
  },
  {
    id: 'ch-2',
    memberName: 'Elena Costa',
    memberAlias: 'ValkiriaFit',
    memberTag: 'FD-019',
    weightKg: 40,
    durationSec: 42,
    dateLabel: 'Ayer',
    verifiedByCoach: 'Joel',
  },
  {
    id: 'ch-3',
    memberName: 'Alex Navarro',
    memberAlias: 'ToroAlex',
    memberTag: 'FD-042',
    avatarUrl: BULL_AVATAR_URL,
    weightKg: 50,
    durationSec: 26,
    dateLabel: 'Hace 4 días',
    verifiedByCoach: 'Javi Busta',
    isCurrentUser: true,
  },
  {
    id: 'ch-4',
    memberName: 'Raúl Expósito',
    memberAlias: 'RaulBJJ',
    memberTag: 'FD-063',
    weightKg: 70,
    durationSec: 15,
    dateLabel: 'Hace 5 días',
    verifiedByCoach: 'Joel',
  },
];

export const INITIAL_STRENGTH_LEADERBOARD: StrengthLiftAttempt[] = [
  // Press Banca (Telju 4SHO073/0)
  {
    id: 'pb-1',
    exercise: 'press-banca',
    memberName: 'Javi Busta',
    memberAlias: 'CoachJavi',
    memberTag: 'COACH',
    avatarUrl: COACH_JAVI_AVATAR,
    weightKg: 145,
    reps: 1,
    dateLabel: 'Marca oficial',
    verifiedByCoach: 'Joel',
  },
  {
    id: 'pb-2',
    exercise: 'press-banca',
    memberName: 'Dani Serrano',
    memberAlias: 'IronDani',
    memberTag: 'FD-011',
    weightKg: 125,
    reps: 1,
    dateLabel: 'Hace 3 días',
    verifiedByCoach: 'Javi Busta',
  },
  {
    id: 'pb-3',
    exercise: 'press-banca',
    memberName: 'Alex Navarro',
    memberAlias: 'ToroAlex',
    memberTag: 'FD-042',
    avatarUrl: BULL_AVATAR_URL,
    weightKg: 102.5,
    reps: 1,
    dateLabel: 'Hace 1 semana',
    verifiedByCoach: 'Javi Busta',
    isCurrentUser: true,
  },
  {
    id: 'pb-4',
    exercise: 'press-banca',
    memberName: 'Elena Costa',
    memberAlias: 'ValkiriaFit',
    memberTag: 'FD-019',
    weightKg: 67.5,
    reps: 2,
    dateLabel: 'Ayer',
    verifiedByCoach: 'Joel',
  },
  // Sentadilla (Rack / Multipower 4SHO004/0)
  {
    id: 'sq-1',
    exercise: 'sentadilla',
    memberName: 'Dani Serrano',
    memberAlias: 'IronDani',
    memberTag: 'FD-011',
    weightKg: 185,
    reps: 1,
    dateLabel: 'Hace 2 días',
    verifiedByCoach: 'Javi Busta',
  },
  {
    id: 'sq-2',
    exercise: 'sentadilla',
    memberName: 'Javi Busta',
    memberAlias: 'CoachJavi',
    memberTag: 'COACH',
    avatarUrl: COACH_JAVI_AVATAR,
    weightKg: 180,
    reps: 2,
    dateLabel: 'Marca oficial',
    verifiedByCoach: 'Joel',
  },
  {
    id: 'sq-3',
    exercise: 'sentadilla',
    memberName: 'Alex Navarro',
    memberAlias: 'ToroAlex',
    memberTag: 'FD-042',
    avatarUrl: BULL_AVATAR_URL,
    weightKg: 145,
    reps: 1,
    dateLabel: 'Hace 5 días',
    verifiedByCoach: 'Javi Busta',
    isCurrentUser: true,
  },
  {
    id: 'sq-4',
    exercise: 'sentadilla',
    memberName: 'Marta Roldán',
    memberAlias: 'MartaPower',
    memberTag: 'FD-028',
    weightKg: 112.5,
    reps: 2,
    dateLabel: 'Hace 4 días',
    verifiedByCoach: 'Joel',
  },
];

/**
 * Real Fit Café menu transcribed directly from Dosier-FitnessDreams-Cafeteria-Disco-20kg-con_qr.pdf
 */
export const CAFE_MENU: CafeItem[] = [
  // 04. Plancha & Sandwichera Fit (Sin humos · Listo en 3 min)
  {
    id: 'caf-p1',
    name: 'Panini Integral Pollo, Aguacate & Pesto Fit',
    category: 'Plancha & Sandwichera Fit',
    description:
      'Pan artesanal de centeno y semillas sellado a la plancha con pechuga asada loncheada, aguacate laminado, tomate seco y mozzarella light.',
    prepTag: 'Plancha 3 min',
    macros: '38 g proteína · ~480 kcal',
    standardPrice: 6.5,
  },
  {
    id: 'caf-p2',
    name: 'Bikini Proteico de Pavo Braseado & Havarti Light',
    category: 'Plancha & Sandwichera Fit',
    description:
      'Pan de molde alto en proteína dorado crujiente en sandwichera con doble capa de pechuga de pavo natural (>90% carne) y queso light.',
    prepTag: 'Plancha 3 min',
    macros: '31 g proteína · Rápido y ligero',
    standardPrice: 4.9,
  },
  {
    id: 'caf-p3',
    name: 'Wrap Plancha de Atún, Hummus & Rúcula',
    category: 'Plancha & Sandwichera Fit',
    description:
      'Tortilla integral marcada a la plancha, rellena de atún al natural, hummus artesanal de garbanzo, pimiento asado frío y brotes.',
    prepTag: 'Plancha 3 min',
    macros: '34 g proteína · Grasas limpias',
    standardPrice: 5.9,
  },
  {
    id: 'caf-p4',
    name: 'Tosta Masa Madre Salmón Ahumado & Queso Crema Fit',
    category: 'Plancha & Sandwichera Fit',
    description:
      'Rebanada crujiente tostada en plancha y terminada en frío con queso crema proteico, salmón ahumado, alcaparras, eneldo y AOVE.',
    prepTag: 'Plancha 3 min',
    macros: '29 g proteína · Omega 3',
    standardPrice: 6.8,
  },

  // 04. Vitrina Fría, Bowls & Grab-and-Go (0 cocina)
  {
    id: 'caf-v1',
    name: 'Bowl Skyr 0%, Granola Proteica & Frutos Rojos',
    category: 'Vitrina Fría & Bowls',
    description:
      'Base fría de yogur islandés Skyr natural con arándanos, fresas frescas, granola crujiente sin azúcar, chía e hilo de miel cruda opcional.',
    prepTag: 'Vitrina fría',
    macros: '28 g proteína · ~340 kcal',
    standardPrice: 5.5,
  },
  {
    id: 'caf-v2',
    name: 'Overnight Oats «Pre-Workout» en Tarro',
    category: 'Vitrina Fría & Bowls',
    description:
      'Copos de avena macerados en frío con bebida vegetal, proteína vainilla, semillas de chía, plátano fresco y crema de cacahuete 100%.',
    prepTag: 'Vitrina fría · Grab & Go',
    macros: '26 g proteína · Listo para llevar',
    standardPrice: 4.6,
  },
  {
    id: 'caf-v3',
    name: 'Ensalada César Fit en Bowl Sellado',
    category: 'Vitrina Fría & Bowls',
    description:
      'Mix de brotes frescos, tiras de pechuga braseada fría, lascas de parmesano, picatostes integrales y salsa ligera de yogur y limón.',
    prepTag: 'Vitrina fría · 0 espera',
    macros: '36 g proteína',
    standardPrice: 6.4,
  },

  // 05. Barra Líquida: Café de Especialidad, Matcha & Batidos Proteicos
  {
    id: 'caf-b1',
    name: 'Pro-Coffee (Caliente o con Hielo)',
    category: 'Café, Matcha & Batidos',
    description:
      'Doble espresso de especialidad + leche desnatada o bebida de avena sin azúcar + 1 cazo de aislado whey vainilla o avellana.',
    prepTag: 'Barra / Batidora',
    macros: '25 g proteína · ~165 kcal',
    standardPrice: 3.9,
  },
  {
    id: 'caf-b2',
    name: 'Espresso Doble / Café con Leche Fit',
    category: 'Café, Matcha & Batidos',
    description:
      'Café 100% arábica de tueste natural. Elección de leche sin lactosa, entera, avena o almendra sin azúcares añadidos.',
    prepTag: 'Barra espresso',
    macros: 'Pre-entreno natural · 0% azúcar',
    standardPrice: 2.1,
  },
  {
    id: 'caf-b3',
    name: 'Matcha Latte Proteico (Iced / Hot)',
    category: 'Café, Matcha & Batidos',
    description:
      'Té matcha ceremonial batido en frío o caliente con bebida de coco/avena y toque opcional de colágeno o proteína vainilla.',
    prepTag: 'Barra / Batidora',
    macros: '18 g proteína · Energía sostenida',
    standardPrice: 3.8,
  },
  {
    id: 'caf-b4',
    name: 'Blue Power Recovery (Batido Firma)',
    category: 'Café, Matcha & Batidos',
    description:
      'Nuestro batido azul eléctrico corporativo: espirulina azul natural, arándanos congelados, 30 g aislado vainilla y agua de coco.',
    prepTag: 'Batido Firma',
    macros: '30 g proteína · Antioxidante',
    standardPrice: 5.2,
  },
  {
    id: 'caf-b5',
    name: 'Shake «Work Your Dreams» Choco-Avellana',
    category: 'Café, Matcha & Batidos',
    description:
      '32 g de proteína whey chocolate/avellana de nuestra tienda, medio plátano, leche de avena, cacao puro y hielo picado.',
    prepTag: 'Barra / Batidora',
    macros: '32 g proteína · Post-entreno',
    standardPrice: 4.9,
  },
  {
    id: 'caf-b6',
    name: 'Cold Brew Cítrico Pre-Workout',
    category: 'Café, Matcha & Batidos',
    description:
      'Café infusionado en frío 16 h servido sobre hielo con piel de naranja natural y toque de tónica zero.',
    prepTag: 'Barra fría',
    macros: 'Cafeína limpia · <15 kcal',
    standardPrice: 3.4,
  },

  // 05. Dulces Fit de Vitrina (Sin Azúcar Refinado)
  {
    id: 'caf-d1',
    name: 'Tarta de Queso Proteica (Sin Azúcar)',
    category: 'Dulces Fit de Vitrina',
    description:
      'Porción individual cremosa servida fría de vitrina (obrador local saludable), alta en proteína y sin azúcares refinados.',
    prepTag: 'Vitrina fría',
    macros: '16 g proteína · ~230 kcal',
    standardPrice: 4.5,
  },
  {
    id: 'caf-d2',
    name: 'Brownie Fit de Cacao 85% o Cookie de Avena',
    category: 'Dulces Fit de Vitrina',
    description:
      'Bocado energético ideal para acompañar el café pre o post-entreno. Elaborado con harina de avena, dátil y chocolate negro.',
    prepTag: 'Vitrina fría',
    macros: 'Sin harinas refinadas',
    standardPrice: 3.2,
  },
];

export const INITIAL_GUEST_PASSES: GuestPass[] = [
  {
    id: 'gp-1',
    code: 'FD-INV-8421',
    guestName: 'Carlos Ruiz',
    createdAt: 'Hace 6 días',
    status: 'Canjeado',
  },
];

export const INITIAL_COMPLETED_WORKOUTS: CompletedWorkout[] = [
  {
    id: 'cw-1',
    title: 'Torso Completo: Máquinas Telju & Mancuernas',
    dateLabel: 'Hace 2 días',
    totalVolumeKg: 8420,
    totalSets: 14,
    durationMin: 52,
  },
  {
    id: 'cw-2',
    title: 'Cardio Metabólico & Circuito Funcional',
    dateLabel: 'Hace 4 días',
    totalVolumeKg: 2150,
    totalSets: 10,
    durationMin: 40,
  },
];

/**
 * Owner & Coach Retention Directory:
 * Includes members absent 10+ days (churn risk) plus active challenge leaders.
 */
export const INITIAL_CLUB_MEMBERS: ClubMemberRecord[] = [
  {
    id: 'real_jose_cervera',
    name: 'Jose Martinez Cervera',
    alias: 'JoseC',
    memberNumber: 1,
    memberTag: 'FD-0001',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Javi Busta',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
  {
    id: 'real_jose_hernandez',
    name: 'Jose Hernandez',
    alias: 'JoseH',
    memberNumber: 2,
    memberTag: 'FD-0002',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Javi Busta',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
  {
    id: 'real_unai_martinez',
    name: 'Unai Martinez',
    alias: 'UnaiM',
    memberNumber: 3,
    memberTag: 'FD-0003',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Javi Busta',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
  {
    id: 'real_nieve_martinez',
    name: 'Nieve Martinez',
    alias: 'NieveM',
    memberNumber: 4,
    memberTag: 'FD-0004',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Javi Busta',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
  {
    id: 'real_javi_busta',
    name: 'Javi Busta',
    alias: 'JaviBusta',
    avatarUrl: COACH_JAVI_AVATAR,
    memberNumber: 5,
    memberTag: 'FD-0005',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Javi Busta',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
  {
    id: 'real_joel',
    name: 'Joel',
    alias: 'JoelFD',
    avatarUrl: COACH_JOEL_AVATAR,
    memberNumber: 6,
    memberTag: 'FD-0006',
    phone: '',
    email: '',
    plan: 'Normal',
    monthlyFee: 44,
    billingDay: 1,
    feeStatus: 'pendiente',
    daysSinceLastVisit: 0,
    lastVisitLabel: 'Listo para editar',
    assignedCoach: 'Joel',
    preferredActivity: 'Por configurar',
    challengesCompleted: 0,
    streakDays: 0,
    outreachStatus: 'pendiente',
  },
];

/**
 * Average hourly club attendance vs 140 max capacity to spot saturated rush hours.
 */
export const INITIAL_HOURLY_OCCUPANCY: HourlyOccupancySlot[] = [
  { hour: '07:00', avgAttendance: 44, maxCapacity: 140, dominantZone: 'Cardio & Fuerza Telju' },
  { hour: '08:00', avgAttendance: 68, maxCapacity: 140, dominantZone: 'Fuerza Telju & Fit Café' },
  { hour: '09:00', avgAttendance: 96, maxCapacity: 140, dominantZone: 'Fuerza Telju & Mancuernas' },
  { hour: '10:00', avgAttendance: 82, maxCapacity: 140, dominantZone: 'Cardio & Funcional' },
  { hour: '11:00', avgAttendance: 58, maxCapacity: 140, dominantZone: 'Cardio & Fit Café' },
  { hour: '12:00', avgAttendance: 46, maxCapacity: 140, dominantZone: 'Peso Libre' },
  { hour: '13:00', avgAttendance: 41, maxCapacity: 140, dominantZone: 'Fuerza Telju' },
  { hour: '14:00', avgAttendance: 36, maxCapacity: 140, dominantZone: 'Cardio' },
  { hour: '15:00', avgAttendance: 48, maxCapacity: 140, dominantZone: 'Fuerza Telju' },
  { hour: '16:00', avgAttendance: 69, maxCapacity: 140, dominantZone: 'Peso Libre & Mancuernas' },
  { hour: '17:00', avgAttendance: 102, maxCapacity: 140, dominantZone: 'Fuerza Telju & Cardio' },
  { hour: '18:00', avgAttendance: 124, maxCapacity: 140, dominantZone: 'Sala Multifunción + Fuerza' },
  { hour: '19:00', avgAttendance: 135, maxCapacity: 140, dominantZone: 'Pico Máximo · Todo el Club' },
  { hour: '20:00', avgAttendance: 127, maxCapacity: 140, dominantZone: 'Jumping / Boxeo + Mancuernas' },
  { hour: '21:00', avgAttendance: 74, maxCapacity: 140, dominantZone: 'Peso Libre & Cardio' },
];

/**
 * Active monthly challenges created from the Owner Panel and synced live to the Member App.
 */
export const INITIAL_MONTHLY_CHALLENGES: MonthlyClubChallenge[] = [
  {
    id: 'mc-1',
    title: 'Reto Constancia 16 Días · Aro Completo',
    category: 'Constancia',
    targetDescription: 'Pasa por el torno QR al menos 16 días durante este mes',
    prize: '1 semana gratis + Batido Blue Power en Fit Café',
    endDateLabel: '30 Nov',
    active: true,
    participantsCount: 68,
    completedCount: 24,
    joinedByUser: true,
  },
  {
    id: 'mc-2',
    title: 'Desafío Pedestal Mancuerna 70 kg',
    category: 'Mancuerna 70 kg',
    targetDescription: 'Superar 25 segundos sosteniendo la mancuerna oficial de 70 kg',
    prize: '1 mes gratis + Camiseta Oficial FitnessDreams',
    endDateLabel: '30 Nov',
    active: true,
    participantsCount: 34,
    completedCount: 6,
    joinedByUser: false,
  },
  {
    id: 'mc-3',
    title: 'Maratón Sala Multifunción (8 clases)',
    category: 'Sala Multifunción',
    targetDescription: 'Combinar 8 sesiones de Jiu-Jitsu, Boxeo o Jumping Fitness en el mes',
    prize: 'Bono 5 Pro-Coffee en Fit Café + Guantes o Comba',
    endDateLabel: '30 Nov',
    active: true,
    participantsCount: 41,
    completedCount: 15,
    joinedByUser: false,
  },
];

export const INITIAL_DIRECT_MESSAGES: DirectMessage[] = [];

export const INITIAL_CLUB_FRIENDS: ClubFriendProfile[] = [
  {
    id: 'fr-1',
    name: 'Dani Serrano',
    alias: 'IronDani',
    memberTag: 'FD-011',
    qrCode: 'FD-BRO:FD-011:IronDani',
    specialty: 'Mancuerna 70 kg & Fuerza Telju',
    streakDays: 29,
    status: 'amigo',
  },
  {
    id: 'fr-2',
    name: 'Elena Costa',
    alias: 'ValkiriaFit',
    memberTag: 'FD-019',
    qrCode: 'FD-BRO:FD-019:ValkiriaFit',
    specialty: 'Jumping Fitness & Press Banca',
    streakDays: 21,
    status: 'amigo',
  },
  {
    id: 'fr-3',
    name: 'Marta Roldán',
    alias: 'MartaPower',
    memberTag: 'FD-028',
    qrCode: 'FD-BRO:FD-028:MartaPower',
    specialty: 'Sentadilla & Glute-Up Telju',
    streakDays: 18,
    status: 'solicitud-recibida',
  },
  {
    id: 'fr-4',
    name: 'Raúl Expósito',
    alias: 'RaulBJJ',
    memberTag: 'FD-063',
    qrCode: 'FD-BRO:FD-063:RaulBJJ',
    specialty: 'Jiu-Jitsu & Mancuerna 70 kg',
    streakDays: 12,
    status: 'ninguno',
  },
  {
    id: 'fr-5',
    name: 'Sergio Vidal',
    alias: 'SergioTelju',
    memberTag: 'FD-033',
    qrCode: 'FD-BRO:FD-033:SergioTelju',
    specialty: 'Sala Telju & Mancuernas',
    streakDays: 5,
    status: 'ninguno',
  },
];

export const INITIAL_PEER_CHALLENGES: PeerWorkoutChallenge[] = [
  {
    id: 'pc-1',
    challengerName: 'Dani Serrano',
    challengerAlias: 'IronDani',
    opponentId: 'fr-1',
    opponentName: 'Dani Serrano',
    opponentAlias: 'IronDani',
    direction: 'recibido',
    exerciseName: 'Press Banca Olímpico',
    challengeMode: 'fuerza',
    weightKg: 85,
    sets: 4,
    reps: 8,
    scheduledForToday: true,
    workoutTitle: 'Duelo Press Banca · 85 kg',
    targetGoal: '4 series × 8 reps con 85 kg',
    stakeNote: 'Quien pierda invita al Pro-Coffee en Fit Café.',
    status: 'pendiente',
    createdAt: 'Hoy, 10:10',
  },
  {
    id: 'pc-2',
    challengerName: 'Alex Navarro',
    challengerAlias: 'ToroAlex',
    opponentId: 'fr-2',
    opponentName: 'Elena Costa',
    opponentAlias: 'ValkiriaFit',
    direction: 'enviado',
    exerciseName: 'Mancuerna 70 kg (Agarre)',
    challengeMode: 'tiempo',
    weightKg: 40,
    durationSec: 45,
    scheduledForToday: true,
    workoutTitle: 'Reto Agarre Pedestal · 45 s',
    targetGoal: 'Aguantar 45 segundos con 40 kg',
    stakeNote: 'Sumamos puntos en el ranking Gym Bro.',
    status: 'aceptado',
    createdAt: 'Hoy, 09:05',
  },
  {
    id: 'pc-3',
    challengerName: 'Alex Navarro',
    challengerAlias: 'ToroAlex',
    opponentId: 'fr-1',
    opponentName: 'Dani Serrano',
    opponentAlias: 'IronDani',
    direction: 'enviado',
    exerciseName: 'Press Banca Olímpico',
    challengeMode: 'fuerza',
    weightKg: 90,
    sets: 3,
    reps: 6,
    scheduledForToday: false,
    workoutTitle: 'Reto Press Banca · 90 kg',
    targetGoal: '3 series × 6 reps con 90 kg',
    stakeNote: 'Reto completado en sala Telju.',
    status: 'completado',
    winnerAlias: 'ToroAlex',
    pointsAwarded: 100,
    createdAt: 'Hace 3 días',
  },
];

export const INITIAL_GYM_BRO_MESSAGES: GymBroMessage[] = [
  {
    id: 'gbm-1',
    friendId: 'fr-1',
    challengeId: 'pc-1',
    senderRole: 'bro',
    senderAlias: 'IronDani',
    kind: 'text',
    text: '¡Hoy a las 19:00 nos vemos en el Press Banca! ¿Aceptas el reto de 4×8 con 85 kg?',
    timestampLabel: 'Hoy, 10:12',
  },
  {
    id: 'gbm-2',
    friendId: 'fr-2',
    challengeId: 'pc-2',
    senderRole: 'bro',
    senderAlias: 'ValkiriaFit',
    kind: 'text',
    text: '¡Aceptado! Después del reto compartimos el entreno de glúteo.',
    timestampLabel: 'Hoy, 09:20',
  },
];

export const INITIAL_SHARED_WORKOUTS: SharedWorkoutPost[] = [
  {
    id: 'sw-1',
    authorId: 'fr-1',
    authorName: 'Dani Serrano',
    authorAlias: 'IronDani',
    authorTag: 'FD-011',
    workoutTitle: 'Fuerza Pecho & Espalda Telju (50 min)',
    summary: '4×8 Press Convergente 4SHP01/0, 4×10 Remo 4SHP05/0 y 3×12 Press Inclinado Mancuernas.',
    machineCodes: ['4SHP01/0', '4SHP05/0', 'MANC-01'],
    sharedWithLabel: 'Compartido con sus Gym Bros',
    sharedAt: 'Hoy, 10:15',
    cheersCount: 5,
    cheeredByUser: false,
  },
  {
    id: 'sw-2',
    authorId: 'fr-2',
    authorName: 'Elena Costa',
    authorAlias: 'ValkiriaFit',
    authorTag: 'FD-019',
    workoutTitle: 'Glúteo Telju + Remate Cardio Zona 2',
    summary: '4×12 Glute-Up 4SHP10/0, 3×10 Zancadas Búlgaras MANC-07 y 15 min Cinta Inclinada 4HP4TN.',
    machineCodes: ['4SHP10/0', 'MANC-07', '4HP4TN'],
    sharedWithLabel: 'Compartido con sus Gym Bros',
    sharedAt: 'Ayer, 19:50',
    cheersCount: 4,
    cheeredByUser: true,
  },
];

export const INITIAL_CLUB_ANNOUNCEMENTS: ClubAnnouncement[] = [
  {
    id: 'ann-dj-1',
    category: 'dj',
    title: 'Sesión DJ Viernes Night · Sala FitnessDreams',
    body: 'Entrena con sonido en directo y luces azul eléctrico. Ideal para cerrar tu semana con la mejor energía.',
    djName: 'DJ Kike Morales',
    djStyle: 'Tech-House & Melodic Techno',
    scheduleLabel: 'Viernes · 18:30 a 21:30',
    active: true,
    createdAtLabel: 'Este finde',
  },
  {
    id: 'ann-dj-2',
    category: 'dj',
    title: 'Sesión DJ Sábado Morning Vibes',
    body: 'Ritmo potente para las sesiones de fuerza, Jumping y el café post-entreno en Fit Café.',
    djName: 'DJ Nerea Beats',
    djStyle: 'House Clásico · Afrobeat · Remixes 90s',
    scheduleLabel: 'Sábado · 10:30 a 13:30',
    active: true,
    createdAtLabel: 'Este finde',
  },
  {
    id: 'ann-hor-1',
    category: 'horario',
    title: 'Horario Especial Festivo del Club',
    body: 'El próximo festivo abrimos en horario continuado de mañana y tarde para que nadie pierda su Aro de Constancia.',
    scheduleLabel: '08:00 a 20:00 (ininterrumpido)',
    active: true,
    createdAtLabel: 'Horario especial',
  },
  {
    id: 'ann-av-1',
    category: 'aviso',
    title: 'Nuevas barras olímpicas y discos calibrados',
    body: 'Ya tienes disponibles los nuevos agarres de polea y las zonas de carga revisadas por el equipo técnico.',
    scheduleLabel: 'Zona Peso Libre · Sala Telju',
    active: true,
    createdAtLabel: 'Comunicado sala',
  },
];

export const INITIAL_MEMBER_SUGGESTIONS: MemberSuggestion[] = [
  {
    id: 'sug-1',
    category: 'Música / DJs',
    message: '¡Estaría genial una sesión de Drum & Bass o Techno melódico el sábado por la mañana!',
    authorAlias: 'IronDani',
    anonymous: false,
    status: 'revisada',
    createdAtLabel: 'Hace 2 días',
  },
  {
    id: 'sug-2',
    category: 'Fit Café',
    message: '¿Podéis añadir leche de coco sin azúcar también para el Pro-Coffee con hielo?',
    authorAlias: 'ValkiriaFit',
    anonymous: false,
    status: 'nueva',
    createdAtLabel: 'Ayer',
  },
];


